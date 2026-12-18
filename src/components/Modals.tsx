import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import QRCode from 'qrcode';
import {
  MONTH_NAMES_RU,
  WEEK_LABELS_RU,
  formatRub,
  getCurrentWeekIndex,
} from '../core/budgetEngine';
import type { ComputedMonth } from '../core/budgetEngine';
import type { ExpenseCategory, WeekIndex } from '../core/types';

interface AdaptiveModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export const AdaptiveModal: React.FC<AdaptiveModalProps> = ({
  open,
  onClose,
  title,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="modal-panel">
        <div className="sheet-grabber" />
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14,
            gap: 8,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{title}</h3>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Закрыть"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

interface AddExpenseModalProps {
  open: boolean;
  onClose: () => void;
  defaultMonthIndex: number;
  defaultWeekIndex?: WeekIndex;
  onAdd: (payload: {
    monthIndex: number;
    weekIndex: WeekIndex;
    category: ExpenseCategory;
    amount: number;
    title: string;
  }) => void;
}

export const AddExpenseModal: React.FC<AddExpenseModalProps> = ({
  open,
  onClose,
  defaultMonthIndex,
  defaultWeekIndex,
  onAdd,
}) => {
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('needs');
  const [monthIndex, setMonthIndex] = useState(defaultMonthIndex);
  const [weekIndex, setWeekIndex] = useState<WeekIndex>(
    defaultWeekIndex ?? getCurrentWeekIndex(new Date().getDate()),
  );
  const [title, setTitle] = useState('');

  useEffect(() => {
    if (open) {
      setMonthIndex(defaultMonthIndex);
      setWeekIndex(defaultWeekIndex ?? getCurrentWeekIndex(new Date().getDate()));
      setAmount('');
      setTitle('');
    }
  }, [open, defaultMonthIndex, defaultWeekIndex]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount.replace(',', '.').replace(/\s+/g, ''));
    if (!Number.isFinite(num) || num <= 0) return;
    onAdd({
      monthIndex,
      weekIndex,
      category,
      amount: Math.round(num * 100) / 100,
      title: title.trim() || (category === 'needs' ? 'Нужды' : 'Желания'),
    });
    onClose();
  };

  return (
    <AdaptiveModal open={open} onClose={onClose} title="Записать трату">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="segmented" style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
          <button
            type="button"
            className={category === 'needs' ? 'active' : ''}
            onClick={() => setCategory('needs')}
          >
            Нужды (50%)
          </button>
          <button
            type="button"
            className={category === 'wants' ? 'active' : ''}
            onClick={() => setCategory('wants')}
          >
            Желания (30%)
          </button>
        </div>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>
            Сумма, ₽
          </span>
          <input
            className="input num"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="1"
            placeholder="Например, 1500"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
            required
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>
            Комментарий (необязательно)
          </span>
          <input
            className="input"
            type="text"
            placeholder={category === 'needs' ? 'Продукты, транспорт, связь...' : 'Кофе, кино, покупки...'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <div className="grid-2" style={{ gap: 10 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>
              Месяц
            </span>
            <select
              className="input"
              value={monthIndex}
              onChange={(e) => setMonthIndex(Number(e.target.value))}
            >
              {MONTH_NAMES_RU.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>
              Неделя
            </span>
            <select
              className="input"
              value={weekIndex}
              onChange={(e) => setWeekIndex(Number(e.target.value) as WeekIndex)}
            >
              {WEEK_LABELS_RU.map((w, idx) => (
                <option key={w} value={idx}>
                  {w}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Отмена
          </button>
          <button type="submit" className="btn btn-primary">
            Сохранить трату
          </button>
        </div>
      </form>
    </AdaptiveModal>
  );
};

interface ActualBalanceModalProps {
  open: boolean;
  onClose: () => void;
  months: ComputedMonth[];
  defaultMonthIndex: number;
  onSave: (monthIndex: number, actualBalance: number | null) => void;
}

export const ActualBalanceModal: React.FC<ActualBalanceModalProps> = ({
  open,
  onClose,
  months,
  defaultMonthIndex,
  onSave,
}) => {
  const [monthIndex, setMonthIndex] = useState(defaultMonthIndex);
  const [value, setValue] = useState('');

  useEffect(() => {
    if (open) {
      setMonthIndex(defaultMonthIndex);
      const current = months[defaultMonthIndex]?.actualBalance;
      setValue(current !== null && current !== undefined ? String(current) : '');
    }
  }, [open, defaultMonthIndex, months]);

  const selectedMonth = months[monthIndex];

  const handleMonthChange = (idx: number) => {
    setMonthIndex(idx);
    const cur = months[idx]?.actualBalance;
    setValue(cur !== null && cur !== undefined ? String(cur) : '');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      onSave(monthIndex, null);
      onClose();
      return;
    }
    const parsed = Number(trimmed.replace(',', '.').replace(/\s+/g, ''));
    if (!Number.isFinite(parsed) || parsed < 0) return;
    onSave(monthIndex, Math.round(parsed * 100) / 100);
    onClose();
  };

  return (
    <AdaptiveModal open={open} onClose={onClose} title="Факт остатка Инвесткопилки">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
          Внеси итоговый баланс Инвесткопилки из приложения банка. Все следующие месяцы
          автоматически пересчитаются от реальной суммы.
        </p>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>
            Месяц
          </span>
          <select
            className="input"
            value={monthIndex}
            onChange={(e) => handleMonthChange(Number(e.target.value))}
          >
            {months.map((m) => (
              <option key={m.monthIndex} value={m.monthIndex}>
                {m.label} (прогноз: {formatRub(m.forecastBalance, 2)})
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>
            Реальный баланс, ₽ (оставь пустым, чтобы очистить)
          </span>
          <input
            className="input num"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            placeholder={selectedMonth ? String(selectedMonth.forecastBalance) : '0'}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoFocus
          />
        </label>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Отмена
          </button>
          <button type="submit" className="btn btn-primary">
            Сохранить баланс
          </button>
        </div>
      </form>
    </AdaptiveModal>
  );
};

interface EditMonthModalProps {
  open: boolean;
  onClose: () => void;
  month: ComputedMonth | null;
  onSave: (
    monthIndex: number,
    patch: {
      advance: number;
      salary: number;
      extra: number;
      actualBalance: number | null;
      note: string;
    },
  ) => void;
}

export const EditMonthModal: React.FC<EditMonthModalProps> = ({
  open,
  onClose,
  month,
  onSave,
}) => {
  const [advance, setAdvance] = useState('0');
  const [salary, setSalary] = useState('0');
  const [extra, setExtra] = useState('0');
  const [actual, setActual] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open && month) {
      setAdvance(String(month.advance));
      setSalary(String(month.salary));
      setExtra(String(month.extra));
      setActual(month.actualBalance !== null ? String(month.actualBalance) : '');
      setNote(month.note);
    }
  }, [open, month]);

  if (!month) return null;

  const parseNum = (s: string) => {
    const n = Number(s.replace(',', '.').replace(/\s+/g, ''));
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedActual = actual.trim();
    const actualVal = trimmedActual ? parseNum(trimmedActual) : null;
    onSave(month.monthIndex, {
      advance: parseNum(advance),
      salary: parseNum(salary),
      extra: parseNum(extra),
      actualBalance: actualVal,
      note: note.trim(),
    });
    onClose();
  };

  return (
    <AdaptiveModal open={open} onClose={onClose} title={month.label}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="grid-2" style={{ gap: 10 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Аванс, ₽</span>
            <input
              className="input num"
              type="number"
              inputMode="decimal"
              value={advance}
              onChange={(e) => setAdvance(e.target.value)}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Зарплата, ₽</span>
            <input
              className="input num"
              type="number"
              inputMode="decimal"
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
            />
          </label>
        </div>

        <div className="grid-2" style={{ gap: 10 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Доп. доход / премия, ₽</span>
            <input
              className="input num"
              type="number"
              inputMode="decimal"
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Факт копилки, ₽</span>
            <input
              className="input num"
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder="Ожидает ввод"
              value={actual}
              onChange={(e) => setActual(e.target.value)}
            />
          </label>
        </div>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Заметка / крупные траты</span>
          <input
            className="input"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Например, отпуск или подарок"
          />
        </label>

        <div
          style={{
            padding: '10px 12px',
            borderRadius: 'var(--radius-control)',
            background: 'var(--bg-subtle)',
            fontSize: 13,
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ color: 'var(--text-secondary)' }}>Прогноз на конец месяца:</span>
          <strong className="num">{formatRub(month.forecastBalance, 2)}</strong>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Отмена
          </button>
          <button type="submit" className="btn btn-primary">
            Сохранить
          </button>
        </div>
      </form>
    </AdaptiveModal>
  );
};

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
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', textAlign: 'center' }}>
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
        <div style={{ display: 'flex', gap: 10, width: '100%' }}>
          <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={handleCopy}>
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
