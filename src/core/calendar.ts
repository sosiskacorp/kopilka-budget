import type { WeekIndex } from './types';

export const MONTH_NAMES_RU = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
] as const;

export const MONTH_SHORT_RU = [
  'Янв',
  'Фев',
  'Мар',
  'Апр',
  'Май',
  'Июн',
  'Июл',
  'Авг',
  'Сен',
  'Окт',
  'Ноя',
  'Дек',
] as const;

export const MONTH_GENITIVE_RU = [
  'янв.',
  'фев.',
  'мар.',
  'апр.',
  'мая',
  'июн.',
  'июл.',
  'авг.',
  'сен.',
  'окт.',
  'ноя.',
  'дек.',
] as const;

export interface WeekRange {
  weekIndex: WeekIndex;
  startDay: number;
  endDay: number;
  label: string;
  shortLabel: string;
}

export interface MonthPaydays {
  advanceDate: Date;
  advanceLabel: string;
  salaryDate: Date;
  salaryLabel: string;
}

export interface BudgetMonthPayoutContext {
  earnedYear: number;
  earnedMonthIndex: number;
  earnedMonthLabel: string;
  earnedMonthShort: string;
  advanceDateLabel: string;
  salaryDateLabel: string;
}

export interface NextPaydayInfo {
  kind: 'advance' | 'salary';
  date: Date;
  dateLabel: string;
  daysUntil: number;
  forYear: number;
  forMonthIndex: number;
  earnedMonthShort: string;
}

export interface YearTimeline {
  phase: 'before' | 'current' | 'after';
  daysUntilStart: number;
  currentYear: number;
  currentMonthIndex: number;
  currentMonthLabel: string;
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function getCurrentWeekIndex(dayOfMonth: number): WeekIndex {
  if (dayOfMonth <= 7) return 0;
  if (dayOfMonth <= 14) return 1;
  if (dayOfMonth <= 21) return 2;
  return 3;
}

export function getMonthWeekRanges(year: number, monthIndex: number): WeekRange[] {
  const days = getDaysInMonth(year, monthIndex);
  const bounds: [number, number][] = [
    [1, 7],
    [8, 14],
    [15, 21],
    [22, days],
  ];
  return bounds.map(([startDay, endDay], idx) => ({
    weekIndex: idx as WeekIndex,
    startDay,
    endDay,
    label: `${idx + 1}-я неделя (${startDay}–${endDay} число)`,
    shortLabel: `${startDay}–${endDay} число`,
  }));
}

export function formatDateIso(year: number, monthIndex: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatLocalTodayIso(now = Date.now()): string {
  const d = new Date(now);
  return formatDateIso(d.getFullYear(), d.getMonth(), d.getDate());
}

export function parseDateIso(iso: string): {
  year: number;
  monthIndex: number;
  day: number;
  weekIndex: WeekIndex;
} | null {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIndex < 0 || monthIndex > 11) return null;
  const maxDays = getDaysInMonth(year, monthIndex);
  if (day < 1 || day > maxDays) return null;
  return {
    year,
    monthIndex,
    day,
    weekIndex: getCurrentWeekIndex(day),
  };
}

export function formatDayMonthRu(date: Date): string {
  return `${date.getDate()} ${MONTH_GENITIVE_RU[date.getMonth()]}`;
}

/**
 * When earned in (year, monthIndex):
 * - Advance arrives on the 30th of (year, monthIndex) (or 28/29 in Feb)
 * - Salary arrives on the 15th of the next month
 */
export function getMonthPaydays(year: number, monthIndex: number): MonthPaydays {
  const advanceDay = Math.min(30, getDaysInMonth(year, monthIndex));
  const advanceDate = new Date(year, monthIndex, advanceDay);
  const salaryYear = monthIndex === 11 ? year + 1 : year;
  const salaryMonth = (monthIndex + 1) % 12;
  const salaryDate = new Date(salaryYear, salaryMonth, 15);

  return {
    advanceDate,
    advanceLabel: formatDayMonthRu(advanceDate),
    salaryDate,
    salaryLabel: formatDayMonthRu(salaryDate),
  };
}

/**
 * Cash-flow context for BUDGET month (year, monthIndex):
 * Weeks 1-2 (1..14) are funded by the 30th advance of the previous month.
 * Weeks 3-4 (15..end) are funded by the 15th salary of the current month.
 * Both payouts are earned for the previous calendar month!
 */
export function getBudgetMonthPayoutContext(
  year: number,
  monthIndex: number,
): BudgetMonthPayoutContext {
  const earnedYear = monthIndex === 0 ? year - 1 : year;
  const earnedMonthIndex = monthIndex === 0 ? 11 : monthIndex - 1;
  const paydays = getMonthPaydays(earnedYear, earnedMonthIndex);

  return {
    earnedYear,
    earnedMonthIndex,
    earnedMonthLabel: `${MONTH_NAMES_RU[earnedMonthIndex]} ${earnedYear}`,
    earnedMonthShort: `${MONTH_GENITIVE_RU[earnedMonthIndex]} ${earnedYear}`,
    advanceDateLabel: paydays.advanceLabel,
    salaryDateLabel: paydays.salaryLabel,
  };
}

export function resolveDefaultPayrollMonth(
  kind: 'advance' | 'salary',
  dateIso: string,
): {
  forYear: number;
  forMonthIndex: number;
  targetBudgetYear: number;
  targetBudgetMonthIndex: number;
} {
  const parsed = parseDateIso(dateIso);
  const now = new Date();
  const y = parsed?.year ?? now.getFullYear();
  const m = parsed?.monthIndex ?? now.getMonth();

  if (kind === 'advance') {
    // Advance arriving at end of month M is earned for month M and funds M+1 weeks 1-2
    const targetBudgetYear = m === 11 ? y + 1 : y;
    const targetBudgetMonthIndex = (m + 1) % 12;
    return { forYear: y, forMonthIndex: m, targetBudgetYear, targetBudgetMonthIndex };
  }

  // Salary arriving on ~15th of month M is earned for month M-1 and funds M weeks 3-4
  const forYear = m === 0 ? y - 1 : y;
  const forMonthIndex = m === 0 ? 11 : m - 1;
  return { forYear, forMonthIndex, targetBudgetYear: y, targetBudgetMonthIndex: m };
}

export function getNextPayday(now = new Date()): NextPaydayInfo {
  const y = now.getFullYear();
  const m = now.getMonth();
  const todayMidnight = new Date(y, m, now.getDate()).getTime();

  const prevYear = m === 0 ? y - 1 : y;
  const prevMonth = m === 0 ? 11 : m - 1;
  const nextYear = m === 11 ? y + 1 : y;
  const nextMonth = (m + 1) % 12;

  const advanceDate = new Date(y, m, Math.min(30, getDaysInMonth(y, m)));
  const curSalaryDate = new Date(y, m, 15);
  const nextSalaryDate = new Date(nextYear, nextMonth, 15);

  const candidates: Omit<NextPaydayInfo, 'daysUntil'>[] = [
    {
      kind: 'salary',
      date: curSalaryDate,
      dateLabel: formatDayMonthRu(curSalaryDate),
      forYear: prevYear,
      forMonthIndex: prevMonth,
      earnedMonthShort: MONTH_GENITIVE_RU[prevMonth],
    },
    {
      kind: 'advance',
      date: advanceDate,
      dateLabel: formatDayMonthRu(advanceDate),
      forYear: y,
      forMonthIndex: m,
      earnedMonthShort: MONTH_GENITIVE_RU[m],
    },
    {
      kind: 'salary',
      date: nextSalaryDate,
      dateLabel: formatDayMonthRu(nextSalaryDate),
      forYear: y,
      forMonthIndex: m,
      earnedMonthShort: MONTH_GENITIVE_RU[m],
    },
  ];

  for (const c of candidates) {
    const diffDays = Math.round((c.date.getTime() - todayMidnight) / 86_400_000);
    if (diffDays >= 0) {
      return { ...c, daysUntil: diffDays };
    }
  }

  const fallback = candidates[candidates.length - 1];
  return {
    ...fallback,
    daysUntil: Math.max(0, Math.round((fallback.date.getTime() - todayMidnight) / 86_400_000)),
  };
}

export function resolveDefaultMonthIndex(planYear: number, now = new Date()): number {
  const curYear = now.getFullYear();
  if (curYear < planYear) return 0;
  if (curYear > planYear) return 11;
  return now.getMonth();
}

export function resolveDefaultWeekIndex(
  planYear: number,
  monthIndex: number,
  now = new Date(),
): WeekIndex {
  if (now.getFullYear() === planYear && now.getMonth() === monthIndex) {
    return getCurrentWeekIndex(now.getDate());
  }
  return 0;
}

export function getYearTimeline(planYear: number, now = new Date()): YearTimeline {
  const currentYear = now.getFullYear();
  const currentMonthIndex = now.getMonth();
  const currentMonthLabel = `${MONTH_NAMES_RU[currentMonthIndex].toLowerCase()} ${currentYear}`;

  const phase: YearTimeline['phase'] =
    currentYear < planYear ? 'before' : currentYear > planYear ? 'after' : 'current';

  let daysUntilStart = 0;
  if (phase === 'before') {
    const todayMidnight = new Date(currentYear, currentMonthIndex, now.getDate()).getTime();
    const jan1Midnight = new Date(planYear, 0, 1).getTime();
    daysUntilStart = Math.max(0, Math.round((jan1Midnight - todayMidnight) / 86_400_000));
  }

  return {
    phase,
    daysUntilStart,
    currentYear,
    currentMonthIndex,
    currentMonthLabel,
  };
}
