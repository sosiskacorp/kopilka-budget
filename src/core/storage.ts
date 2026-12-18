import { createTemplateDocument } from './budgetEngine';
import type { BudgetDocument, SyncConfig, UiPreferences } from './types';

const DB_NAME = 'kopilka-db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

const KEY_DOC = 'budget-doc-v1';
const KEY_SYNC = 'sync-config-v1';
const KEY_PREFS = 'ui-prefs-v1';
const KEY_DEVICE = 'device-id-v1';

const FALLBACK_PREFIX = 'kopilka_kv_';

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function kvGet<T>(key: string): Promise<T | null> {
  if (!hasIndexedDb()) {
    const raw = localStorage.getItem(FALLBACK_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  }
  try {
    const db = await openDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const raw = localStorage.getItem(FALLBACK_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  }
}

async function kvSet<T>(key: string, value: T): Promise<void> {
  // Always mirror critical small settings in localStorage as fast fallback
  try {
    localStorage.setItem(FALLBACK_PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }

  if (!hasIndexedDb()) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // localStorage fallback already written
  }
}

export async function getOrCreateDeviceId(): Promise<string> {
  const existing = await kvGet<string>(KEY_DEVICE);
  if (existing) return existing;
  const created =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `dev-${crypto.randomUUID()}`
      : `dev-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  await kvSet(KEY_DEVICE, created);
  return created;
}

export async function loadBudgetDocument(deviceId: string): Promise<BudgetDocument> {
  const existing = await kvGet<BudgetDocument>(KEY_DOC);
  if (existing && existing.schemaVersion === 1) {
    return existing;
  }
  const fresh = createTemplateDocument(deviceId, 2027);
  await kvSet(KEY_DOC, fresh);
  return fresh;
}

export async function saveBudgetDocument(doc: BudgetDocument): Promise<void> {
  await kvSet(KEY_DOC, doc);
}

export async function loadSyncConfig(): Promise<SyncConfig> {
  const existing = await kvGet<SyncConfig>(KEY_SYNC);
  return existing ?? { provider: 'none', autoSyncOnChange: false };
}

export async function saveSyncConfig(config: SyncConfig): Promise<void> {
  await kvSet(KEY_SYNC, config);
}

export async function loadUiPreferences(): Promise<UiPreferences> {
  const existing = await kvGet<UiPreferences>(KEY_PREFS);
  return existing ?? { platform: 'auto', theme: 'system' };
}

export async function saveUiPreferences(prefs: UiPreferences): Promise<void> {
  await kvSet(KEY_PREFS, prefs);
}
