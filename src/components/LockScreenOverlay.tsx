import React, { useState } from 'react';
import { Fingerprint, Lock } from 'lucide-react';
import { verifyBiometricCredential } from '../core/biometricLock';

interface LockScreenOverlayProps {
  credentialId: string;
  platform: 'ios' | 'windows';
  onUnlock: () => void;
  onDisableFallback: () => void;
}

export const LockScreenOverlay: React.FC<LockScreenOverlayProps> = ({
  credentialId,
  platform,
  onUnlock,
  onDisableFallback,
}) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const label = platform === 'ios' ? 'Разблокировать Face ID / Touch ID' : 'Войти через Windows Hello';

  const handleUnlock = async () => {
    setBusy(true);
    setError(null);
    try {
      const ok = await verifyBiometricCredential(credentialId);
      if (ok) {
        onUnlock();
      } else {
        setError('Проверка отменена. Попробуйте ещё раз.');
      }
    } catch {
      setError('Не удалось подтвердить биометрию на этом устройстве.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Блокировка Копилки"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 500,
        background: 'var(--bg-canvas)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        gap: 18,
        textAlign: 'center',
      }}
    >
      <div
        style={{
          width: 68,
          height: 68,
          borderRadius: 20,
          background: 'var(--accent-soft)',
          color: 'var(--accent)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Lock size={30} />
      </div>

      <div>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Копилка защищена</h2>
        <div className="muted" style={{ marginTop: 6 }}>
          Подтвердите личность для доступа к бюджету и балансам
        </div>
      </div>

      {error && (
        <div style={{ fontSize: 13, color: 'var(--status-danger-fg)', maxWidth: 320 }}>{error}</div>
      )}

      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void handleUnlock()}>
        <Fingerprint size={18} />
        {busy ? 'Проверка...' : label}
      </button>

      <button
        type="button"
        className="btn btn-ghost btn-sm"
        style={{ marginTop: 12 }}
        onClick={onDisableFallback}
      >
        Сбросить биометрию на этом устройстве
      </button>
    </div>
  );
};
