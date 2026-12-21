export interface Timestamped<T> {
  value: T;
  updatedAt: number;
  deviceId: string;
}

export interface CushionGoal {
  id: string;
  title: string;
  subtitle: string;
  target: number;
  order: number;
  updatedAt: number;
  deviceId: string;
  deleted?: boolean;
}

export interface MonthInputs {
  monthIndex: number; // 0..11
  advance: Timestamped<number>;
  salary: Timestamped<number>;
  extra: Timestamped<number>;
  actualBalance: Timestamped<number | null>;
  note: Timestamped<string>;
}

export type WeekIndex = 0 | 1 | 2 | 3;

export interface WeekManualInputs {
  monthIndex: number; // 0..11
  weekIndex: WeekIndex;
  manualNeeds: Timestamped<number>;
  manualWants: Timestamped<number>;
  comment: Timestamped<string>;
}

export type ExpenseCategory = 'needs' | 'wants';

export type ExpenseSubcategory =
  | 'groceries'
  | 'transport'
  | 'telecom'
  | 'health'
  | 'home'
  | 'education'
  | 'cafes'
  | 'entertainment'
  | 'shopping'
  | 'gifts'
  | 'sport'
  | 'other_needs'
  | 'other_wants';

export interface ExpenseEntry {
  id: string;
  year: number;
  monthIndex: number; // 0..11
  weekIndex: WeekIndex;
  category: ExpenseCategory;
  subcategory?: ExpenseSubcategory;
  amount: number;
  title: string;
  date: string; // YYYY-MM-DD
  createdAt?: number;
  updatedAt: number;
  deviceId: string;
  deleted?: boolean;
}

export type IncomeKind =
  | 'advance'
  | 'salary'
  | 'transfer'
  | 'cash_deposit'
  | 'bonus'
  | 'cashback'
  | 'refund'
  | 'gift'
  | 'other';

export interface IncomeEntry {
  id: string;
  year: number;
  monthIndex: number; // 0..11
  weekIndex: WeekIndex;
  kind: IncomeKind;
  amount: number;
  title: string;
  date: string; // YYYY-MM-DD
  forYear?: number;
  forMonthIndex?: number; // 0..11 (for which month advance/salary is earned)
  includeInBudget: boolean;
  createdAt?: number;
  updatedAt: number;
  deviceId: string;
  deleted?: boolean;
}

export interface CardBalanceAnchor {
  balance: number;
  asOf: number;
  date: string;
}

export interface RecurringBill {
  id: string;
  title: string;
  amount: number;
  dayOfMonth: number; // 1..31
  category: ExpenseCategory;
  subcategory?: ExpenseSubcategory;
  paidMonths: Record<string, string>; // "YYYY-MM" -> expenseId
  updatedAt: number;
  deviceId: string;
  deleted?: boolean;
}

export type SavingsDirection = 'to_kopilka' | 'from_kopilka';

export interface SavingsTransferEntry {
  id: string;
  year: number;
  monthIndex: number; // 0..11
  weekIndex: WeekIndex;
  direction: SavingsDirection;
  amount: number;
  title: string;
  date: string; // YYYY-MM-DD
  createdAt?: number;
  updatedAt: number;
  deviceId: string;
  deleted?: boolean;
}

export interface YearPlan {
  year: number;
  startingBalance: Timestamped<number>;
  needsShare: Timestamped<number>; // 0..1 (e.g., 0.5)
  wantsShare: Timestamped<number>; // 0..1 (e.g., 0.3)
  kopilkaYieldApr?: Timestamped<number>; // 0..50 (% годовых)
  months: MonthInputs[]; // length 12
  weeks: WeekManualInputs[]; // length 48 (12 * 4)
}

export interface BudgetDocument {
  schemaVersion: 1;
  activeYear: Timestamped<number>;
  cushions: Record<string, CushionGoal>;
  years: Record<string, YearPlan>;
  expenses: Record<string, ExpenseEntry>;
  incomes?: Record<string, IncomeEntry>;
  savingsTransfers?: Record<string, SavingsTransferEntry>;
  recurringBills?: Record<string, RecurringBill>;
  cardBalance?: Timestamped<CardBalanceAnchor | null>;
}

export type SyncProvider = 'none' | 'gist';

export interface SyncConfig {
  provider: SyncProvider;
  gistToken?: string;
  gistId?: string;
  passphrase?: string;
  lastSyncedAt?: number;
}

export type PlatformChoice = 'auto' | 'ios' | 'windows';
export type ThemeChoice = 'system' | 'light' | 'dark';

export interface UiPreferences {
  platform: PlatformChoice;
  theme: ThemeChoice;
}

export interface EncryptedEnvelope {
  v: 1;
  alg: 'AES-GCM-256';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string; // base64
  iv: string; // base64
  ciphertext: string; // base64
  updatedAt: number;
}
