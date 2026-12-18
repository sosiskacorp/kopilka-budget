import React, { useEffect, useState } from 'react';
import type { ComputedMonth } from '../../core/budgetEngine';
import { formatRub, parseOptionalNumber } from '../../core/numbers';
import { AdaptiveModal } from './AdaptiveModal';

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
    const parsed = parseOptionalNumber(trimmed);
    if (parsed === null) return;
    onSave(monthIndex, parsed);
    onClose();
  };

  return (
    <AdaptiveModal open={open} onClose={onClose} title="Факт остатка Инвесткопилки">
      <form onSubmit={handleSubmit} className="stack" style={{ gap: 14 }}>
        <p className="muted" style={{ margin: 0 }}>
          Внеси итоговый баланс Инвесткопилки из приложения банка. Все следующие месяцы
          автоматически пересчитаются от реальной суммы.
        </p>

        <label className="field">
          <span className="field-label">Месяц</span>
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

        <label className="field">
          <span className="field-label">Реальный баланс, ₽ (оставь пустым, чтобы очистить)</span>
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

        <div className="row" style={{ justifyContent: 'flex-end' }}>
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
