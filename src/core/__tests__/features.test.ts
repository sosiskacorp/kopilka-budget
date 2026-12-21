import { describe, expect, it } from 'vitest';
import {
  computeCardSummary,
  computeMonthlyCategoryBreakdown,
  computeRecurringBillsSummary,
  computeWeeklyMonth,
  computeYearSummary,
} from '../budgetEngine';
import {
  addExpense,
  markRecurringBillPaid,
  saveRecurringBill,
  setCardBalance,
  setKopilkaYieldApr,
  toggleExpenseCategory,
  unmarkRecurringBillPaid,
  updateExpense,
} from '../documentActions';
import { createTemplateDocument, createYearPlan, normalizeDocument } from '../factories';
import { mergeDocuments } from '../merge';
import { buildQuickAddTemplateUrl, parseQuickAddParams } from '../quickAddUrl';
import type { BudgetDocument } from '../types';

describe('daily-driver features (1-6)', () => {
  it('updates and toggles expense category while preserving createdAt (no card balance drift)', () => {
    let doc = createTemplateDocument('d1', 2027);
    doc = setCardBalance(doc, 'd1', 10000, 1000);
    doc = addExpense(
      doc,
      'd1',
      {
        year: 2027,
        monthIndex: 0,
        weekIndex: 0,
        category: 'needs',
        subcategory: 'other_needs',
        amount: 500,
        title: 'Перевод другу',
        date: '2027-01-03',
      },
      500, // BEFORE anchor
    );

    const expId = Object.keys(doc.expenses)[0];
    doc = updateExpense(doc, 'd1', expId, { amount: 700, title: 'Обед с другом' }, 2000);
    expect(doc.expenses[expId].createdAt).toBe(500);
    expect(doc.expenses[expId].amount).toBe(700);
    expect(doc.expenses[expId].title).toBe('Обед с другом');

    doc = toggleExpenseCategory(doc, 'd1', expId, 2500);
    expect(doc.expenses[expId].category).toBe('wants');
    expect(doc.expenses[expId].subcategory).toBe('other_wants');
    expect(doc.expenses[expId].createdAt).toBe(500);

    const sum = computeYearSummary(doc.years['2027'], doc.cushions);
    const weekly = computeWeeklyMonth(doc.years['2027'], sum.months[0], doc.expenses, 0);
    const card = computeCardSummary(doc, weekly);
    expect(card.estimatedBalance).toBe(10000);
    expect(card.expensesSinceAnchor).toBe(0);
  });

  it('computes monthly category breakdown sorted by total descending with percentages', () => {
    let doc = createTemplateDocument('d1', 2027);
    doc = addExpense(doc, 'd1', {
      year: 2027,
      monthIndex: 0,
      weekIndex: 0,
      category: 'needs',
      subcategory: 'groceries',
      amount: 3000,
      title: 'Продукты 1',
    });
    doc = addExpense(doc, 'd1', {
      year: 2027,
      monthIndex: 0,
      weekIndex: 1,
      category: 'needs',
      subcategory: 'groceries',
      amount: 1000,
      title: 'Продукты 2',
    });
    doc = addExpense(doc, 'd1', {
      year: 2027,
      monthIndex: 0,
      weekIndex: 1,
      category: 'wants',
      subcategory: 'cafes',
      amount: 1000,
      title: 'Кофе',
    });

    const items = computeMonthlyCategoryBreakdown(doc.expenses, 2027, 0);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ key: 'groceries', total: 4000, count: 2, sharePct: 80 });
    expect(items[1]).toMatchObject({ key: 'cafes', total: 1000, count: 1, sharePct: 20 });
  });

  it('carries over unused/overspent budget inside half-month payout pools and resets at salary', () => {
    let doc = createTemplateDocument('d1', 2027);
    doc.years['2027'] = createYearPlan(2027, 'd1', {
      defaultAdvance: 20000, // W1 & W2: needs 5000, wants 3000 each
      defaultSalary: 40000, // W3 & W4: needs 10000, wants 6000 each
    });
    // Overspend W1 needs by 2000 (7000 spent vs 5000 limit)
    doc = addExpense(doc, 'd1', {
      year: 2027,
      monthIndex: 0,
      weekIndex: 0,
      category: 'needs',
      amount: 7000,
      title: 'Крупная покупка',
    });

    const sum = computeYearSummary(doc.years['2027'], doc.cushions);
    const weekly = computeWeeklyMonth(doc.years['2027'], sum.months[0], doc.expenses, 0);

    // W2 inherits -2000 carryover on needs -> effective limit 3000
    expect(weekly.weeks[1].carryoverNeeds).toBe(-2000);
    expect(weekly.weeks[1].effectiveNeedsLimit).toBe(3000);
    // Static limit stays intact
    expect(weekly.weeks[1].needsLimit).toBe(5000);
    // W3 resets cleanly at fresh Salary payout!
    expect(weekly.weeks[2].carryoverNeeds).toBe(0);
    expect(weekly.weeks[2].effectiveNeedsLimit).toBe(10000);
    // W4 inherits W3's unused +10000 needs
    expect(weekly.weeks[3].carryoverNeeds).toBe(10000);
  });

  it('manages recurring bills, creates/unlinks real expenses, and reserves unpaid bills from card balance', () => {
    let doc = createTemplateDocument('d1', 2027);
    doc.years['2027'] = createYearPlan(2027, 'd1', { defaultAdvance: 20000, defaultSalary: 40000 });
    doc = setCardBalance(doc, 'd1', 15000, 1000);
    doc = saveRecurringBill(
      doc,
      'd1',
      { title: 'Интернет', amount: 800, dayOfMonth: 5, category: 'needs', subcategory: 'telecom' },
      1100,
    );
    const billId = Object.keys(doc.recurringBills!)[0];

    const unpaidSummary = computeRecurringBillsSummary(doc.recurringBills, 2027, 0);
    expect(unpaidSummary.unpaidTotal).toBe(800);
    expect(unpaidSummary.allPaid).toBe(false);

    const sum = computeYearSummary(doc.years['2027'], doc.cushions);
    const weekly0 = computeWeeklyMonth(doc.years['2027'], sum.months[0], doc.expenses, 0);
    const cardBefore = computeCardSummary(doc, weekly0, new Date(2027, 0, 2), unpaidSummary.unpaidTotal);
    expect(cardBefore.freeAfterBills).toBe(14200);

    // Mark paid -> adds real expense, unpaid drops to 0, card balance drops by 800
    doc = markRecurringBillPaid(doc, 'd1', billId, 2027, 0, 1500);
    const paidSummary = computeRecurringBillsSummary(doc.recurringBills, 2027, 0);
    expect(paidSummary.allPaid).toBe(true);
    expect(Object.values(doc.expenses).filter((e) => !e.deleted)).toHaveLength(1);

    const weekly1 = computeWeeklyMonth(doc.years['2027'], sum.months[0], doc.expenses, 0);
    const cardAfter = computeCardSummary(doc, weekly1, new Date(2027, 0, 6), paidSummary.unpaidTotal);
    expect(cardAfter.estimatedBalance).toBe(14200);
    expect(cardAfter.freeAfterBills).toBe(14200);

    // Unmark paid -> soft-deletes expense, restores unpaid bill
    doc = unmarkRecurringBillPaid(doc, 'd1', billId, 2027, 0, 2000);
    expect(computeRecurringBillsSummary(doc.recurringBills, 2027, 0).unpaidTotal).toBe(800);
    expect(Object.values(doc.expenses).filter((e) => !e.deleted)).toHaveLength(0);
  });

  it('compounds Investkopilka yield APR and projects safety cushion reach dates', () => {
    let doc = createTemplateDocument('d1', 2027);
    doc.years['2027'] = createYearPlan(2027, 'd1', {
      startingBalance: 50000,
      defaultAdvance: 20000,
      defaultSalary: 40000, // 12 000/mo savings
    });

    const sum0 = computeYearSummary(doc.years['2027'], doc.cushions);
    expect(sum0.kopilkaYieldApr).toBe(0);
    expect(sum0.finalForecastWithYield).toBe(sum0.finalForecastBalance);
    expect(sum0.totalProjectedInterest).toBe(0);
    // 50k + 12k * 5 = 110k >= 100k mini cushion -> May 2027
    expect(sum0.cushions[0].projectedReachLabel).toBe('Май 2027');

    doc = setKopilkaYieldApr(doc, 'd1', 2027, 19);
    const sum19 = computeYearSummary(doc.years['2027'], doc.cushions);
    expect(sum19.kopilkaYieldApr).toBe(19);
    expect(sum19.finalForecastWithYield).toBeGreaterThan(sum19.finalForecastBalance);
    expect(sum19.totalProjectedInterest).toBeGreaterThan(15000);
    expect(sum19.cushions[0].projectedReachLabel).toBe('Апр 2027');
  });

  it('parses iOS Shortcuts quick-add URL params and preserves legacy v1 merge compatibility', () => {
    expect(parseQuickAddParams('')).toBeNull();
    expect(parseQuickAddParams('?foo=bar')).toBeNull();
    expect(parseQuickAddParams('?add=expense&amount=450.5&title=Кофе&category=wants&autosave=1')).toEqual({
      mode: 'expense',
      amount: 450.5,
      title: 'Кофе',
      category: 'wants',
      autosave: true,
    });
    expect(buildQuickAddTemplateUrl('https://sosiskacorp.github.io/kopilka-budget/', 'expense')).toBe(
      'https://sosiskacorp.github.io/kopilka-budget/?add=expense&amount=',
    );

    // Legacy merge with missing recurringBills / kopilkaYieldApr
    const local = createTemplateDocument('d1', 2027);
    const remoteLegacy = structuredClone(local) as BudgetDocument;
    delete remoteLegacy.recurringBills;
    delete remoteLegacy.years['2027'].kopilkaYieldApr;
    const saved = saveRecurringBill(
      local,
      'd1',
      { title: 'ЖКХ', amount: 4500, dayOfMonth: 10, category: 'needs' },
      500,
    );
    const withYield = setKopilkaYieldApr(saved, 'd1', 2027, 18, 600);
    const merged = mergeDocuments(withYield, normalizeDocument(remoteLegacy, 'd2'));
    expect(Object.keys(merged.recurringBills ?? {})).toHaveLength(1);
    expect(merged.years['2027'].kopilkaYieldApr?.value).toBe(18);
  });
});
