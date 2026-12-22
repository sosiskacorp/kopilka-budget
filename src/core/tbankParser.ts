import {
  formatDateIso,
  getCurrentWeekIndex,
  getDaysInMonth,
  resolveDefaultPayrollMonth,
} from './calendar';
import {
  getIncomeCategoryMeta,
  suggestExpenseClassification,
  suggestIncomeKind,
} from './categories';
import { ensureYear, setCardBalance, updateMonth } from './documentActions';
import { round2 } from './numbers';
import type {
  BudgetDocument,
  ExpenseCategory,
  ExpenseEntry,
  ExpenseSubcategory,
  IncomeEntry,
  IncomeKind,
  SavingsTransferEntry,
  WeekIndex,
} from './types';

export type BankImportPeriod = 'last_month' | 'last_3_months' | 'all';

export interface ParsedBankTransaction {
  id: string;
  date: string;
  time: string;
  year: number;
  monthIndex: number;
  weekIndex: WeekIndex;
  timestamp: number;
  direction: 'expense' | 'income';
  amount: number;
  description: string;
  cardLast4?: string;
  isKopilkaTransfer: boolean;
  isSelfTransfer: boolean;
  expenseCategory?: ExpenseCategory;
  expenseSubcategory?: ExpenseSubcategory;
  incomeKind?: IncomeKind;
  forYear?: number;
  forMonthIndex?: number;
}

export interface ParsedBankStatement {
  bankName: 'Т-Банк';
  statementDate: string | null;
  availableBalance: number | null;
  periodStart: string | null;
  periodEnd: string | null;
  transactions: ParsedBankTransaction[];
  detectedAdvance: number | null;
  detectedSalary: number | null;
}

export interface BankImportOptions {
  period: BankImportPeriod;
  setCardBalance: boolean;
  skipKopilkaTransfers: boolean;
  importKopilkaAsSavings?: boolean;
  skipSelfTransfers: boolean;
  fillEmptyPlanFromPayroll: boolean;
}

export interface BankImportPreviewStats {
  expensesCount: number;
  expensesTotal: number;
  incomesCount: number;
  incomesTotal: number;
  skippedKopilkaCount: number;
  skippedKopilkaTotal: number;
  kopilkaToImportCount: number;
  kopilkaToImportTotal: number;
  kopilkaDuplicatesCount: number;
  skippedSelfCount: number;
  skippedSelfTotal: number;
  duplicatesCount: number;
  filteredTransactions: ParsedBankTransaction[];
  filteredSavings: ParsedBankTransaction[];
}

export interface BankImportResult {
  doc: BudgetDocument;
  addedExpenses: number;
  addedIncomes: number;
  addedSavings: number;
  skippedDuplicates: number;
  cardBalanceUpdated: boolean;
  planMonthsFilled: number;
  targetYear: number;
  targetMonthIndex: number;
}

const BOILERPLATE_PATTERNS: readonly RegExp[] = [
  /^исх\.\s*№/i,
  /^ао\s*[«"]?тбанк[»"]?/i,
  /^ао\s*[«"]?тинькофф/i,
  /^справка\s+о\s+движении\s+средств/i,
  /^дата\s+и\s+время\s+операции/i,
  /^дата\s+списания/i,
  /^сумма\s+в\s+валюте/i,
  /^описание\s+операции/i,
  /^номер\s+карты/i,
  /^страница\s+\d+\s+из\s+\d+/i,
  /^бик\b/i,
  /^инн\b/i,
  /^кпп\b/i,
  /^огрн\b/i,
  /^корр\.\s*счет/i,
  /^по\s+вопросам/i,
  /^руководитель/i,
  /^подпись/i,
  /^м\.п\./i,
  /^продолжение\s+на\s+следующей/i,
  /^движение\s+средств\s+за\s+период/i,
  /^сумма\s+доступного\s+остатка/i,
  /^операции\s+по\s+(?:счету|договору|карте)/i,
  /^держатель\s+карты/i,
  /^номер\s+лицевого\s+счета/i,
  /^валюта\s+счета/i,
  /^дата\s+заключения\s+договора/i,
  /^итого\b/i,
];

const ROW_START_RE = /^(\d{2}\.\d{2}\.\d{4})\b(.*)$/;
const AMOUNT_TOKEN_RE =
  /([+-]\s*(?:\d{1,3}(?: \d{3})+|\d+)(?:[.,]\d{2})?)(?:\s*(?:₽|RUB|USD|EUR|CNY|BYN|KZT|\$|€))?/gi;
const BALANCE_RE =
  /Сумма\s+доступного\s+остатка\s+на\s+(\d{2}\.\d{2}\.\d{4})\s*:?\s*([+-]?\s*(?:\d{1,3}(?: \d{3})+|\d+)(?:[.,]\d{1,2})?)/i;
const PERIOD_RE = /за\s+период\s+с\s+(\d{2}\.\d{2}\.\d{4})\s+по\s+(\d{2}\.\d{2}\.\d{4})/i;

interface RawRowDraft {
  year: number;
  monthIndex: number;
  day: number;
  isoDate: string;
  time: string | null;
  signedAmount: number;
  descParts: string[];
  cardLast4?: string;
}

function normalizeSpace(input: string): string {
  return input.replace(/[\u00A0\u202F]/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseRuDate(
  ddmmyyyy: string,
): { year: number; monthIndex: number; day: number; iso: string } | null {
  const m = ddmmyyyy.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const monthIndex = Number(m[2]) - 1;
  const year = Number(m[3]);
  if (monthIndex < 0 || monthIndex > 11) return null;
  const maxDay = getDaysInMonth(year, monthIndex);
  if (day < 1 || day > maxDay) return null;
  return { year, monthIndex, day, iso: formatDateIso(year, monthIndex, day) };
}

function parseRuAmount(raw: string): number | null {
  const cleaned = raw.replace(/\s+/g, '').replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? round2(num) : null;
}

function isBoilerplateLine(line: string): boolean {
  return BOILERPLATE_PATTERNS.some((re) => re.test(line));
}

function stripCardSuffix(text: string): { text: string; cardLast4?: string } {
  const match = text.match(/^(.*?)\s+(\d{4}|—)$/);
  if (!match) return { text: text.trim() };
  const suffix = match[2];
  return {
    text: match[1].trim(),
    cardLast4: /^\d{4}$/.test(suffix) ? suffix : undefined,
  };
}

function extractTimeFromPrefix(fragment: string): { time: string | null; rest: string } {
  const m = fragment.match(/^(\d{2}:\d{2})(?:\s+(?:\d{2}:\d{2}|—))?\s*(.*)$/);
  if (m) {
    return { time: m[1], rest: m[2].trim() };
  }
  const dashOnly = fragment.match(/^—\s+(.*)$/);
  if (dashOnly) {
    return { time: null, rest: dashOnly[1].trim() };
  }
  return { time: null, rest: fragment };
}

function hashText(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).slice(0, 6).padStart(4, '0');
}

function tryStartRow(line: string): RawRowDraft | null {
  const startMatch = line.match(ROW_START_RE);
  if (!startMatch) return null;

  const opDate = parseRuDate(startMatch[1]);
  if (!opDate) return null;

  let rest = startMatch[2].trim();
  const timeMatch1 = rest.match(/^(\d{2}:\d{2})\b(.*)$/);
  let time: string | null = null;
  if (timeMatch1) {
    time = timeMatch1[1];
    rest = timeMatch1[2].trim();
  }

  // Strip optional posting date / dash / second time
  const postMatch = rest.match(/^(?:\d{2}\.\d{2}\.\d{4}|—)(?:\s+(\d{2}:\d{2}))?\b(.*)$/);
  if (postMatch) {
    if (!time && postMatch[1]) time = postMatch[1];
    rest = postMatch[2].trim();
  }

  AMOUNT_TOKEN_RE.lastIndex = 0;
  const amountMatches: RegExpExecArray[] = [];
  let m: RegExpExecArray | null;
  while ((m = AMOUNT_TOKEN_RE.exec(rest)) !== null) {
    // Only accept amounts that appear near the beginning (column area) or first 2 amounts
    if (amountMatches.length === 0 && m.index > 48) break;
    amountMatches.push(m);
    if (amountMatches.length >= 2) break;
  }

  if (amountMatches.length === 0) return null;

  // 2nd match is card currency amount when both op-currency & card-currency are present
  const primaryMatch = amountMatches.length >= 2 ? amountMatches[1] : amountMatches[0];
  const signedAmount = parseRuAmount(primaryMatch[1]);
  if (signedAmount === null || signedAmount === 0) return null;

  const afterAmounts = rest.slice(primaryMatch.index + primaryMatch[0].length).trim();
  const { text: cleanStartDesc, cardLast4 } = stripCardSuffix(afterAmounts);

  return {
    year: opDate.year,
    monthIndex: opDate.monthIndex,
    day: opDate.day,
    isoDate: opDate.iso,
    time,
    signedAmount,
    descParts: cleanStartDesc ? [cleanStartDesc] : [],
    cardLast4,
  };
}

function classifyTransaction(
  draft: RawRowDraft,
  description: string,
  occSeq: number,
): ParsedBankTransaction {
  const time = draft.time ?? '12:00';
  const [hh, mm] = time.split(':').map(Number);
  const timestamp = new Date(
    draft.year,
    draft.monthIndex,
    draft.day,
    Number.isFinite(hh) ? hh : 12,
    Number.isFinite(mm) ? mm : 0,
    0,
    0,
  ).getTime();

  const amount = round2(Math.abs(draft.signedAmount));
  const direction: 'expense' | 'income' = draft.signedAmount < 0 ? 'expense' : 'income';
  const lower = description.toLowerCase();

  const isKopilkaTransfer = /инвесткопилк/i.test(lower);
  const isSelfTransfer =
    /перевод себе|между счетами|брокерского счета|снятие наличных/i.test(lower);

  const signedCents = Math.round(draft.signedAmount * 100);
  const normDesc = lower.replace(/\s+/g, ' ').trim();
  const id = `tbank-${draft.isoDate}-${time.replace(':', '')}-${signedCents}-${hashText(normDesc)}-${occSeq}`;

  const weekIndex = getCurrentWeekIndex(draft.day);

  if (direction === 'expense') {
    const suggested = suggestExpenseClassification(description);
    return {
      id,
      date: draft.isoDate,
      time,
      year: draft.year,
      monthIndex: draft.monthIndex,
      weekIndex,
      timestamp,
      direction,
      amount,
      description,
      cardLast4: draft.cardLast4,
      isKopilkaTransfer,
      isSelfTransfer,
      expenseCategory: suggested?.category ?? 'wants',
      expenseSubcategory: suggested?.subcategory ?? 'other_wants',
    };
  }

  let incomeKind: IncomeKind | null = null;
  const isPayrollLike =
    !isSelfTransfer &&
    /банковский перевод|перевод средств от организации|заработная плата|зарплата|аванс/i.test(
      lower,
    ) &&
    amount >= 5000;

  if (isPayrollLike) {
    if (draft.day >= 10 && draft.day <= 20) {
      incomeKind = 'salary';
    } else if (draft.day >= 24) {
      incomeKind = 'advance';
    }
  }

  if (!incomeKind) {
    incomeKind = suggestIncomeKind(description) ?? 'transfer';
  }

  let forYear: number | undefined;
  let forMonthIndex: number | undefined;
  if (incomeKind === 'advance' || incomeKind === 'salary') {
    const payrollTarget = resolveDefaultPayrollMonth(incomeKind, draft.isoDate);
    forYear = payrollTarget.forYear;
    forMonthIndex = payrollTarget.forMonthIndex;
  }

  return {
    id,
    date: draft.isoDate,
    time,
    year: draft.year,
    monthIndex: draft.monthIndex,
    weekIndex,
    timestamp,
    direction,
    amount,
    description,
    cardLast4: draft.cardLast4,
    isKopilkaTransfer,
    isSelfTransfer,
    incomeKind,
    forYear,
    forMonthIndex,
  };
}

/**
 * Pure parser for T-Bank "Справка о движении средств" extracted page lines.
 */
export function parseTbankStatementText(pages: string[][]): ParsedBankStatement {
  let statementDate: string | null = null;
  let availableBalance: number | null = null;
  let periodStart: string | null = null;
  let periodEnd: string | null = null;

  // Scan first 2 pages for metadata header
  const headerLines = pages.slice(0, 2).flat().map(normalizeSpace);
  for (const line of headerLines) {
    if (availableBalance === null) {
      const balMatch = line.match(BALANCE_RE);
      if (balMatch) {
        const parsedDate = parseRuDate(balMatch[1]);
        const parsedBal = parseRuAmount(balMatch[2]);
        if (parsedDate) statementDate = parsedDate.iso;
        if (parsedBal !== null) availableBalance = parsedBal;
      }
    }
    if (!periodStart || !periodEnd) {
      const pMatch = line.match(PERIOD_RE);
      if (pMatch) {
        const d1 = parseRuDate(pMatch[1]);
        const d2 = parseRuDate(pMatch[2]);
        if (d1) periodStart = d1.iso;
        if (d2) periodEnd = d2.iso;
      }
    }
  }

  const drafts: RawRowDraft[] = [];
  let activeDraft: RawRowDraft | null = null;

  const flushActive = () => {
    if (activeDraft) {
      drafts.push(activeDraft);
      activeDraft = null;
    }
  };

  for (const pageLines of pages) {
    for (const rawLine of pageLines) {
      const line = normalizeSpace(rawLine);
      if (!line) continue;

      const started = tryStartRow(line);
      if (started) {
        flushActive();
        activeDraft = started;
        continue;
      }

      if (isBoilerplateLine(line)) {
        flushActive();
        continue;
      }

      if (!activeDraft) continue;

      const { time, rest } = extractTimeFromPrefix(line);
      if (!activeDraft.time && time) {
        activeDraft.time = time;
      }

      if (rest) {
        if (!activeDraft.cardLast4) {
          const { text, cardLast4 } = stripCardSuffix(rest);
          if (cardLast4) activeDraft.cardLast4 = cardLast4;
          if (text) activeDraft.descParts.push(text);
        } else {
          activeDraft.descParts.push(rest);
        }
      }
    }
  }
  flushActive();

  const occMap = new Map<string, number>();
  const transactions: ParsedBankTransaction[] = drafts.map((draft) => {
    const joined = normalizeSpace(draft.descParts.join(' ')) || (
      draft.signedAmount < 0 ? 'Оплата по карте' : 'Поступление на карту'
    );
    const dedupKey = `${draft.isoDate}|${draft.time ?? '12:00'}|${Math.round(draft.signedAmount * 100)}|${joined.toLowerCase()}`;
    const seq = (occMap.get(dedupKey) ?? 0) + 1;
    occMap.set(dedupKey, seq);
    return classifyTransaction(draft, joined, seq);
  });

  // Sort chronologically ascending so latest payroll detection picks most recent
  const sorted = [...transactions].sort((a, b) => a.timestamp - b.timestamp);

  let detectedAdvance: number | null = null;
  let detectedSalary: number | null = null;
  for (const tx of sorted) {
    if (tx.direction === 'income' && !tx.isSelfTransfer && !tx.isKopilkaTransfer) {
      if (tx.incomeKind === 'advance') detectedAdvance = tx.amount;
      if (tx.incomeKind === 'salary') detectedSalary = tx.amount;
    }
  }

  return {
    bankName: 'Т-Банк',
    statementDate,
    availableBalance,
    periodStart,
    periodEnd,
    transactions: sorted,
    detectedAdvance,
    detectedSalary,
  };
}

function getPeriodCutoffIso(parsed: ParsedBankStatement, period: BankImportPeriod): string | null {
  if (period === 'all' || parsed.transactions.length === 0) return null;
  const maxTxDate = parsed.transactions[parsed.transactions.length - 1]?.date;
  const anchorIso = parsed.periodEnd ?? parsed.statementDate ?? maxTxDate;
  if (!anchorIso) return null;

  const [y, m, d] = anchorIso.split('-').map(Number);
  const anchorDate = new Date(y, m - 1, d);
  const lookbackDays = period === 'last_month' ? 31 : 92;
  anchorDate.setDate(anchorDate.getDate() - lookbackDays);
  return formatDateIso(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate());
}

export function previewBankStatementImport(
  doc: BudgetDocument,
  parsed: ParsedBankStatement,
  options: BankImportOptions,
): BankImportPreviewStats {
  const cutoffIso = getPeriodCutoffIso(parsed, options.period);
  const inPeriod = cutoffIso
    ? parsed.transactions.filter((tx) => tx.date >= cutoffIso)
    : parsed.transactions;

  const filteredTransactions: ParsedBankTransaction[] = [];
  const filteredSavings: ParsedBankTransaction[] = [];
  let expensesCount = 0;
  let expensesTotal = 0;
  let incomesCount = 0;
  let incomesTotal = 0;
  let skippedKopilkaCount = 0;
  let skippedKopilkaTotal = 0;
  let kopilkaToImportCount = 0;
  let kopilkaToImportTotal = 0;
  let kopilkaDuplicatesCount = 0;
  let skippedSelfCount = 0;
  let skippedSelfTotal = 0;
  let duplicatesCount = 0;

  for (const tx of inPeriod) {
    if (options.skipKopilkaTransfers && tx.isKopilkaTransfer) {
      skippedKopilkaCount++;
      skippedKopilkaTotal = round2(skippedKopilkaTotal + tx.amount);
      if (options.importKopilkaAsSavings !== false) {
        const savId = `sav-${tx.id}`;
        const existingSav = doc.savingsTransfers?.[savId];
        if (existingSav && !existingSav.deleted) {
          kopilkaDuplicatesCount++;
          duplicatesCount++;
        } else {
          kopilkaToImportCount++;
          kopilkaToImportTotal = round2(
            kopilkaToImportTotal + (tx.direction === 'expense' ? tx.amount : -tx.amount),
          );
          filteredSavings.push(tx);
        }
      }
      continue;
    }
    if (options.skipSelfTransfers && tx.isSelfTransfer) {
      skippedSelfCount++;
      skippedSelfTotal = round2(skippedSelfTotal + tx.amount);
      continue;
    }

    const exists =
      tx.direction === 'expense'
        ? Boolean(doc.expenses[tx.id] && !doc.expenses[tx.id].deleted)
        : Boolean(doc.incomes?.[tx.id] && !doc.incomes[tx.id].deleted);
    if (exists) {
      duplicatesCount++;
      continue;
    }

    filteredTransactions.push(tx);
    if (tx.direction === 'expense') {
      expensesCount++;
      expensesTotal = round2(expensesTotal + tx.amount);
    } else {
      incomesCount++;
      incomesTotal = round2(incomesTotal + tx.amount);
    }
  }

  return {
    expensesCount,
    expensesTotal,
    incomesCount,
    incomesTotal,
    skippedKopilkaCount,
    skippedKopilkaTotal,
    kopilkaToImportCount,
    kopilkaToImportTotal,
    kopilkaDuplicatesCount,
    skippedSelfCount,
    skippedSelfTotal,
    duplicatesCount,
    filteredTransactions,
    filteredSavings,
  };
}

export function applyBankStatementImport(
  doc: BudgetDocument,
  deviceId: string,
  parsed: ParsedBankStatement,
  options: BankImportOptions,
  now = Date.now(),
): BankImportResult {
  const preview = previewBankStatementImport(doc, parsed, options);

  let nextDoc = doc;
  const nextExpenses: Record<string, ExpenseEntry> = { ...doc.expenses };
  const nextIncomes: Record<string, IncomeEntry> = { ...(doc.incomes ?? {}) };
  const nextSavings: Record<string, SavingsTransferEntry> = { ...(doc.savingsTransfers ?? {}) };

  let addedExpenses = 0;
  let addedIncomes = 0;
  let addedSavings = 0;
  let maxImportedTimestamp = 0;
  const yearsTouched = new Set<number>();

  for (const tx of preview.filteredTransactions) {
    yearsTouched.add(tx.year);
    const createdAt = Math.min(tx.timestamp, now);
    if (createdAt > maxImportedTimestamp) {
      maxImportedTimestamp = createdAt;
    }

    if (tx.direction === 'expense') {
      nextExpenses[tx.id] = {
        id: tx.id,
        year: tx.year,
        monthIndex: tx.monthIndex,
        weekIndex: tx.weekIndex,
        category: tx.expenseCategory ?? 'wants',
        subcategory: tx.expenseSubcategory ?? 'other_wants',
        amount: tx.amount,
        title: tx.description,
        date: tx.date,
        createdAt,
        updatedAt: now,
        deviceId,
      };
      addedExpenses++;
    } else {
      const kind: IncomeKind = tx.incomeKind ?? 'transfer';
      const meta = getIncomeCategoryMeta(kind);
      nextIncomes[tx.id] = {
        id: tx.id,
        year: tx.year,
        monthIndex: tx.monthIndex,
        weekIndex: tx.weekIndex,
        kind,
        amount: tx.amount,
        title: tx.description,
        date: tx.date,
        forYear: tx.forYear,
        forMonthIndex: tx.forMonthIndex,
        includeInBudget: meta.defaultIncludeInBudget,
        createdAt,
        updatedAt: now,
        deviceId,
      };
      addedIncomes++;
    }
  }

  for (const tx of preview.filteredSavings) {
    yearsTouched.add(tx.year);
    const createdAt = Math.min(tx.timestamp, now);
    if (createdAt > maxImportedTimestamp) {
      maxImportedTimestamp = createdAt;
    }
    const savId = `sav-${tx.id}`;
    nextSavings[savId] = {
      id: savId,
      year: tx.year,
      monthIndex: tx.monthIndex,
      weekIndex: tx.weekIndex,
      direction: tx.direction === 'expense' ? 'to_kopilka' : 'from_kopilka',
      amount: tx.amount,
      title: tx.description,
      date: tx.date,
      createdAt,
      updatedAt: now,
      deviceId,
    };
    addedSavings++;
  }

  const preservedActiveYear = doc.activeYear;
  for (const year of yearsTouched) {
    if (!nextDoc.years[String(year)]) {
      nextDoc = ensureYear(nextDoc, deviceId, year, undefined, now).doc;
    }
  }

  nextDoc = {
    ...nextDoc,
    activeYear: preservedActiveYear,
    expenses: nextExpenses,
    incomes: nextIncomes,
    savingsTransfers: nextSavings,
  };

  let planMonthsFilled = 0;
  if (
    options.fillEmptyPlanFromPayroll &&
    (parsed.detectedAdvance !== null || parsed.detectedSalary !== null)
  ) {
    const planYears = new Set<number>([preservedActiveYear.value, ...yearsTouched]);
    for (const yr of planYears) {
      const plan = nextDoc.years[String(yr)];
      if (!plan) continue;
      for (let m = 0; m < 12; m++) {
        const currentMonth = plan.months[m];
        if (!currentMonth) continue;
        const patch: { advance?: number; salary?: number } = {};
        if (currentMonth.advance.value === 0 && parsed.detectedAdvance !== null) {
          patch.advance = parsed.detectedAdvance;
        }
        if (currentMonth.salary.value === 0 && parsed.detectedSalary !== null) {
          patch.salary = parsed.detectedSalary;
        }
        if (patch.advance !== undefined || patch.salary !== undefined) {
          nextDoc = updateMonth(nextDoc, deviceId, yr, m, patch, now);
          planMonthsFilled++;
        }
      }
    }
  }

  let cardBalanceUpdated = false;
  if (options.setCardBalance && parsed.availableBalance !== null) {
    const anchorTimestamp = Math.max(now, maxImportedTimestamp);
    nextDoc = setCardBalance(nextDoc, deviceId, parsed.availableBalance, anchorTimestamp);
    if (parsed.statementDate && nextDoc.cardBalance?.value) {
      nextDoc = {
        ...nextDoc,
        cardBalance: {
          ...nextDoc.cardBalance,
          value: {
            ...nextDoc.cardBalance.value,
            date: parsed.statementDate,
          },
        },
      };
    }
    cardBalanceUpdated = true;
  }

  const latestTx =
    preview.filteredTransactions[preview.filteredTransactions.length - 1] ??
    preview.filteredSavings[preview.filteredSavings.length - 1];
  return {
    doc: nextDoc,
    addedExpenses,
    addedIncomes,
    addedSavings,
    skippedDuplicates: preview.duplicatesCount,
    cardBalanceUpdated,
    planMonthsFilled,
    targetYear: latestTx?.year ?? nextDoc.activeYear.value,
    targetMonthIndex: latestTx?.monthIndex ?? 0,
  };
}
