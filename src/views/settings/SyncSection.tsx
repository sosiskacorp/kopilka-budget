import React, { useEffect, useState } from 'react';
import { Lock, QrCode, RefreshCw } from 'lucide-react';
import { SegmentedControl } from '../../components/ui';
import type { SyncConfig, SyncProvider } from '../../core/types';

interface SyncSectionProps {
  syncConfig: SyncConfig;
  isOnline: boolean;
  isSyncing: boolean;
  syncError: string | null;
  onSaveSyncConfig: (config: SyncConfig) => void;
  onSyncNow: () => Promise<void>;
  onOpenPairingQr: () => void;
}

export const SyncSection: React.FC<SyncSectionProps> = ({
  syncConfig,
  isOnline,
  isSyncing,
  syncError,
  onSaveSyncConfig,
  onSyncNow,
  onOpenPairingQr,
}) => {
  const [draftSync, setDraftSync] = useState<SyncConfig>(syncConfig);

  useEffect(() => {
    setDraftSync(syncConfig);
  }, [syncConfig]);

  return (
    <div className="card stack-sm" style={{ gap: 12 }}>
      <div className="row-between">
        <div className="row">
          <Lock size={17} color="var(--accent)" />
          <span style={{ fontWeight: 700, fontSize: 15 }}>
            E2E-синхронизация (iPhone ↔ Windows)
          </span>
        </div>
        <span className={`pill ${isOnline ? 'pill-success' : 'pill-warn'}`}>
          {isOnline ? 'В сети' : 'Оффлайн (данные сохраняются локально)'}
        </span>
      </div>

      <div className="muted">
        Перед отправкой данные шифруются локально (AES-256-GCM + PBKDF2). Сервер видит только
        шифротекст, а оффлайн-правки на телефоне и ПК объединяются без потери данных (LWW-слияние).
      </div>

      <SegmentedControl<SyncProvider>
        value={draftSync.provider}
        onChange={(provider) => setDraftSync({ ...draftSync, provider })}
        options={[
          { value: 'none', label: 'Только оффлайн' },
          { value: 'gist', label: 'GitHub Gist (E2E)' },
        ]}
      />

      {draftSync.provider === 'gist' && (
        <>
          <div className="grid-2" style={{ gap: 10 }}>
            <label className="field">
              <span className="field-label">GitHub Token (право gist)</span>
              <input
                className="input"
                type="password"
                placeholder="ghp_... или github_pat_..."
                value={draftSync.gistToken ?? ''}
                onChange={(e) => setDraftSync({ ...draftSync, gistToken: e.target.value })}
              />
            </label>
            <label className="field">
              <span className="field-label">Gist ID (оставь пустым — создастся сам)</span>
              <input
                className="input"
                type="text"
                placeholder="Автоматически при 1-й синхронизации"
                value={draftSync.gistId ?? ''}
                onChange={(e) => setDraftSync({ ...draftSync, gistId: e.target.value })}
              />
            </label>
          </div>

          <div className="grid-2" style={{ gap: 10, alignItems: 'end' }}>
            <label className="field">
              <span className="field-label">Пароль E2E-шифрования (минимум 4 символа)</span>
              <input
                className="input"
                type="password"
                placeholder="Твой секретный ключ"
                value={draftSync.passphrase ?? ''}
                onChange={(e) => setDraftSync({ ...draftSync, passphrase: e.target.value })}
              />
            </label>
            <label className="row" style={{ paddingBottom: 8 }}>
              <input
                type="checkbox"
                checked={draftSync.autoSyncOnChange ?? true}
                onChange={(e) =>
                  setDraftSync({ ...draftSync, autoSyncOnChange: e.target.checked })
                }
              />
              <span style={{ fontSize: 13 }}>Автосинхронизация при изменениях</span>
            </label>
          </div>
        </>
      )}

      {syncError && (
        <div
          className="pill pill-danger"
          style={{ borderRadius: 'var(--radius-control)', padding: '8px 12px' }}
        >
          {syncError}
        </div>
      )}

      <div className="row">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onSaveSyncConfig(draftSync)}
        >
          Сохранить настройки синка
        </button>

        {syncConfig.provider !== 'none' && (
          <>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!isOnline || isSyncing}
              onClick={onSyncNow}
            >
              <RefreshCw size={15} />
              {isSyncing ? 'Синхронизация...' : 'Синхронизировать сейчас'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={onOpenPairingQr}>
              <QrCode size={15} /> QR-код для iPhone
            </button>
          </>
        )}

        {syncConfig.lastSyncedAt && (
          <span className="muted" style={{ fontSize: 12 }}>
            Последний синк: {new Date(syncConfig.lastSyncedAt).toLocaleString('ru-RU')}
          </span>
        )}
      </div>
    </div>
  );
};
