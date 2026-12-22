import {
  MONTH_NAMES_RU,
  MONTH_SHORT_RU,
  getBudgetMonthPayoutContext,
  getCurrentWeekIndex,
  getMonthPaydays,
  getMonthWeekRanges,
  getNextPayday,
  getYearTimeline,
  resolveDefaultMonthIndex,
  resolveDefaultWeekIndex,
} from './calendar';
import type { NextPaydayInfo, YearTimeline } from './calendar';
import { getExpenseCategoryMeta } from './categories';
import { getBillMonthKey } from './documentActions';
import { createEmptyMonth } from './factories';
import { round2 } from './numbers';
import type {
  BudgetDocument,
  CardBalanceAnchor,
  CushionGoal,
  ExpenseCategory,
  ExpenseEntry,
  ExpenseSubcategory,
  IncomeEntry,
  RecurringBill,
  SavingsTransferEntry,
  WeekIndex,
  YearPlan,
} from './types';

export {
  MONTH_NAMES_RU,
  MONTH_SHORT_RU,
  getBudgetMonthPayoutContext,
  getCurrentWeekIndex,
  getMonthPaydays,
  getMonthWeekRanges,
  getNextPayday,
  getYearTimeline,
  resolveDefaultMonthIndex,
  resolveDefaultWeekIndex,
};
export type { NextPaydayInfo, YearTimeline };

export type MonthStatus = 'pending' | 'on_track' | 'below_plan';

export interface ComputedMonth {
  monthIndex: number;
  label: string;
  shortLabel: string;
  advance: number;
  salary: number;
  extra: number;
  loggedExtraIncome: number;
  loggedIncomesTotal: number;
  totalIncome: number;
  needsPlan: number;
  wantsPlan: number;
  savingsPlan: number;
  saveFromAdvance: number;
  saveFromSalary: number;
  savedActual: number;
  remainingToSave: number;
  extraSaved: number;
  savingsGoalMet: boolean;
  earnedMonthLabel: string;
  earnedMonthShort: string;
  advancePaydayLabel: string;
  salaryPaydayLabel: string;
  prevBaseline: number;
  forecastBalance: number;
  forecastWithYield: number;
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
  projectedReachLabel: string | null;
}

export interface YearlySummary {
  year: number;
  startingBalance: number;
  needsShare: number;
  wantsShare: number;
  savingsShare: number;
  kopilkaYieldApr: number;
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
  finalForecastWithYield: number;
  totalProjectedInterest: number;
  currentBalance: number;
  totalActualGain: number;
  totalDiffVsPlan: number;
  filledMonthsCount: number;
  months: ComputedMonth[];
  cushions: CushionStatus[];
}

export type WeekFundingSource = 'advance' | 'salary' | 'equal';

export interface ComputedWeek {
  weekIndex: WeekIndex;
  label: string;
  shortLabel: string;
  fundingSource: WeekFundingSource;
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
  carryoverNeeds: number;
  carryoverWants: number;
  carryoverTotal: number;
  effectiveNeedsLimit: number;
  effectiveWantsLimit: number;
  effectiveRemainingNeeds: number;
  effectiveRemainingWants: number;
  effectiveRemainingTotal: number;
  comment: string;
  entries: ExpenseEntry[];
  incomes: IncomeEntry[];
  loggedIncomesTotal: number;
  savingsTransfers: SavingsTransferEntry[];
  savedNet: number;
}

export interface ComputedWeeklyMonth {
  monthIndex: number;
  isSplitByPayouts: boolean;
  needsLimitTotal: number;
  wantsLimitTotal: number;
  needsActualTotal: number;
  wantsActualTotal: number;
  remainingTotal: number;
  incomesTotal: number;
  savedNetTotal: number;
  weeks: ComputedWeek[];
}

export interface CardSummary {
  anchor: CardBalanceAnchor | null;
  incomesSinceAnchor: number;
  expensesSinceAnchor: number;
  savingsNetSinceAnchor: number;
  estimatedBalance: number | null;
  nextPayday: NextPaydayInfo;
  dailySafeSpend: number | null;
  diffVsMonthBudget: number | null;
  realSpendableLimit: number | null;
  unpaidBillsTotal: number;
  freeAfterBills: number | null;
}

export interface CategoryBreakdownItem {
  key: string;
  subcategory?: ExpenseSubcategory;
  category: ExpenseCategory;
  label: string;
  emoji: string;
  total: number;
  count: number;
  sharePct: number;
}

export interface ComputedRecurringBill {
  bill: RecurringBill;
  dueDay: number;
  isPaid: boolean;
  paidExpenseId: string | null;
}

export interface RecurringBillsSummary {
  monthKey: string;
  items: ComputedRecurringBill[];
  totalAmount: number;
  paidTotal: number;
  unpaidTotal: number;
  paidCount: number;
  allPaid: boolean;
}

export function getSavingsShare(needsShare: number, wantsShare: number): number {
  return Math.max(0, round2(1 - needsShare - wantsShare));
}

export function computeYearSummary(
  plan: YearPlan,
  cushionsRecord: Record<string, CushionGoal>,
  incomesRecord: Record<string, IncomeEntry> = {},
  savingsTransfersRecord: Record<string, SavingsTransferEntry> = {},
): YearlySummary {
  const startingBalance = plan.startingBalance.value || 0;
  const needsShare = plan.needsShare.value;
  const wantsShare = plan.wantsShare.value;
  const savingsShare = getSavingsShare(needsShare, wantsShare);
  const kopilkaYieldApr = Math.max(0, Math.min(50, plan.kopilkaYieldApr?.value ?? 0));
  const monthlyRate = kopilkaYieldApr / 100 / 12;

  const yearIncomes = Object.values(incomesRecord).filter(
    (inc) => !inc.deleted && inc.year === plan.year,
  );
  const yearSavings = Object.values(savingsTransfersRecord).filter(
    (s) => !s.deleted && s.year === plan.year,
  );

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

    const monthIncomes = yearIncomes.filter((inc) => inc.monthIndex === i);
    const loggedIncomesTotal = round2(monthIncomes.reduce((s, inc) => s + inc.amount, 0));
    const loggedExtraIncome = round2(
      monthIncomes
        .filter((inc) => inc.includeInBudget && inc.kind !== 'advance' && inc.kind !== 'salary')
        .reduce((s, inc) => s + inc.amount, 0),
    );

    const income = round2(advance + salary + extra + loggedExtraIncome);
    const needsPlan = round2(income * needsShare);
    const wantsPlan = round2(income * wantsShare);
    const savingsPlan = round2(income * savingsShare);
    const saveFromAdvance = round2(advance * savingsShare);
    const saveFromSalary = round2((salary + extra + loggedExtraIncome) * savingsShare);
    const savedActual = round2(
      yearSavings
        .filter((s) => s.monthIndex === i)
        .reduce((sum, s) => sum + (s.direction === 'to_kopilka' ? s.amount : -s.amount), 0),
    );
    const remainingToSave = round2(Math.max(0, savingsPlan - savedActual));
    const extraSaved = round2(Math.max(0, savedActual - savingsPlan));
    const savingsGoalMet = savingsPlan > 0 && savedActual >= savingsPlan;

    const payoutCtx = getBudgetMonthPayoutContext(plan.year, i);

    const prevBaseline =
      i === 0
        ? startingBalance
        : months[i - 1].actualBalance !== null
          ? (months[i - 1].actualBalance as number)
          : months[i - 1].forecastBalance;

    const forecastBalance = round2(prevBaseline + savingsPlan);
    const prevYieldBaseline =
      i === 0
        ? startingBalance
        : months[i - 1].actualBalance !== null
          ? (months[i - 1].actualBalance as number)
          : months[i - 1].forecastWithYield;
    const forecastWithYield =
      monthlyRate === 0
        ? forecastBalance
        : round2(prevYieldBaseline + savingsPlan + (prevYieldBaseline + savingsPlan * 0.5) * monthlyRate);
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
    totalExtra = round2(totalExtra + extra + loggedExtraIncome);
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
      loggedExtraIncome,
      loggedIncomesTotal,
      totalIncome: income,
      needsPlan,
      wantsPlan,
      savingsPlan,
      saveFromAdvance,
      saveFromSalary,
      savedActual,
      remainingToSave,
      extraSaved,
      savingsGoalMet,
      earnedMonthLabel: payoutCtx.earnedMonthLabel,
      earnedMonthShort: payoutCtx.earnedMonthShort,
      advancePaydayLabel: payoutCtx.advanceDateLabel,
      salaryPaydayLabel: payoutCtx.salaryDateLabel,
      prevBaseline,
      forecastBalance,
      forecastWithYield,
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

  const avgMonthlySavings = totalSavingsPlan / 12;
  const finalForecastBalance = months[11]?.forecastBalance ?? startingBalance;
  const finalForecastWithYield = months[11]?.forecastWithYield ?? startingBalance;
  const totalProjectedInterest = round2(finalForecastWithYield - finalForecastBalance);

  const resolveProjectedReachLabel = (target: number, completed: boolean): string | null => {
    if (completed) return 'Выполнено';
    const hit = months.find(
      (m) => (kopilkaYieldApr > 0 ? m.forecastWithYield : m.forecastBalance) >= target,
    );
    if (hit) return `${hit.shortLabel} ${plan.year}`;

    if (avgMonthlySavings <= 0 && monthlyRate === 0) return null;
    let bal = kopilkaYieldApr > 0 ? finalForecastWithYield : finalForecastBalance;
    for (let k = 1; k <= 60; k++) {
      bal =
        monthlyRate === 0
          ? round2(bal + avgMonthlySavings)
          : round2(bal + avgMonthlySavings + (bal + avgMonthlySavings * 0.5) * monthlyRate);
      if (bal >= target) {
        const y = plan.year + Math.floor((11 + k) / 12);
        const mIdx = (11 + k) % 12;
        return `${MONTH_SHORT_RU[mIdx]} ${y}`;
      }
    }
    return null;
  };

  const cushions: CushionStatus[] = activeCushions.map((goal) => {
    const target = Math.max(0, goal.target);
    const remaining = Math.max(0, round2(target - currentBalance));
    const percent =
      target > 0 ? Math.min(100, Math.max(0, round2((currentBalance / target) * 100))) : 100;
    const completed = currentBalance >= target;
    return {
      goal,
      current: currentBalance,
      remaining,
      percent,
      completed,
      projectedReachLabel: resolveProjectedReachLabel(target, completed),
    };
  });

  return {
    year: plan.year,
    startingBalance,
    needsShare,
    wantsShare,
    savingsShare,
    kopilkaYieldApr,
    totalAdvance,
    totalSalary,
    totalExtra,
    totalIncome,
    totalNeedsPlan,
    totalWantsPlan,
    totalSavingsPlan,
    totalSaveFromAdvance,
    totalSaveFromSalary,
    finalForecastBalance,
    finalForecastWithYield,
    totalProjectedInterest,
    currentBalance,
    totalActualGain,
    totalDiffVsPlan,
    filledMonthsCount,
    months,
    cushions,
  };
}

export function computeWeeklyMonth(
  plan: YearPlan,
  computedMonth: ComputedMonth,
  expensesRecord: Record<string, ExpenseEntry>,
  monthIndex: number,
  incomesRecord: Record<string, IncomeEntry> = {},
  savingsTransfersRecord: Record<string, SavingsTransferEntry> = {},
): ComputedWeeklyMonth {
  const needsShare = plan.needsShare.value;
  const wantsShare = plan.wantsShare.value;

  const firstHalfIncome = computedMonth.advance;
  const secondHalfIncome = round2(
    computedMonth.salary + computedMonth.extra + computedMonth.loggedExtraIncome,
  );
  const isSplitByPayouts = firstHalfIncome > 0 && secondHalfIncome > 0;

  const monthExpenses = Object.values(expensesRecord)
    .filter((e) => !e.deleted && e.year === plan.year && e.monthIndex === monthIndex)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const monthIncomes = Object.values(incomesRecord)
    .filter((inc) => !inc.deleted && inc.year === plan.year && inc.monthIndex === monthIndex)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const monthSavings = Object.values(savingsTransfersRecord)
    .filter((s) => !s.deleted && s.year === plan.year && s.monthIndex === monthIndex)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const weekRanges = getMonthWeekRanges(plan.year, monthIndex);

  let carryNeeds = 0;
  let carryWants = 0;

  const weeks: ComputedWeek[] = weekRanges.map((range) => {
    const weekIndex = range.weekIndex;
    let fundingSource: WeekFundingSource = 'equal';
    let needsLimit = round2(computedMonth.needsPlan / 4);
    let wantsLimit = round2(computedMonth.wantsPlan / 4);

    if (isSplitByPayouts) {
      if (weekIndex === 2) {
        // Fresh Salary payout starts a new half-month pool
        carryNeeds = 0;
        carryWants = 0;
      }
      if (weekIndex < 2) {
        fundingSource = 'advance';
        needsLimit = round2((firstHalfIncome * needsShare) / 2);
        wantsLimit = round2((firstHalfIncome * wantsShare) / 2);
      } else {
        fundingSource = 'salary';
        needsLimit = round2((secondHalfIncome * needsShare) / 2);
        wantsLimit = round2((secondHalfIncome * wantsShare) / 2);
      }
    }

    const manual = plan.weeks.find((w) => w.monthIndex === monthIndex && w.weekIndex === weekIndex);
    const manualNeeds = manual?.manualNeeds.value || 0;
    const manualWants = manual?.manualWants.value || 0;
    const comment = manual?.comment.value || '';

    const entries = monthExpenses.filter((e) => e.weekIndex === weekIndex);
    const incomes = monthIncomes.filter((inc) => inc.weekIndex === weekIndex);
    const savingsTransfers = monthSavings.filter((s) => s.weekIndex === weekIndex);

    const loggedNeeds = round2(
      entries.filter((e) => e.category === 'needs').reduce((s, e) => s + e.amount, 0),
    );
    const loggedWants = round2(
      entries.filter((e) => e.category === 'wants').reduce((s, e) => s + e.amount, 0),
    );
    const loggedIncomesTotal = round2(incomes.reduce((s, inc) => s + inc.amount, 0));
    const savedNet = round2(
      savingsTransfers.reduce(
        (s, tr) => s + (tr.direction === 'to_kopilka' ? tr.amount : -tr.amount),
        0,
      ),
    );

    const actualNeeds = round2(manualNeeds + loggedNeeds);
    const actualWants = round2(manualWants + loggedWants);
    const remainingNeeds = round2(needsLimit - actualNeeds);
    const remainingWants = round2(wantsLimit - actualWants);
    const remainingTotal = round2(needsLimit + wantsLimit - (actualNeeds + actualWants));

    const carryoverNeeds = carryNeeds;
    const carryoverWants = carryWants;
    const carryoverTotal = round2(carryoverNeeds + carryoverWants);
    const effectiveNeedsLimit = round2(needsLimit + carryoverNeeds);
    const effectiveWantsLimit = round2(wantsLimit + carryoverWants);
    const effectiveRemainingNeeds = round2(effectiveNeedsLimit - actualNeeds);
    const effectiveRemainingWants = round2(effectiveWantsLimit - actualWants);
    const effectiveRemainingTotal = round2(effectiveRemainingNeeds + effectiveRemainingWants);

    carryNeeds = effectiveRemainingNeeds;
    carryWants = effectiveRemainingWants;

    return {
      weekIndex,
      label: range.label,
      shortLabel: range.shortLabel,
      fundingSource,
      needsLimit,
      wantsLimit,
      manualNeeds,
      manualWants,
      loggedNeeds,
      loggedWants,
      actualNeeds,
      actualWants,
      remainingNeeds,
      remainingWants,
      remainingTotal,
      carryoverNeeds,
      carryoverWants,
      carryoverTotal,
      effectiveNeedsLimit,
      effectiveWantsLimit,
      effectiveRemainingNeeds,
      effectiveRemainingWants,
      effectiveRemainingTotal,
      comment,
      entries,
      incomes,
      loggedIncomesTotal,
      savingsTransfers,
      savedNet,
    };
  });

  return {
    monthIndex,
    isSplitByPayouts,
    needsLimitTotal: round2(weeks.reduce((s, w) => s + w.needsLimit, 0)),
    wantsLimitTotal: round2(weeks.reduce((s, w) => s + w.wantsLimit, 0)),
    needsActualTotal: round2(weeks.reduce((s, w) => s + w.actualNeeds, 0)),
    wantsActualTotal: round2(weeks.reduce((s, w) => s + w.actualWants, 0)),
    remainingTotal: round2(weeks.reduce((s, w) => s + w.remainingTotal, 0)),
    incomesTotal: round2(weeks.reduce((s, w) => s + w.loggedIncomesTotal, 0)),
    savedNetTotal: round2(weeks.reduce((s, w) => s + w.savedNet, 0)),
    weeks,
  };
}

export function computeMonthlyCategoryBreakdown(
  expensesRecord: Record<string, ExpenseEntry>,
  year: number,
  monthIndex: number,
): CategoryBreakdownItem[] {
  const entries = Object.values(expensesRecord).filter(
    (e) => !e.deleted && e.year === year && e.monthIndex === monthIndex,
  );
  const grandTotal = round2(entries.reduce((s, e) => s + e.amount, 0));
  if (grandTotal <= 0) return [];

  const buckets = new Map<string, CategoryBreakdownItem>();
  for (const e of entries) {
    const meta = getExpenseCategoryMeta(e.subcategory);
    const key = e.subcategory ?? (e.category === 'needs' ? 'other_needs' : 'other_wants');
    const existing = buckets.get(key);
    if (existing) {
      existing.total = round2(existing.total + e.amount);
      existing.count++;
    } else {
      buckets.set(key, {
        key,
        subcategory: e.subcategory,
        category: e.category,
        label: meta?.label ?? (e.category === 'needs' ? 'Нужды' : 'Желания'),
        emoji: meta?.emoji ?? (e.category === 'needs' ? '🧾' : '✨'),
        total: round2(e.amount),
        count: 1,
        sharePct: 0,
      });
    }
  }

  return Array.from(buckets.values())
    .map((item) => ({
      ...item,
      sharePct: round2((item.total / grandTotal) * 100),
    }))
    .sort((a, b) => b.total - a.total);
}

export function computeRecurringBillsSummary(
  billsRecord: Record<string, RecurringBill> = {},
  year: number,
  monthIndex: number,
  expensesRecord?: Record<string, ExpenseEntry>,
): RecurringBillsSummary {
  const monthKey = getBillMonthKey(year, monthIndex);
  const maxDay = new Date(year, monthIndex + 1, 0).getDate();
  const activeBills = Object.values(billsRecord)
    .filter((b) => !b.deleted)
    .sort((a, b) => a.dayOfMonth - b.dayOfMonth || a.title.localeCompare(b.title));

  let totalAmount = 0;
  let paidTotal = 0;
  let unpaidTotal = 0;
  let paidCount = 0;

  const items: ComputedRecurringBill[] = activeBills.map((bill) => {
    const rawPaidExpenseId = bill.paidMonths[monthKey] ?? null;
    const isLinkedAlive =
      !expensesRecord ||
      Boolean(
        rawPaidExpenseId &&
          expensesRecord[rawPaidExpenseId] &&
          !expensesRecord[rawPaidExpenseId].deleted,
      );
    const isPaid = Boolean(rawPaidExpenseId && isLinkedAlive);
    const paidExpenseId = isPaid ? rawPaidExpenseId : null;
    totalAmount = round2(totalAmount + bill.amount);
    if (isPaid) {
      paidTotal = round2(paidTotal + bill.amount);
      paidCount++;
    } else {
      unpaidTotal = round2(unpaidTotal + bill.amount);
    }
    return {
      bill,
      dueDay: Math.min(bill.dayOfMonth, maxDay),
      isPaid,
      paidExpenseId,
    };
  });

  return {
    monthKey,
    items,
    totalAmount,
    paidTotal,
    unpaidTotal,
    paidCount,
    allPaid: items.length > 0 && unpaidTotal === 0,
  };
}

export function computeCardSummary(
  doc: BudgetDocument,
  weekly: ComputedWeeklyMonth,
  now = new Date(),
  unpaidBillsTotal = 0,
): CardSummary {
  const anchor = doc.cardBalance?.value ?? null;
  const nextPayday = getNextPayday(now);

  if (!anchor) {
    return {
      anchor: null,
      incomesSinceAnchor: 0,
      expensesSinceAnchor: 0,
      savingsNetSinceAnchor: 0,
      estimatedBalance: null,
      nextPayday,
      dailySafeSpend: null,
      diffVsMonthBudget: null,
      realSpendableLimit: null,
      unpaidBillsTotal: round2(unpaidBillsTotal),
      freeAfterBills: null,
    };
  }

  const expensesSinceAnchor = round2(
    Object.values(doc.expenses)
      .filter((e) => !e.deleted && (e.createdAt ?? e.updatedAt) > anchor.asOf)
      .reduce((s, e) => s + e.amount, 0),
  );

  const incomesSinceAnchor = round2(
    Object.values(doc.incomes ?? {})
      .filter((inc) => !inc.deleted && (inc.createdAt ?? inc.updatedAt) > anchor.asOf)
      .reduce((s, inc) => s + inc.amount, 0),
  );

  const savingsNetSinceAnchor = round2(
    Object.values(doc.savingsTransfers ?? {})
      .filter((s) => !s.deleted && (s.createdAt ?? s.updatedAt) > anchor.asOf)
      .reduce((sum, s) => sum + (s.direction === 'to_kopilka' ? s.amount : -s.amount), 0),
  );

  const estimatedBalance = round2(
    anchor.balance + incomesSinceAnchor - expensesSinceAnchor - savingsNetSinceAnchor,
  );
  const days = Math.max(1, nextPayday.daysUntil);
  const dailySafeSpend = estimatedBalance > 0 ? round2(estimatedBalance / days) : 0;
  const diffVsMonthBudget = round2(estimatedBalance - weekly.remainingTotal);
  const realSpendableLimit = round2(Math.min(estimatedBalance, weekly.remainingTotal));
  const freeAfterBills = round2(estimatedBalance - unpaidBillsTotal);

  return {
    anchor,
    incomesSinceAnchor,
    expensesSinceAnchor,
    savingsNetSinceAnchor,
    estimatedBalance,
    nextPayday,
    dailySafeSpend,
    diffVsMonthBudget,
    realSpendableLimit,
    unpaidBillsTotal: round2(unpaidBillsTotal),
    freeAfterBills,
  };
}
