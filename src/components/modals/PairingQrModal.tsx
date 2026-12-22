import React, { useEffect, useState } from 'react';
import { AdaptiveModal } from './AdaptiveModal';

interface PairingQrModalProps {
  open: boolean;
  onClose: () => void;
  pairingUrl: string;
}

export const PairingQrModal: React.FC<PairingQrModalProps> = ({ open, onClose, pairingUrl }) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');

  useEffect(() => {
    if (!open || !pairingUrl) return;
    let cancelled = false;
    void import('qrcode')
      .then((QRCode) => QRCode.toDataURL(pairingUrl, { width: 260, margin: 2 }))
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, pairingUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pairingUrl);
      setCopyState('copied');
      setTimeout(() => setCopyState('idle'), 2000);
    } catch {
      setCopyState('error');
      setTimeout(() => setCopyState('idle'), 2500);
    }
  };

  return (
    <AdaptiveModal open={open} onClose={onClose} title="Подключить второе устройство">
      <div className="stack" style={{ alignItems: 'center', gap: 14 }}>
        <p className="muted" style={{ margin: 0, textAlign: 'center' }}>
          Отсканируй QR-код камерой iPhone — настройки синхронизации и ключ шифрования передадутся
          локально через `#`-фрагмент ссылки без отправки на сервер.
        </p>
        {dataUrl ? (
          <img
            src={dataUrl}
            alt="QR-код для подключения устройства"
            style={{ width: 220, height: 220, borderRadius: 12, background: '#fff', padding: 8 }}
          />
        ) : (
          <div
            className="muted"
            style={{
              width: 220,
              height: 220,
              borderRadius: 12,
              background: 'var(--bg-surface-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            Генерация QR-кода...
          </div>
        )}
        <div className="row" style={{ width: '100%' }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flex: 1 }}
            onClick={handleCopy}
          >
            {copyState === 'copied'
              ? 'Ссылка скопирована!'
              : copyState === 'error'
                ? 'Не удалось скопировать'
                : 'Копировать ссылку'}
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Готово
          </button>
        </div>
      </div>
    </AdaptiveModal>
  );
};
