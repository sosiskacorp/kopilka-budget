import React from 'react';
import {
  CheckCircle2,
  Coins,
  Plus,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  MONTH_NAMES_RU,
  formatRub,
  formatSignedRub,
  getCurrentWeekIndex,
} from '../core/budgetEngine';
import type { ComputedWeeklyMonth, YearlySummary } from '../core/budgetEngine';
import type { WeekIndex } from '../core/types';
import { KopilkaChart } from '../components/KopilkaChart';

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
    summary.totalIncome === 0 &&
    summary.startingBalance === 0 &&
    summary.filledMonthsCount === 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {isEmptyTemplate && (
        <div
          className="card"
          style={{
            borderLeft: '4px solid var(--accent)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Быстрый старт</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
              Импортируй свою Excel-таблицу (.xlsx), загрузи демо-данные или впиши доход в «План».
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={onImportExcelClick}>
              Импорт .xlsx
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onLoadDemo}>
              Заполнить демо-данными
            </button>
          </div>
        </div>
      )}

      {/* Hero Investkopilka + Quick Actions */}
      <div className="grid-2">
        <div
          className="card"
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                ИНВЕСТКОПИЛКА · ТЕКУЩИЙ БАЛАНС
              </div>
              <div className="num" style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-0.02em', marginTop: 4 }}>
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

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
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

        {/* Current Week & Next Payday */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
              ТЕКУЩАЯ НЕДЕЛЯ · {currentWeek.shortLabel.toUpperCase()}
            </div>
            <select
              aria-label="Выбранный месяц"
              className="input"
              style={{ width: 'auto', padding: '4px 10px', fontSize: 13 }}
              value={selectedMonthIndex}
              onChange={(e) => onSelectMonth(Number(e.target.value))}
            >
              {MONTH_NAMES_RU.map((name, idx) => (
                <option key={name} value={idx}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-control)',
                background: 'var(--bg-subtle)',
              }}
            >
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Осталось на Нужды</div>
              <div
                className="num"
                style={{
                  fontSize: 20,
                  fontWeight: 700,
                  marginTop: 2,
                  color:
                    currentWeek.remainingNeeds < 0
                      ? 'var(--status-danger-fg)'
                      : 'var(--text-primary)',
                }}
              >
                {formatRub(currentWeek.remainingNeeds)}
              </div>
              <div className="num" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                из {formatRub(currentWeek.needsLimit)}
              </div>
            </div>

            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-control)',
                background: 'var(--bg-subtle)',
              }}
            >
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Осталось на Желания</div>
              <div
                className="num"
                style={{
                  fontSize: 20,
                  fontWeight: 700,
                  marginTop: 2,
                  color:
                    currentWeek.remainingWants < 0
                      ? 'var(--status-danger-fg)'
                      : 'var(--text-primary)',
                }}
              >
                {formatRub(currentWeek.remainingWants)}
              </div>
              <div className="num" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                из {formatRub(currentWeek.wantsLimit)}
              </div>
            </div>
          </div>

          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-control)',
              background: 'var(--accent-soft)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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

      {/* Emergency Fund Cushions */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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
              style={{
                padding: 12,
                borderRadius: 'var(--radius-control)',
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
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
                className="num"
                style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}
              >
                <span>Сейчас: {formatRub(c.current)}</span>
                <span>{c.completed ? 'Цель закрыта' : `Осталось: ${formatRub(c.remaining)}`}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Chart */}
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
