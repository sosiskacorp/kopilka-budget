import { createEmptyMonth, createEmptyWeek, createYearPlan, ts } from './factories';
import type {
  BudgetDocument,
  CushionGoal,
  ExpenseCategory,
  ExpenseEntry,
  WeekIndex,
} from './types';

export interface AddExpensePayload {
  year: number;
  monthIndex: number;
  weekIndex: WeekIndex;
  category: ExpenseCategory;
  amount: number;
  title: string;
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
    amount: payload.amount,
    title: payload.title,
    date: new Date(now).toISOString().slice(0, 10),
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
  return {
    ...doc,
    years: { ...doc.years, [yearKey]: { ...plan, months } },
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

export function addNextYear(
  doc: BudgetDocument,
  deviceId: string,
  finalForecastBalance: number,
  now = Date.now(),
): { doc: BudgetDocument; nextYear: number } {
  const currentYear = doc.activeYear.value;
  const years = Object.keys(doc.years).map(Number);
  const nextYear = Math.max(...years, currentYear) + 1;
  const prevPlan = doc.years[String(currentYear)];
  const newPlan = createYearPlan(nextYear, deviceId, {
    startingBalance: finalForecastBalance,
    needsShare: prevPlan?.needsShare.value ?? 0.5,
    wantsShare: prevPlan?.wantsShare.value ?? 0.3,
    defaultAdvance: prevPlan?.months[11]?.advance.value ?? 0,
    defaultSalary: prevPlan?.months[11]?.salary.value ?? 0,
    updatedAt: now,
  });
  return {
    nextYear,
    doc: {
      ...doc,
      activeYear: ts(nextYear, deviceId, now),
      years: { ...doc.years, [String(nextYear)]: newPlan },
    },
  };
}
