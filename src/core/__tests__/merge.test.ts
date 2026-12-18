import { describe, expect, it } from 'vitest';
import { createTemplateDocument, ts } from '../budgetEngine';
import { mergeDocuments } from '../merge';

describe('mergeDocuments (LWW CRDT)', () => {
  it('merges concurrent offline edits from iPhone and Windows without overwriting other fields', () => {
    const base = createTemplateDocument('seed', 2027);

    // Windows edits August extra income at t=100
    const winDoc = structuredClone(base);
    winDoc.years['2027'].months[7].extra = ts(15000, 'win-1', 100);
    winDoc.years['2027'].months[7].note = ts('Премия', 'win-1', 100);

    // iPhone logs a weekly expense & updates Jan actual balance at t=120
    const iosDoc = structuredClone(base);
    iosDoc.years['2027'].months[0].actualBalance = ts(55000, 'ios-1', 120);
    iosDoc.expenses['exp-1'] = {
      id: 'exp-1',
      year: 2027,
      monthIndex: 0,
      weekIndex: 1,
      category: 'wants',
      amount: 900,
      title: 'Кино',
      date: '2027-01-10',
      updatedAt: 120,
      deviceId: 'ios-1',
    };

    const merged1 = mergeDocuments(winDoc, iosDoc);
    const merged2 = mergeDocuments(iosDoc, winDoc);

    // Commutative
    expect(merged1).toEqual(merged2);
    // Idempotent
    expect(mergeDocuments(merged1, winDoc)).toEqual(merged1);

    expect(merged1.years['2027'].months[7].extra.value).toBe(15000);
    expect(merged1.years['2027'].months[7].note.value).toBe('Премия');
    expect(merged1.years['2027'].months[0].actualBalance.value).toBe(55000);
    expect(merged1.expenses['exp-1']?.amount).toBe(900);
  });

  it('preserves soft-delete tombstones over older active entries', () => {
    const a = createTemplateDocument('d1', 2027);
    a.expenses['exp-del'] = {
      id: 'exp-del',
      year: 2027,
      monthIndex: 0,
      weekIndex: 0,
      category: 'needs',
      amount: 500,
      title: 'Тест',
      date: '2027-01-02',
      updatedAt: 100,
      deviceId: 'd1',
    };

    const b = structuredClone(a);
    b.expenses['exp-del'] = {
      ...b.expenses['exp-del'],
      deleted: true,
      updatedAt: 200,
      deviceId: 'd2',
    };

    const merged = mergeDocuments(a, b);
    expect(merged.expenses['exp-del'].deleted).toBe(true);
  });
});
