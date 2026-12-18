import React from 'react';
import { CheckCircle2, Coins, Plus, ShieldCheck, TrendingUp, Wallet } from 'lucide-react';
import { KopilkaChart } from '../components/KopilkaChart';
import { MonthSelect } from '../components/ui';
import { MONTH_NAMES_RU, getCurrentWeekIndex } from '../core/budgetEngine';
import type { ComputedWeeklyMonth, YearlySummary } from '../core/budgetEngine';
import { formatRub, formatSignedRub } from '../core/numbers';
import type { WeekIndex } from '../core/types';

interface OverviewViewProps {
  summary: YearlySummary;
  weekly: ComputedWeeklyMonth;
  selectedMonthIndex: number;
  onSelectMonth: (monthIndex: number) => void;
  onOpenAddExpense: (weekIndex?: WeekIndex) => void;
  onOpenActualBalance: () => void;
  onLoadDemo: () => void;
  onImportExcelClick: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  summary,
  weekly,
  selectedMonthIndex,
  onSelectMonth,
  onOpenAddExpense,
  onOpenActualBalance,
  onLoadDemo,
  onImportExcelClick,
}) => {
  const currentWeekIdx = getCurrentWeekIndex(new Date().getDate());
  const currentWeek = weekly.weeks[currentWeekIdx];
  const currentMonth = summary.months[selectedMonthIndex];
  const isEmptyTemplate =
    summary.totalIncome === 0 && summary.startingBalance === 0 && summary.filledMonthsCount === 0;

  return (
    <div className="stack">
      {isEmptyTemplate && (
        <div className="card row-between" style={{ borderLeft: '4px solid var(--accent)' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Быстрый старт</div>
            <div className="muted" style={{ marginTop: 2 }}>
              Импортируй свою Excel-таблицу (.xlsx), загрузи демо-данные или впиши доход в «План».
            </div>
          </div>
          <div className="row">
            <button type="button" className="btn btn-primary btn-sm" onClick={onImportExcelClick}>
              Импорт .xlsx
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onLoadDemo}>
              Заполнить демо-данными
            </button>
          </div>
        </div>
      )}

      <div className="grid-2">
        <div className="card stack" style={{ justifyContent: 'space-between', gap: 14 }}>
          <div className="row-between" style={{ alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                ИНВЕСТКОПИЛКА · ТЕКУЩИЙ БАЛАНС
              </div>
              <div
                className="num"
                style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-0.02em', marginTop: 4 }}
              >
                {formatRub(summary.currentBalance, 2)}
              </div>
            </div>
            <span className="pill pill-accent">
              <TrendingUp size={13} />
              {Math.round(summary.needsShare * 100)}/{Math.round(summary.wantsShare * 100)}/
              {Math.round(summary.savingsShare * 100)}
            </span>
          </div>

          <div className="grid-3" style={{ gap: 10 }}>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Прогноз к дек.</div>
              <div className="num" style={{ fontWeight: 700, fontSize: 15 }}>
                {formatRub(summary.finalForecastBalance, 2)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>План за год</div>
              <div className="num" style={{ fontWeight: 700, fontSize: 15 }}>
                {formatRub(summary.totalSavingsPlan)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Факт прироста</div>
              <div
                className="num"
                style={{
                  fontWeight: 700,
                  fontSize: 15,
                  color:
                    summary.totalActualGain > 0
                      ? 'var(--status-success-fg)'
                      : 'var(--text-primary)',
                }}
              >
                {formatSignedRub(summary.totalActualGain)}
              </div>
            </div>
          </div>

          <div className="row">
            <button type="button" className="btn btn-primary" onClick={onOpenActualBalance}>
              <Wallet size={16} />
              Внести остаток копилки
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onOpenAddExpense(currentWeekIdx)}
            >
              <Plus size={16} />
              Записать трату
            </button>
          </div>
        </div>

        <div className="card stack-sm" style={{ gap: 12 }}>
          <div className="row-between">
            <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
              ТЕКУЩАЯ НЕДЕЛЯ · {currentWeek.shortLabel.toUpperCase()}
            </div>
            <MonthSelect
              ariaLabel="Выбранный месяц"
              value={selectedMonthIndex}
              onChange={onSelectMonth}
              compact
            />
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            {[
              {
                label: 'Осталось на Нужды',
                remaining: currentWeek.remainingNeeds,
                limit: currentWeek.needsLimit,
              },
              {
                label: 'Осталось на Желания',
                remaining: currentWeek.remainingWants,
                limit: currentWeek.wantsLimit,
              },
            ].map((item) => (
              <div
                key={item.label}
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-control)',
                  background: 'var(--bg-subtle)',
                }}
              >
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{item.label}</div>
                <div
                  className="num"
                  style={{
                    fontSize: 20,
                    fontWeight: 700,
                    marginTop: 2,
                    color:
                      item.remaining < 0 ? 'var(--status-danger-fg)' : 'var(--text-primary)',
                  }}
                >
                  {formatRub(item.remaining)}
                </div>
                <div className="num" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  из {formatRub(item.limit)}
                </div>
              </div>
            ))}
          </div>

          <div
            className="row-between"
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-control)',
              background: 'var(--accent-soft)',
            }}
          >
            <div className="row">
              <Coins size={16} color="var(--accent)" />
              <span style={{ fontSize: 13, fontWeight: 600 }}>
                Отложить в {MONTH_NAMES_RU[selectedMonthIndex]}:
              </span>
            </div>
            <div className="num" style={{ fontSize: 13, fontWeight: 700 }}>
              с аванса {formatRub(currentMonth.saveFromAdvance)} · с ЗП{' '}
              {formatRub(currentMonth.saveFromSalary)}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <div className="row">
            <ShieldCheck size={18} color="var(--accent)" />
            <span style={{ fontWeight: 700, fontSize: 15 }}>Подушка безопасности</span>
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            {summary.filledMonthsCount} из 12 мес. заполнено
          </span>
        </div>

        <div className="grid-3" style={{ gap: 12 }}>
          {summary.cushions.map((c) => (
            <div
              key={c.goal.id}
              className="stack-sm"
              style={{
                padding: 12,
                borderRadius: 'var(--radius-control)',
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-subtle)',
                gap: 8,
              }}
            >
              <div className="row-between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>{c.goal.title}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    Цель: <span className="num">{formatRub(c.goal.target)}</span>
                  </div>
                </div>
                <span className={`pill ${c.completed ? 'pill-success' : 'pill-neutral'}`}>
                  {c.completed ? (
                    <>
                      <CheckCircle2 size={12} /> Выполнено
                    </>
                  ) : (
                    `${Math.round(c.percent)}%`
                  )}
                </span>
              </div>

              <div className="progress-track">
                <div
                  className={`progress-fill ${c.completed ? 'done' : ''}`}
                  style={{ width: `${c.percent}%` }}
                />
              </div>

              <div
                className="num row-between"
                style={{ fontSize: 12, color: 'var(--text-secondary)' }}
              >
                <span>Сейчас: {formatRub(c.current)}</span>
                <span>{c.completed ? 'Цель закрыта' : `Осталось: ${formatRub(c.remaining)}`}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <KopilkaChart
          months={summary.months}
          cushions={summary.cushions}
          startingBalance={summary.startingBalance}
        />
      </div>
    </div>
  );
};
