import { describe, expect, it } from 'vitest';
import {
  formatDateIso,
  getBudgetMonthPayoutContext,
  getDaysInMonth,
  getMonthPaydays,
  getMonthWeekRanges,
  getNextPayday,
  parseDateIso,
  resolveDefaultPayrollMonth,
} from '../calendar';

describe('calendar helpers', () => {
  it('computes exact days in month including leap years', () => {
    expect(getDaysInMonth(2027, 0)).toBe(31); // Jan
    expect(getDaysInMonth(2027, 1)).toBe(28); // Feb non-leap
    expect(getDaysInMonth(2028, 1)).toBe(29); // Feb leap
    expect(getDaysInMonth(2027, 3)).toBe(30); // Apr
    expect(getDaysInMonth(2026, 11)).toBe(31); // Dec
  });

  it('produces exact 4th-week end day per month (28/29/30/31)', () => {
    expect(getMonthWeekRanges(2027, 1)[3].shortLabel).toBe('22–28 число');
    expect(getMonthWeekRanges(2028, 1)[3].shortLabel).toBe('22–29 число');
    expect(getMonthWeekRanges(2027, 3)[3].shortLabel).toBe('22–30 число');
    expect(getMonthWeekRanges(2027, 0)[3].shortLabel).toBe('22–31 число');
  });

  it('parses and formats ISO dates into exact weekIndex', () => {
    expect(formatDateIso(2026, 11, 18)).toBe('2026-12-18');
    expect(parseDateIso('2027-02-28')).toEqual({
      year: 2027,
      monthIndex: 1,
      day: 28,
      weekIndex: 3,
    });
    expect(parseDateIso('2027-02-29')).toBeNull();
    expect(parseDateIso('2028-02-29')?.weekIndex).toBe(3);
  });

  it('computes advance on 30th (or 28/29 Feb) and salary on 15th of next month', () => {
    const dec2026 = getMonthPaydays(2026, 11);
    expect(dec2026.advanceLabel).toBe('30 дек.');
    expect(dec2026.salaryLabel).toBe('15 янв.');
    expect(dec2026.salaryDate.getFullYear()).toBe(2027);

    const feb2027 = getMonthPaydays(2027, 1);
    expect(feb2027.advanceLabel).toBe('28 фев.');
    expect(feb2027.salaryLabel).toBe('15 мар.');

    const feb2028 = getMonthPaydays(2028, 1);
    expect(feb2028.advanceLabel).toBe('29 фев.');
  });

  it('resolves next upcoming payday from any date', () => {
    // Dec 18 -> next is Dec 30 advance
    const dec18 = getNextPayday(new Date(2026, 11, 18));
    expect(dec18.kind).toBe('advance');
    expect(dec18.dateLabel).toBe('30 дек.');
    expect(dec18.daysUntil).toBe(12);

    // Dec 31 -> next is Jan 15 salary
    const dec31 = getNextPayday(new Date(2026, 11, 31));
    expect(dec31.kind).toBe('salary');
    expect(dec31.dateLabel).toBe('15 янв.');
    expect(dec31.daysUntil).toBe(15);

    // Jan 10 -> next is Jan 15 salary (for Dec)
    const jan10 = getNextPayday(new Date(2027, 0, 10));
    expect(jan10.kind).toBe('salary');
    expect(jan10.dateLabel).toBe('15 янв.');
    expect(jan10.daysUntil).toBe(5);
    expect(jan10.earnedMonthShort).toBe('дек.');
  });

  it('resolves earned month context for budget months and payroll transactions', () => {
    const jan2027Ctx = getBudgetMonthPayoutContext(2027, 0);
    expect(jan2027Ctx.earnedMonthLabel).toBe('Декабрь 2026');
    expect(jan2027Ctx.advanceDateLabel).toBe('30 дек.');
    expect(jan2027Ctx.salaryDateLabel).toBe('15 янв.');

    const mar2027Ctx = getBudgetMonthPayoutContext(2027, 2);
    expect(mar2027Ctx.earnedMonthLabel).toBe('Февраль 2027');
    expect(mar2027Ctx.advanceDateLabel).toBe('28 фев.');
    expect(mar2027Ctx.salaryDateLabel).toBe('15 мар.');

    expect(resolveDefaultPayrollMonth('advance', '2026-12-30')).toEqual({
      forYear: 2026,
      forMonthIndex: 11,
      targetBudgetYear: 2027,
      targetBudgetMonthIndex: 0,
    });
    expect(resolveDefaultPayrollMonth('salary', '2027-01-15')).toEqual({
      forYear: 2026,
      forMonthIndex: 11,
      targetBudgetYear: 2027,
      targetBudgetMonthIndex: 0,
    });
  });
});
