import { createTemplateDocument, normalizeDocument } from './factories';
import type { BudgetDocument, SyncConfig, UiPreferences } from './types';

export interface KeyValueStore {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
}

const DB_NAME = 'kopilka-db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const FALLBACK_PREFIX = 'kopilka_kv_';

const KEY_DOC = 'budget-doc-v1';
const KEY_SYNC = 'sync-config-v1';
const KEY_PREFS = 'ui-prefs-v1';
const KEY_DEVICE = 'device-id-v1';

let cachedDbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (cachedDbPromise) return cachedDbPromise;
  cachedDbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = () => {
        cachedDbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      cachedDbPromise = null;
      reject(req.error);
    };
  });
  return cachedDbPromise;
}

export const browserKvStore: KeyValueStore = {
  async get<T>(key: string): Promise<T | null> {
    if (typeof indexedDB !== 'undefined') {
      try {
        const db = await openDb();
        return await new Promise<T | null>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(key);
          req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
          req.onerror = () => reject(req.error);
        });
      } catch {
        // fall through to localStorage
      }
    }
    try {
      const raw = localStorage.getItem(FALLBACK_PREFIX + key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },

  async set<T>(key: string, value: T): Promise<void> {
    try {
      localStorage.setItem(FALLBACK_PREFIX + key, JSON.stringify(value));
    } catch {
      // ignore quota errors
    }
    if (typeof indexedDB === 'undefined') return;
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).put(value, key);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // localStorage fallback already persisted
    }
  },
};

export async function getOrCreateDeviceId(store: KeyValueStore = browserKvStore): Promise<string> {
  const existing = await store.get<string>(KEY_DEVICE);
  if (existing) return existing;
  const created =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `dev-${crypto.randomUUID()}`
      : `dev-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  await store.set(KEY_DEVICE, created);
  return created;
}

export async function loadBudgetDocument(
  deviceId: string,
  store: KeyValueStore = browserKvStore,
): Promise<BudgetDocument> {
  const existing = await store.get<BudgetDocument>(KEY_DOC);
  if (existing && existing.schemaVersion === 1) return normalizeDocument(existing, deviceId);
  const fresh = createTemplateDocument(deviceId, 2027);
  await store.set(KEY_DOC, fresh);
  return fresh;
}

export async function saveBudgetDocument(
  doc: BudgetDocument,
  store: KeyValueStore = browserKvStore,
): Promise<void> {
  await store.set(KEY_DOC, doc);
}

export async function loadSyncConfig(store: KeyValueStore = browserKvStore): Promise<SyncConfig> {
  const existing = await store.get<SyncConfig>(KEY_SYNC);
  return existing ?? { provider: 'none' };
}

export async function saveSyncConfig(
  config: SyncConfig,
  store: KeyValueStore = browserKvStore,
): Promise<void> {
  await store.set(KEY_SYNC, config);
}

export async function loadUiPreferences(
  store: KeyValueStore = browserKvStore,
): Promise<UiPreferences> {
  const existing = await store.get<UiPreferences>(KEY_PREFS);
  return existing ?? { platform: 'auto', theme: 'system' };
}

export async function saveUiPreferences(
  prefs: UiPreferences,
  store: KeyValueStore = browserKvStore,
): Promise<void> {
  await store.set(KEY_PREFS, prefs);
}
