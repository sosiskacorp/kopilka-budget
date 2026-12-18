import React, { useEffect, useState } from 'react';
import type { ComputedMonth } from '../../core/budgetEngine';
import { formatRub, parseOptionalNumber } from '../../core/numbers';
import { AdaptiveModal } from './AdaptiveModal';

interface ActualBalanceModalProps {
  open: boolean;
  onClose: () => void;
  year: number;
  startingBalance: number;
  months: ComputedMonth[];
  defaultMonthIndex: number;
  onSave: (monthIndex: number, actualBalance: number | null) => void;
}

export const ActualBalanceModal: React.FC<ActualBalanceModalProps> = ({
  open,
  onClose,
  year,
  startingBalance,
  months,
  defaultMonthIndex,
  onSave,
}) => {
  const [monthIndex, setMonthIndex] = useState(defaultMonthIndex);
  const [value, setValue] = useState('');

  useEffect(() => {
    if (open) {
      setMonthIndex(defaultMonthIndex);
      if (defaultMonthIndex === -1) {
        setValue(String(startingBalance));
      } else {
        const current = months[defaultMonthIndex]?.actualBalance;
        setValue(current !== null && current !== undefined ? String(current) : '');
      }
    }
  }, [open, defaultMonthIndex, months, startingBalance]);

  const selectedMonth = monthIndex >= 0 ? months[monthIndex] : null;

  const handleMonthChange = (idx: number) => {
    setMonthIndex(idx);
    if (idx === -1) {
      setValue(String(startingBalance));
      return;
    }
    const cur = months[idx]?.actualBalance;
    setValue(cur !== null && cur !== undefined ? String(cur) : '');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      if (monthIndex === -1) {
        onSave(-1, 0);
      } else {
        onSave(monthIndex, null);
      }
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
          <span className="field-label">Период</span>
          <select
            className="input"
            value={monthIndex}
            onChange={(e) => handleMonthChange(Number(e.target.value))}
          >
            <option value={-1}>
              Декабрь {year - 1} (стартовый остаток: {formatRub(startingBalance, 2)})
            </option>
            {months.map((m) => (
              <option key={m.monthIndex} value={m.monthIndex}>
                {m.label} (прогноз: {formatRub(m.forecastBalance, 2)})
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="field-label">
            {monthIndex === -1
              ? `Стартовый баланс на конец ${year - 1} г., ₽`
              : 'Реальный баланс, ₽ (оставь пустым, чтобы очистить)'}
          </span>
          <input
            className="input num"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            placeholder={
              monthIndex === -1
                ? String(startingBalance)
                : selectedMonth
                  ? String(selectedMonth.forecastBalance)
                  : '0'
            }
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
