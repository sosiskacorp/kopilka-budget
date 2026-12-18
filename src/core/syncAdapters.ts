import { decryptPayload, encryptPayload, isEncryptedEnvelope } from './crypto';
import { mergeDocuments } from './merge';
import type { BudgetDocument, EncryptedEnvelope, SyncConfig } from './types';

const GIST_FILENAME = 'kopilka-sync.enc.json';

export interface SyncResult {
  mergedDoc: BudgetDocument;
  syncedAt: number;
  hadRemoteChanges: boolean;
  gistId?: string;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url: string): string {
  let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodePairingUrl(baseUrl: string, config: SyncConfig): string {
  const cleanUrl = baseUrl.split('#')[0];
  const compact: SyncConfig = {
    provider: config.provider,
    gistToken: config.gistToken,
    gistId: config.gistId,
    webdavUrl: config.webdavUrl,
    webdavUser: config.webdavUser,
    webdavPassword: config.webdavPassword,
    passphrase: config.passphrase,
    autoSyncOnChange: config.autoSyncOnChange ?? true,
  };
  return `${cleanUrl}#pair=${toBase64Url(JSON.stringify(compact))}`;
}

export function parsePairingFromHash(hash: string): SyncConfig | null {
  if (!hash || !hash.includes('pair=')) return null;
  const match = hash.match(/pair=([A-Za-z0-9\-_]+)/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(match[1])) as SyncConfig;
    if (!parsed || typeof parsed !== 'object' || !parsed.provider) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function createSyncGist(
  token: string,
  envelope: EncryptedEnvelope,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const res = await fetchImpl('https://api.github.com/gists', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      description: 'Копилка 50/30/20 — зашифрованная синхронизация',
      public: false,
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(envelope),
        },
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Ошибка создания Gist (${res.status}): ${text.slice(0, 140)}`);
  }
  const data = (await res.json()) as { id: string };
  return data.id;
}

export async function pullFromGist(
  token: string,
  gistId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<EncryptedEnvelope | null> {
  const res = await fetchImpl(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
    },
  });
  if (res.status === 404) {
    throw new Error('Gist с указанным ID не найден');
  }
  if (!res.ok) {
    throw new Error(`Ошибка чтения Gist (${res.status})`);
  }
  const data = (await res.json()) as {
    files?: Record<string, { content?: string }>;
  };
  const fileContent = data.files?.[GIST_FILENAME]?.content;
  if (!fileContent) return null;

  const parsed = JSON.parse(fileContent) as unknown;
  if (!isEncryptedEnvelope(parsed)) {
    throw new Error('Файл в Gist не является зашифрованным пакетом Копилки');
  }
  return parsed;
}

export async function pushToGist(
  token: string,
  gistId: string,
  envelope: EncryptedEnvelope,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const res = await fetchImpl(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(envelope),
        },
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Ошибка записи в Gist (${res.status})`);
  }
}

export async function syncWithGist(
  localDoc: BudgetDocument,
  config: SyncConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<SyncResult> {
  const token = config.gistToken?.trim();
  const passphrase = config.passphrase?.trim();
  if (!token) throw new Error('Укажите GitHub Personal Access Token (с правом gist)');
  if (!passphrase) throw new Error('Укажите пароль шифрования (E2E)');

  let gistId = config.gistId?.trim();
  if (!gistId) {
    const initialEnvelope = await encryptPayload(localDoc, passphrase);
    gistId = await createSyncGist(token, initialEnvelope, fetchImpl);
    return {
      mergedDoc: localDoc,
      syncedAt: Date.now(),
      hadRemoteChanges: false,
      gistId,
    };
  }

  const remoteEnvelope = await pullFromGist(token, gistId, fetchImpl);
  let mergedDoc = localDoc;
  let hadRemoteChanges = false;

  if (remoteEnvelope) {
    const remoteDoc = await decryptPayload<BudgetDocument>(remoteEnvelope, passphrase);
    mergedDoc = mergeDocuments(localDoc, remoteDoc);
    hadRemoteChanges = JSON.stringify(mergedDoc) !== JSON.stringify(localDoc);
  }

  const outEnvelope = await encryptPayload(mergedDoc, passphrase);
  await pushToGist(token, gistId, outEnvelope, fetchImpl);

  return {
    mergedDoc,
    syncedAt: Date.now(),
    hadRemoteChanges,
    gistId,
  };
}

function makeBasicAuth(user: string, pass: string): string {
  const bytes = new TextEncoder().encode(`${user}:${pass}`);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return 'Basic ' + btoa(binary);
}

export async function syncWithWebDAV(
  localDoc: BudgetDocument,
  config: SyncConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<SyncResult> {
  const url = config.webdavUrl?.trim();
  const passphrase = config.passphrase?.trim();
  if (!url) throw new Error('Укажите URL WebDAV файла');
  if (!passphrase) throw new Error('Укажите пароль шифрования (E2E)');

  const headers: Record<string, string> = {};
  if (config.webdavUser || config.webdavPassword) {
    headers['Authorization'] = makeBasicAuth(config.webdavUser ?? '', config.webdavPassword ?? '');
  }

  let mergedDoc = localDoc;
  let hadRemoteChanges = false;

  const getRes = await fetchImpl(url, { method: 'GET', headers });
  if (getRes.ok) {
    const text = await getRes.text();
    if (text.trim()) {
      const parsed = JSON.parse(text) as unknown;
      if (isEncryptedEnvelope(parsed)) {
        const remoteDoc = await decryptPayload<BudgetDocument>(parsed, passphrase);
        mergedDoc = mergeDocuments(localDoc, remoteDoc);
        hadRemoteChanges = JSON.stringify(mergedDoc) !== JSON.stringify(localDoc);
      }
    }
  } else if (getRes.status !== 404) {
    throw new Error(`Ошибка чтения WebDAV (${getRes.status})`);
  }

  const outEnvelope = await encryptPayload(mergedDoc, passphrase);
  const putRes = await fetchImpl(url, {
    method: 'PUT',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(outEnvelope),
  });
  if (!putRes.ok) {
    throw new Error(`Ошибка записи WebDAV (${putRes.status})`);
  }

  return {
    mergedDoc,
    syncedAt: Date.now(),
    hadRemoteChanges,
  };
}

export async function syncNow(
  localDoc: BudgetDocument,
  config: SyncConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<SyncResult> {
  if (config.provider === 'gist') {
    return syncWithGist(localDoc, config, fetchImpl);
  }
  if (config.provider === 'webdav') {
    return syncWithWebDAV(localDoc, config, fetchImpl);
  }
  throw new Error('Синхронизация не настроена');
}
