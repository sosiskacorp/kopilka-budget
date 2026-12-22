import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, Lock, QrCode, RefreshCw, Unlink } from 'lucide-react';
import { ConfirmModal } from '../../components/modals/ConfirmModal';
import { SegmentedControl } from '../../components/ui';
import type { SyncConfig } from '../../core/types';

const GITHUB_TOKEN_URL =
  'https://github.com/settings/tokens/new?scopes=gist&description=Kopilka%20Sync';

interface SyncSectionProps {
  syncConfig: SyncConfig;
  isOnline: boolean;
  isSyncing: boolean;
  syncError: string | null;
  onEnableWithToken: (token: string) => Promise<boolean>;
  onConnectWithCode: (codeOrUrl: string) => Promise<boolean>;
  onDisconnect: () => void;
  onSyncNow: () => Promise<boolean>;
  onOpenPairingQr: () => void;
}

export const SyncSection: React.FC<SyncSectionProps> = ({
  syncConfig,
  isOnline,
  isSyncing,
  syncError,
  onEnableWithToken,
  onConnectWithCode,
  onDisconnect,
  onSyncNow,
  onOpenPairingQr,
}) => {
  const [setupMode, setSetupMode] = useState<'first' | 'second'>('first');
  const [tokenInput, setTokenInput] = useState('');
  const [pairingInput, setPairingInput] = useState('');
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const isConnected = syncConfig.provider !== 'none';

  const handleEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onEnableWithToken(tokenInput);
    if (ok) {
      setTokenInput('');
      onOpenPairingQr();
    }
  };

  const handlePair = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onConnectWithCode(pairingInput);
    if (ok) setPairingInput('');
  };

  return (
    <div className="card stack-sm" style={{ gap: 12 }}>
      <div className="row-between">
        <div className="row">
          <Lock size={17} color="var(--accent)" />
          <span style={{ fontWeight: 700, fontSize: 15 }}>
            Автосинхронизация (iPhone ↔ Windows)
          </span>
        </div>
        <span className={`pill ${isOnline ? 'pill-success' : 'pill-warn'}`}>
          {isOnline ? 'В сети' : 'Оффлайн'}
        </span>
      </div>

      {isConnected ? (
        <div className="stack-sm" style={{ gap: 12 }}>
          <div
            className="row-between"
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-control)',
              background: 'var(--status-success-bg)',
              color: 'var(--status-success-fg)',
            }}
          >
            <div className="row">
              <CheckCircle2 size={16} />
              <span style={{ fontWeight: 600, fontSize: 13.5 }}>
                Автосинхронизация активна (E2E AES-256)
              </span>
            </div>
            {syncConfig.lastSyncedAt && (
              <span style={{ fontSize: 12 }}>
                {new Date(syncConfig.lastSyncedAt).toLocaleTimeString('ru-RU', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>

          <div className="muted">
            Все изменения сохраняются оффлайн и автоматически синхронизируются в зашифрованный
            секретный Gist при работе и возвращении в приложение.
          </div>

          {syncError && (
            <div
              className="pill pill-danger"
              style={{ borderRadius: 'var(--radius-control)', padding: '8px 12px' }}
            >
              {syncError}
            </div>
          )}

          <div className="row">
            <button type="button" className="btn btn-primary" onClick={onOpenPairingQr}>
              <QrCode size={15} /> QR-код для iPhone
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!isOnline || isSyncing}
              onClick={() => void onSyncNow()}
            >
              <RefreshCw size={15} />
              {isSyncing ? 'Синхронизация...' : 'Синхронизировать'}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setConfirmDisconnect(true)}
            >
              <Unlink size={15} /> Отключить
            </button>
          </div>
        </div>
      ) : (
        <div className="stack-sm" style={{ gap: 12 }}>
          <div className="muted">
            Настрой один раз за 30 секунд — дальше iPhone и Windows синхронизируются сами. Ключ
            шифрования генерируется автоматически.
          </div>

          <SegmentedControl
            value={setupMode}
            onChange={setSetupMode}
            options={[
              { value: 'first', label: 'Первое устройство' },
              { value: 'second', label: 'Второе устройство' },
            ]}
          />

          {setupMode === 'first' ? (
            <form onSubmit={handleEnable} className="stack-sm" style={{ gap: 10 }}>
              <div className="row">
                <a
                  href={GITHUB_TOKEN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                  style={{ textDecoration: 'none' }}
                >
                  <ExternalLink size={14} /> 1. Получить ключ GitHub (право gist)
                </a>
              </div>

              <div className="row" style={{ alignItems: 'stretch' }}>
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 200 }}
                  type="password"
                  placeholder="2. Вставь ключ сюда (ghp_... или github_pat_...)"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!isOnline || isSyncing}
                >
                  {isSyncing ? 'Подключение...' : 'Включить автосинхронизацию'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handlePair} className="stack-sm" style={{ gap: 10 }}>
              <div className="muted">
                Отсканируй QR-код с первого устройства камерой iPhone или вставь скопированную
                ссылку/код подключения:
              </div>
              <div className="row" style={{ alignItems: 'stretch' }}>
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 200 }}
                  type="text"
                  placeholder="Вставь ссылку #pair=... или код"
                  value={pairingInput}
                  onChange={(e) => setPairingInput(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!isOnline || isSyncing}
                >
                  {isSyncing ? 'Подключение...' : 'Подключить'}
                </button>
              </div>
            </form>
          )}

          {syncError && (
            <div
              className="pill pill-danger"
              style={{ borderRadius: 'var(--radius-control)', padding: '8px 12px' }}
            >
              {syncError}
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        open={confirmDisconnect}
        title="Отключить синхронизацию?"
        description="Локальные данные на этом устройстве сохранятся, но автообмен с зашифрованным GitHub Gist остановится, пока ты снова не подключишь устройство."
        confirmLabel="Отключить"
        danger
        onConfirm={onDisconnect}
        onClose={() => setConfirmDisconnect(false)}
      />
    </div>
  );
};
