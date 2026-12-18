import { decryptPayload, encryptPayload, isEncryptedEnvelope } from './crypto';
import { base64UrlToUtf8, utf8ToBase64Url } from './encoding';
import { mergeDocuments } from './merge';
import type { BudgetDocument, EncryptedEnvelope, SyncConfig, SyncProvider } from './types';

const GIST_FILENAME = 'kopilka-sync.enc.json';

export interface SyncResult {
  mergedDoc: BudgetDocument;
  syncedAt: number;
  hadRemoteChanges: boolean;
  gistId?: string;
}

export interface SyncTransport {
  readonly provider: Exclude<SyncProvider, 'none'>;
  pull(config: SyncConfig, fetchImpl: typeof fetch): Promise<EncryptedEnvelope | null>;
  push(
    config: SyncConfig,
    envelope: EncryptedEnvelope,
    fetchImpl: typeof fetch,
  ): Promise<{ gistId?: string }>;
}

export function encodePairingUrl(baseUrl: string, config: SyncConfig): string {
  const cleanUrl = baseUrl.split('#')[0];
  const compact: SyncConfig = {
    provider: config.provider,
    gistToken: config.gistToken,
    gistId: config.gistId,
    passphrase: config.passphrase,
    autoSyncOnChange: config.autoSyncOnChange ?? true,
  };
  return `${cleanUrl}#pair=${utf8ToBase64Url(JSON.stringify(compact))}`;
}

export function parsePairingFromHash(hash: string): SyncConfig | null {
  if (!hash || !hash.includes('pair=')) return null;
  const match = hash.match(/pair=([A-Za-z0-9\-_]+)/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(base64UrlToUtf8(match[1])) as SyncConfig;
    if (!parsed || typeof parsed !== 'object' || !parsed.provider) return null;
    return parsed;
  } catch {
    return null;
  }
}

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
    if (!token) throw new Error('Укажите GitHub Personal Access Token (с правом gist)');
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

  async push(config, envelope, fetchImpl) {
    const token = config.gistToken?.trim();
    if (!token) throw new Error('Укажите GitHub Personal Access Token (с правом gist)');
    const gistId = config.gistId?.trim();

    if (!gistId) {
      const res = await fetchImpl('https://api.github.com/gists', {
        method: 'POST',
        headers: gistHeaders(token, true),
        body: JSON.stringify({
          description: 'Копилка 50/30/20 — зашифрованная синхронизация',
          public: false,
          files: { [GIST_FILENAME]: { content: JSON.stringify(envelope) } },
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
      body: JSON.stringify({
        files: { [GIST_FILENAME]: { content: JSON.stringify(envelope) } },
      }),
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
): Promise<SyncResult> {
  const passphrase = config.passphrase?.trim();
  if (!passphrase) throw new Error('Укажите пароль шифрования (E2E)');

  const remoteEnvelope = await transport.pull(config, fetchImpl);
  let mergedDoc = localDoc;
  let hadRemoteChanges = false;

  if (remoteEnvelope) {
    const remoteDoc = await decryptPayload<BudgetDocument>(remoteEnvelope, passphrase);
    mergedDoc = mergeDocuments(localDoc, remoteDoc);
    hadRemoteChanges = JSON.stringify(mergedDoc) !== JSON.stringify(localDoc);
  }

  const outEnvelope = await encryptPayload(mergedDoc, passphrase);
  const pushMeta = await transport.push(config, outEnvelope, fetchImpl);

  return {
    mergedDoc,
    syncedAt: Date.now(),
    hadRemoteChanges,
    gistId: pushMeta.gistId ?? config.gistId,
  };
}

export function syncWithGist(
  localDoc: BudgetDocument,
  config: SyncConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<SyncResult> {
  return runEncryptedSync(localDoc, config, gistTransport, fetchImpl);
}

export async function syncNow(
  localDoc: BudgetDocument,
  config: SyncConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<SyncResult> {
  const transport = SYNC_TRANSPORTS[config.provider];
  if (!transport) throw new Error('Синхронизация не настроена');
  return runEncryptedSync(localDoc, config, transport, fetchImpl);
}
