import React, { useRef, useState } from 'react';
import {
  Cloud,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Laptop,
  Smartphone,
  Upload,
} from 'lucide-react';
import { ConfirmModal } from '../../components/modals/ConfirmModal';
import { formatRub } from '../../core/numbers';
import { buildQuickAddTemplateUrl } from '../../core/quickAddUrl';

interface BackupSectionProps {
  currentBalance: number;
  hasData?: boolean;
  onExportExcel: () => void;
  onImportExcelFile: (file: File) => void;
  onImportPdfClick: () => void;
  onExportJsonBackup: () => void;
  onImportJsonBackup: (file: File) => void;
  onLoadDemo: () => void;
  onResetAll: () => void;
  onCopyQuickAddUrl: (url: string) => void;
}

export const BackupSection: React.FC<BackupSectionProps> = ({
  currentBalance,
  hasData = false,
  onExportExcel,
  onImportExcelFile,
  onImportPdfClick,
  onExportJsonBackup,
  onImportJsonBackup,
  onLoadDemo,
  onResetAll,
  onCopyQuickAddUrl,
}) => {
  const excelInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const [confirmAction, setConfirmAction] = useState<'reset' | 'demo' | null>(null);

  return (
    <>
      <div className="card stack-sm" style={{ gap: 12 }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>
          Импорт выписки Т-Банка, Excel (.xlsx) и резервные копии
        </div>
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={onImportPdfClick}>
            <FileText size={15} /> Импорт выписки Т-Банка (PDF)
          </button>
          <button type="button" className="btn btn-secondary" onClick={onExportExcel}>
            <FileSpreadsheet size={15} /> Экспорт в Excel (.xlsx)
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => excelInputRef.current?.click()}
          >
            <Upload size={15} /> Импорт из Excel (.xlsx)
          </button>
          <button type="button" className="btn btn-secondary" onClick={onExportJsonBackup}>
            <Download size={15} /> Экспорт JSON-бэкапа
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => jsonInputRef.current?.click()}
          >
            <Cloud size={15} /> Слить JSON-бэкап
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => (hasData ? setConfirmAction('demo') : onLoadDemo())}
          >
            Загрузить демо-данные
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setConfirmAction('reset')}
          >
            Сбросить данные
          </button>
        </div>

        <input
          ref={excelInputRef}
          type="file"
          accept=".xlsx,.xls"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImportExcelFile(file);
            e.target.value = '';
          }}
        />
        <input
          ref={jsonInputRef}
          type="file"
          accept=".json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImportJsonBackup(file);
            e.target.value = '';
          }}
        />
      </div>

      <div className="grid-2">
        <div className="card stack-sm" style={{ gap: 6 }}>
          <div className="row" style={{ fontWeight: 700, fontSize: 14 }}>
            <Smartphone size={16} color="var(--accent)" /> Установка на iPhone (без Mac)
          </div>
          <div className="muted">
            1. Открой сайт в <strong>Safari</strong>.<br />
            2. Нажми «Поделиться» → <strong>«На экран „Домой“»</strong>.<br />
            3. Запускай с иконки — работает на весь экран, оффлайн и в стиле Apple HIG.
          </div>
          <div style={{ marginTop: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onCopyQuickAddUrl(buildQuickAddTemplateUrl(window.location.href, 'expense'))}
            >
              <Copy size={13} /> Скопировать URL для «Команд» iOS
            </button>
          </div>
        </div>
        <div className="card stack-sm" style={{ gap: 6 }}>
          <div className="row" style={{ fontWeight: 700, fontSize: 14 }}>
            <Laptop size={16} color="var(--accent)" /> Установка на Windows ПК
          </div>
          <div className="muted">
            1. Открой сайт в <strong>Microsoft Edge</strong> или Chrome.<br />
            2. Нажми иконку установки в адресной строке → <strong>«Установить приложение»</strong>.
            <br />
            3. Откроется отдельное окно в стиле Fluent 2 с оффлайн-базой. Текущий баланс:{' '}
            <span className="num">{formatRub(currentBalance, 2)}</span>.
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmAction === 'reset'}
        title="Сбросить все данные?"
        description="Все траты, поступления, переводы в копилку, регулярные платежи и план будут очищены к пустому шаблону. При включённой синхронизации очистка также отправится на другие устройства."
        confirmLabel="Сбросить всё"
        danger
        onConfirm={onResetAll}
        onClose={() => setConfirmAction(null)}
      />

      <ConfirmModal
        open={confirmAction === 'demo'}
        title="Заменить данные на демо?"
        description="Текущие локальные данные будут заменены демонстрационным набором. Если нужно сохранить текущие записи, сначала скачай JSON-бэкап."
        confirmLabel="Загрузить демо"
        danger
        onConfirm={onLoadDemo}
        onClose={() => setConfirmAction(null)}
      />
    </>
  );
};
