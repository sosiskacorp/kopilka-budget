import React, { useEffect, useState } from 'react';
import {
  MONTH_NAMES_RU,
  formatDateIso,
  getDaysInMonth,
  getMonthWeekRanges,
  parseDateIso,
  resolveDefaultWeekIndex,
} from '../../core/calendar';
import { parseOptionalNumber } from '../../core/numbers';
import type { ExpenseCategory, IncomeKind, WeekIndex } from '../../core/types';
import { SegmentedControl } from '../ui';
import { AdaptiveModal } from './AdaptiveModal';

export type TransactionMode = 'expense' | 'income';

const INCOME_KIND_OPTIONS: { value: IncomeKind; label: string; defaultTitle: string; defaultBudget: boolean }[] = [
  { value: 'transfer', label: 'Перевод от кого-то', defaultTitle: 'Перевод на карту', defaultBudget: true },
  { value: 'cash_deposit', label: 'Пополнение наличными (банкомат)', defaultTitle: 'Наличные через банкомат', defaultBudget: false },
  { value: 'advance', label: 'Аванс (30-е число)', defaultTitle: 'Аванс', defaultBudget: false },
  { value: 'salary', label: 'Зарплата (15-е число)', defaultTitle: 'Зарплата', defaultBudget: false },
  { value: 'other', label: 'Премия / возврат / прочее', defaultTitle: 'Доп. поступление', defaultBudget: true },
];

interface AddTransactionModalProps {
  open: boolean;
  onClose: () => void;
  initialMode: TransactionMode;
  activeYear: number;
  defaultMonthIndex: number;
  defaultWeekIndex?: WeekIndex;
  onAddExpense: (payload: {
    year: number;
    monthIndex: number;
    weekIndex: WeekIndex;
    category: ExpenseCategory;
    amount: number;
    title: string;
    date: string;
  }) => void;
  onAddIncome: (payload: {
    year: number;
    monthIndex: number;
    weekIndex: WeekIndex;
    kind: IncomeKind;
    amount: number;
    title: string;
    date: string;
    includeInBudget: boolean;
  }) => void;
}

export const AddTransactionModal: React.FC<AddTransactionModalProps> = ({
  open,
  onClose,
  initialMode,
  activeYear,
  defaultMonthIndex,
  defaultWeekIndex,
  onAddExpense,
  onAddIncome,
}) => {
  const [mode, setMode] = useState<TransactionMode>(initialMode);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('needs');
  const [incomeKind, setIncomeKind] = useState<IncomeKind>('transfer');
  const [includeInBudget, setIncludeInBudget] = useState(true);
  const [monthIndex, setMonthIndex] = useState(defaultMonthIndex);
  const [weekIndex, setWeekIndex] = useState<WeekIndex>(
    defaultWeekIndex ?? resolveDefaultWeekIndex(activeYear, defaultMonthIndex),
  );
  const [dateStr, setDateStr] = useState('');
  const [title, setTitle] = useState('');

  useEffect(() => {
    if (!open) return;
    const now = new Date();
    const wk = defaultWeekIndex ?? resolveDefaultWeekIndex(activeYear, defaultMonthIndex, now);
    const isSameCal =
      now.getFullYear() === activeYear && now.getMonth() === defaultMonthIndex;
    const day = isSameCal
      ? now.getDate()
      : Math.min(wk * 7 + 1, getDaysInMonth(activeYear, defaultMonthIndex));

    setMode(initialMode);
    setMonthIndex(defaultMonthIndex);
    setWeekIndex(wk);
    setDateStr(formatDateIso(activeYear, defaultMonthIndex, day));
    setAmount('');
    setTitle('');
    setIncomeKind('transfer');
    setIncludeInBudget(true);
  }, [open, initialMode, activeYear, defaultMonthIndex, defaultWeekIndex]);

  const weekRanges = getMonthWeekRanges(activeYear, monthIndex);

  const handleDateChange = (iso: string) => {
    setDateStr(iso);
    const parsed = parseDateIso(iso);
    if (parsed && parsed.year === activeYear) {
      setMonthIndex(parsed.monthIndex);
      setWeekIndex(parsed.weekIndex);
    }
  };

  const handleMonthOrWeekChange = (nextMonth: number, nextWeek: WeekIndex) => {
    setMonthIndex(nextMonth);
    setWeekIndex(nextWeek);
    const range = getMonthWeekRanges(activeYear, nextMonth)[nextWeek];
    setDateStr(formatDateIso(activeYear, nextMonth, range.startDay));
  };

  const handleKindChange = (kind: IncomeKind) => {
    setIncomeKind(kind);
    const meta = INCOME_KIND_OPTIONS.find((k) => k.value === kind);
    if (meta) setIncludeInBudget(meta.defaultBudget);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseOptionalNumber(amount);
    if (num === null || num <= 0) return;

    const parsedDate = parseDateIso(dateStr);
    const txYear = parsedDate?.year ?? activeYear;

    if (mode === 'expense') {
      onAddExpense({
        year: txYear,
        monthIndex,
        weekIndex,
        category,
        amount: num,
        title: title.trim() || (category === 'needs' ? 'Нужды' : 'Желания'),
        date: dateStr || formatDateIso(activeYear, monthIndex, 1),
      });
    } else {
      const meta = INCOME_KIND_OPTIONS.find((k) => k.value === incomeKind);
      const isPlannedSalary = incomeKind === 'advance' || incomeKind === 'salary';
      onAddIncome({
        year: txYear,
        monthIndex,
        weekIndex,
        kind: incomeKind,
        amount: num,
        title: title.trim() || meta?.defaultTitle || 'Поступление',
        date: dateStr || formatDateIso(activeYear, monthIndex, 1),
        includeInBudget: isPlannedSalary ? false : includeInBudget,
      });
    }
    onClose();
  };

  const isPlannedSalary = incomeKind === 'advance' || incomeKind === 'salary';

  return (
    <AdaptiveModal
      open={open}
      onClose={onClose}
      title={mode === 'expense' ? 'Записать трату' : 'Записать доход'}
    >
      <form onSubmit={handleSubmit} className="stack" style={{ gap: 14 }}>
        <SegmentedControl<TransactionMode>
          value={mode}
          onChange={setMode}
          fullWidth
          options={[
            { value: 'expense', label: 'Расход (−)' },
            { value: 'income', label: 'Доход (+)' },
          ]}
        />

        {mode === 'expense' ? (
          <SegmentedControl
            value={category}
            onChange={setCategory}
            fullWidth
            options={[
              { value: 'needs', label: 'Нужды (50%)' },
              { value: 'wants', label: 'Желания (30%)' },
            ]}
          />
        ) : (
          <label className="field">
            <span className="field-label">Источник поступления</span>
            <select
              className="input"
              value={incomeKind}
              onChange={(e) => handleKindChange(e.target.value as IncomeKind)}
            >
              {INCOME_KIND_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        )}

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
              mode === 'expense'
                ? category === 'needs'
                  ? 'Продукты, транспорт, связь...'
                  : 'Кофе, кино, покупки...'
                : 'От кого перевод / источник...'
            }
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <div className="grid-3" style={{ gap: 8 }}>
          <label className="field">
            <span className="field-label">Дата</span>
            <input
              className="input"
              type="date"
              value={dateStr}
              onChange={(e) => handleDateChange(e.target.value)}
            />
          </label>

          <label className="field">
            <span className="field-label">Месяц</span>
            <select
              className="input"
              value={monthIndex}
              onChange={(e) => handleMonthOrWeekChange(Number(e.target.value), weekIndex)}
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
              onChange={(e) =>
                handleMonthOrWeekChange(monthIndex, Number(e.target.value) as WeekIndex)
              }
            >
              {weekRanges.map((w) => (
                <option key={w.weekIndex} value={w.weekIndex}>
                  {w.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {mode === 'income' && (
          <div
            style={{
              padding: '9px 11px',
              borderRadius: 'var(--radius-control)',
              background: 'var(--bg-subtle)',
              fontSize: 12.5,
            }}
          >
            {isPlannedSalary ? (
              <span className="muted">
                Баланс карты увеличится на эту сумму. Плановая зарплата/аванс в годовом плане не
                задваивается.
              </span>
            ) : (
              <label className="row" style={{ gap: 8 }}>
                <input
                  type="checkbox"
                  checked={includeInBudget}
                  onChange={(e) => setIncludeInBudget(e.target.checked)}
                />
                <span>
                  Учитывать в лимитах 50/30/20 месяца (сними галочку для внесения своей налички с
                  банкомата)
                </span>
              </label>
            )}
          </div>
        )}

        <div className="row" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Отмена
          </button>
          <button type="submit" className="btn btn-primary">
            {mode === 'expense' ? 'Сохранить трату' : 'Сохранить доход'}
          </button>
        </div>
      </form>
    </AdaptiveModal>
  );
};
