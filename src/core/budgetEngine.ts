import type {
  BudgetDocument,
  CushionGoal,
  ExpenseEntry,
  MonthInputs,
  Timestamped,
  WeekIndex,
  WeekManualInputs,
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

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function ts<T>(value: T, deviceId: string, updatedAt = Date.now()): Timestamped<T> {
  return { value, updatedAt, deviceId };
}

export function createEmptyMonth(monthIndex: number, deviceId: string, updatedAt = 0): MonthInputs {
  return {
    monthIndex,
    advance: ts(0, deviceId, updatedAt),
    salary: ts(0, deviceId, updatedAt),
    extra: ts(0, deviceId, updatedAt),
    actualBalance: ts<number | null>(null, deviceId, updatedAt),
    note: ts('', deviceId, updatedAt),
  };
}

export function createEmptyWeek(
  monthIndex: number,
  weekIndex: WeekIndex,
  deviceId: string,
  updatedAt = 0,
): WeekManualInputs {
  return {
    monthIndex,
    weekIndex,
    manualNeeds: ts(0, deviceId, updatedAt),
    manualWants: ts(0, deviceId, updatedAt),
    comment: ts('', deviceId, updatedAt),
  };
}

export function createYearPlan(
  year: number,
  deviceId: string,
  options?: {
    startingBalance?: number;
    needsShare?: number;
    wantsShare?: number;
    defaultAdvance?: number;
    defaultSalary?: number;
    updatedAt?: number;
  },
): YearPlan {
  const updatedAt = options?.updatedAt ?? Date.now();
  const months: MonthInputs[] = [];
  const weeks: WeekManualInputs[] = [];

  for (let m = 0; m < 12; m++) {
    const month = createEmptyMonth(m, deviceId, updatedAt);
    if (options?.defaultAdvance !== undefined) {
      month.advance = ts(options.defaultAdvance, deviceId, updatedAt);
    }
    if (options?.defaultSalary !== undefined) {
      month.salary = ts(options.defaultSalary, deviceId, updatedAt);
    }
    months.push(month);

    for (let w = 0; w < 4; w++) {
      weeks.push(createEmptyWeek(m, w as WeekIndex, deviceId, updatedAt));
    }
  }

  return {
    year,
    startingBalance: ts(options?.startingBalance ?? 0, deviceId, updatedAt),
    needsShare: ts(options?.needsShare ?? 0.5, deviceId, updatedAt),
    wantsShare: ts(options?.wantsShare ?? 0.3, deviceId, updatedAt),
    months,
    weeks,
  };
}

export function createTemplateDocument(deviceId: string, year = 2027): BudgetDocument {
  const now = 1; // low baseline timestamp so real edits or imports always win
  const cushions: Record<string, CushionGoal> = {
    'cushion-mini': {
      id: 'cushion-mini',
      title: 'Мини-подушка',
      subtitle: '1–3 мес. базовых расходов',
      target: 100000,
      order: 1,
      updatedAt: now,
      deviceId,
    },
    'cushion-base': {
      id: 'cushion-base',
      title: 'Базовая подушка',
      subtitle: '3 мес. по правилу 50/30/20',
      target: 200000,
      order: 2,
      updatedAt: now,
      deviceId,
    },
    'cushion-full': {
      id: 'cushion-full',
      title: 'Полная подушка',
      subtitle: '6 мес. финансовой свободы',
      target: 400000,
      order: 3,
      updatedAt: now,
      deviceId,
    },
  };

  return {
    schemaVersion: 1,
    activeYear: ts(year, deviceId, now),
    cushions,
    years: {
      [String(year)]: createYearPlan(year, deviceId, {
        startingBalance: 0,
        needsShare: 0.5,
        wantsShare: 0.3,
        updatedAt: now,
      }),
    },
    expenses: {},
  };
}

export function createDemoDocument(deviceId: string, year = 2027): BudgetDocument {
  const now = Date.now();
  const plan = createYearPlan(year, deviceId, {
    startingBalance: 25000,
    needsShare: 0.5,
    wantsShare: 0.3,
    defaultAdvance: 30000,
    defaultSalary: 50000,
    updatedAt: now,
  });
  plan.months[0].actualBalance = ts(42150, deviceId, now);
  plan.months[0].note = ts('Первое пополнение копилки', deviceId, now);
  plan.months[1].actualBalance = ts(58400, deviceId, now);
  plan.months[5].extra = ts(25000, deviceId, now);
  plan.months[5].note = ts('Летняя премия', deviceId, now);

  const doc: BudgetDocument = {
    schemaVersion: 1,
    activeYear: ts(year, deviceId, now),
    cushions: {
      'cushion-mini': {
        id: 'cushion-mini',
        title: 'Мини-подушка',
        subtitle: 'Базовый резерв (1 мес.)',
        target: 80000,
        order: 1,
        updatedAt: now,
        deviceId,
      },
      'cushion-base': {
        id: 'cushion-base',
        title: 'Базовая подушка',
        subtitle: '3 мес. по правилу 50/30/20',
        target: 180000,
        order: 2,
        updatedAt: now,
        deviceId,
      },
      'cushion-full': {
        id: 'cushion-full',
        title: 'Полная подушка',
        subtitle: '6 мес. финансовой свободы',
        target: 360000,
        order: 3,
        updatedAt: now,
        deviceId,
      },
    },
    years: { [String(year)]: plan },
    expenses: {
      'demo-exp-1': {
        id: 'demo-exp-1',
        year,
        monthIndex: 0,
        weekIndex: 0,
        category: 'needs',
        amount: 3200,
        title: 'Продукты на неделю',
        date: `${year}-01-03`,
        updatedAt: now,
        deviceId,
      },
      'demo-exp-2': {
        id: 'demo-exp-2',
        year,
        monthIndex: 0,
        weekIndex: 0,
        category: 'wants',
        amount: 1450,
        title: 'Кофейня и кино',
        date: `${year}-01-05`,
        updatedAt: now,
        deviceId,
      },
    },
  };
  return doc;
}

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

export function getSavingsShare(needsShare: number, wantsShare: number): number {
  return Math.max(0, round2(1 - needsShare - wantsShare));
}

export function computeYearSummary(plan: YearPlan, cushionsRecord: Record<string, CushionGoal>): YearlySummary {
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
    const percent = target > 0 ? Math.min(100, Math.max(0, round2((currentBalance / target) * 100))) : 100;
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

export function getCurrentWeekIndex(dayOfMonth: number): WeekIndex {
  if (dayOfMonth <= 7) return 0;
  if (dayOfMonth <= 14) return 1;
  if (dayOfMonth <= 21) return 2;
  return 3;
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
    const remainingTotal = round2(needsLimitPerWeek + wantsLimitPerWeek - (actualNeeds + actualWants));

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

  const needsLimitTotal = round2(weeks.reduce((s, w) => s + w.needsLimit, 0));
  const wantsLimitTotal = round2(weeks.reduce((s, w) => s + w.wantsLimit, 0));
  const needsActualTotal = round2(weeks.reduce((s, w) => s + w.actualNeeds, 0));
  const wantsActualTotal = round2(weeks.reduce((s, w) => s + w.actualWants, 0));
  const remainingTotal = round2(weeks.reduce((s, w) => s + w.remainingTotal, 0));

  return {
    monthIndex,
    needsLimitTotal,
    wantsLimitTotal,
    needsActualTotal,
    wantsActualTotal,
    remainingTotal,
    weeks,
  };
}

export function formatRub(amount: number, decimals = 0): string {
  return (
    new Intl.NumberFormat('ru-RU', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(amount) + ' ₽'
  );
}

export function formatNum(amount: number, decimals = 0): string {
  return new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function formatSignedRub(amount: number, decimals = 0): string {
  if (amount === 0) return '0 ₽';
  const sign = amount > 0 ? '+' : '−';
  return `${sign}${formatRub(Math.abs(amount), decimals)}`;
}
