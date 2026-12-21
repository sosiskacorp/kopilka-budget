import { describe, expect, it } from 'vitest';
import {
  computeCardSummary,
  computeWeeklyMonth,
  computeYearSummary,
} from '../budgetEngine';
import { addExpense } from '../documentActions';
import { createTemplateDocument } from '../factories';
import {
  applyBankStatementImport,
  parseTbankStatementText,
  previewBankStatementImport,
  type BankImportOptions,
} from '../tbankParser';

const SYNTHETIC_PAGES: string[][] = [
  [
    'АО «ТБанк»',
    'Справка о движении средств',
    'Движение средств за период с 01.09.2026 по 18.12.2026',
    'Сумма доступного остатка на 18.12.2026: 42 150.75 ₽',
    'Дата и время операции Дата списания Сумма в валюте операции Сумма в валюте карты Описание операции Номер карты',
    '18.12.2026 18.12.2026 -540.00 ₽ -540.00 ₽ Оплата товаров и услуг PYATEROCHKA 1111',
    '19:45 19:45 Москва',
    '17.12.2026 17.12.2026 -290.00 ₽ -290.00 ₽ Оплата товаров и услуг ROSTICS 1111',
    '13:12 13:13',
    '16.12.2026 16.12.2026 -8.50 ₽ -8.50 ₽ Перевод для пополнения счета Инвесткопилка —',
    '10:05 10:05',
    '15.12.2026 15.12.2026 +45 000.00 ₽ +45 000.00 ₽ Банковский перевод. ООО "Компания" —',
    '11:00 11:00 Заработная плата',
    '14.12.2026 14.12.2026 -5 000.00 ₽ -5 000.00 ₽ Пополнение Инвесткопилки —',
    '09:30 09:30',
  ],
  [
    'Страница 2 из 2',
    'Продолжение на следующей странице',
    '12.12.2026 12.12.2026 -1 250.00 ₽ -1 250.00 ₽ Оплата товаров и услуг OZON 2222',
    '18:10 18:11',
    '10.12.2026 10.12.2026 -3 000.00 ₽ -3 000.00 ₽ Перевод себе —',
    '15:20 15:20',
    '05.12.2026 05.12.2026 -350.00 ₽ -350.00 ₽ Оплата услуг mBank.MegaFon —',
    '12:00 12:00',
    '03.12.2026 03.12.2026 -720.00 ₽ -720.00 ₽ Оплата товаров и услуг Semeynay apteka 1111',
    '17:05 17:06',
    '30.11.2026 30.11.2026 +35 000.00 ₽ +35 000.00 ₽ Банковский перевод. ООО "Компания" —',
    '16:40 16:40 Заработная плата',
    '25.11.2026 25.11.2026 +640.00 ₽ +640.00 ₽ Кэшбэк за покупки —',
    '08:15 08:15',
    '15.10.2026 15.10.2026 -45.00 ₽ -45.00 ₽ Оплата проезда PROEZD 1111',
    '08:05 08:06',
  ],
];

const DEFAULT_OPTIONS: BankImportOptions = {
  period: 'last_month',
  setCardBalance: true,
  skipKopilkaTransfers: true,
  skipSelfTransfers: true,
  fillEmptyPlanFromPayroll: true,
};

describe('tbankParser', () => {
  it('extracts metadata header, multi-line rows, card numbers, and auto-categories', () => {
    const parsed = parseTbankStatementText(SYNTHETIC_PAGES);

    expect(parsed.statementDate).toBe('2026-12-18');
    expect(parsed.availableBalance).toBe(42150.75);
    expect(parsed.periodStart).toBe('2026-09-01');
    expect(parsed.periodEnd).toBe('2026-12-18');
    expect(parsed.transactions).toHaveLength(12);
    expect(parsed.detectedAdvance).toBe(35000);
    expect(parsed.detectedSalary).toBe(45000);

    const pyat = parsed.transactions.find((t) => t.description.includes('PYATEROCHKA'));
    expect(pyat).toMatchObject({
      date: '2026-12-18',
      time: '19:45',
      direction: 'expense',
      amount: 540,
      cardLast4: '1111',
      expenseCategory: 'needs',
      expenseSubcategory: 'groceries',
      isKopilkaTransfer: false,
      isSelfTransfer: false,
    });
    expect(pyat?.description).toContain('Москва');
    expect(pyat?.description).not.toContain('1111');

    const rostics = parsed.transactions.find((t) => t.description.includes('ROSTICS'));
    expect(rostics).toMatchObject({
      expenseCategory: 'wants',
      expenseSubcategory: 'cafes',
    });

    const ozon = parsed.transactions.find((t) => t.description.includes('OZON'));
    expect(ozon).toMatchObject({
      expenseCategory: 'wants',
      expenseSubcategory: 'shopping',
      cardLast4: '2222',
    });

    const megafon = parsed.transactions.find((t) => t.description.includes('MegaFon'));
    expect(megafon).toMatchObject({
      expenseCategory: 'needs',
      expenseSubcategory: 'telecom',
    });

    const apteka = parsed.transactions.find((t) => t.description.includes('apteka'));
    expect(apteka).toMatchObject({
      expenseCategory: 'needs',
      expenseSubcategory: 'health',
    });

    const proezd = parsed.transactions.find((t) => t.description.includes('PROEZD'));
    expect(proezd).toMatchObject({
      expenseCategory: 'needs',
      expenseSubcategory: 'transport',
    });
  });

  it('detects kopilka transfers, self transfers, and payroll attribution', () => {
    const parsed = parseTbankStatementText(SYNTHETIC_PAGES);

    const kopilka = parsed.transactions.filter((t) => t.isKopilkaTransfer);
    expect(kopilka).toHaveLength(2);

    const selfTx = parsed.transactions.filter((t) => t.isSelfTransfer);
    expect(selfTx).toHaveLength(1);

    const decSalary = parsed.transactions.find((t) => t.date === '2026-12-15');
    expect(decSalary).toMatchObject({
      direction: 'income',
      incomeKind: 'salary',
      forYear: 2026,
      forMonthIndex: 10, // Dec 15 salary pays for November work
    });

    const novAdvance = parsed.transactions.find((t) => t.date === '2026-11-30');
    expect(novAdvance).toMatchObject({
      direction: 'income',
      incomeKind: 'advance',
      forYear: 2026,
      forMonthIndex: 10, // Nov 30 advance is earned in November
    });

    const cashback = parsed.transactions.find((t) => t.date === '2026-11-25');
    expect(cashback).toMatchObject({
      direction: 'income',
      incomeKind: 'cashback',
    });
  });

  it('respects period filtering, deduplicates repeat imports, and avoids card double-counting', () => {
    const parsed = parseTbankStatementText(SYNTHETIC_PAGES);
    let doc = createTemplateDocument('dev-test', 2027);
    doc = addExpense(
      doc,
      'dev-test',
      {
        year: 2027,
        monthIndex: 0,
        weekIndex: 0,
        category: 'needs',
        amount: 999,
        title: 'Существующая ручная запись',
      },
      new Date(2026, 11, 18, 21, 0).getTime(),
    );

    // last_month from 2026-12-18 excludes 2026-10-15 PROEZD (-45), includes Nov 25..Dec 18
    const previewLastMonth = previewBankStatementImport(doc, parsed, DEFAULT_OPTIONS);
    expect(previewLastMonth.skippedKopilkaCount).toBe(2);
    expect(previewLastMonth.skippedKopilkaTotal).toBe(5008.5);
    expect(previewLastMonth.kopilkaToImportCount).toBe(2);
    expect(previewLastMonth.kopilkaToImportTotal).toBe(5008.5);
    expect(previewLastMonth.skippedSelfCount).toBe(1);
    expect(previewLastMonth.expensesCount).toBe(5); // PYATEROCHKA, ROSTICS, OZON, MegaFon, Semeynay
    expect(previewLastMonth.incomesCount).toBe(3); // Dec 15, Nov 30, Nov 25

    const res1 = applyBankStatementImport(
      doc,
      'dev-test',
      parsed,
      DEFAULT_OPTIONS,
      new Date(2026, 11, 18, 22, 0).getTime(),
    );

    expect(res1.addedExpenses).toBe(5);
    expect(res1.addedIncomes).toBe(3);
    expect(res1.addedSavings).toBe(2);
    expect(res1.cardBalanceUpdated).toBe(true);
    expect(res1.planMonthsFilled).toBe(24); // 12 months in 2027 + 12 months in 2026
    expect(Object.values(res1.doc.expenses).some((e) => e.title === 'Существующая ручная запись')).toBe(true);
    expect(res1.doc.years['2027'].months[0].advance.value).toBe(35000);
    expect(res1.doc.years['2027'].months[0].salary.value).toBe(45000);

    // Card balance must equal statement availableBalance with 0 double-counting,
    // and December savedActual reflects imported Kopilka transfers
    const summary2026 = computeYearSummary(
      res1.doc.years['2026'],
      res1.doc.cushions,
      res1.doc.incomes,
      res1.doc.savingsTransfers,
    );
    expect(summary2026.months[11].savedActual).toBe(5008.5);
    const weeklyDec = computeWeeklyMonth(
      res1.doc.years['2026'],
      summary2026.months[11],
      res1.doc.expenses,
      11,
      res1.doc.incomes,
      res1.doc.savingsTransfers,
    );
    expect(weeklyDec.savedNetTotal).toBe(5008.5);
    const card = computeCardSummary(res1.doc, weeklyDec);
    expect(card.estimatedBalance).toBe(42150.75);
    expect(card.expensesSinceAnchor).toBe(0);
    expect(card.incomesSinceAnchor).toBe(0);
    expect(card.savingsNetSinceAnchor).toBe(0);

    // Repeat import with identical options -> 0 duplicates added
    const res2 = applyBankStatementImport(
      res1.doc,
      'dev-test',
      parsed,
      DEFAULT_OPTIONS,
      new Date(2026, 11, 18, 22, 5).getTime(),
    );
    expect(res2.addedExpenses).toBe(0);
    expect(res2.addedIncomes).toBe(0);
    expect(res2.addedSavings).toBe(0);
    expect(res2.skippedDuplicates).toBe(10);

    // Switching period to 'all' picks up older 2026-10-15 operation only once
    const resAll = applyBankStatementImport(
      res1.doc,
      'dev-test',
      parsed,
      { ...DEFAULT_OPTIONS, period: 'all' },
      new Date(2026, 11, 18, 22, 10).getTime(),
    );
    expect(resAll.addedExpenses).toBe(1);
    expect(resAll.addedIncomes).toBe(0);
  });
});
