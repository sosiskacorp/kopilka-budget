import {
  formatDateIso,
  formatLocalTodayIso,
  getCurrentWeekIndex,
  getDaysInMonth,
} from './calendar';
import {
  createEmptyMonth,
  createEmptyWeek,
  createTemplateDocument,
  createYearPlan,
  ts,
} from './factories';

function makeEntryId(prefix: string, now: number): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${now}-${Math.random().toString(36).slice(2, 9)}`;
}
import type {
  BudgetDocument,
  CardBalanceAnchor,
  CushionGoal,
  ExpenseCategory,
  ExpenseEntry,
  ExpenseSubcategory,
  IncomeEntry,
  IncomeKind,
  RecurringBill,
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
  const id = makeEntryId('exp', now);
  const entry: ExpenseEntry = {
    id,
    year: payload.year,
    monthIndex: payload.monthIndex,
    weekIndex: payload.weekIndex,
    category: payload.category,
    subcategory: payload.subcategory,
    amount: payload.amount,
    title: payload.title,
    date: payload.date ?? formatLocalTodayIso(now),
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

  // Unlink any recurring bill whose paidMonths points to this deleted expense
  let nextBills = doc.recurringBills;
  if (doc.recurringBills) {
    let changedBills = false;
    const copy: Record<string, RecurringBill> = { ...doc.recurringBills };
    for (const [billId, bill] of Object.entries(doc.recurringBills)) {
      const entries = Object.entries(bill.paidMonths);
      if (entries.some(([, linkedId]) => linkedId === expenseId)) {
        const nextPaidMonths: Record<string, string> = {};
        for (const [ym, linkedId] of entries) {
          if (linkedId !== expenseId) nextPaidMonths[ym] = linkedId;
        }
        copy[billId] = {
          ...bill,
          paidMonths: nextPaidMonths,
          updatedAt: now,
          deviceId,
        };
        changedBills = true;
      }
    }
    if (changedBills) nextBills = copy;
  }

  return {
    ...doc,
    expenses: {
      ...doc.expenses,
      [expenseId]: { ...existing, deleted: true, updatedAt: now, deviceId },
    },
    ...(nextBills ? { recurringBills: nextBills } : {}),
  };
}

export function addIncome(
  doc: BudgetDocument,
  deviceId: string,
  payload: AddIncomePayload,
  now = Date.now(),
): BudgetDocument {
  const id = makeEntryId('inc', now);
  const entry: IncomeEntry = {
    id,
    year: payload.year,
    monthIndex: payload.monthIndex,
    weekIndex: payload.weekIndex,
    kind: payload.kind,
    amount: payload.amount,
    title: payload.title,
    date: payload.date ?? formatLocalTodayIso(now),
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
  const id = makeEntryId('sav', now);
  const entry: SavingsTransferEntry = {
    id,
    year: payload.year,
    monthIndex: payload.monthIndex,
    weekIndex: payload.weekIndex,
    direction: payload.direction,
    amount: payload.amount,
    title: payload.title,
    date: payload.date ?? formatLocalTodayIso(now),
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
    date: formatLocalTodayIso(now),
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

export type ExpensePatch = Partial<
  Pick<
    ExpenseEntry,
    'year' | 'monthIndex' | 'weekIndex' | 'category' | 'subcategory' | 'amount' | 'title' | 'date'
  >
>;

export type IncomePatch = Partial<
  Pick<
    IncomeEntry,
    | 'year'
    | 'monthIndex'
    | 'weekIndex'
    | 'kind'
    | 'amount'
    | 'title'
    | 'date'
    | 'forYear'
    | 'forMonthIndex'
    | 'includeInBudget'
  >
>;

export type SavingsTransferPatch = Partial<
  Pick<
    SavingsTransferEntry,
    'year' | 'monthIndex' | 'weekIndex' | 'direction' | 'amount' | 'title' | 'date'
  >
>;

export function updateExpense(
  doc: BudgetDocument,
  deviceId: string,
  expenseId: string,
  patch: ExpensePatch,
  now = Date.now(),
): BudgetDocument {
  const existing = doc.expenses[expenseId];
  if (!existing) return doc;
  return {
    ...doc,
    expenses: {
      ...doc.expenses,
      [expenseId]: {
        ...existing,
        ...patch,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: now,
        deviceId,
      },
    },
  };
}

export function toggleExpenseCategory(
  doc: BudgetDocument,
  deviceId: string,
  expenseId: string,
  now = Date.now(),
): BudgetDocument {
  const existing = doc.expenses[expenseId];
  if (!existing || existing.deleted) return doc;
  const nextCategory: ExpenseCategory = existing.category === 'needs' ? 'wants' : 'needs';
  const nextSubcategory: ExpenseSubcategory | undefined =
    existing.subcategory === 'other_needs'
      ? 'other_wants'
      : existing.subcategory === 'other_wants'
        ? 'other_needs'
        : existing.subcategory;
  return updateExpense(
    doc,
    deviceId,
    expenseId,
    { category: nextCategory, subcategory: nextSubcategory },
    now,
  );
}

export function updateIncome(
  doc: BudgetDocument,
  deviceId: string,
  incomeId: string,
  patch: IncomePatch,
  now = Date.now(),
): BudgetDocument {
  const incomes = doc.incomes ?? {};
  const existing = incomes[incomeId];
  if (!existing) return doc;
  return {
    ...doc,
    incomes: {
      ...incomes,
      [incomeId]: {
        ...existing,
        ...patch,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: now,
        deviceId,
      },
    },
  };
}

export function updateSavingsTransfer(
  doc: BudgetDocument,
  deviceId: string,
  transferId: string,
  patch: SavingsTransferPatch,
  now = Date.now(),
): BudgetDocument {
  const savings = doc.savingsTransfers ?? {};
  const existing = savings[transferId];
  if (!existing) return doc;
  return {
    ...doc,
    savingsTransfers: {
      ...savings,
      [transferId]: {
        ...existing,
        ...patch,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: now,
        deviceId,
      },
    },
  };
}

export function setKopilkaYieldApr(
  doc: BudgetDocument,
  deviceId: string,
  year: number,
  apr: number,
  now = Date.now(),
): BudgetDocument {
  const yearKey = String(year);
  const plan = doc.years[yearKey];
  if (!plan) return doc;
  const clamped = Math.max(0, Math.min(50, Number.isFinite(apr) ? Math.round(apr * 100) / 100 : 0));
  return {
    ...doc,
    years: {
      ...doc.years,
      [yearKey]: { ...plan, kopilkaYieldApr: ts(clamped, deviceId, now) },
    },
  };
}

export interface SaveRecurringBillPayload {
  id?: string;
  title: string;
  amount: number;
  dayOfMonth: number;
  category: ExpenseCategory;
  subcategory?: ExpenseSubcategory;
}

export function resetDocumentToTemplate(
  prevDoc: BudgetDocument,
  deviceId: string,
  year = new Date().getFullYear(),
  now = Date.now(),
): BudgetDocument {
  const template = createTemplateDocument(deviceId, year);

  const expenses: Record<string, ExpenseEntry> = {};
  for (const [id, entry] of Object.entries(prevDoc.expenses)) {
    expenses[id] = { ...entry, deleted: true, updatedAt: now, deviceId };
  }

  const incomes: Record<string, IncomeEntry> = {};
  for (const [id, entry] of Object.entries(prevDoc.incomes ?? {})) {
    incomes[id] = { ...entry, deleted: true, updatedAt: now, deviceId };
  }

  const savingsTransfers: Record<string, SavingsTransferEntry> = {};
  for (const [id, entry] of Object.entries(prevDoc.savingsTransfers ?? {})) {
    savingsTransfers[id] = { ...entry, deleted: true, updatedAt: now, deviceId };
  }

  const recurringBills: Record<string, RecurringBill> = {};
  for (const [id, bill] of Object.entries(prevDoc.recurringBills ?? {})) {
    recurringBills[id] = { ...bill, paidMonths: {}, deleted: true, updatedAt: now, deviceId };
  }

  const cushions: Record<string, CushionGoal> = {};
  for (const [id, cushion] of Object.entries(prevDoc.cushions)) {
    if (!template.cushions[id]) {
      cushions[id] = { ...cushion, deleted: true, updatedAt: now, deviceId };
    }
  }
  for (const [id, cushion] of Object.entries(template.cushions)) {
    cushions[id] = { ...cushion, updatedAt: now, deviceId };
  }

  const years: Record<string, BudgetDocument['years'][string]> = {};
  for (const key of Object.keys(prevDoc.years)) {
    years[key] = createYearPlan(Number(key), deviceId, {
      startingBalance: 0,
      needsShare: 0.5,
      wantsShare: 0.3,
      kopilkaYieldApr: 0,
      updatedAt: now,
    });
  }
  const yearKey = String(year);
  if (!years[yearKey]) {
    years[yearKey] = createYearPlan(year, deviceId, {
      startingBalance: 0,
      needsShare: 0.5,
      wantsShare: 0.3,
      kopilkaYieldApr: 0,
      updatedAt: now,
    });
  }

  return {
    schemaVersion: 1,
    activeYear: ts(year, deviceId, now),
    cushions,
    years,
    expenses,
    incomes,
    savingsTransfers,
    recurringBills,
    cardBalance: ts<CardBalanceAnchor | null>(null, deviceId, now),
  };
}

export function saveRecurringBill(
  doc: BudgetDocument,
  deviceId: string,
  payload: SaveRecurringBillPayload,
  now = Date.now(),
): BudgetDocument {
  const bills = doc.recurringBills ?? {};
  const id = payload.id ?? makeEntryId('bill', now);
  const existing = bills[id];
  const dayOfMonth = Math.max(1, Math.min(31, Math.round(payload.dayOfMonth) || 1));
  const entry: RecurringBill = {
    id,
    title: payload.title.trim(),
    amount: Math.max(0, payload.amount),
    dayOfMonth,
    category: payload.category,
    subcategory: payload.subcategory,
    paidMonths: existing?.paidMonths ?? {},
    updatedAt: now,
    deviceId,
  };
  return {
    ...doc,
    recurringBills: { ...bills, [id]: entry },
  };
}

export function deleteRecurringBill(
  doc: BudgetDocument,
  deviceId: string,
  billId: string,
  now = Date.now(),
): BudgetDocument {
  const bills = doc.recurringBills ?? {};
  const existing = bills[billId];
  if (!existing) return doc;
  return {
    ...doc,
    recurringBills: {
      ...bills,
      [billId]: { ...existing, deleted: true, updatedAt: now, deviceId },
    },
  };
}

export function getBillMonthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

export function markRecurringBillPaid(
  doc: BudgetDocument,
  deviceId: string,
  billId: string,
  year: number,
  monthIndex: number,
  now = Date.now(),
): BudgetDocument {
  const bills = doc.recurringBills ?? {};
  const bill = bills[billId];
  if (!bill || bill.deleted) return doc;

  const ym = getBillMonthKey(year, monthIndex);
  const existingExpId = bill.paidMonths[ym];
  if (existingExpId && doc.expenses[existingExpId] && !doc.expenses[existingExpId].deleted) {
    return doc;
  }

  const day = Math.min(bill.dayOfMonth, getDaysInMonth(year, monthIndex));
  const weekIndex = getCurrentWeekIndex(day);
  const date = formatDateIso(year, monthIndex, day);

  const preservedActiveYear = doc.activeYear;
  let nextDoc = doc.years[String(year)] ? doc : ensureYear(doc, deviceId, year, undefined, now).doc;
  if (nextDoc.activeYear !== preservedActiveYear) {
    nextDoc = { ...nextDoc, activeYear: preservedActiveYear };
  }

  const prevIds = new Set(Object.keys(nextDoc.expenses));
  nextDoc = addExpense(
    nextDoc,
    deviceId,
    {
      year,
      monthIndex,
      weekIndex,
      category: bill.category,
      subcategory: bill.subcategory,
      amount: bill.amount,
      title: bill.title,
      date,
    },
    now,
  );

  const newExpenseId = Object.keys(nextDoc.expenses).find((k) => !prevIds.has(k));
  if (!newExpenseId) return nextDoc;

  return {
    ...nextDoc,
    recurringBills: {
      ...(nextDoc.recurringBills ?? {}),
      [billId]: {
        ...bill,
        paidMonths: { ...bill.paidMonths, [ym]: newExpenseId },
        updatedAt: now,
        deviceId,
      },
    },
  };
}

export function unmarkRecurringBillPaid(
  doc: BudgetDocument,
  deviceId: string,
  billId: string,
  year: number,
  monthIndex: number,
  now = Date.now(),
): BudgetDocument {
  const bills = doc.recurringBills ?? {};
  const bill = bills[billId];
  if (!bill || bill.deleted) return doc;

  const ym = getBillMonthKey(year, monthIndex);
  const expId = bill.paidMonths[ym];
  let nextDoc = expId ? deleteExpense(doc, deviceId, expId, now) : doc;

  const nextPaidMonths = { ...bill.paidMonths };
  delete nextPaidMonths[ym];

  return {
    ...nextDoc,
    recurringBills: {
      ...(nextDoc.recurringBills ?? {}),
      [billId]: {
        ...bill,
        paidMonths: nextPaidMonths,
        updatedAt: now,
        deviceId,
      },
    },
  };
}
