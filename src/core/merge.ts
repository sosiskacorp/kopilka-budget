import { createEmptyMonth, createEmptyWeek, normalizeDocument, ts } from './factories';
import type {
  BudgetDocument,
  CardBalanceAnchor,
  CushionGoal,
  ExpenseEntry,
  IncomeEntry,
  MonthInputs,
  RecurringBill,
  SavingsTransferEntry,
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
    kopilkaYieldApr: pickNewer(
      a.kopilkaYieldApr ?? ts(0, 'merge', 0),
      b.kopilkaYieldApr ?? ts(0, 'merge', 0),
    ),
    months,
    weeks,
  };
}

function mergeEntity<T extends { updatedAt: number; deviceId: string }>(a: T, b: T): T {
  if (a.updatedAt > b.updatedAt) return a;
  if (b.updatedAt > a.updatedAt) return b;
  return a.deviceId >= b.deviceId ? a : b;
}

function mergeRecord<T extends { updatedAt: number; deviceId: string }>(
  local: Record<string, T>,
  remote: Record<string, T>,
): Record<string, T> {
  const result: Record<string, T> = { ...local };
  for (const [id, remoteItem] of Object.entries(remote)) {
    const localItem = result[id];
    result[id] = localItem ? mergeEntity(localItem, remoteItem) : remoteItem;
  }
  return result;
}

export function mergeDocuments(localRaw: BudgetDocument, remoteRaw: BudgetDocument): BudgetDocument {
  const local = normalizeDocument(localRaw, localRaw.activeYear?.deviceId ?? 'local');
  const remote = normalizeDocument(remoteRaw, remoteRaw.activeYear?.deviceId ?? 'remote');

  const years: Record<string, YearPlan> = { ...local.years };
  for (const [yearKey, remotePlan] of Object.entries(remote.years)) {
    const localPlan = years[yearKey];
    years[yearKey] = localPlan ? mergeYearPlan(localPlan, remotePlan) : remotePlan;
  }

  return {
    schemaVersion: 1,
    activeYear: pickNewer(local.activeYear, remote.activeYear),
    cushions: mergeRecord<CushionGoal>(local.cushions, remote.cushions),
    years,
    expenses: mergeRecord<ExpenseEntry>(local.expenses, remote.expenses),
    incomes: mergeRecord<IncomeEntry>(local.incomes ?? {}, remote.incomes ?? {}),
    savingsTransfers: mergeRecord<SavingsTransferEntry>(
      local.savingsTransfers ?? {},
      remote.savingsTransfers ?? {},
    ),
    recurringBills: mergeRecord<RecurringBill>(
      local.recurringBills ?? {},
      remote.recurringBills ?? {},
    ),
    cardBalance: pickNewer<CardBalanceAnchor | null>(
      local.cardBalance!,
      remote.cardBalance!,
    ),
  };
}
