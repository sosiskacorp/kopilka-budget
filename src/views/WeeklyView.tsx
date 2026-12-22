import React, { useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, Plus, Search, Trash2, X } from 'lucide-react';
import { MonthSelect } from '../components/ui';
import type { EditingTransaction } from '../components/modals/AddTransactionModal';
import { MONTH_GENITIVE_RU, MONTH_NAMES_RU } from '../core/calendar';
import { getExpenseCategoryMeta, getIncomeCategoryMeta } from '../core/categories';
import type { ComputedWeeklyMonth, YearlySummary } from '../core/budgetEngine';
import type { WeekManualPatch } from '../core/documentActions';
import { formatRub, formatSignedRub, parsePositiveNumber } from '../core/numbers';
import type { WeekIndex } from '../core/types';

type TxFilter = 'all' | 'needs' | 'wants' | 'income' | 'savings';

interface WeeklyViewProps {
  summary: YearlySummary;
  weekly: ComputedWeeklyMonth;
  selectedMonthIndex: number;
  onSelectMonth: (monthIndex: number) => void;
  onOpenAddTransaction: (mode: 'expense' | 'income', weekIndex: WeekIndex) => void;
  onEditTransaction: (item: EditingTransaction) => void;
  onToggleExpenseCategory: (expenseId: string) => void;
  onDeleteExpense: (expenseId: string) => void;
  onDeleteIncome: (incomeId: string) => void;
  onDeleteSavingsTransfer: (transferId: string) => void;
  onUpdateWeekManual: (monthIndex: number, weekIndex: WeekIndex, patch: WeekManualPatch) => void;
}

const FILTER_OPTIONS: { id: TxFilter; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'needs', label: 'Нужды' },
  { id: 'wants', label: 'Желания' },
  { id: 'income', label: 'Доходы' },
  { id: 'savings', label: 'Копилка' },
];

function shortDate(iso: string): string {
  const m = iso.match(/^\d{4}-(\d{2})-(\d{2})$/);
  return m ? `${m[2]}.${m[1]}` : iso;
}

export const WeeklyView: React.FC<WeeklyViewProps> = ({
  summary,
  weekly,
  selectedMonthIndex,
  onSelectMonth,
  onOpenAddTransaction,
  onEditTransaction,
  onToggleExpenseCategory,
  onDeleteExpense,
  onDeleteIncome,
  onDeleteSavingsTransfer,
  onUpdateWeekManual,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<TxFilter>('all');

  const month = summary.months[selectedMonthIndex];
  const queryNorm = searchQuery.trim().toLowerCase();
  const isFiltering = queryNorm.length > 0 || filter !== 'all';

  const matchesQuery = (text: string) => !queryNorm || text.toLowerCase().includes(queryNorm);

  return (
    <div className="stack">
      <div className="card stack-sm" style={{ gap: 12 }}>
        <div className="row-between">
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>
              Недельный контроль · {MONTH_NAMES_RU[selectedMonthIndex]} {summary.year}
            </div>
            <div className="num muted" style={{ marginTop: 2 }}>
              Лимит месяца: Нужды {formatRub(month.needsPlan)} · Желания {formatRub(month.wantsPlan)}
              {weekly.isSplitByPayouts &&
                ` (1–14: от аванса ${formatRub(month.advance)}, 15+: от ЗП ${formatRub(month.salary + month.extra + month.loggedExtraIncome)})`}
            </div>
          </div>

          <div className="row">
            <MonthSelect
              ariaLabel="Выбор месяца для недельного контроля"
              value={selectedMonthIndex}
              onChange={onSelectMonth}
            />
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onOpenAddTransaction('income', 0)}
            >
              <ArrowDownLeft size={16} />
              Доход
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onOpenAddTransaction('expense', 0)}
            >
              <Plus size={16} />
              Трата
            </button>
          </div>
        </div>

        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 200px', minWidth: 0 }}>
            <Search
              size={14}
              color="var(--text-tertiary)"
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="search"
              aria-label="Поиск операций"
              className="input"
              style={{ paddingLeft: 32, paddingRight: searchQuery ? 30 : 10, paddingTop: 7, paddingBottom: 7 }}
              placeholder="Поиск по операциям и категориям..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Очистить поиск"
                onClick={() => setSearchQuery('')}
                style={{
                  position: 'absolute',
                  right: 6,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 0,
                  padding: 4,
                  color: 'var(--text-tertiary)',
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>
          <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`filter-chip ${filter === opt.id ? 'active' : ''}`}
                onClick={() => setFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid-2">
        {weekly.weeks.map((w) => {
          const needsPct =
            w.effectiveNeedsLimit > 0
              ? Math.min(100, Math.max(0, (w.actualNeeds / w.effectiveNeedsLimit) * 100))
              : w.actualNeeds > 0
                ? 100
                : 0;
          const wantsPct =
            w.effectiveWantsLimit > 0
              ? Math.min(100, Math.max(0, (w.actualWants / w.effectiveWantsLimit) * 100))
              : w.actualWants > 0
                ? 100
                : 0;
          const totalColor =
            w.effectiveRemainingTotal > 0
              ? 'pill-success'
              : w.effectiveRemainingTotal === 0
                ? 'pill-neutral'
                : 'pill-danger';

          const fundingBadge =
            w.fundingSource === 'advance'
              ? `Аванс (${month.advancePaydayLabel})`
              : w.fundingSource === 'salary'
                ? `ЗП (${month.salaryPaydayLabel})`
                : null;

          const visibleSavings =
            filter === 'all' || filter === 'savings'
              ? w.savingsTransfers.filter((tr) => matchesQuery(`${tr.title} копилка инвесткопилка`))
              : [];
          const visibleIncomes =
            filter === 'all' || filter === 'income'
              ? w.incomes.filter((inc) => {
                  const meta = getIncomeCategoryMeta(inc.kind);
                  return matchesQuery(`${inc.title} ${meta.label} ${meta.shortLabel}`);
                })
              : [];
          const visibleExpenses =
            filter === 'all' || filter === 'needs' || filter === 'wants'
              ? w.entries.filter((entry) => {
                  if (filter === 'needs' && entry.category !== 'needs') return false;
                  if (filter === 'wants' && entry.category !== 'wants') return false;
                  const meta = getExpenseCategoryMeta(entry.subcategory);
                  return matchesQuery(
                    `${entry.title} ${meta?.label ?? ''} ${entry.category === 'needs' ? 'нужды' : 'желания'}`,
                  );
                })
              : [];

          const hasVisibleRows =
            visibleSavings.length > 0 || visibleIncomes.length > 0 || visibleExpenses.length > 0;

          return (
            <div key={w.weekIndex} className="card stack-sm" style={{ gap: 12 }}>
              <div className="row-between">
                <div className="row" style={{ gap: 6 }}>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{w.label}</div>
                  {fundingBadge && <span className="pill pill-neutral">{fundingBadge}</span>}
                </div>
                <span className={`pill num ${totalColor}`}>
                  Остаток: {formatSignedRub(w.effectiveRemainingTotal)}
                </span>
              </div>

              {w.carryoverTotal !== 0 && (
                <div
                  className="num"
                  style={{
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-control)',
                    background: 'var(--bg-subtle)',
                    borderLeft: `3px solid ${
                      w.carryoverTotal < 0 ? 'var(--status-warn-fg)' : 'var(--status-success-fg)'
                    }`,
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Перенос с пред. недели: <strong>{formatSignedRub(w.carryoverTotal)}</strong>{' '}
                  (Нужды {formatSignedRub(w.carryoverNeeds)}, Желания{' '}
                  {formatSignedRub(w.carryoverWants)})
                </div>
              )}

              <div className="stack-sm" style={{ gap: 8 }}>
                {[
                  {
                    name: 'Нужды',
                    actual: w.actualNeeds,
                    limit: w.effectiveNeedsLimit,
                    baseLimit: w.needsLimit,
                    pct: needsPct,
                    over: w.effectiveRemainingNeeds < 0,
                    barClass: '',
                  },
                  {
                    name: 'Желания',
                    actual: w.actualWants,
                    limit: w.effectiveWantsLimit,
                    baseLimit: w.wantsLimit,
                    pct: wantsPct,
                    over: w.effectiveRemainingWants < 0,
                    barClass: 'warn',
                  },
                ].map((cat) => (
                  <div key={cat.name}>
                    <div className="row-between" style={{ fontSize: 12.5, marginBottom: 4 }}>
                      <span>{cat.name}</span>
                      <span className="num">
                        <strong>{formatRub(cat.actual)}</strong> / {formatRub(cat.limit)}
                        {cat.limit !== cat.baseLimit && (
                          <span className="muted" style={{ fontSize: 11 }}>
                            {' '}
                            (база {formatRub(cat.baseLimit)})
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${cat.over ? 'danger' : cat.barClass}`}
                        style={{ width: `${cat.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid-2" style={{ gap: 8 }}>
                <label className="field">
                  <span className="field-label" style={{ fontSize: 11.5 }}>
                    Ручной итог Нужды, ₽
                  </span>
                  <input
                    className="input num"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    aria-label={`Неделя ${w.weekIndex + 1} ручные нужды`}
                    value={w.manualNeeds || ''}
                    placeholder="0"
                    onChange={(e) =>
                      onUpdateWeekManual(selectedMonthIndex, w.weekIndex, {
                        manualNeeds: parsePositiveNumber(e.target.value),
                      })
                    }
                  />
                </label>

                <label className="field">
                  <span className="field-label" style={{ fontSize: 11.5 }}>
                    Ручной итог Желания, ₽
                  </span>
                  <input
                    className="input num"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    aria-label={`Неделя ${w.weekIndex + 1} ручные желания`}
                    value={w.manualWants || ''}
                    placeholder="0"
                    onChange={(e) =>
                      onUpdateWeekManual(selectedMonthIndex, w.weekIndex, {
                        manualWants: parsePositiveNumber(e.target.value),
                      })
                    }
                  />
                </label>
              </div>

              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                <input
                  className="input"
                  style={{ flex: '1 1 160px', minWidth: 0, width: 'auto' }}
                  type="text"
                  placeholder="Комментарий к неделе..."
                  value={w.comment}
                  onChange={(e) =>
                    onUpdateWeekManual(selectedMonthIndex, w.weekIndex, {
                      comment: e.target.value,
                    })
                  }
                />
                <div className="row" style={{ flexShrink: 0, gap: 6, flexWrap: 'nowrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onOpenAddTransaction('income', w.weekIndex)}
                  >
                    <Plus size={14} /> Доход
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onOpenAddTransaction('expense', w.weekIndex)}
                  >
                    <Plus size={14} /> Трата
                  </button>
                </div>
              </div>

              {hasVisibleRows ? (
                <div
                  className="stack-sm"
                  style={{ borderTop: '1px solid var(--separator)', paddingTop: 8, gap: 6 }}
                >
                  {visibleSavings.map((tr) => (
                    <div key={tr.id} className="tx-row">
                      <button
                        type="button"
                        className="tx-row-main-btn"
                        aria-label={`Изменить ${tr.title}`}
                        onClick={() => onEditTransaction({ mode: 'savings', entry: tr })}
                      >
                        <div className="tx-row-title" title={tr.title}>
                          {tr.title}
                        </div>
                        <div className="tx-row-meta">
                          <span className="pill pill-neutral">
                            {tr.direction === 'to_kopilka' ? '🏦 В копилку' : '↩️ Из копилки'}
                          </span>
                          <span className="num privacy-exempt">{shortDate(tr.date)}</span>
                        </div>
                      </button>
                      <div className="tx-row-actions">
                        <span className="num" style={{ fontWeight: 600 }}>
                          {tr.direction === 'to_kopilka' ? '→ ' : '← '}
                          {formatRub(tr.amount)}
                        </span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          aria-label={`Удалить ${tr.title}`}
                          onClick={() => onDeleteSavingsTransfer(tr.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                  {visibleIncomes.map((inc) => {
                    const meta = getIncomeCategoryMeta(inc.kind);
                    const forLabel =
                      inc.forMonthIndex !== undefined && inc.forYear !== undefined
                        ? `за ${MONTH_GENITIVE_RU[inc.forMonthIndex]} ${inc.forYear}`
                        : null;
                    const fullTitle = `${inc.title}${forLabel && !inc.title.includes(forLabel) ? ` (${forLabel})` : ''}`;
                    return (
                      <div key={inc.id} className="tx-row">
                        <button
                          type="button"
                          className="tx-row-main-btn"
                          aria-label={`Изменить ${inc.title}`}
                          onClick={() => onEditTransaction({ mode: 'income', entry: inc })}
                        >
                          <div className="tx-row-title" title={fullTitle}>
                            {fullTitle}
                          </div>
                          <div className="tx-row-meta">
                            <span className="pill pill-success">
                              {meta.emoji} {meta.shortLabel}
                            </span>
                            <span className="num privacy-exempt">{shortDate(inc.date)}</span>
                          </div>
                        </button>
                        <div className="tx-row-actions">
                          <span
                            className="num"
                            style={{ fontWeight: 700, color: 'var(--status-success-fg)' }}
                          >
                            +{formatRub(inc.amount)}
                          </span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            aria-label={`Удалить ${inc.title}`}
                            onClick={() => onDeleteIncome(inc.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {visibleExpenses.map((entry) => {
                    const subMeta = getExpenseCategoryMeta(entry.subcategory);
                    const bucketLabel = entry.category === 'needs' ? 'Нужды' : 'Желания';
                    return (
                      <div key={entry.id} className="tx-row">
                        <div className="tx-row-main">
                          <button
                            type="button"
                            className="tx-row-main-btn"
                            aria-label={`Изменить ${entry.title}`}
                            onClick={() => onEditTransaction({ mode: 'expense', entry })}
                          >
                            <div className="tx-row-title" title={entry.title}>
                              {entry.title}
                            </div>
                          </button>
                          <div className="tx-row-meta">
                            <span
                              className={`pill ${entry.category === 'needs' ? 'pill-accent' : 'pill-warn'}`}
                            >
                              {subMeta ? `${subMeta.emoji} ${subMeta.label}` : bucketLabel}
                            </span>
                            <button
                              type="button"
                              className="tx-switch-btn"
                              aria-label={`Переключить категорию ${entry.title}`}
                              onClick={() => onToggleExpenseCategory(entry.id)}
                            >
                              <ArrowLeftRight size={10} />
                              {entry.category === 'needs' ? 'в Желания' : 'в Нужды'}
                            </button>
                            <span className="num privacy-exempt">{shortDate(entry.date)}</span>
                          </div>
                        </div>
                        <div className="tx-row-actions">
                          <span className="num" style={{ fontWeight: 600 }}>
                            −{formatRub(entry.amount)}
                          </span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            aria-label={`Удалить ${entry.title}`}
                            onClick={() => onDeleteExpense(entry.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div
                  className="muted"
                  style={{ borderTop: '1px solid var(--separator)', paddingTop: 8, fontSize: 12 }}
                >
                  {isFiltering
                    ? 'Нет операций по фильтру'
                    : 'Операций пока нет — добавь трату или доход.'}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>ИТОГО ЗА МЕСЯЦ</div>
        <div className="grid-4">
          <div>
            <div className="muted">Нужды (факт / лимит)</div>
            <div className="num" style={{ fontWeight: 700, fontSize: 16 }}>
              {formatRub(weekly.needsActualTotal)} / {formatRub(weekly.needsLimitTotal)}
            </div>
          </div>
          <div>
            <div className="muted">Желания (факт / лимит)</div>
            <div className="num" style={{ fontWeight: 700, fontSize: 16 }}>
              {formatRub(weekly.wantsActualTotal)} / {formatRub(weekly.wantsLimitTotal)}
            </div>
          </div>
          <div>
            <div className="muted">Доп. поступления</div>
            <div
              className="num"
              style={{ fontWeight: 700, fontSize: 16, color: 'var(--status-success-fg)' }}
            >
              +{formatRub(weekly.incomesTotal)}
            </div>
          </div>
          <div>
            <div className="muted">Остаток за месяц</div>
            <div
              className="num"
              style={{
                fontWeight: 700,
                fontSize: 16,
                color:
                  weekly.remainingTotal >= 0
                    ? 'var(--status-success-fg)'
                    : 'var(--status-danger-fg)',
              }}
            >
              {formatSignedRub(weekly.remainingTotal)}
            </div>
          </div>
        </div>
        {(weekly.savedNetTotal !== 0 || month.savingsPlan > 0) && (
          <div
            className="row-between muted"
            style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--separator)', fontSize: 13 }}
          >
            <span>Инвесткопилка за месяц (не считается тратой)</span>
            <span className="num" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
              отложено {formatRub(month.savedActual)} из плана {formatRub(month.savingsPlan)} ·{' '}
              {month.savingsGoalMet
                ? month.extraSaved > 0
                  ? `план выполнен (+${formatRub(month.extraSaved)})`
                  : 'план выполнен'
                : `осталось ${formatRub(month.remainingToSave)}`}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
