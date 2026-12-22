import React from 'react';
import { Calendar, Eye, EyeOff, Fingerprint, Lock, ShieldCheck } from 'lucide-react';

interface NativeIntegrationsSectionProps {
  biometricSupported: boolean;
  biometricEnabled: boolean;
  privacyMode: boolean;
  onToggleBiometric: () => void;
  onTogglePrivacy: () => void;
  onLockNow: () => void;
  onExportCalendarIcs: () => void;
}

export const NativeIntegrationsSection: React.FC<NativeIntegrationsSectionProps> = ({
  biometricSupported,
  biometricEnabled,
  privacyMode,
  onToggleBiometric,
  onTogglePrivacy,
  onLockNow,
  onExportCalendarIcs,
}) => (
  <div className="card stack-sm" style={{ gap: 12 }}>
    <div className="row">
      <ShieldCheck size={18} color="var(--accent)" />
      <div style={{ fontWeight: 700, fontSize: 15 }}>
        Нативные интеграции (Windows 11 и Apple iOS)
      </div>
    </div>

    <div className="row">
      <button type="button" className="btn btn-secondary" onClick={onTogglePrivacy}>
        {privacyMode ? <Eye size={15} /> : <EyeOff size={15} />}
        {privacyMode ? 'Показать суммы' : 'Скрыть суммы'}
      </button>

      <button
        type="button"
        className="btn btn-secondary"
        disabled={!biometricSupported && !biometricEnabled}
        onClick={onToggleBiometric}
        title={
          biometricSupported
            ? 'Локальная защита через WebAuthn'
            : 'Платформенная биометрия недоступна в этом браузере'
        }
      >
        <Fingerprint size={15} />
        {biometricEnabled
          ? 'Отключить Face ID / Windows Hello'
          : biometricSupported
            ? 'Включить Face ID / Windows Hello'
            : 'Биометрия недоступна'}
      </button>

      {biometricEnabled && (
        <button type="button" className="btn btn-secondary" onClick={onLockNow}>
          <Lock size={15} /> Заблокировать сейчас
        </button>
      )}

      <button type="button" className="btn btn-secondary" onClick={onExportCalendarIcs}>
        <Calendar size={15} /> Экспорт выплат и счетов (.ics)
      </button>
    </div>

    <div className="muted" style={{ fontSize: 12.5, lineHeight: 1.5 }}>
      Всё работает «из коробки» без сторонних приложений: Jump Lists на Панели задач Windows 11
      (правый клик по иконке) · бейдж неоплаченных счетов на иконке · открытие <code>.pdf</code> /{' '}
      <code>.xlsx</code> / <code>.json</code> напрямую · нативный Share Sheet и «Команды» iOS на
      iPhone · горячие клавиши Windows: <code>Alt+E</code> (трата), <code>Alt+I</code> (доход),{' '}
      <code>Alt+H</code> (скрыть суммы).
    </div>
  </div>
);
