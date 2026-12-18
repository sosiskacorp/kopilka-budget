import { describe, expect, it } from 'vitest';
import {
  computeWeeklyMonth,
  computeYearSummary,
  createYearPlan,
  getCurrentWeekIndex,
  ts,
} from '../budgetEngine';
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
    // Feb cascades from Jan actual 62000 + 12000 = 74000
    expect(summary.months[1].forecastBalance).toBe(74000);
    // Dec cascades accordingly: 62000 + 11 * 12000 = 194000
    expect(summary.finalForecastBalance).toBe(194000);
  });

  it('marks below_plan when monthly gain is under savings plan', () => {
    const plan = createYearPlan(2027, 'd1', {
      startingBalance: 10000,
      defaultAdvance: 20000,
      defaultSalary: 40000,
    });
    plan.months[0].actualBalance = ts(15000, 'd1', 2); // +5000 < 12000 plan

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
    expect(weekly.weeks[0].needsLimit).toBe(7500);
    expect(weekly.weeks[0].wantsLimit).toBe(4500);
    expect(weekly.weeks[0].actualNeeds).toBe(2500);
    expect(weekly.weeks[0].actualWants).toBe(500);
    expect(weekly.weeks[0].remainingNeeds).toBe(5000);
    expect(weekly.weeks[0].remainingWants).toBe(4000);
    expect(weekly.weeks[0].remainingTotal).toBe(9000);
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
});
