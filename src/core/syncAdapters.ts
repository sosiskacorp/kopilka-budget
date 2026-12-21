import { decryptPayload, encryptPayload, isEncryptedEnvelope } from './crypto';
import { base64UrlToUtf8, bytesToBase64, utf8ToBase64Url } from './encoding';
import { mergeDocuments } from './merge';
import type { BudgetDocument, EncryptedEnvelope, SyncConfig, SyncProvider } from './types';

const GIST_FILENAME = 'kopilka-sync.enc.json';

export interface SyncResult {
  mergedDoc: BudgetDocument;
  syncedAt: number;
  hadRemoteChanges: boolean;
  pushedChanges: boolean;
  gistId?: string;
}

export interface SyncTransport {
  readonly provider: Exclude<SyncProvider, 'none'>;
  pull(config: SyncConfig, fetchImpl: typeof fetch): Promise<EncryptedEnvelope | null>;
  push(
    config: SyncConfig,
    envelope: EncryptedEnvelope,
    fetchImpl: typeof fetch,
    extraFiles?: Record<string, string>,
  ): Promise<{ gistId?: string }>;
}

export function generateSyncKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function encodePairingCode(config: SyncConfig): string {
  const compact: SyncConfig = {
    provider: config.provider,
    gistToken: config.gistToken,
    gistId: config.gistId,
    passphrase: config.passphrase,
  };
  return utf8ToBase64Url(JSON.stringify(compact));
}

export function encodePairingUrl(baseUrl: string, config: SyncConfig): string {
  const cleanUrl = baseUrl.split('#')[0];
  return `${cleanUrl}#pair=${encodePairingCode(config)}`;
}

export function parsePairingInput(raw: string): SyncConfig | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const pairMatch = trimmed.match(/pair=([A-Za-z0-9\-_]+)/);
  const code = pairMatch ? pairMatch[1] : trimmed;

  try {
    const parsed = JSON.parse(base64UrlToUtf8(code)) as SyncConfig;
    if (!parsed || typeof parsed !== 'object' || parsed.provider !== 'gist') return null;
    if (!parsed.gistToken || !parsed.passphrase) return null;
    return {
      provider: 'gist',
      gistToken: parsed.gistToken,
      gistId: parsed.gistId,
      passphrase: parsed.passphrase,
    };
  } catch {
    return null;
  }
}

export const parsePairingFromHash = parsePairingInput;

function gistHeaders(token: string, withJson = false): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
  };
  if (withJson) headers['Content-Type'] = 'application/json';
  return headers;
}

export const gistTransport: SyncTransport = {
  provider: 'gist',

  async pull(config, fetchImpl) {
    const token = config.gistToken?.trim();
    const gistId = config.gistId?.trim();
    if (!token) throw new Error('Укажите ключ GitHub (с правом gist)');
    if (!gistId) return null;

    const res = await fetchImpl(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
      method: 'GET',
      headers: gistHeaders(token),
    });
    if (res.status === 404) throw new Error('Gist с указанным ID не найден');
    if (!res.ok) throw new Error(`Ошибка чтения Gist (${res.status})`);

    const data = (await res.json()) as { files?: Record<string, { content?: string }> };
    const fileContent = data.files?.[GIST_FILENAME]?.content;
    if (!fileContent) return null;

    const parsed = JSON.parse(fileContent) as unknown;
    if (!isEncryptedEnvelope(parsed)) {
      throw new Error('Файл в Gist не является зашифрованным пакетом Копилки');
    }
    return parsed;
  },

  async push(config, envelope, fetchImpl, extraFiles) {
    const token = config.gistToken?.trim();
    if (!token) throw new Error('Укажите ключ GitHub (с правом gist)');
    const gistId = config.gistId?.trim();

    const files: Record<string, { content: string }> = {
      [GIST_FILENAME]: { content: JSON.stringify(envelope) },
    };
    if (extraFiles) {
      for (const [name, content] of Object.entries(extraFiles)) {
        files[name] = { content };
      }
    }

    if (!gistId) {
      const res = await fetchImpl('https://api.github.com/gists', {
        method: 'POST',
        headers: gistHeaders(token, true),
        body: JSON.stringify({
          description: 'Копилка 50/30/20 — зашифрованная синхронизация',
          public: false,
          files,
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Ошибка создания Gist (${res.status}): ${text.slice(0, 140)}`);
      }
      const data = (await res.json()) as { id: string };
      return { gistId: data.id };
    }

    const res = await fetchImpl(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
      method: 'PATCH',
      headers: gistHeaders(token, true),
      body: JSON.stringify({ files }),
    });
    if (!res.ok) throw new Error(`Ошибка записи в Gist (${res.status})`);
    return { gistId };
  },
};

const SYNC_TRANSPORTS: Partial<Record<SyncProvider, SyncTransport>> = {
  gist: gistTransport,
};

export async function runEncryptedSync(
  localDoc: BudgetDocument,
  config: SyncConfig,
  transport: SyncTransport,
  fetchImpl: typeof fetch = fetch,
  extraFiles?: Record<string, string>,
): Promise<SyncResult> {
  const passphrase = config.passphrase?.trim();
  if (!passphrase) throw new Error('Отсутствует ключ шифрования (E2E)');

  const remoteEnvelope = await transport.pull(config, fetchImpl);
  let remoteDoc: BudgetDocument | null = null;
  let mergedDoc = localDoc;
  let hadRemoteChanges = false;

  if (remoteEnvelope) {
    remoteDoc = await decryptPayload<BudgetDocument>(remoteEnvelope, passphrase);
    mergedDoc = mergeDocuments(localDoc, remoteDoc);
    hadRemoteChanges = JSON.stringify(mergedDoc) !== JSON.stringify(localDoc);
  }

  const needsPush =
    !config.gistId || !remoteDoc || JSON.stringify(mergedDoc) !== JSON.stringify(remoteDoc);

  let gistId = config.gistId;
  if (needsPush) {
    const outEnvelope = await encryptPayload(mergedDoc, passphrase);
    const pushMeta = await transport.push(config, outEnvelope, fetchImpl, extraFiles);
    gistId = pushMeta.gistId ?? gistId;
  }

  return {
    mergedDoc,
    syncedAt: Date.now(),
    hadRemoteChanges,
    pushedChanges: needsPush,
    gistId,
  };
}

export function syncWithGist(
  localDoc: BudgetDocument,
  config: SyncConfig,
  fetchImpl: typeof fetch = fetch,
  extraFiles?: Record<string, string>,
): Promise<SyncResult> {
  return runEncryptedSync(localDoc, config, gistTransport, fetchImpl, extraFiles);
}

export async function syncNow(
  localDoc: BudgetDocument,
  config: SyncConfig,
  fetchImpl: typeof fetch = fetch,
  extraFiles?: Record<string, string>,
): Promise<SyncResult> {
  const transport = SYNC_TRANSPORTS[config.provider];
  if (!transport) throw new Error('Синхронизация не настроена');
  return runEncryptedSync(localDoc, config, transport, fetchImpl, extraFiles);
}
