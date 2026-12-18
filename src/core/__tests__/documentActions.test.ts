import { describe, expect, it } from 'vitest';
import {
  addExpense,
  addNextYear,
  deleteExpense,
  ensureYear,
  saveCushion,
  setYearShares,
  updateMonth,
} from '../documentActions';
import { createTemplateDocument } from '../factories';

describe('documentActions (pure immutable state transitions)', () => {
  it('adds and soft-deletes an expense cleanly', () => {
    const doc = createTemplateDocument('d1', 2027);
    const added = addExpense(
      doc,
      'd1',
      {
        year: 2027,
        monthIndex: 0,
        weekIndex: 1,
        category: 'needs',
        amount: 1200,
        title: 'Обед',
      },
      1000,
    );

    const ids = Object.keys(added.expenses);
    expect(ids).toHaveLength(1);
    expect(added.expenses[ids[0]].amount).toBe(1200);
    expect(doc.expenses).toEqual({});

    const deleted = deleteExpense(added, 'd1', ids[0], 2000);
    expect(deleted.expenses[ids[0]].deleted).toBe(true);
    expect(deleted.expenses[ids[0]].updatedAt).toBe(2000);
  });

  it('updates month fields, shares, cushions, and creates next year', () => {
    let doc = createTemplateDocument('d1', 2027);
    doc = updateMonth(doc, 'd1', 2027, 0, { advance: 25000, salary: 45000, note: 'Старт' }, 500);
    doc = setYearShares(doc, 'd1', 2027, 0.4, 0.3, 600);
    doc = saveCushion(doc, 'd1', { title: 'Резерв', target: 50000 }, 700);

    expect(doc.years['2027'].months[0].advance.value).toBe(25000);
    expect(doc.years['2027'].months[0].note.value).toBe('Старт');
    expect(doc.years['2027'].needsShare.value).toBe(0.4);
    expect(Object.values(doc.cushions).some((c) => c.title === 'Резерв')).toBe(true);

    const { doc: with2028, nextYear } = addNextYear(doc, 'd1', 120000, 800);
    expect(nextYear).toBe(2028);
    expect(with2028.activeYear.value).toBe(2028);
    expect(with2028.years['2028'].startingBalance.value).toBe(120000);
  });

  it('creates 2026 via ensureYear and carries December 2026 actualBalance into 2027 startingBalance', () => {
    let doc = createTemplateDocument('d1', 2027);
    doc = updateMonth(doc, 'd1', 2027, 0, { advance: 20000, salary: 40000 }, 100);
    doc = setYearShares(doc, 'd1', 2027, 0.45, 0.35, 150);

    const { doc: with2026, created } = ensureYear(doc, 'd1', 2026, undefined, 200);
    expect(created).toBe(true);
    expect(with2026.activeYear.value).toBe(2026);
    expect(with2026.years['2026'].needsShare.value).toBe(0.45);
    expect(with2026.years['2026'].months[11].salary.value).toBe(40000);

    const carried = updateMonth(with2026, 'd1', 2026, 11, { actualBalance: 51200 }, 300);
    expect(carried.years['2026'].months[11].actualBalance.value).toBe(51200);
    expect(carried.years['2027'].startingBalance.value).toBe(51200);
  });
});
