import { describe, expect, it } from 'vitest';
import { normalizeDocument } from '../factories';
import { mergeDocuments } from '../merge';
import { loadBudgetDocument } from '../storage';
import type { KeyValueStore } from '../storage';
import type { BudgetDocument } from '../types';

function createLegacyV1Doc(): BudgetDocument {
  // Simulates a document saved BEFORE incomes, cardBalance, and createdAt existed
  const legacy = {
    schemaVersion: 1 as const,
    activeYear: { value: 2027, updatedAt: 500, deviceId: 'old-win' },
    cushions: {
      'c-1': {
        id: 'c-1',
        title: 'Подушка',
        subtitle: '',
        target: 60000,
        order: 1,
        updatedAt: 500,
        deviceId: 'old-win',
      },
    },
    years: {
      '2027': {
        year: 2027,
        startingBalance: { value: 48000, updatedAt: 500, deviceId: 'old-win' },
        needsShare: { value: 0.5, updatedAt: 500, deviceId: 'old-win' },
        wantsShare: { value: 0.3, updatedAt: 500, deviceId: 'old-win' },
        months: Array.from({ length: 12 }, (_, m) => ({
          monthIndex: m,
          advance: { value: 20000, updatedAt: 500, deviceId: 'old-win' },
          salary: { value: 40000, updatedAt: 500, deviceId: 'old-win' },
          extra: { value: 0, updatedAt: 500, deviceId: 'old-win' },
          actualBalance: { value: m === 0 ? 61000 : null, updatedAt: 500, deviceId: 'old-win' },
          note: { value: m === 0 ? 'Моя запись' : '', updatedAt: 500, deviceId: 'old-win' },
        })),
        weeks: [],
      },
    },
    expenses: {
      'old-exp-1': {
        id: 'old-exp-1',
        year: 2027,
        monthIndex: 0,
        weekIndex: 0 as const,
        category: 'needs' as const,
        amount: 2300,
        title: 'Сохранённый расход',
        date: '2026-12-18',
        updatedAt: 500,
        deviceId: 'old-win',
      },
    },
  };
  return legacy as BudgetDocument;
}

describe('backward-compatible v1 migration', () => {
  it('loads legacy v1 documents without losing any saved records', async () => {
    const legacyDoc = createLegacyV1Doc();
    const memory = new Map<string, unknown>([['budget-doc-v1', legacyDoc]]);
    const store: KeyValueStore = {
      async get<T>(key: string) {
        return (memory.get(key) as T | undefined) ?? null;
      },
      async set<T>(key: string, value: T) {
        memory.set(key, value);
      },
    };

    const loaded = await loadBudgetDocument('new-dev', store);
    expect(loaded.years['2027'].startingBalance.value).toBe(48000);
    expect(loaded.years['2027'].months[0].actualBalance.value).toBe(61000);
    expect(loaded.years['2027'].months[0].note.value).toBe('Моя запись');
    expect(loaded.expenses['old-exp-1'].amount).toBe(2300);
    expect(loaded.expenses['old-exp-1'].title).toBe('Сохранённый расход');
    expect(loaded.incomes).toEqual({});
    expect(loaded.savingsTransfers).toEqual({});
    expect(loaded.cardBalance?.value).toBeNull();
  });

  it('merges a legacy remote document with a newer local document containing incomes & cardBalance', () => {
    const legacyRemote = createLegacyV1Doc();
    const local = normalizeDocument(createLegacyV1Doc(), 'new-ios');
    local.incomes = {
      'inc-1': {
        id: 'inc-1',
        year: 2027,
        monthIndex: 0,
        weekIndex: 0,
        kind: 'transfer',
        amount: 5000,
        title: 'Перевод',
        date: '2027-01-03',
        includeInBudget: true,
        createdAt: 900,
        updatedAt: 900,
        deviceId: 'new-ios',
      },
    };
    local.savingsTransfers = {
      'sav-1': {
        id: 'sav-1',
        year: 2027,
        monthIndex: 0,
        weekIndex: 0,
        direction: 'to_kopilka',
        amount: 4000,
        title: 'Копилка',
        date: '2027-01-03',
        createdAt: 900,
        updatedAt: 900,
        deviceId: 'new-ios',
      },
    };
    local.cardBalance = {
      value: { balance: 15000, asOf: 800, date: '2026-12-18' },
      updatedAt: 800,
      deviceId: 'new-ios',
    };

    const merged = mergeDocuments(local, legacyRemote);
    expect(merged.expenses['old-exp-1'].amount).toBe(2300);
    expect(merged.incomes?.['inc-1'].amount).toBe(5000);
    expect(merged.savingsTransfers?.['sav-1'].amount).toBe(4000);
    expect(merged.cardBalance?.value?.balance).toBe(15000);
  });
});
