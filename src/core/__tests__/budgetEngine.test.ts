import { describe, expect, it } from 'vitest';
import {
  computeCardSummary,
  computeWeeklyMonth,
  computeYearSummary,
  getCurrentWeekIndex,
  getYearTimeline,
  resolveDefaultMonthIndex,
  resolveDefaultWeekIndex,
} from '../budgetEngine';
import { addExpense, addIncome, addSavingsTransfer, setCardBalance } from '../documentActions';
import { createTemplateDocument, createYearPlan, ts } from '../factories';
import type { CushionGoal, ExpenseEntry } from '../types';

function makeCushions(): Record<string, CushionGoal> {
  return {
    c1: { id: 'c1', title: 'Мини', subtitle: '', target: 60000, order: 1, updatedAt: 1, deviceId: 'd1' },
    c2: { id: 'c2', title: 'База', subtitle: '', target: 90000, order: 2, updatedAt: 1, deviceId: 'd1' },
    c3: { id: 'c3', title: 'Полная', subtitle: '', target: 180000, order: 3, updatedAt: 1, deviceId: 'd1' },
  };
}

describe('budgetEngine', () => {
  it('computes 50/30/20 yearly plan and forecasts accurately', () => {
    const plan = createYearPlan(2027, 'd1', {
      startingBalance: 40000,
      needsShare: 0.5,
      wantsShare: 0.3,
      defaultAdvance: 20000,
      defaultSalary: 40000,
      updatedAt: 1,
    });

    const summary = computeYearSummary(plan, makeCushions());
    expect(summary.totalIncome).toBe(720000);
    expect(summary.totalNeedsPlan).toBe(360000);
    expect(summary.totalWantsPlan).toBe(216000);
    expect(summary.totalSavingsPlan).toBe(144000);
    expect(summary.totalSaveFromAdvance).toBe(48000);
    expect(summary.totalSaveFromSalary).toBe(96000);
    expect(summary.months[0].saveFromAdvance).toBe(4000);
    expect(summary.months[0].saveFromSalary).toBe(8000);
    expect(summary.months[0].forecastBalance).toBe(52000);
    expect(summary.finalForecastBalance).toBe(184000);
    expect(summary.cushions[0].remaining).toBe(20000);
    expect(summary.cushions[0].completed).toBe(false);
  });

  it('cascades forecast from actual balance when entered', () => {
    const plan = createYearPlan(2027, 'd1', {
      startingBalance: 40000,
      needsShare: 0.5,
      wantsShare: 0.3,
      defaultAdvance: 20000,
      defaultSalary: 40000,
      updatedAt: 1,
    });
    plan.months[0].actualBalance = ts(62000, 'd1', 2);

    const summary = computeYearSummary(plan, makeCushions());
    expect(summary.currentBalance).toBe(62000);
    expect(summary.cushions[0].completed).toBe(true);
    expect(summary.months[0].monthlyGain).toBe(22000);
    expect(summary.months[0].diffActualVsPlan).toBe(10000);
    expect(summary.months[0].status).toBe('on_track');
    expect(summary.months[1].forecastBalance).toBe(74000);
    expect(summary.finalForecastBalance).toBe(194000);
  });

  it('marks below_plan when monthly gain is under savings plan', () => {
    const plan = createYearPlan(2027, 'd1', {
      startingBalance: 10000,
      defaultAdvance: 20000,
      defaultSalary: 40000,
    });
    plan.months[0].actualBalance = ts(15000, 'd1', 2);

    const summary = computeYearSummary(plan, makeCushions());
    expect(summary.months[0].status).toBe('below_plan');
    expect(summary.months[0].diffActualVsPlan).toBe(-7000);
  });

  it('computes weekly control combining manual adjustments and logged expenses', () => {
    const plan = createYearPlan(2027, 'd1', {
      startingBalance: 0,
      defaultAdvance: 20000,
      defaultSalary: 40000,
    });
    plan.weeks[0].manualNeeds = ts(1000, 'd1', 2);

    const summary = computeYearSummary(plan, makeCushions());
    const expenses: Record<string, ExpenseEntry> = {
      e1: {
        id: 'e1',
        year: 2027,
        monthIndex: 0,
        weekIndex: 0,
        category: 'needs',
        amount: 1500,
        title: 'Еда',
        date: '2027-01-03',
        updatedAt: 2,
        deviceId: 'd1',
      },
      e2: {
        id: 'e2',
        year: 2027,
        monthIndex: 0,
        weekIndex: 0,
        category: 'wants',
        amount: 500,
        title: 'Кофе',
        date: '2027-01-04',
        updatedAt: 3,
        deviceId: 'd1',
      },
      e3: {
        id: 'e3',
        year: 2027,
        monthIndex: 0,
        weekIndex: 0,
        category: 'wants',
        amount: 9999,
        title: 'Удалённая трата',
        date: '2027-01-04',
        updatedAt: 4,
        deviceId: 'd1',
        deleted: true,
      },
    };

    const weekly = computeWeeklyMonth(plan, summary.months[0], expenses, 0);
    // Payout-based split: 20k advance -> 10k needs / 2 = 5000, 6k wants / 2 = 3000 in weeks 1-2
    expect(weekly.isSplitByPayouts).toBe(true);
    expect(weekly.weeks[0].fundingSource).toBe('advance');
    expect(weekly.weeks[0].needsLimit).toBe(5000);
    expect(weekly.weeks[0].wantsLimit).toBe(3000);
    expect(weekly.weeks[0].actualNeeds).toBe(2500);
    expect(weekly.weeks[0].actualWants).toBe(500);
    expect(weekly.weeks[0].remainingNeeds).toBe(2500);
    expect(weekly.weeks[0].remainingWants).toBe(2500);
    expect(weekly.weeks[0].remainingTotal).toBe(5000);
    // Weeks 3-4 funded by 40k salary -> 20k needs / 2 = 10000, 12k wants / 2 = 6000
    expect(weekly.weeks[2].fundingSource).toBe('salary');
    expect(weekly.weeks[2].needsLimit).toBe(10000);
    expect(weekly.weeks[2].wantsLimit).toBe(6000);
    // Monthly totals always sum to 30000 + 18000 = 48000
    expect(weekly.needsLimitTotal).toBe(30000);
    expect(weekly.wantsLimitTotal).toBe(18000);
  });

  it('falls back to equal 4-week split when advance is 0', () => {
    const plan = createYearPlan(2027, 'd1', {
      startingBalance: 0,
      defaultAdvance: 0,
      defaultSalary: 60000,
    });
    const summary = computeYearSummary(plan, makeCushions());
    const weekly = computeWeeklyMonth(plan, summary.months[0], {}, 0);
    expect(weekly.isSplitByPayouts).toBe(false);
    expect(weekly.weeks[0].fundingSource).toBe('equal');
    expect(weekly.weeks[0].needsLimit).toBe(7500);
    expect(weekly.weeks[0].wantsLimit).toBe(4500);
  });

  it('maps day of month to correct week index', () => {
    expect(getCurrentWeekIndex(1)).toBe(0);
    expect(getCurrentWeekIndex(7)).toBe(0);
    expect(getCurrentWeekIndex(8)).toBe(1);
    expect(getCurrentWeekIndex(14)).toBe(1);
    expect(getCurrentWeekIndex(15)).toBe(2);
    expect(getCurrentWeekIndex(21)).toBe(2);
    expect(getCurrentWeekIndex(22)).toBe(3);
    expect(getCurrentWeekIndex(31)).toBe(3);
  });

  it('resolves December 2026 vs 2027 plan timeline and default month/week accurately', () => {
    const dec18_2026 = new Date(2026, 11, 18); // Dec 18, 2026
    expect(resolveDefaultMonthIndex(2027, dec18_2026)).toBe(0); // January 2027
    expect(resolveDefaultMonthIndex(2026, dec18_2026)).toBe(11); // December 2026
    expect(resolveDefaultWeekIndex(2027, 0, dec18_2026)).toBe(0);
    expect(resolveDefaultWeekIndex(2026, 11, dec18_2026)).toBe(2); // 15-21 Dec

    const tl2027 = getYearTimeline(2027, dec18_2026);
    expect(tl2027.phase).toBe('before');
    expect(tl2027.daysUntilStart).toBe(14);
    expect(tl2027.currentMonthLabel).toBe('декабрь 2026');

    const jun10_2027 = new Date(2027, 5, 10);
    expect(resolveDefaultMonthIndex(2027, jun10_2027)).toBe(5);
    expect(resolveDefaultWeekIndex(2027, 5, jun10_2027)).toBe(1);
    expect(getYearTimeline(2027, jun10_2027).phase).toBe('current');

    const jan5_2028 = new Date(2028, 0, 5);
    expect(resolveDefaultMonthIndex(2027, jan5_2028)).toBe(11);
    expect(getYearTimeline(2027, jan5_2028).phase).toBe('after');
  });

  it('tracks card balance without double-counting pre-calibration transactions and includes transfer incomes in budget', () => {
    let doc = createTemplateDocument('d1', 2027);
    doc.years['2027'] = createYearPlan(2027, 'd1', {
      defaultAdvance: 20000,
      defaultSalary: 40000,
      updatedAt: 100,
    });

    // Expense logged BEFORE card balance calibration (t=500)
    doc = addExpense(
      doc,
      'd1',
      { year: 2027, monthIndex: 0, weekIndex: 0, category: 'needs', amount: 2000, title: 'До сверки' },
      500,
    );
    // Calibrate real card balance = 20000 at t=1000
    doc = setCardBalance(doc, 'd1', 20000, 1000);

    // Log transfer income (+5000, included in budget) at t=1500
    doc = addIncome(
      doc,
      'd1',
      {
        year: 2027,
        monthIndex: 0,
        weekIndex: 0,
        kind: 'transfer',
        amount: 5000,
        title: 'Перевод от друга',
        includeInBudget: true,
      },
      1500,
    );
    // Log ATM cash deposit (+3000, NOT inflating 50/30/20 budget) at t=1600
    doc = addIncome(
      doc,
      'd1',
      {
        year: 2027,
        monthIndex: 0,
        weekIndex: 0,
        kind: 'cash_deposit',
        amount: 3000,
        title: 'Наличка',
        includeInBudget: false,
      },
      1600,
    );
    // Log expense after calibration (-1500) at t=1700
    doc = addExpense(
      doc,
      'd1',
      { year: 2027, monthIndex: 0, weekIndex: 0, category: 'wants', amount: 1500, title: 'Кафе' },
      1700,
    );

    const summary = computeYearSummary(doc.years['2027'], doc.cushions, doc.incomes);
    // Planned 60000 + transfer 5000 = 65000 (ATM 3000 does not inflate monthly plan)
    expect(summary.months[0].totalIncome).toBe(65000);
    expect(summary.months[0].loggedExtraIncome).toBe(5000);

    const weekly = computeWeeklyMonth(doc.years['2027'], summary.months[0], doc.expenses, 0, doc.incomes);
    const card = computeCardSummary(doc, weekly, new Date(2026, 11, 18));

    // 20000 + 5000 + 3000 - 1500 = 26500 (pre-calibration 2000 expense is NOT subtracted again)
    expect(card.estimatedBalance).toBe(26500);
    expect(card.incomesSinceAnchor).toBe(8000);
    expect(card.expensesSinceAnchor).toBe(1500);
    expect(card.nextPayday.kind).toBe('advance');
    expect(card.nextPayday.dateLabel).toBe('30 дек.');
  });

  it('tracks Investkopilka savings transfers separately from Needs/Wants and adjusts card balance after anchor', () => {
    let doc = createTemplateDocument('d1', 2027);
    doc.years['2027'] = createYearPlan(2027, 'd1', {
      defaultAdvance: 20000,
      defaultSalary: 40000, // savingsPlan = 12000/month
      updatedAt: 100,
    });
    doc = setCardBalance(doc, 'd1', 21313.28, 1000);

    // Save 3874 from card to Kopilka AFTER anchor (t=1500) -> card becomes 17439.28, Needs/Wants untouched
    doc = addSavingsTransfer(
      doc,
      'd1',
      {
        year: 2027,
        monthIndex: 0,
        weekIndex: 2,
        direction: 'to_kopilka',
        amount: 3874,
        title: 'С аванса в копилку',
      },
      1500,
    );
    // And suppose user already saved 10000 earlier before anchor (t=500)
    doc = addSavingsTransfer(
      doc,
      'd1',
      {
        year: 2027,
        monthIndex: 0,
        weekIndex: 0,
        direction: 'to_kopilka',
        amount: 10000,
        title: 'Раннее пополнение',
      },
      500,
    );

    const summary = computeYearSummary(doc.years['2027'], doc.cushions, doc.incomes, doc.savingsTransfers);
    const jan = summary.months[0];
    expect(jan.savingsPlan).toBe(12000);
    expect(jan.savedActual).toBe(13874);
    expect(jan.remainingToSave).toBe(0);
    expect(jan.extraSaved).toBe(1874);
    expect(jan.savingsGoalMet).toBe(true);

    const weekly = computeWeeklyMonth(
      doc.years['2027'],
      jan,
      doc.expenses,
      0,
      doc.incomes,
      doc.savingsTransfers,
    );
    expect(weekly.needsActualTotal).toBe(0);
    expect(weekly.wantsActualTotal).toBe(0);
    expect(weekly.savedNetTotal).toBe(13874);

    const card = computeCardSummary(doc, weekly, new Date(2026, 11, 18));
    expect(card.savingsNetSinceAnchor).toBe(3874);
    expect(card.estimatedBalance).toBe(17439.28);
    expect(card.realSpendableLimit).toBe(17439.28);
  });
});
