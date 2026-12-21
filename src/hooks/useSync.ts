import { useCallback, useEffect, useRef, useState } from 'react';
import { loadSyncConfig, saveSyncConfig } from '../core/storage';
import {
  generateSyncKey,
  parsePairingInput,
  syncNow as executeSync,
} from '../core/syncAdapters';
import type { BudgetDocument, SyncConfig } from '../core/types';

const AUTO_RESUME_THROTTLE_MS = 15_000;
const EDIT_DEBOUNCE_MS = 1_500;

export function useSync(
  doc: BudgetDocument | null,
  isOnline: boolean,
  lastLocalEditAt: number,
  onMergedDoc: (merged: BudgetDocument) => void,
  showToast: (msg: string) => void,
  widgetSummaryJson?: string,
) {
  const [syncConfig, setSyncConfig] = useState<SyncConfig>({ provider: 'none' });
  const [configLoaded, setConfigLoaded] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const docRef = useRef(doc);
  docRef.current = doc;

  const widgetJsonRef = useRef(widgetSummaryJson);
  widgetJsonRef.current = widgetSummaryJson;

  const configRef = useRef(syncConfig);
  configRef.current = syncConfig;

  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  const inFlightRef = useRef(false);
  const pendingResyncRef = useRef(false);
  const initialSyncedRef = useRef(false);
  const lastAutoResumeRef = useRef(0);

  const executeWithConfig = useCallback(
    async (
      cfg: SyncConfig,
      options: { silent?: boolean; forceToast?: string } = {},
    ): Promise<boolean> => {
      const currentDoc = docRef.current;
      if (!currentDoc || cfg.provider === 'none' || !isOnlineRef.current) return false;

      if (inFlightRef.current) {
        pendingResyncRef.current = true;
        return false;
      }

      inFlightRef.current = true;
      setIsSyncing(true);
      setSyncError(null);

      try {
        const extraFiles = widgetJsonRef.current
          ? { 'kopilka-widget.json': widgetJsonRef.current }
          : undefined;
        const res = await executeSync(currentDoc, cfg, fetch, extraFiles);
        onMergedDoc(res.mergedDoc);

        const nextConfig: SyncConfig = {
          ...cfg,
          lastSyncedAt: res.syncedAt,
          gistId: res.gistId ?? cfg.gistId,
        };
        configRef.current = nextConfig;
        setSyncConfig(nextConfig);
        await saveSyncConfig(nextConfig);
        lastAutoResumeRef.current = Date.now();

        if (options.forceToast) {
          showToast(options.forceToast);
        } else if (!options.silent) {
          showToast(
            res.hadRemoteChanges ? 'Синхронизировано: получены обновления' : 'Синхронизировано',
          );
        } else if (res.hadRemoteChanges) {
          showToast('Обновлено с другого устройства');
        }
        return true;
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Ошибка синхронизации');
        return false;
      } finally {
        inFlightRef.current = false;
        setIsSyncing(false);

        if (pendingResyncRef.current) {
          pendingResyncRef.current = false;
          if (configRef.current.provider !== 'none' && isOnlineRef.current) {
            void executeWithConfig(configRef.current, { silent: true });
          }
        }
      }
    },
    [onMergedDoc, showToast],
  );

  // Load saved sync config & #pair= hash on startup
  useEffect(() => {
    let mounted = true;
    (async () => {
      let next = await loadSyncConfig();
      const paired = parsePairingInput(window.location.hash);
      if (paired) {
        next = paired;
        await saveSyncConfig(paired);
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        showToast('Устройство подключено к автосинхронизации!');
      }
      if (!mounted) return;
      configRef.current = next;
      setSyncConfig(next);
      setConfigLoaded(true);
    })();
    return () => {
      mounted = false;
    };
  }, [showToast]);

  // 1. Initial sync on startup once doc & config are ready
  useEffect(() => {
    if (!configLoaded || !doc || !isOnline || syncConfig.provider === 'none') return;
    if (initialSyncedRef.current) return;
    initialSyncedRef.current = true;
    void executeWithConfig(syncConfig, { silent: true });
  }, [configLoaded, doc, isOnline, syncConfig, executeWithConfig]);

  // 2. Debounced auto-sync on local edits
  useEffect(() => {
    if (lastLocalEditAt === 0 || syncConfig.provider === 'none' || !isOnline) return;
    const timer = window.setTimeout(() => {
      void executeWithConfig(configRef.current, { silent: true });
    }, EDIT_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [lastLocalEditAt, syncConfig.provider, isOnline, executeWithConfig]);

  // 3. Flush immediately on reconnect & pull on app focus/resume (throttled 15s)
  useEffect(() => {
    if (syncConfig.provider === 'none') return;

    const onOnline = () => {
      void executeWithConfig(configRef.current, { silent: true });
    };

    const onResume = () => {
      if (document.visibilityState === 'hidden') return;
      if (!isOnlineRef.current || configRef.current.provider === 'none') return;
      if (Date.now() - lastAutoResumeRef.current < AUTO_RESUME_THROTTLE_MS) return;
      void executeWithConfig(configRef.current, { silent: true });
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('focus', onResume);
    document.addEventListener('visibilitychange', onResume);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('focus', onResume);
      document.removeEventListener('visibilitychange', onResume);
    };
  }, [syncConfig.provider, executeWithConfig]);

  const enableWithGitHubToken = useCallback(
    async (rawToken: string): Promise<boolean> => {
      const token = rawToken.trim();
      if (!token) {
        setSyncError('Вставьте ключ GitHub (токен с правом gist)');
        return false;
      }
      const candidate: SyncConfig = {
        provider: 'gist',
        gistToken: token,
        passphrase: generateSyncKey(),
      };
      return executeWithConfig(candidate, {
        forceToast: 'Автосинхронизация включена!',
      });
    },
    [executeWithConfig],
  );

  const connectWithPairingCode = useCallback(
    async (rawInput: string): Promise<boolean> => {
      const parsed = parsePairingInput(rawInput);
      if (!parsed) {
        setSyncError('Некорректная ссылка или код подключения');
        return false;
      }
      return executeWithConfig(parsed, {
        forceToast: 'Подключено! Данные синхронизированы.',
      });
    },
    [executeWithConfig],
  );

  const disconnectSync = useCallback(() => {
    const off: SyncConfig = { provider: 'none' };
    configRef.current = off;
    setSyncConfig(off);
    setSyncError(null);
    void saveSyncConfig(off);
    showToast('Автосинхронизация отключена');
  }, [showToast]);

  const hasPendingOfflineChanges =
    syncConfig.provider !== 'none' &&
    lastLocalEditAt > (syncConfig.lastSyncedAt ?? 0);

  return {
    syncConfig,
    isSyncing,
    syncError,
    hasPendingOfflineChanges,
    enableWithGitHubToken,
    connectWithPairingCode,
    disconnectSync,
    syncNow: () => executeWithConfig(configRef.current, { silent: false }),
  };
}
