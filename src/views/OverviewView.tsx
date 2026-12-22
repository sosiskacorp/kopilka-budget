import React from 'react';
import {
  ArrowDownLeft,
  CalendarClock,
  CheckCircle2,
  Coins,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Plus,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { CategoryBreakdownCard } from '../components/CategoryBreakdownCard';
import { KopilkaChart } from '../components/KopilkaChart';
import { RecurringBillsCard } from '../components/RecurringBillsCard';
import { MonthSelect } from '../components/ui';
import {
  MONTH_NAMES_RU,
  getYearTimeline,
  resolveDefaultWeekIndex,
} from '../core/budgetEngine';
import type {
  CardSummary,
  CategoryBreakdownItem,
  ComputedWeeklyMonth,
  RecurringBillsSummary,
  YearlySummary,
} from '../core/budgetEngine';
import type { SaveRecurringBillPayload } from '../core/documentActions';
import { formatRub, formatSignedRub } from '../core/numbers';
import type { WeekIndex } from '../core/types';

interface OverviewViewProps {
  summary: YearlySummary;
  weekly: ComputedWeeklyMonth;
  cardSummary: CardSummary;
  categoryBreakdown: CategoryBreakdownItem[];
  billsSummary: RecurringBillsSummary;
  selectedMonthIndex: number;
  onSelectMonth: (monthIndex: number) => void;
  onOpenAddTransaction: (mode: 'expense' | 'income' | 'savings', weekIndex?: WeekIndex) => void;
  onOpenSavingsTransfer: (suggestedAmount?: number) => void;
  onOpenCardBalance: () => void;
  onOpenActualBalance: () => void;
  onSwitchToCurrentYearWeekly: (currentYear: number) => void;
  privacyMode: boolean;
  onTogglePrivacy: () => void;
  onSaveBill: (payload: SaveRecurringBillPayload) => void;
  onDeleteBill: (id: string) => void;
  onMarkBillPaid: (id: string) => void;
  onUnmarkBillPaid: (id: string) => void;
  onLoadDemo: () => void;
  onImportExcelClick: () => void;
  onImportPdfClick: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  summary,
  weekly,
  cardSummary,
  categoryBreakdown,
  billsSummary,
  selectedMonthIndex,
  onSelectMonth,
  onOpenAddTransaction,
  onOpenSavingsTransfer,
  onOpenCardBalance,
  onOpenActualBalance,
  onSwitchToCurrentYearWeekly,
  privacyMode,
  onTogglePrivacy,
  onSaveBill,
  onDeleteBill,
  onMarkBillPaid,
  onUnmarkBillPaid,
  onLoadDemo,
  onImportExcelClick,
  onImportPdfClick,
}) => {
  const timeline = getYearTimeline(summary.year);
  const activeWeekIdx = resolveDefaultWeekIndex(summary.year, selectedMonthIndex);
  const currentWeek = weekly.weeks[activeWeekIdx];
  const currentMonth = summary.months[selectedMonthIndex];
  const isCurrentCalendarMonth =
    timeline.phase === 'current' && timeline.currentMonthIndex === selectedMonthIndex;
  const isEmptyTemplate =
    summary.totalIncome === 0 && summary.startingBalance === 0 && summary.filledMonthsCount === 0;

  const paydayLabel =
    cardSummary.nextPayday.kind === 'advance'
      ? `Аванс за ${cardSummary.nextPayday.earnedMonthShort} · ${cardSummary.nextPayday.dateLabel}`
      : `ЗП за ${cardSummary.nextPayday.earnedMonthShort} · ${cardSummary.nextPayday.dateLabel}`;
  const daysWord =
    cardSummary.nextPayday.daysUntil === 0
      ? 'сегодня'
      : `через ${cardSummary.nextPayday.daysUntil} дн.`;

  return (
    <div className="stack">
      {timeline.phase === 'before' && (
        <div className="card row-between" style={{ borderLeft: '4px solid var(--status-success-fg)' }}>
          <div className="row">
            <CalendarClock size={18} color="var(--status-success-fg)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>
                Сейчас {timeline.currentMonthLabel} · до старта плана {summary.year} осталось{' '}
                {timeline.daysUntilStart} дн.
              </div>
              <div className="muted" style={{ marginTop: 2 }}>
                Можешь вести траты и доходы декабря {timeline.currentYear} или обновить стартовый
                остаток копилки перед январём.
              </div>
            </div>
          </div>
          <div className="row">
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenActualBalance}>
              Обновить старт ({timeline.currentMonthLabel.slice(0, 3)}. {timeline.currentYear})
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onSwitchToCurrentYearWeekly(timeline.currentYear)}
            >
              Траты {timeline.currentMonthLabel}
            </button>
          </div>
        </div>
      )}

      {isEmptyTemplate && (
        <div className="card row-between" style={{ borderLeft: '4px solid var(--accent)' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Быстрый старт</div>
            <div className="muted" style={{ marginTop: 2 }}>
              Импортируй PDF-выписку Т-Банка, Excel-таблицу (.xlsx) или загрузи демо-данные.
            </div>
          </div>
          <div className="row">
            <button type="button" className="btn btn-primary btn-sm" onClick={onImportPdfClick}>
              <FileText size={14} /> Импорт PDF Т-Банка
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onImportExcelClick}>
              Импорт .xlsx
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onLoadDemo}>
              Заполнить демо-данными
            </button>
          </div>
        </div>
      )}

      {/* Hero Row: Real Card Balance + Investkopilka */}
      <div className="grid-2">
        <div className="card stack" style={{ justifyContent: 'space-between', gap: 14 }}>
          <div className="row-between" style={{ alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                ФАКТИЧЕСКИЙ БАЛАНС КАРТЫ
              </div>
              <div
                className="num"
                style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-0.02em', marginTop: 4 }}
              >
                {cardSummary.estimatedBalance !== null
                  ? formatRub(cardSummary.estimatedBalance, 2)
                  : 'Не задан'}
              </div>
            </div>
            <span className="pill pill-neutral">
              <CreditCard size={13} />
              {paydayLabel} ({daysWord})
            </span>
          </div>

          <div className="grid-3" style={{ gap: 10 }}>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Остаток плана мес.</div>
              <div className="num" style={{ fontWeight: 700, fontSize: 15 }}>
                {formatRub(weekly.remainingTotal)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Карта vs план</div>
              <div
                className="num"
                style={{
                  fontWeight: 700,
                  fontSize: 15,
                  color:
                    cardSummary.diffVsMonthBudget === null
                      ? 'var(--text-secondary)'
                      : cardSummary.diffVsMonthBudget >= 0
                        ? 'var(--status-success-fg)'
                        : 'var(--status-warn-fg)',
                }}
              >
                {cardSummary.diffVsMonthBudget !== null
                  ? formatSignedRub(cardSummary.diffVsMonthBudget)
                  : '—'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>На день до выплаты</div>
              <div className="num" style={{ fontWeight: 700, fontSize: 15 }}>
                {cardSummary.dailySafeSpend !== null
                  ? `~${formatRub(cardSummary.dailySafeSpend)}`
                  : '—'}
              </div>
            </div>
          </div>

          <div className="row">
            <button type="button" className="btn btn-primary" onClick={onOpenCardBalance}>
              <CreditCard size={16} />
              {cardSummary.anchor ? 'Сверить карту' : 'Указать баланс карты'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onTogglePrivacy}
              aria-pressed={privacyMode}
            >
              {privacyMode ? <Eye size={14} /> : <EyeOff size={14} />}
              <span>{privacyMode ? 'Показать суммы' : 'Скрыть суммы'}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onOpenAddTransaction('income', activeWeekIdx)}
            >
              <ArrowDownLeft size={16} />
              Доход
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onOpenAddTransaction('expense', activeWeekIdx)}
            >
              <Plus size={16} />
              Трата
            </button>
          </div>

          {cardSummary.unpaidBillsTotal > 0 && cardSummary.freeAfterBills !== null && (
            <div
              className="row-between"
              style={{
                padding: '8px 11px',
                borderRadius: 'var(--radius-control)',
                background: 'var(--bg-subtle)',
                fontSize: 12.5,
              }}
            >
              <span className="muted">
                Резерв под счета ({formatRub(cardSummary.unpaidBillsTotal)}):
              </span>
              <strong
                className="num"
                style={{
                  color:
                    cardSummary.freeAfterBills >= 0
                      ? 'var(--status-success-fg)'
                      : 'var(--status-danger-fg)',
                }}
              >
                свободно {formatRub(cardSummary.freeAfterBills)}
              </strong>
            </div>
          )}

          {cardSummary.estimatedBalance !== null &&
            cardSummary.diffVsMonthBudget !== null &&
            Math.abs(cardSummary.diffVsMonthBudget) >= 10 && (
              <div
                style={{
                  padding: '9px 11px',
                  borderRadius: 'var(--radius-control)',
                  background: 'var(--bg-subtle)',
                  borderLeft: `3px solid ${
                    cardSummary.diffVsMonthBudget < 0
                      ? 'var(--status-warn-fg)'
                      : 'var(--status-success-fg)'
                  }`,
                  fontSize: 12.5,
                  color: 'var(--text-secondary)',
                }}
              >
                {cardSummary.diffVsMonthBudget < 0 ? (
                  currentMonth.extraSaved > 0 ? (
                    <>
                      На карте на{' '}
                      <strong className="num">
                        {formatRub(Math.abs(cardSummary.diffVsMonthBudget))}
                      </strong>{' '}
                      меньше плана — в Инвесткопилку за{' '}
                      {MONTH_NAMES_RU[selectedMonthIndex].toLowerCase()} уже отложено на{' '}
                      <strong className="num">{formatRub(currentMonth.extraSaved)}</strong> больше
                      нормы. До выплаты ориентируйтесь на{' '}
                      <strong className="num">
                        {formatRub(Math.max(0, cardSummary.estimatedBalance))}
                      </strong>
                      .
                    </>
                  ) : (
                    <>
                      На карте на{' '}
                      <strong className="num">
                        {formatRub(Math.abs(cardSummary.diffVsMonthBudget))}
                      </strong>{' '}
                      меньше остатка плана (учтён прошлый баланс и переводы). Реальный ориентир до
                      выплаты —{' '}
                      <strong className="num">
                        {formatRub(Math.max(0, cardSummary.estimatedBalance))}
                      </strong>
                      .
                    </>
                  )
                ) : currentMonth.remainingToSave > 0 ? (
                  <>
                    На карте <strong className="num">+{formatRub(cardSummary.diffVsMonthBudget)}</strong>{' '}
                    сверх лимита трат — из них ещё нужно отложить{' '}
                    <strong className="num">{formatRub(currentMonth.remainingToSave)}</strong> в
                    Инвесткопилку.
                  </>
                ) : (
                  <>
                    На карте свободный запас{' '}
                    <strong className="num">+{formatRub(cardSummary.diffVsMonthBudget)}</strong>{' '}
                    сверх бюджета месяца (план копилки уже учтён).
                  </>
                )}
              </div>
            )}
        </div>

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
              {summary.kopilkaYieldApr > 0 && (
                <div
                  className="num"
                  style={{ fontSize: 11, color: 'var(--status-warn-fg)', fontWeight: 600 }}
                >
                  с {summary.kopilkaYieldApr}%: {formatRub(summary.finalForecastWithYield)}
                </div>
              )}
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
            <button type="button" className="btn btn-secondary" onClick={onOpenActualBalance}>
              <Wallet size={16} />
              Внести остаток копилки
            </button>
          </div>
        </div>
      </div>

      {/* Week Card + Payday Schedule */}
      <div className="card stack-sm" style={{ gap: 12 }}>
        <div className="row-between">
          <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
            {isCurrentCalendarMonth
              ? `ТЕКУЩАЯ НЕДЕЛЯ · ${currentWeek.shortLabel.toUpperCase()}`
              : `НЕДЕЛЯ ПЛАНА · ${MONTH_NAMES_RU[selectedMonthIndex].toUpperCase()} (${currentWeek.shortLabel})`}
          </div>
          <MonthSelect
            ariaLabel="Выбранный месяц"
            value={selectedMonthIndex}
            onChange={onSelectMonth}
            compact
          />
        </div>

        <div className="grid-3" style={{ gap: 10 }}>
          {[
            {
              label: 'Осталось на Нужды',
              val: formatRub(currentWeek.effectiveRemainingNeeds),
              sub:
                currentWeek.carryoverNeeds !== 0
                  ? `перенос ${formatSignedRub(currentWeek.carryoverNeeds)} · лимит ${formatRub(currentWeek.effectiveNeedsLimit)}`
                  : `из ${formatRub(currentWeek.needsLimit)}`,
              danger: currentWeek.effectiveRemainingNeeds < 0,
            },
            {
              label: 'Осталось на Желания',
              val: formatRub(currentWeek.effectiveRemainingWants),
              sub:
                currentWeek.carryoverWants !== 0
                  ? `перенос ${formatSignedRub(currentWeek.carryoverWants)} · лимит ${formatRub(currentWeek.effectiveWantsLimit)}`
                  : `из ${formatRub(currentWeek.wantsLimit)}`,
              danger: currentWeek.effectiveRemainingWants < 0,
            },
            {
              label: 'Поступления за неделю',
              val: `+${formatRub(currentWeek.loggedIncomesTotal)}`,
              sub: 'переводы и пополнения',
              danger: false,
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
                  color: item.danger ? 'var(--status-danger-fg)' : 'var(--text-primary)',
                }}
              >
                {item.val}
              </div>
              <div className="num" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                {item.sub}
              </div>
            </div>
          ))}
        </div>

        {currentMonth.savingsGoalMet ? (
          <div
            className="row-between"
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-control)',
              background: 'var(--bg-subtle)',
              borderLeft: '3px solid var(--status-success-fg)',
            }}
          >
            <div className="row">
              <CheckCircle2 size={16} color="var(--status-success-fg)" />
              <div style={{ fontSize: 13 }}>
                <strong>План копилки за {MONTH_NAMES_RU[selectedMonthIndex]} выполнен: </strong>
                <span className="num">
                  отложено {formatRub(currentMonth.savedActual)} из {formatRub(currentMonth.savingsPlan)}
                  {currentMonth.extraSaved > 0 &&
                    ` (+${formatRub(currentMonth.extraSaved)} сверх плана · дооткладывать не нужно)`}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenSavingsTransfer()}
            >
              Перевод в копилку
            </button>
          </div>
        ) : currentMonth.savedActual > 0 ? (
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
              <div style={{ fontSize: 13 }}>
                <strong className="num">
                  Осталось отложить за {MONTH_NAMES_RU[selectedMonthIndex]}:{' '}
                  {formatRub(currentMonth.remainingToSave)}
                </strong>
                <div className="muted num" style={{ fontSize: 12 }}>
                  Уже отложено {formatRub(currentMonth.savedActual)} из{' '}
                  {formatRub(currentMonth.savingsPlan)} (аванс {formatRub(currentMonth.saveFromAdvance)}{' '}
                  · ЗП {formatRub(currentMonth.saveFromSalary)})
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenSavingsTransfer(currentMonth.remainingToSave)}
            >
              Отложить {formatRub(currentMonth.remainingToSave)}
            </button>
          </div>
        ) : (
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
                Отложить за {MONTH_NAMES_RU[selectedMonthIndex]}:
              </span>
            </div>
            <div className="row">
              <div className="num" style={{ fontSize: 13, fontWeight: 700 }}>
                с аванса за {currentMonth.earnedMonthShort} ({currentMonth.advancePaydayLabel}){' '}
                {formatRub(currentMonth.saveFromAdvance)} · с ЗП за {currentMonth.earnedMonthShort} (
                {currentMonth.salaryPaydayLabel}) {formatRub(currentMonth.saveFromSalary)}
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  onOpenSavingsTransfer(
                    currentMonth.savingsPlan > 0 ? currentMonth.savingsPlan : undefined,
                  )
                }
              >
                Отложил
              </button>
            </div>
          </div>
        )}
      </div>

      <RecurringBillsCard
        monthIndex={selectedMonthIndex}
        billsSummary={billsSummary}
        onSaveBill={onSaveBill}
        onDeleteBill={onDeleteBill}
        onMarkPaid={onMarkBillPaid}
        onUnmarkPaid={onUnmarkBillPaid}
      />

      <CategoryBreakdownCard monthIndex={selectedMonthIndex} items={categoryBreakdown} />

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
              {!c.completed && c.projectedReachLabel && (
                <div style={{ fontSize: 11.5, color: 'var(--accent)', fontWeight: 600 }}>
                  Прогноз закрытия: {c.projectedReachLabel}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <KopilkaChart
          months={summary.months}
          cushions={summary.cushions}
          startingBalance={summary.startingBalance}
          yieldApr={summary.kopilkaYieldApr}
        />
      </div>
    </div>
  );
};
