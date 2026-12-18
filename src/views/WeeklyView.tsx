import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { MonthSelect } from '../components/ui';
import { MONTH_NAMES_RU } from '../core/budgetEngine';
import type { ComputedWeeklyMonth, YearlySummary } from '../core/budgetEngine';
import type { WeekManualPatch } from '../core/documentActions';
import { formatRub, formatSignedRub, parsePositiveNumber } from '../core/numbers';
import type { WeekIndex } from '../core/types';

interface WeeklyViewProps {
  summary: YearlySummary;
  weekly: ComputedWeeklyMonth;
  selectedMonthIndex: number;
  onSelectMonth: (monthIndex: number) => void;
  onOpenAddExpense: (weekIndex: WeekIndex) => void;
  onDeleteExpense: (expenseId: string) => void;
  onUpdateWeekManual: (monthIndex: number, weekIndex: WeekIndex, patch: WeekManualPatch) => void;
}

export const WeeklyView: React.FC<WeeklyViewProps> = ({
  summary,
  weekly,
  selectedMonthIndex,
  onSelectMonth,
  onOpenAddExpense,
  onDeleteExpense,
  onUpdateWeekManual,
}) => {
  const month = summary.months[selectedMonthIndex];

  return (
    <div className="stack">
      <div className="card row-between">
        <div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>
            Недельный контроль · {MONTH_NAMES_RU[selectedMonthIndex]} {summary.year}
          </div>
          <div className="num muted" style={{ marginTop: 2 }}>
            Лимит месяца: Нужды {formatRub(month.needsPlan)} · Желания {formatRub(month.wantsPlan)}
          </div>
        </div>

        <div className="row">
          <MonthSelect
            ariaLabel="Выбор месяца для недельного контроля"
            value={selectedMonthIndex}
            onChange={onSelectMonth}
          />
          <button type="button" className="btn btn-primary" onClick={() => onOpenAddExpense(0)}>
            <Plus size={16} />
            Трата
          </button>
        </div>
      </div>

      <div className="grid-2">
        {weekly.weeks.map((w) => {
          const needsPct = w.needsLimit > 0 ? Math.min(100, (w.actualNeeds / w.needsLimit) * 100) : 0;
          const wantsPct = w.wantsLimit > 0 ? Math.min(100, (w.actualWants / w.wantsLimit) * 100) : 0;
          const totalColor =
            w.remainingTotal > 0
              ? 'pill-success'
              : w.remainingTotal === 0
                ? 'pill-neutral'
                : 'pill-danger';

          return (
            <div key={w.weekIndex} className="card stack-sm" style={{ gap: 12 }}>
              <div className="row-between">
                <div style={{ fontWeight: 700, fontSize: 15 }}>{w.label}</div>
                <span className={`pill num ${totalColor}`}>
                  Остаток: {formatSignedRub(w.remainingTotal)}
                </span>
              </div>

              <div className="stack-sm" style={{ gap: 8 }}>
                {[
                  {
                    name: 'Нужды',
                    actual: w.actualNeeds,
                    limit: w.needsLimit,
                    pct: needsPct,
                    over: w.remainingNeeds < 0,
                    barClass: '',
                  },
                  {
                    name: 'Желания',
                    actual: w.actualWants,
                    limit: w.wantsLimit,
                    pct: wantsPct,
                    over: w.remainingWants < 0,
                    barClass: 'warn',
                  },
                ].map((cat) => (
                  <div key={cat.name}>
                    <div className="row-between" style={{ fontSize: 12.5, marginBottom: 4 }}>
                      <span>{cat.name}</span>
                      <span className="num">
                        <strong>{formatRub(cat.actual)}</strong> / {formatRub(cat.limit)}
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

              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <input
                  className="input"
                  type="text"
                  placeholder="Комментарий к неделе..."
                  value={w.comment}
                  onChange={(e) =>
                    onUpdateWeekManual(selectedMonthIndex, w.weekIndex, {
                      comment: e.target.value,
                    })
                  }
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onOpenAddExpense(w.weekIndex)}
                >
                  <Plus size={14} /> Чек
                </button>
              </div>

              {w.entries.length > 0 && (
                <div
                  className="stack-sm"
                  style={{ borderTop: '1px solid var(--separator)', paddingTop: 8, gap: 6 }}
                >
                  {w.entries.map((entry) => (
                    <div key={entry.id} className="row-between" style={{ fontSize: 13 }}>
                      <div className="row" style={{ minWidth: 0, flexWrap: 'nowrap' }}>
                        <span
                          className={`pill ${entry.category === 'needs' ? 'pill-accent' : 'pill-warn'}`}
                        >
                          {entry.category === 'needs' ? 'Нужды' : 'Желания'}
                        </span>
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {entry.title}
                        </span>
                      </div>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <span className="num" style={{ fontWeight: 600 }}>
                          {formatRub(entry.amount)}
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
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>ИТОГО ЗА МЕСЯЦ</div>
        <div className="grid-3">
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
      </div>
    </div>
  );
};
