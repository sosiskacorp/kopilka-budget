import type {
  BudgetDocument,
  CardBalanceAnchor,
  CushionGoal,
  MonthInputs,
  Timestamped,
  WeekIndex,
  WeekManualInputs,
  YearPlan,
} from './types';

export function normalizeDocument(raw: BudgetDocument, deviceId: string): BudgetDocument {
  return {
    ...raw,
    schemaVersion: 1,
    incomes: raw.incomes ?? {},
    savingsTransfers: raw.savingsTransfers ?? {},
    recurringBills: raw.recurringBills ?? {},
    cardBalance: raw.cardBalance ?? ts<CardBalanceAnchor | null>(null, deviceId, 0),
  };
}

export function ts<T>(value: T, deviceId: string, updatedAt = Date.now()): Timestamped<T> {
  return { value, updatedAt, deviceId };
}

export function createEmptyMonth(monthIndex: number, deviceId: string, updatedAt = 0): MonthInputs {
  return {
    monthIndex,
    advance: ts(0, deviceId, updatedAt),
    salary: ts(0, deviceId, updatedAt),
    extra: ts(0, deviceId, updatedAt),
    actualBalance: ts<number | null>(null, deviceId, updatedAt),
    note: ts('', deviceId, updatedAt),
  };
}

export function createEmptyWeek(
  monthIndex: number,
  weekIndex: WeekIndex,
  deviceId: string,
  updatedAt = 0,
): WeekManualInputs {
  return {
    monthIndex,
    weekIndex,
    manualNeeds: ts(0, deviceId, updatedAt),
    manualWants: ts(0, deviceId, updatedAt),
    comment: ts('', deviceId, updatedAt),
  };
}

export function createYearPlan(
  year: number,
  deviceId: string,
  options?: {
    startingBalance?: number;
    needsShare?: number;
    wantsShare?: number;
    kopilkaYieldApr?: number;
    defaultAdvance?: number;
    defaultSalary?: number;
    updatedAt?: number;
  },
): YearPlan {
  const updatedAt = options?.updatedAt ?? Date.now();
  const months: MonthInputs[] = [];
  const weeks: WeekManualInputs[] = [];

  for (let m = 0; m < 12; m++) {
    const month = createEmptyMonth(m, deviceId, updatedAt);
    if (options?.defaultAdvance !== undefined) {
      month.advance = ts(options.defaultAdvance, deviceId, updatedAt);
    }
    if (options?.defaultSalary !== undefined) {
      month.salary = ts(options.defaultSalary, deviceId, updatedAt);
    }
    months.push(month);

    for (let w = 0; w < 4; w++) {
      weeks.push(createEmptyWeek(m, w as WeekIndex, deviceId, updatedAt));
    }
  }

  return {
    year,
    startingBalance: ts(options?.startingBalance ?? 0, deviceId, updatedAt),
    needsShare: ts(options?.needsShare ?? 0.5, deviceId, updatedAt),
    wantsShare: ts(options?.wantsShare ?? 0.3, deviceId, updatedAt),
    kopilkaYieldApr: ts(options?.kopilkaYieldApr ?? 0, deviceId, updatedAt),
    months,
    weeks,
  };
}

export function createTemplateDocument(deviceId: string, year = 2027): BudgetDocument {
  const now = 1; // baseline timestamp so user edits and imports always win LWW
  const cushions: Record<string, CushionGoal> = {
    'cushion-mini': {
      id: 'cushion-mini',
      title: 'Мини-подушка',
      subtitle: '1–3 мес. базовых расходов',
      target: 100000,
      order: 1,
      updatedAt: now,
      deviceId,
    },
    'cushion-base': {
      id: 'cushion-base',
      title: 'Базовая подушка',
      subtitle: '3 мес. по правилу 50/30/20',
      target: 200000,
      order: 2,
      updatedAt: now,
      deviceId,
    },
    'cushion-full': {
      id: 'cushion-full',
      title: 'Полная подушка',
      subtitle: '6 мес. финансовой свободы',
      target: 400000,
      order: 3,
      updatedAt: now,
      deviceId,
    },
  };

  return {
    schemaVersion: 1,
    activeYear: ts(year, deviceId, now),
    cushions,
    years: {
      [String(year)]: createYearPlan(year, deviceId, {
        startingBalance: 0,
        needsShare: 0.5,
        wantsShare: 0.3,
        updatedAt: now,
      }),
    },
    expenses: {},
    incomes: {},
    savingsTransfers: {},
    recurringBills: {},
    cardBalance: ts<CardBalanceAnchor | null>(null, deviceId, 0),
  };
}

export function createDemoDocument(deviceId: string, year = 2027): BudgetDocument {
  const now = Date.now();
  const plan = createYearPlan(year, deviceId, {
    startingBalance: 25000,
    needsShare: 0.5,
    wantsShare: 0.3,
    defaultAdvance: 30000,
    defaultSalary: 50000,
    updatedAt: now,
  });
  plan.months[0].actualBalance = ts(42150, deviceId, now);
  plan.months[0].note = ts('Первое пополнение копилки', deviceId, now);
  plan.months[1].actualBalance = ts(58400, deviceId, now);
  plan.months[5].extra = ts(25000, deviceId, now);
  plan.months[5].note = ts('Летняя премия', deviceId, now);

  return {
    schemaVersion: 1,
    activeYear: ts(year, deviceId, now),
    cushions: {
      'cushion-mini': {
        id: 'cushion-mini',
        title: 'Мини-подушка',
        subtitle: 'Базовый резерв (1 мес.)',
        target: 80000,
        order: 1,
        updatedAt: now,
        deviceId,
      },
      'cushion-base': {
        id: 'cushion-base',
        title: 'Базовая подушка',
        subtitle: '3 мес. по правилу 50/30/20',
        target: 180000,
        order: 2,
        updatedAt: now,
        deviceId,
      },
      'cushion-full': {
        id: 'cushion-full',
        title: 'Полная подушка',
        subtitle: '6 мес. финансовой свободы',
        target: 360000,
        order: 3,
        updatedAt: now,
        deviceId,
      },
    },
    years: { [String(year)]: plan },
    expenses: {
      'demo-exp-1': {
        id: 'demo-exp-1',
        year,
        monthIndex: 0,
        weekIndex: 0,
        category: 'needs',
        amount: 3200,
        title: 'Продукты на неделю',
        date: `${year}-01-03`,
        updatedAt: now,
        deviceId,
      },
      'demo-exp-2': {
        id: 'demo-exp-2',
        year,
        monthIndex: 0,
        weekIndex: 0,
        category: 'wants',
        amount: 1450,
        title: 'Кофейня и кино',
        date: `${year}-01-05`,
        updatedAt: now,
        deviceId,
      },
    },
    incomes: {},
    savingsTransfers: {},
    recurringBills: {},
    cardBalance: ts<CardBalanceAnchor | null>(null, deviceId, 0),
  };
}
