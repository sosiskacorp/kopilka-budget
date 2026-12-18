import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { AdaptiveModal } from './AdaptiveModal';

interface PairingQrModalProps {
  open: boolean;
  onClose: () => void;
  pairingUrl: string;
}

export const PairingQrModal: React.FC<PairingQrModalProps> = ({ open, onClose, pairingUrl }) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !pairingUrl) return;
    QRCode.toDataURL(pairingUrl, { width: 260, margin: 2 })
      .then(setDataUrl)
      .catch(() => setDataUrl(''));
  }, [open, pairingUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pairingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <AdaptiveModal open={open} onClose={onClose} title="Подключить второе устройство">
      <div className="stack" style={{ alignItems: 'center', gap: 14 }}>
        <p className="muted" style={{ margin: 0, textAlign: 'center' }}>
          Отсканируй QR-код камерой iPhone — настройки синхронизации и ключ шифрования передадутся
          локально через `#`-фрагмент ссылки без отправки на сервер.
        </p>
        {dataUrl && (
          <img
            src={dataUrl}
            alt="QR-код для подключения устройства"
            style={{ width: 220, height: 220, borderRadius: 12, background: '#fff', padding: 8 }}
          />
        )}
        <div className="row" style={{ width: '100%' }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flex: 1 }}
            onClick={handleCopy}
          >
            {copied ? 'Ссылка скопирована!' : 'Копировать ссылку'}
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Готово
          </button>
        </div>
      </div>
    </AdaptiveModal>
  );
};
