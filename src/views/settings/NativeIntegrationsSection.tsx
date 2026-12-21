import React from 'react';
import { Calendar, Eye, EyeOff, Fingerprint, ShieldCheck, Smartphone } from 'lucide-react';

interface NativeIntegrationsSectionProps {
  biometricSupported: boolean;
  biometricEnabled: boolean;
  privacyMode: boolean;
  onToggleBiometric: () => void;
  onTogglePrivacy: () => void;
  onExportCalendarIcs: () => void;
  onCopyScriptableWidget: () => void;
}

export const NativeIntegrationsSection: React.FC<NativeIntegrationsSectionProps> = ({
  biometricSupported,
  biometricEnabled,
  privacyMode,
  onToggleBiometric,
  onTogglePrivacy,
  onExportCalendarIcs,
  onCopyScriptableWidget,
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

      <button type="button" className="btn btn-secondary" onClick={onExportCalendarIcs}>
        <Calendar size={15} /> Экспорт выплат и счетов (.ics)
      </button>

      <button type="button" className="btn btn-secondary" onClick={onCopyScriptableWidget}>
        <Smartphone size={15} /> Скопировать скрипт виджета iPhone
      </button>
    </div>

    <div className="muted" style={{ fontSize: 12.5, lineHeight: 1.5 }}>
      <strong>Встроенные возможности ОС:</strong> Jump Lists на Панели задач Windows 11 (правый клик
      по иконке) · бейдж неоплаченных счетов на иконке · открытие <code>.pdf</code> /{' '}
      <code>.xlsx</code> / <code>.json</code> напрямую · нативный Share Sheet на iPhone · горячие
      клавиши Windows: <code>Alt+E</code> (трата), <code>Alt+I</code> (доход), <code>Alt+H</code>{' '}
      (скрыть суммы).<br />
      <strong>Виджет iPhone:</strong> вставьте скопированный скрипт в бесплатное приложение{' '}
      <strong>Scriptable</strong> и добавьте виджет на экран «Домой» или экран блокировки (читает
      только агрегированную сводку <code>kopilka-widget.json</code> из вашего секретного Gist).
    </div>
  </div>
);
