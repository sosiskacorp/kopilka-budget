import React, { useEffect, useState } from 'react';
import { MONTH_NAMES_RU, WEEK_LABELS_RU, resolveDefaultWeekIndex } from '../../core/budgetEngine';
import { parseOptionalNumber } from '../../core/numbers';
import type { ExpenseCategory, WeekIndex } from '../../core/types';
import { SegmentedControl } from '../ui';
import { AdaptiveModal } from './AdaptiveModal';

interface AddExpenseModalProps {
  open: boolean;
  onClose: () => void;
  activeYear: number;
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
  activeYear,
  defaultMonthIndex,
  defaultWeekIndex,
  onAdd,
}) => {
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('needs');
  const [monthIndex, setMonthIndex] = useState(defaultMonthIndex);
  const [weekIndex, setWeekIndex] = useState<WeekIndex>(
    defaultWeekIndex ?? resolveDefaultWeekIndex(activeYear, defaultMonthIndex),
  );
  const [title, setTitle] = useState('');

  useEffect(() => {
    if (open) {
      setMonthIndex(defaultMonthIndex);
      setWeekIndex(defaultWeekIndex ?? resolveDefaultWeekIndex(activeYear, defaultMonthIndex));
      setAmount('');
      setTitle('');
    }
  }, [open, activeYear, defaultMonthIndex, defaultWeekIndex]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseOptionalNumber(amount);
    if (num === null || num <= 0) return;
    onAdd({
      monthIndex,
      weekIndex,
      category,
      amount: num,
      title: title.trim() || (category === 'needs' ? 'Нужды' : 'Желания'),
    });
    onClose();
  };

  return (
    <AdaptiveModal open={open} onClose={onClose} title="Записать трату">
      <form onSubmit={handleSubmit} className="stack" style={{ gap: 14 }}>
        <SegmentedControl
          value={category}
          onChange={setCategory}
          fullWidth
          options={[
            { value: 'needs', label: 'Нужды (50%)' },
            { value: 'wants', label: 'Желания (30%)' },
          ]}
        />

        <label className="field">
          <span className="field-label">Сумма, ₽</span>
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

        <label className="field">
          <span className="field-label">Комментарий (необязательно)</span>
          <input
            className="input"
            type="text"
            placeholder={
              category === 'needs' ? 'Продукты, транспорт, связь...' : 'Кофе, кино, покупки...'
            }
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <div className="grid-2" style={{ gap: 10 }}>
          <label className="field">
            <span className="field-label">Месяц</span>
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

          <label className="field">
            <span className="field-label">Неделя</span>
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

        <div className="row" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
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
