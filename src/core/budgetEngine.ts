import { createEmptyMonth } from './factories';
import { round2 } from './numbers';
import type {
  CushionGoal,
  ExpenseEntry,
  WeekIndex,
  YearPlan,
} from './types';

export const MONTH_NAMES_RU = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
] as const;

export const MONTH_SHORT_RU = [
  'Янв',
  'Фев',
  'Мар',
  'Апр',
  'Май',
  'Июн',
  'Июл',
  'Авг',
  'Сен',
  'Окт',
  'Ноя',
  'Дек',
] as const;

export const WEEK_LABELS_RU = [
  '1-я неделя (1–7 число)',
  '2-я неделя (8–14 число)',
  '3-я неделя (15–21 число)',
  '4-я неделя (22–31 число)',
] as const;

export const WEEK_SHORT_LABELS_RU = [
  '1–7 число',
  '8–14 число',
  '15–21 число',
  '22–31 число',
] as const;

export type MonthStatus = 'pending' | 'on_track' | 'below_plan';

export interface ComputedMonth {
  monthIndex: number;
  label: string;
  shortLabel: string;
  advance: number;
  salary: number;
  extra: number;
  totalIncome: number;
  needsPlan: number;
  wantsPlan: number;
  savingsPlan: number;
  saveFromAdvance: number;
  saveFromSalary: number;
  prevBaseline: number;
  forecastBalance: number;
  actualBalance: number | null;
  monthlyGain: number;
  diffActualVsPlan: number;
  status: MonthStatus;
  note: string;
}

export interface CushionStatus {
  goal: CushionGoal;
  current: number;
  remaining: number;
  percent: number;
  completed: boolean;
}

export interface YearlySummary {
  year: number;
  startingBalance: number;
  needsShare: number;
  wantsShare: number;
  savingsShare: number;
  totalAdvance: number;
  totalSalary: number;
  totalExtra: number;
  totalIncome: number;
  totalNeedsPlan: number;
  totalWantsPlan: number;
  totalSavingsPlan: number;
  totalSaveFromAdvance: number;
  totalSaveFromSalary: number;
  finalForecastBalance: number;
  currentBalance: number;
  totalActualGain: number;
  totalDiffVsPlan: number;
  filledMonthsCount: number;
  months: ComputedMonth[];
  cushions: CushionStatus[];
}

export interface ComputedWeek {
  weekIndex: WeekIndex;
  label: string;
  shortLabel: string;
  needsLimit: number;
  wantsLimit: number;
  manualNeeds: number;
  manualWants: number;
  loggedNeeds: number;
  loggedWants: number;
  actualNeeds: number;
  actualWants: number;
  remainingNeeds: number;
  remainingWants: number;
  remainingTotal: number;
  comment: string;
  entries: ExpenseEntry[];
}

export interface ComputedWeeklyMonth {
  monthIndex: number;
  needsLimitTotal: number;
  wantsLimitTotal: number;
  needsActualTotal: number;
  wantsActualTotal: number;
  remainingTotal: number;
  weeks: ComputedWeek[];
}

export function getSavingsShare(needsShare: number, wantsShare: number): number {
  return Math.max(0, round2(1 - needsShare - wantsShare));
}

export function computeYearSummary(
  plan: YearPlan,
  cushionsRecord: Record<string, CushionGoal>,
): YearlySummary {
  const startingBalance = plan.startingBalance.value || 0;
  const needsShare = plan.needsShare.value;
  const wantsShare = plan.wantsShare.value;
  const savingsShare = getSavingsShare(needsShare, wantsShare);

  const months: ComputedMonth[] = [];
  let totalAdvance = 0;
  let totalSalary = 0;
  let totalExtra = 0;
  let totalIncome = 0;
  let totalNeedsPlan = 0;
  let totalWantsPlan = 0;
  let totalSavingsPlan = 0;
  let totalSaveFromAdvance = 0;
  let totalSaveFromSalary = 0;
  let totalActualGain = 0;
  let totalDiffVsPlan = 0;
  let filledMonthsCount = 0;
  let latestActualBalance: number | null = null;

  for (let i = 0; i < 12; i++) {
    const input = plan.months[i] ?? createEmptyMonth(i, 'system', 0);
    const advance = input.advance.value || 0;
    const salary = input.salary.value || 0;
    const extra = input.extra.value || 0;
    const actualBalance = input.actualBalance.value;
    const note = input.note.value || '';

    const income = round2(advance + salary + extra);
    const needsPlan = round2(income * needsShare);
    const wantsPlan = round2(income * wantsShare);
    const savingsPlan = round2(income * savingsShare);
    const saveFromAdvance = round2(advance * savingsShare);
    const saveFromSalary = round2((salary + extra) * savingsShare);

    const prevBaseline =
      i === 0
        ? startingBalance
        : months[i - 1].actualBalance !== null
          ? (months[i - 1].actualBalance as number)
          : months[i - 1].forecastBalance;

    const forecastBalance = round2(prevBaseline + savingsPlan);
    const hasActual = actualBalance !== null && Number.isFinite(actualBalance);
    const monthlyGain = hasActual ? round2((actualBalance as number) - prevBaseline) : 0;
    const diffActualVsPlan = hasActual ? round2(monthlyGain - savingsPlan) : 0;
    const status: MonthStatus = !hasActual
      ? 'pending'
      : monthlyGain >= savingsPlan
        ? 'on_track'
        : 'below_plan';

    if (hasActual) {
      filledMonthsCount++;
      latestActualBalance = actualBalance as number;
    }

    totalAdvance = round2(totalAdvance + advance);
    totalSalary = round2(totalSalary + salary);
    totalExtra = round2(totalExtra + extra);
    totalIncome = round2(totalIncome + income);
    totalNeedsPlan = round2(totalNeedsPlan + needsPlan);
    totalWantsPlan = round2(totalWantsPlan + wantsPlan);
    totalSavingsPlan = round2(totalSavingsPlan + savingsPlan);
    totalSaveFromAdvance = round2(totalSaveFromAdvance + saveFromAdvance);
    totalSaveFromSalary = round2(totalSaveFromSalary + saveFromSalary);
    totalActualGain = round2(totalActualGain + monthlyGain);
    totalDiffVsPlan = round2(totalDiffVsPlan + diffActualVsPlan);

    months.push({
      monthIndex: i,
      label: `${MONTH_NAMES_RU[i]} ${plan.year}`,
      shortLabel: MONTH_SHORT_RU[i],
      advance,
      salary,
      extra,
      totalIncome: income,
      needsPlan,
      wantsPlan,
      savingsPlan,
      saveFromAdvance,
      saveFromSalary,
      prevBaseline,
      forecastBalance,
      actualBalance: hasActual ? (actualBalance as number) : null,
      monthlyGain,
      diffActualVsPlan,
      status,
      note,
    });
  }

  const currentBalance = latestActualBalance !== null ? latestActualBalance : startingBalance;

  const activeCushions = Object.values(cushionsRecord)
    .filter((c) => !c.deleted)
    .sort((a, b) => a.order - b.order);

  const cushions: CushionStatus[] = activeCushions.map((goal) => {
    const target = Math.max(0, goal.target);
    const remaining = Math.max(0, round2(target - currentBalance));
    const percent =
      target > 0 ? Math.min(100, Math.max(0, round2((currentBalance / target) * 100))) : 100;
    return {
      goal,
      current: currentBalance,
      remaining,
      percent,
      completed: currentBalance >= target,
    };
  });

  return {
    year: plan.year,
    startingBalance,
    needsShare,
    wantsShare,
    savingsShare,
    totalAdvance,
    totalSalary,
    totalExtra,
    totalIncome,
    totalNeedsPlan,
    totalWantsPlan,
    totalSavingsPlan,
    totalSaveFromAdvance,
    totalSaveFromSalary,
    finalForecastBalance: months[11]?.forecastBalance ?? startingBalance,
    currentBalance,
    totalActualGain,
    totalDiffVsPlan,
    filledMonthsCount,
    months,
    cushions,
  };
}

export function getCurrentWeekIndex(dayOfMonth: number): WeekIndex {
  if (dayOfMonth <= 7) return 0;
  if (dayOfMonth <= 14) return 1;
  if (dayOfMonth <= 21) return 2;
  return 3;
}

export function resolveDefaultMonthIndex(planYear: number, now = new Date()): number {
  const curYear = now.getFullYear();
  if (curYear < planYear) return 0;
  if (curYear > planYear) return 11;
  return now.getMonth();
}

export function resolveDefaultWeekIndex(
  planYear: number,
  monthIndex: number,
  now = new Date(),
): WeekIndex {
  if (now.getFullYear() === planYear && now.getMonth() === monthIndex) {
    return getCurrentWeekIndex(now.getDate());
  }
  return 0;
}

export interface YearTimeline {
  phase: 'before' | 'current' | 'after';
  daysUntilStart: number;
  currentYear: number;
  currentMonthIndex: number;
  currentMonthLabel: string;
}

export function getYearTimeline(planYear: number, now = new Date()): YearTimeline {
  const currentYear = now.getFullYear();
  const currentMonthIndex = now.getMonth();
  const currentMonthLabel = `${MONTH_NAMES_RU[currentMonthIndex].toLowerCase()} ${currentYear}`;

  const phase: YearTimeline['phase'] =
    currentYear < planYear ? 'before' : currentYear > planYear ? 'after' : 'current';

  let daysUntilStart = 0;
  if (phase === 'before') {
    const todayMidnight = new Date(currentYear, currentMonthIndex, now.getDate()).getTime();
    const jan1Midnight = new Date(planYear, 0, 1).getTime();
    daysUntilStart = Math.max(0, Math.round((jan1Midnight - todayMidnight) / 86_400_000));
  }

  return {
    phase,
    daysUntilStart,
    currentYear,
    currentMonthIndex,
    currentMonthLabel,
  };
}

export function computeWeeklyMonth(
  plan: YearPlan,
  computedMonth: ComputedMonth,
  expensesRecord: Record<string, ExpenseEntry>,
  monthIndex: number,
): ComputedWeeklyMonth {
  const needsLimitPerWeek = round2(computedMonth.needsPlan / 4);
  const wantsLimitPerWeek = round2(computedMonth.wantsPlan / 4);

  const monthExpenses = Object.values(expensesRecord)
    .filter((e) => !e.deleted && e.year === plan.year && e.monthIndex === monthIndex)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const weeks: ComputedWeek[] = ([0, 1, 2, 3] as WeekIndex[]).map((weekIndex) => {
    const manual = plan.weeks.find((w) => w.monthIndex === monthIndex && w.weekIndex === weekIndex);
    const manualNeeds = manual?.manualNeeds.value || 0;
    const manualWants = manual?.manualWants.value || 0;
    const comment = manual?.comment.value || '';

    const entries = monthExpenses.filter((e) => e.weekIndex === weekIndex);
    const loggedNeeds = round2(
      entries.filter((e) => e.category === 'needs').reduce((s, e) => s + e.amount, 0),
    );
    const loggedWants = round2(
      entries.filter((e) => e.category === 'wants').reduce((s, e) => s + e.amount, 0),
    );

    const actualNeeds = round2(manualNeeds + loggedNeeds);
    const actualWants = round2(manualWants + loggedWants);
    const remainingNeeds = round2(needsLimitPerWeek - actualNeeds);
    const remainingWants = round2(wantsLimitPerWeek - actualWants);
    const remainingTotal = round2(
      needsLimitPerWeek + wantsLimitPerWeek - (actualNeeds + actualWants),
    );

    return {
      weekIndex,
      label: WEEK_LABELS_RU[weekIndex],
      shortLabel: WEEK_SHORT_LABELS_RU[weekIndex],
      needsLimit: needsLimitPerWeek,
      wantsLimit: wantsLimitPerWeek,
      manualNeeds,
      manualWants,
      loggedNeeds,
      loggedWants,
      actualNeeds,
      actualWants,
      remainingNeeds,
      remainingWants,
      remainingTotal,
      comment,
      entries,
    };
  });

  return {
    monthIndex,
    needsLimitTotal: round2(weeks.reduce((s, w) => s + w.needsLimit, 0)),
    wantsLimitTotal: round2(weeks.reduce((s, w) => s + w.wantsLimit, 0)),
    needsActualTotal: round2(weeks.reduce((s, w) => s + w.actualNeeds, 0)),
    wantsActualTotal: round2(weeks.reduce((s, w) => s + w.actualWants, 0)),
    remainingTotal: round2(weeks.reduce((s, w) => s + w.remainingTotal, 0)),
    weeks,
  };
}
