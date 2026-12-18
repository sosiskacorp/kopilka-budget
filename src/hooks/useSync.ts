import { useCallback, useEffect, useState } from 'react';
import { loadSyncConfig, saveSyncConfig } from '../core/storage';
import { parsePairingFromHash, syncNow } from '../core/syncAdapters';
import type { BudgetDocument, SyncConfig } from '../core/types';

export function useSync(
  doc: BudgetDocument | null,
  isOnline: boolean,
  lastLocalEditAt: number,
  onMergedDoc: (merged: BudgetDocument) => void,
  showToast: (msg: string) => void,
) {
  const [syncConfig, setSyncConfig] = useState<SyncConfig>({ provider: 'none' });
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      let next = await loadSyncConfig();
      const paired = parsePairingFromHash(window.location.hash);
      if (paired) {
        next = paired;
        await saveSyncConfig(paired);
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        showToast('Настройки синхронизации подключены!');
      }
      if (mounted) setSyncConfig(next);
    })();
    return () => {
      mounted = false;
    };
  }, [showToast]);

  const updateSyncConfig = useCallback(
    (cfg: SyncConfig) => {
      setSyncConfig(cfg);
      void saveSyncConfig(cfg);
      setSyncError(null);
      showToast('Настройки синхронизации сохранены');
    },
    [showToast],
  );

  const runSync = useCallback(
    async (silent = false) => {
      if (!doc || syncConfig.provider === 'none' || isSyncing || !isOnline) return;
      setIsSyncing(true);
      setSyncError(null);
      try {
        const res = await syncNow(doc, syncConfig);
        onMergedDoc(res.mergedDoc);
        const updatedConfig: SyncConfig = {
          ...syncConfig,
          lastSyncedAt: res.syncedAt,
          gistId: res.gistId ?? syncConfig.gistId,
        };
        setSyncConfig(updatedConfig);
        await saveSyncConfig(updatedConfig);
        if (!silent) {
          showToast(
            res.hadRemoteChanges ? 'Синхронизировано: получены обновления' : 'Синхронизировано',
          );
        }
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Ошибка синхронизации');
      } finally {
        setIsSyncing(false);
      }
    },
    [doc, syncConfig, isSyncing, isOnline, onMergedDoc, showToast],
  );

  // Debounced auto-sync when enabled
  useEffect(() => {
    if (
      lastLocalEditAt === 0 ||
      !syncConfig.autoSyncOnChange ||
      syncConfig.provider === 'none' ||
      !syncConfig.gistToken ||
      !syncConfig.passphrase ||
      !isOnline
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void runSync(true);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [lastLocalEditAt, syncConfig, isOnline, runSync]);

  return {
    syncConfig,
    isSyncing,
    syncError,
    updateSyncConfig,
    syncNow: () => runSync(false),
  };
}
