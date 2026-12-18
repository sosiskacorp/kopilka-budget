import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  MONTH_GENITIVE_RU,
  MONTH_NAMES_RU,
  formatDateIso,
  getDaysInMonth,
  getMonthPaydays,
  getMonthWeekRanges,
  parseDateIso,
  resolveDefaultPayrollMonth,
  resolveDefaultWeekIndex,
} from '../../core/calendar';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  getExpenseCategoryMeta,
  getIncomeCategoryMeta,
  suggestExpenseClassification,
  suggestIncomeKind,
} from '../../core/categories';
import { parseOptionalNumber } from '../../core/numbers';
import type {
  ExpenseCategory,
  ExpenseSubcategory,
  IncomeKind,
  SavingsDirection,
  WeekIndex,
} from '../../core/types';
import { SegmentedControl } from '../ui';
import { AdaptiveModal } from './AdaptiveModal';

export type TransactionMode = 'expense' | 'income' | 'savings';

interface AddTransactionModalProps {
  open: boolean;
  onClose: () => void;
  initialMode: TransactionMode;
  activeYear: number;
  defaultMonthIndex: number;
  defaultWeekIndex?: WeekIndex;
  defaultAmount?: number;
  onAddExpense: (payload: {
    year: number;
    monthIndex: number;
    weekIndex: WeekIndex;
    category: ExpenseCategory;
    subcategory?: ExpenseSubcategory;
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
    forYear?: number;
    forMonthIndex?: number;
    includeInBudget: boolean;
  }) => void;
  onAddSavingsTransfer: (payload: {
    year: number;
    monthIndex: number;
    weekIndex: WeekIndex;
    direction: SavingsDirection;
    amount: number;
    title: string;
    date: string;
  }) => void;
}

export const AddTransactionModal: React.FC<AddTransactionModalProps> = ({
  open,
  onClose,
  initialMode,
  activeYear,
  defaultMonthIndex,
  defaultWeekIndex,
  defaultAmount,
  onAddExpense,
  onAddIncome,
  onAddSavingsTransfer,
}) => {
  const [mode, setMode] = useState<TransactionMode>(initialMode);
  const [amount, setAmount] = useState('');
  const [savingsDirection, setSavingsDirection] = useState<SavingsDirection>('to_kopilka');
  const [category, setCategory] = useState<ExpenseCategory>('needs');
  const [subcategory, setSubcategory] = useState<ExpenseSubcategory>('groceries');
  const [manualExpenseLock, setManualExpenseLock] = useState(false);

  const [incomeKind, setIncomeKind] = useState<IncomeKind>('transfer');
  const [manualIncomeLock, setManualIncomeLock] = useState(false);
  const [includeInBudget, setIncludeInBudget] = useState(true);
  const [forYear, setForYear] = useState(activeYear);
  const [forMonthIndex, setForMonthIndex] = useState(defaultMonthIndex);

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
    const isSameCal = now.getFullYear() === activeYear && now.getMonth() === defaultMonthIndex;
    const day = isSameCal
      ? now.getDate()
      : Math.min(wk * 7 + 1, getDaysInMonth(activeYear, defaultMonthIndex));
    const iso = formatDateIso(activeYear, defaultMonthIndex, day);
    const payroll = resolveDefaultPayrollMonth('advance', iso);

    setMode(initialMode);
    setMonthIndex(defaultMonthIndex);
    setWeekIndex(wk);
    setDateStr(iso);
    setAmount(defaultAmount && defaultAmount > 0 ? String(Math.round(defaultAmount)) : '');
    setTitle('');
    setCategory('needs');
    setSubcategory('groceries');
    setManualExpenseLock(false);
    setIncomeKind('transfer');
    setManualIncomeLock(false);
    setIncludeInBudget(true);
    setForYear(payroll.forYear);
    setForMonthIndex(payroll.forMonthIndex);
    setSavingsDirection('to_kopilka');
  }, [open, initialMode, activeYear, defaultMonthIndex, defaultWeekIndex, defaultAmount]);

  const weekRanges = getMonthWeekRanges(activeYear, monthIndex);
  const expenseSuggestion = mode === 'expense' ? suggestExpenseClassification(title) : null;
  const incomeSuggestion = mode === 'income' ? suggestIncomeKind(title) : null;

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (mode === 'expense' && !manualExpenseLock) {
      const sug = suggestExpenseClassification(val);
      if (sug) {
        setSubcategory(sug.subcategory);
        setCategory(sug.category);
      }
    } else if (mode === 'income' && !manualIncomeLock) {
      const sugKind = suggestIncomeKind(val);
      if (sugKind) {
        applyIncomeKind(sugKind, false);
      }
    }
  };

  const applyIncomeKind = (kind: IncomeKind, markManual: boolean) => {
    if (markManual) setManualIncomeLock(true);
    setIncomeKind(kind);
    const meta = getIncomeCategoryMeta(kind);
    setIncludeInBudget(meta.defaultIncludeInBudget);
    if (kind === 'advance' || kind === 'salary') {
      const payroll = resolveDefaultPayrollMonth(kind, dateStr);
      setForYear(payroll.forYear);
      setForMonthIndex(payroll.forMonthIndex);
    }
  };

  const handleSubcategoryChange = (sub: ExpenseSubcategory, markManual = true) => {
    if (markManual) setManualExpenseLock(true);
    setSubcategory(sub);
    const meta = getExpenseCategoryMeta(sub);
    if (meta) setCategory(meta.defaultCategory);
  };

  const handleDateChange = (iso: string) => {
    setDateStr(iso);
    const parsed = parseDateIso(iso);
    if (parsed && parsed.year === activeYear) {
      setMonthIndex(parsed.monthIndex);
      setWeekIndex(parsed.weekIndex);
    }
    if (incomeKind === 'advance' || incomeKind === 'salary') {
      const payroll = resolveDefaultPayrollMonth(incomeKind, iso);
      setForYear(payroll.forYear);
      setForMonthIndex(payroll.forMonthIndex);
    }
  };

  const handleMonthOrWeekChange = (nextMonth: number, nextWeek: WeekIndex) => {
    setMonthIndex(nextMonth);
    setWeekIndex(nextWeek);
    const range = getMonthWeekRanges(activeYear, nextMonth)[nextWeek];
    setDateStr(formatDateIso(activeYear, nextMonth, range.startDay));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseOptionalNumber(amount);
    if (num === null || num <= 0) return;

    const parsedDate = parseDateIso(dateStr);
    const txYear = parsedDate?.year ?? activeYear;

    if (mode === 'expense') {
      const meta = getExpenseCategoryMeta(subcategory);
      onAddExpense({
        year: txYear,
        monthIndex,
        weekIndex,
        category,
        subcategory,
        amount: num,
        title: title.trim() || meta?.label || (category === 'needs' ? 'Нужды' : 'Желания'),
        date: dateStr || formatDateIso(activeYear, monthIndex, 1),
      });
    } else if (mode === 'income') {
      const meta = getIncomeCategoryMeta(incomeKind);
      const isPayroll = Boolean(meta.isPayroll);
      const monthLabel = `${MONTH_GENITIVE_RU[forMonthIndex]} ${forYear}`;
      onAddIncome({
        year: txYear,
        monthIndex,
        weekIndex,
        kind: incomeKind,
        amount: num,
        title:
          title.trim() || (isPayroll ? `${meta.shortLabel} за ${monthLabel}` : meta.defaultTitle),
        date: dateStr || formatDateIso(activeYear, monthIndex, 1),
        forYear: isPayroll ? forYear : undefined,
        forMonthIndex: isPayroll ? forMonthIndex : undefined,
        includeInBudget: isPayroll ? false : includeInBudget,
      });
    } else {
      onAddSavingsTransfer({
        year: txYear,
        monthIndex,
        weekIndex,
        direction: savingsDirection,
        amount: num,
        title:
          title.trim() ||
          (savingsDirection === 'to_kopilka'
            ? 'Перевод в Инвесткопилку'
            : 'Вывод из Инвесткопилки'),
        date: dateStr || formatDateIso(activeYear, monthIndex, 1),
      });
    }
    onClose();
  };

  const incomeMeta = getIncomeCategoryMeta(incomeKind);
  const isPayroll = Boolean(incomeMeta.isPayroll);
  const payrollPaydays = isPayroll ? getMonthPaydays(forYear, forMonthIndex) : null;
  const targetBudgetMonth = (forMonthIndex + 1) % 12;
  const targetBudgetYear = forMonthIndex === 11 ? forYear + 1 : forYear;

  const showManualSuggestionBtn =
    mode === 'expense' &&
    manualExpenseLock &&
    expenseSuggestion &&
    (expenseSuggestion.subcategory !== subcategory || expenseSuggestion.category !== category);

  return (
    <AdaptiveModal
      open={open}
      onClose={onClose}
      title={
        mode === 'expense'
          ? 'Записать трату'
          : mode === 'income'
            ? 'Записать доход'
            : 'Перевод в Инвесткопилку'
      }
    >
      <form onSubmit={handleSubmit} className="stack" style={{ gap: 13 }}>
        <SegmentedControl<TransactionMode>
          value={mode}
          onChange={setMode}
          fullWidth
          options={[
            { value: 'expense', label: 'Расход (−)' },
            { value: 'income', label: 'Доход (+)' },
            { value: 'savings', label: 'Копилка' },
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
          <span className="field-label">Комментарий (подскажет категорию сам)</span>
          <input
            className="input"
            type="text"
            placeholder={
              mode === 'expense'
                ? 'Пятёрочка, кофе, метро, аптека, вайлдберриз...'
                : mode === 'income'
                  ? 'Перевод от друга, банкомат, кэшбэк, аванс...'
                  : 'Отложил с аванса / пополнение Инвесткопилки...'
            }
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
          />
        </label>

        {mode === 'expense' ? (
          <>
            {expenseSuggestion && !manualExpenseLock && (
              <div className="pill pill-accent" style={{ alignSelf: 'flex-start' }}>
                <Sparkles size={12} />
                Авто: {expenseSuggestion.emoji} {expenseSuggestion.label} →{' '}
                {expenseSuggestion.category === 'needs' ? 'Нужды (50%)' : 'Желания (30%)'}
              </div>
            )}

            {showManualSuggestionBtn && expenseSuggestion && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ alignSelf: 'flex-start' }}
                onClick={() => {
                  setSubcategory(expenseSuggestion.subcategory);
                  setCategory(expenseSuggestion.category);
                  setManualExpenseLock(false);
                }}
              >
                <Sparkles size={13} /> Предложить: {expenseSuggestion.emoji}{' '}
                {expenseSuggestion.label} →{' '}
                {expenseSuggestion.category === 'needs' ? 'Нужды' : 'Желания'}
              </button>
            )}

            <label className="field">
              <span className="field-label">Категория расхода</span>
              <select
                aria-label="Категория расхода"
                className="input"
                value={subcategory}
                onChange={(e) => handleSubcategoryChange(e.target.value as ExpenseSubcategory)}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {c.label} ({c.defaultCategory === 'needs' ? 'Нужды' : 'Желания'})
                  </option>
                ))}
              </select>
            </label>

            <SegmentedControl
              value={category}
              onChange={(val) => {
                setManualExpenseLock(true);
                setCategory(val);
              }}
              fullWidth
              options={[
                { value: 'needs', label: 'Нужды (50%)' },
                { value: 'wants', label: 'Желания (30%)' },
              ]}
            />
          </>
        ) : mode === 'income' ? (
          <>
            {incomeSuggestion && !manualIncomeLock && (
              <div className="pill pill-accent" style={{ alignSelf: 'flex-start' }}>
                <Sparkles size={12} />
                Авто: {incomeMeta.emoji} {incomeMeta.shortLabel}
              </div>
            )}

            <label className="field">
              <span className="field-label">Категория дохода</span>
              <select
                aria-label="Категория дохода"
                className="input"
                value={incomeKind}
                onChange={(e) => applyIncomeKind(e.target.value as IncomeKind, true)}
              >
                {INCOME_CATEGORIES.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.emoji} {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {isPayroll && payrollPaydays && (
              <div
                className="stack-sm"
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-control)',
                  background: 'var(--accent-soft)',
                  gap: 8,
                }}
              >
                <span className="field-label" style={{ color: 'var(--text-primary)' }}>
                  За какой месяц эта выплата
                </span>
                <div className="grid-2" style={{ gap: 8 }}>
                  <select
                    aria-label="За какой месяц выплата"
                    className="input"
                    value={forMonthIndex}
                    onChange={(e) => setForMonthIndex(Number(e.target.value))}
                  >
                    {MONTH_NAMES_RU.map((m, idx) => (
                      <option key={m} value={idx}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="За какой год выплата"
                    className="input"
                    value={forYear}
                    onChange={(e) => setForYear(Number(e.target.value))}
                  >
                    {[activeYear - 1, activeYear, activeYear + 1].map((y) => (
                      <option key={y} value={y}>
                        {y} г.
                      </option>
                    ))}
                  </select>
                </div>
                <div className="muted" style={{ fontSize: 12 }}>
                  {incomeKind === 'advance'
                    ? `Аванс за ${MONTH_NAMES_RU[forMonthIndex]} ${forYear} · приходит ${payrollPaydays.advanceLabel} на бюджет ${MONTH_GENITIVE_RU[targetBudgetMonth]} ${targetBudgetYear} (недели 1–2)`
                    : `Зарплата за ${MONTH_NAMES_RU[forMonthIndex]} ${forYear} · приходит ${payrollPaydays.salaryLabel} на бюджет ${MONTH_GENITIVE_RU[targetBudgetMonth]} ${targetBudgetYear} (недели 3–4)`}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="stack-sm" style={{ gap: 8 }}>
            <SegmentedControl<SavingsDirection>
              value={savingsDirection}
              onChange={setSavingsDirection}
              fullWidth
              options={[
                { value: 'to_kopilka', label: 'Карта → Копилка' },
                { value: 'from_kopilka', label: 'Копилка → Карта' },
              ]}
            />
            <div className="muted" style={{ fontSize: 12.5 }}>
              Не считается тратой бюджета 50/30/20 — обновляет баланс карты и прогресс «Отложено за
              месяц».
            </div>
          </div>
        )}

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
            <span className="field-label">Месяц учёта</span>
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

        {mode === 'income' && !isPayroll && (
          <div
            style={{
              padding: '9px 11px',
              borderRadius: 'var(--radius-control)',
              background: 'var(--bg-subtle)',
              fontSize: 12.5,
            }}
          >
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
          </div>
        )}

        <div className="row" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Отмена
          </button>
          <button type="submit" className="btn btn-primary">
            {mode === 'expense'
              ? 'Сохранить трату'
              : mode === 'income'
                ? 'Сохранить доход'
                : 'Сохранить перевод'}
          </button>
        </div>
      </form>
    </AdaptiveModal>
  );
};
