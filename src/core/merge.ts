import { createEmptyMonth, createEmptyWeek } from './budgetEngine';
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

export function pickNewer<T>(a: Timestamped<T>, b: Timestamped<T>): Timestamped<T> {
  if (a.updatedAt > b.updatedAt) return a;
  if (b.updatedAt > a.updatedAt) return b;
  return a.deviceId >= b.deviceId ? a : b;
}

function mergeMonth(a: MonthInputs, b: MonthInputs): MonthInputs {
  return {
    monthIndex: a.monthIndex,
    advance: pickNewer(a.advance, b.advance),
    salary: pickNewer(a.salary, b.salary),
    extra: pickNewer(a.extra, b.extra),
    actualBalance: pickNewer(a.actualBalance, b.actualBalance),
    note: pickNewer(a.note, b.note),
  };
}

function mergeWeek(a: WeekManualInputs, b: WeekManualInputs): WeekManualInputs {
  return {
    monthIndex: a.monthIndex,
    weekIndex: a.weekIndex,
    manualNeeds: pickNewer(a.manualNeeds, b.manualNeeds),
    manualWants: pickNewer(a.manualWants, b.manualWants),
    comment: pickNewer(a.comment, b.comment),
  };
}

function mergeYearPlan(a: YearPlan, b: YearPlan): YearPlan {
  const months: MonthInputs[] = [];
  for (let m = 0; m < 12; m++) {
    const ma = a.months[m] ?? createEmptyMonth(m, 'merge', 0);
    const mb = b.months[m] ?? createEmptyMonth(m, 'merge', 0);
    months.push(mergeMonth(ma, mb));
  }

  const weeks: WeekManualInputs[] = [];
  for (let m = 0; m < 12; m++) {
    for (let w = 0; w < 4; w++) {
      const wa =
        a.weeks.find((item) => item.monthIndex === m && item.weekIndex === w) ??
        createEmptyWeek(m, w as WeekIndex, 'merge', 0);
      const wb =
        b.weeks.find((item) => item.monthIndex === m && item.weekIndex === w) ??
        createEmptyWeek(m, w as WeekIndex, 'merge', 0);
      weeks.push(mergeWeek(wa, wb));
    }
  }

  return {
    year: a.year,
    startingBalance: pickNewer(a.startingBalance, b.startingBalance),
    needsShare: pickNewer(a.needsShare, b.needsShare),
    wantsShare: pickNewer(a.wantsShare, b.wantsShare),
    months,
    weeks,
  };
}

function mergeEntity<T extends { updatedAt: number; deviceId: string }>(a: T, b: T): T {
  if (a.updatedAt > b.updatedAt) return a;
  if (b.updatedAt > a.updatedAt) return b;
  return a.deviceId >= b.deviceId ? a : b;
}

export function mergeDocuments(local: BudgetDocument, remote: BudgetDocument): BudgetDocument {
  const cushions: Record<string, CushionGoal> = { ...local.cushions };
  for (const [id, remoteGoal] of Object.entries(remote.cushions)) {
    const localGoal = cushions[id];
    cushions[id] = localGoal ? mergeEntity(localGoal, remoteGoal) : remoteGoal;
  }

  const years: Record<string, YearPlan> = { ...local.years };
  for (const [yearKey, remotePlan] of Object.entries(remote.years)) {
    const localPlan = years[yearKey];
    years[yearKey] = localPlan ? mergeYearPlan(localPlan, remotePlan) : remotePlan;
  }

  const expenses: Record<string, ExpenseEntry> = { ...local.expenses };
  for (const [id, remoteExpense] of Object.entries(remote.expenses)) {
    const localExpense = expenses[id];
    expenses[id] = localExpense ? mergeEntity(localExpense, remoteExpense) : remoteExpense;
  }

  return {
    schemaVersion: 1,
    activeYear: pickNewer(local.activeYear, remote.activeYear),
    cushions,
    years,
    expenses,
  };
}
