import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  MONTH_NAMES_RU,
  formatRub,
  formatSignedRub,
} from '../core/budgetEngine';
import type { ComputedWeeklyMonth, YearlySummary } from '../core/budgetEngine';
import type { WeekIndex } from '../core/types';

interface WeeklyViewProps {
  summary: YearlySummary;
  weekly: ComputedWeeklyMonth;
  selectedMonthIndex: number;
  onSelectMonth: (monthIndex: number) => void;
  onOpenAddExpense: (weekIndex: WeekIndex) => void;
  onDeleteExpense: (expenseId: string) => void;
  onUpdateWeekManual: (
    monthIndex: number,
    weekIndex: WeekIndex,
    patch: { manualNeeds?: number; manualWants?: number; comment?: string },
  ) => void;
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

  const parseNum = (raw: string) => {
    const n = Number(raw.replace(',', '.').replace(/\s+/g, ''));
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Month Bar & Summary */}
      <div
        className="card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>
            Недельный контроль · {MONTH_NAMES_RU[selectedMonthIndex]} {summary.year}
          </div>
          <div className="num" style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            Лимит месяца: Нужды {formatRub(month.needsPlan)} · Желания {formatRub(month.wantsPlan)}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <select
            aria-label="Выбор месяца для недельного контроля"
            className="input"
            style={{ width: 'auto' }}
            value={selectedMonthIndex}
            onChange={(e) => onSelectMonth(Number(e.target.value))}
          >
            {MONTH_NAMES_RU.map((m, idx) => (
              <option key={m} value={idx}>
                {m}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onOpenAddExpense(0)}
          >
            <Plus size={16} />
            Трата
          </button>
        </div>
      </div>

      {/* 4 Weeks */}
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
            <div key={w.weekIndex} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{w.label}</div>
                </div>
                <span className={`pill num ${totalColor}`}>
                  Остаток: {formatSignedRub(w.remainingTotal)}
                </span>
              </div>

              {/* Needs & Wants Bars */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                    <span>Нужды</span>
                    <span className="num">
                      <strong>{formatRub(w.actualNeeds)}</strong> / {formatRub(w.needsLimit)}
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${w.remainingNeeds < 0 ? 'danger' : ''}`}
                      style={{ width: `${needsPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                    <span>Желания</span>
                    <span className="num">
                      <strong>{formatRub(w.actualWants)}</strong> / {formatRub(w.wantsLimit)}
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${w.remainingWants < 0 ? 'danger' : 'warn'}`}
                      style={{ width: `${wantsPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Direct manual summary inputs (1-to-1 with Excel C/E/G columns) */}
              <div className="grid-2" style={{ gap: 8 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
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
                        manualNeeds: parseNum(e.target.value),
                      })
                    }
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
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
                        manualWants: parseNum(e.target.value),
                      })
                    }
                  />
                </label>
              </div>

              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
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

              {/* Logged Expenses */}
              {w.entries.length > 0 && (
                <div
                  style={{
                    borderTop: '1px solid var(--separator)',
                    paddingTop: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  {w.entries.map((entry) => (
                    <div
                      key={entry.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        fontSize: 13,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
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
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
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

      {/* Month Totals Footer */}
      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>ИТОГО ЗА МЕСЯЦ</div>
        <div className="grid-3">
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Нужды (факт / лимит)</div>
            <div className="num" style={{ fontWeight: 700, fontSize: 16 }}>
              {formatRub(weekly.needsActualTotal)} / {formatRub(weekly.needsLimitTotal)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Желания (факт / лимит)</div>
            <div className="num" style={{ fontWeight: 700, fontSize: 16 }}>
              {formatRub(weekly.wantsActualTotal)} / {formatRub(weekly.wantsLimitTotal)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Остаток за месяц</div>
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
