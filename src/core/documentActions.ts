import { createEmptyMonth, createEmptyWeek, createYearPlan, ts } from './factories';
import type {
  BudgetDocument,
  CardBalanceAnchor,
  CushionGoal,
  ExpenseCategory,
  ExpenseEntry,
  ExpenseSubcategory,
  IncomeEntry,
  IncomeKind,
  SavingsDirection,
  SavingsTransferEntry,
  WeekIndex,
} from './types';

export interface AddExpensePayload {
  year: number;
  monthIndex: number;
  weekIndex: WeekIndex;
  category: ExpenseCategory;
  subcategory?: ExpenseSubcategory;
  amount: number;
  title: string;
  date?: string;
}

export interface AddIncomePayload {
  year: number;
  monthIndex: number;
  weekIndex: WeekIndex;
  kind: IncomeKind;
  amount: number;
  title: string;
  date?: string;
  forYear?: number;
  forMonthIndex?: number;
  includeInBudget: boolean;
}

export interface AddSavingsTransferPayload {
  year: number;
  monthIndex: number;
  weekIndex: WeekIndex;
  direction: SavingsDirection;
  amount: number;
  title: string;
  date?: string;
}

export interface MonthPatch {
  advance?: number;
  salary?: number;
  extra?: number;
  actualBalance?: number | null;
  note?: string;
}

export interface WeekManualPatch {
  manualNeeds?: number;
  manualWants?: number;
  comment?: string;
}

export function addExpense(
  doc: BudgetDocument,
  deviceId: string,
  payload: AddExpensePayload,
  now = Date.now(),
): BudgetDocument {
  const id = `exp-${now}-${Math.random().toString(36).slice(2, 7)}`;
  const entry: ExpenseEntry = {
    id,
    year: payload.year,
    monthIndex: payload.monthIndex,
    weekIndex: payload.weekIndex,
    category: payload.category,
    subcategory: payload.subcategory,
    amount: payload.amount,
    title: payload.title,
    date: payload.date ?? new Date(now).toISOString().slice(0, 10),
    createdAt: now,
    updatedAt: now,
    deviceId,
  };
  return {
    ...doc,
    expenses: { ...doc.expenses, [id]: entry },
  };
}

export function deleteExpense(
  doc: BudgetDocument,
  deviceId: string,
  expenseId: string,
  now = Date.now(),
): BudgetDocument {
  const existing = doc.expenses[expenseId];
  if (!existing) return doc;
  return {
    ...doc,
    expenses: {
      ...doc.expenses,
      [expenseId]: { ...existing, deleted: true, updatedAt: now, deviceId },
    },
  };
}

export function addIncome(
  doc: BudgetDocument,
  deviceId: string,
  payload: AddIncomePayload,
  now = Date.now(),
): BudgetDocument {
  const id = `inc-${now}-${Math.random().toString(36).slice(2, 7)}`;
  const entry: IncomeEntry = {
    id,
    year: payload.year,
    monthIndex: payload.monthIndex,
    weekIndex: payload.weekIndex,
    kind: payload.kind,
    amount: payload.amount,
    title: payload.title,
    date: payload.date ?? new Date(now).toISOString().slice(0, 10),
    forYear: payload.forYear,
    forMonthIndex: payload.forMonthIndex,
    includeInBudget: payload.includeInBudget,
    createdAt: now,
    updatedAt: now,
    deviceId,
  };
  return {
    ...doc,
    incomes: { ...(doc.incomes ?? {}), [id]: entry },
  };
}

export function deleteIncome(
  doc: BudgetDocument,
  deviceId: string,
  incomeId: string,
  now = Date.now(),
): BudgetDocument {
  const incomes = doc.incomes ?? {};
  const existing = incomes[incomeId];
  if (!existing) return doc;
  return {
    ...doc,
    incomes: {
      ...incomes,
      [incomeId]: { ...existing, deleted: true, updatedAt: now, deviceId },
    },
  };
}

export function addSavingsTransfer(
  doc: BudgetDocument,
  deviceId: string,
  payload: AddSavingsTransferPayload,
  now = Date.now(),
): BudgetDocument {
  const id = `sav-${now}-${Math.random().toString(36).slice(2, 7)}`;
  const entry: SavingsTransferEntry = {
    id,
    year: payload.year,
    monthIndex: payload.monthIndex,
    weekIndex: payload.weekIndex,
    direction: payload.direction,
    amount: payload.amount,
    title: payload.title,
    date: payload.date ?? new Date(now).toISOString().slice(0, 10),
    createdAt: now,
    updatedAt: now,
    deviceId,
  };
  return {
    ...doc,
    savingsTransfers: { ...(doc.savingsTransfers ?? {}), [id]: entry },
  };
}

export function deleteSavingsTransfer(
  doc: BudgetDocument,
  deviceId: string,
  transferId: string,
  now = Date.now(),
): BudgetDocument {
  const savings = doc.savingsTransfers ?? {};
  const existing = savings[transferId];
  if (!existing) return doc;
  return {
    ...doc,
    savingsTransfers: {
      ...savings,
      [transferId]: { ...existing, deleted: true, updatedAt: now, deviceId },
    },
  };
}

export function setCardBalance(
  doc: BudgetDocument,
  deviceId: string,
  balance: number,
  now = Date.now(),
): BudgetDocument {
  const anchor: CardBalanceAnchor = {
    balance,
    asOf: now,
    date: new Date(now).toISOString().slice(0, 10),
  };
  return {
    ...doc,
    cardBalance: ts<CardBalanceAnchor | null>(anchor, deviceId, now),
  };
}

export function updateMonth(
  doc: BudgetDocument,
  deviceId: string,
  year: number,
  monthIndex: number,
  patch: MonthPatch,
  now = Date.now(),
): BudgetDocument {
  const yearKey = String(year);
  const plan = doc.years[yearKey] ?? createYearPlan(year, deviceId, { updatedAt: now });
  const months = [...plan.months];
  const current = months[monthIndex] ?? createEmptyMonth(monthIndex, deviceId, now);
  months[monthIndex] = {
    ...current,
    advance: patch.advance !== undefined ? ts(patch.advance, deviceId, now) : current.advance,
    salary: patch.salary !== undefined ? ts(patch.salary, deviceId, now) : current.salary,
    extra: patch.extra !== undefined ? ts(patch.extra, deviceId, now) : current.extra,
    actualBalance:
      patch.actualBalance !== undefined
        ? ts(patch.actualBalance, deviceId, now)
        : current.actualBalance,
    note: patch.note !== undefined ? ts(patch.note, deviceId, now) : current.note,
  };
  const nextYears = { ...doc.years, [yearKey]: { ...plan, months } };

  // Carry over December actual balance to next year's startingBalance if next year exists
  if (monthIndex === 11 && typeof patch.actualBalance === 'number') {
    const nextYearKey = String(year + 1);
    const nextPlan = nextYears[nextYearKey];
    if (nextPlan) {
      nextYears[nextYearKey] = {
        ...nextPlan,
        startingBalance: ts(patch.actualBalance, deviceId, now),
      };
    }
  }

  return {
    ...doc,
    years: nextYears,
  };
}

export function updateWeekManual(
  doc: BudgetDocument,
  deviceId: string,
  year: number,
  monthIndex: number,
  weekIndex: WeekIndex,
  patch: WeekManualPatch,
  now = Date.now(),
): BudgetDocument {
  const yearKey = String(year);
  const plan = doc.years[yearKey] ?? createYearPlan(year, deviceId, { updatedAt: now });
  const weeks = [...plan.weeks];
  const idx = weeks.findIndex((w) => w.monthIndex === monthIndex && w.weekIndex === weekIndex);
  const existing = idx >= 0 ? weeks[idx] : createEmptyWeek(monthIndex, weekIndex, deviceId, now);
  const updated = {
    ...existing,
    manualNeeds:
      patch.manualNeeds !== undefined ? ts(patch.manualNeeds, deviceId, now) : existing.manualNeeds,
    manualWants:
      patch.manualWants !== undefined ? ts(patch.manualWants, deviceId, now) : existing.manualWants,
    comment: patch.comment !== undefined ? ts(patch.comment, deviceId, now) : existing.comment,
  };
  if (idx >= 0) weeks[idx] = updated;
  else weeks.push(updated);

  return {
    ...doc,
    years: { ...doc.years, [yearKey]: { ...plan, weeks } },
  };
}

export function setYearShares(
  doc: BudgetDocument,
  deviceId: string,
  year: number,
  needsShare: number,
  wantsShare: number,
  now = Date.now(),
): BudgetDocument {
  const yearKey = String(year);
  const plan = doc.years[yearKey];
  if (!plan) return doc;
  return {
    ...doc,
    years: {
      ...doc.years,
      [yearKey]: {
        ...plan,
        needsShare: ts(needsShare, deviceId, now),
        wantsShare: ts(wantsShare, deviceId, now),
      },
    },
  };
}

export function updateStartingBalance(
  doc: BudgetDocument,
  deviceId: string,
  year: number,
  val: number,
  now = Date.now(),
): BudgetDocument {
  const yearKey = String(year);
  const plan = doc.years[yearKey];
  if (!plan) return doc;
  return {
    ...doc,
    years: {
      ...doc.years,
      [yearKey]: { ...plan, startingBalance: ts(val, deviceId, now) },
    },
  };
}

export function saveCushion(
  doc: BudgetDocument,
  deviceId: string,
  goal: Partial<CushionGoal> & { id?: string; title: string; target: number },
  now = Date.now(),
): BudgetDocument {
  const id = goal.id ?? `cushion-${now}`;
  const existing = doc.cushions[id];
  const nextOrder =
    goal.order ??
    existing?.order ??
    Object.values(doc.cushions).filter((c) => !c.deleted).length + 1;
  return {
    ...doc,
    cushions: {
      ...doc.cushions,
      [id]: {
        id,
        title: goal.title,
        subtitle: goal.subtitle ?? existing?.subtitle ?? '',
        target: goal.target,
        order: nextOrder,
        updatedAt: now,
        deviceId,
      },
    },
  };
}

export function deleteCushion(
  doc: BudgetDocument,
  deviceId: string,
  id: string,
  now = Date.now(),
): BudgetDocument {
  const existing = doc.cushions[id];
  if (!existing) return doc;
  return {
    ...doc,
    cushions: {
      ...doc.cushions,
      [id]: { ...existing, deleted: true, updatedAt: now, deviceId },
    },
  };
}

export function setActiveYear(
  doc: BudgetDocument,
  deviceId: string,
  year: number,
  now = Date.now(),
): BudgetDocument {
  return { ...doc, activeYear: ts(year, deviceId, now) };
}

export function ensureYear(
  doc: BudgetDocument,
  deviceId: string,
  targetYear: number,
  options?: { startingBalance?: number },
  now = Date.now(),
): { doc: BudgetDocument; created: boolean } {
  const key = String(targetYear);
  if (doc.years[key]) {
    return {
      created: false,
      doc: { ...doc, activeYear: ts(targetYear, deviceId, now) },
    };
  }

  const refPlan = doc.years[String(doc.activeYear.value)] ?? Object.values(doc.years)[0];
  const refMonth = refPlan?.months[0];
  const newPlan = createYearPlan(targetYear, deviceId, {
    startingBalance: options?.startingBalance ?? refPlan?.startingBalance.value ?? 0,
    needsShare: refPlan?.needsShare.value ?? 0.5,
    wantsShare: refPlan?.wantsShare.value ?? 0.3,
    defaultAdvance: refMonth?.advance.value ?? 0,
    defaultSalary: refMonth?.salary.value ?? 0,
    updatedAt: now,
  });

  return {
    created: true,
    doc: {
      ...doc,
      activeYear: ts(targetYear, deviceId, now),
      years: { ...doc.years, [key]: newPlan },
    },
  };
}

export function addNextYear(
  doc: BudgetDocument,
  deviceId: string,
  finalForecastBalance: number,
  now = Date.now(),
): { doc: BudgetDocument; nextYear: number } {
  const currentYear = doc.activeYear.value;
  const years = Object.keys(doc.years).map(Number);
  const nextYear = Math.max(...years, currentYear) + 1;
  const { doc: updated } = ensureYear(
    doc,
    deviceId,
    nextYear,
    { startingBalance: finalForecastBalance },
    now,
  );
  return { doc: updated, nextYear };
}
