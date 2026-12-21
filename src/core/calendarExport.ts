import { MONTH_NAMES_RU, getDaysInMonth } from './calendar';
import { formatRub } from './numbers';
import type { RecurringBill } from './types';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatIcsDate(year: number, monthIndex: number, day: number): string {
  return `${year}${pad2(monthIndex + 1)}${pad2(day)}`;
}

function formatIcsTimestamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`;
}

function escapeIcsText(input: string): string {
  return input
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function buildEvent(opts: {
  uid: string;
  dtstamp: string;
  dtstart: string;
  summary: string;
  description: string;
  rrule?: string;
}): string[] {
  const lines = [
    'BEGIN:VEVENT',
    `UID:${opts.uid}`,
    `DTSTAMP:${opts.dtstamp}`,
    `DTSTART;VALUE=DATE:${opts.dtstart}`,
    `SUMMARY:${escapeIcsText(opts.summary)}`,
    `DESCRIPTION:${escapeIcsText(opts.description)}`,
  ];
  if (opts.rrule) {
    lines.push(`RRULE:${opts.rrule}`);
  }
  lines.push(
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-P1D',
    `DESCRIPTION:${escapeIcsText(`Завтра: ${opts.summary}`)}`,
    'END:VALARM',
    'END:VEVENT',
  );
  return lines;
}

/**
 * Generates an RFC 5545 .ics calendar for Apple Calendar / Windows Calendar
 * containing Advance (30th), Salary (15th), and all active recurring bills.
 */
export function generateBudgetIcs(
  year: number,
  bills: readonly RecurringBill[],
  now = new Date(),
): string {
  const dtstamp = formatIcsTimestamp(now);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kopilka 50-30-20//Budget Calendar//RU',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`Копилка 50/30/20 (${year})`)}`,
  ];

  // 12 Advance events (30th, clamped to Feb 28/29) & 12 Salary events (15th)
  for (let m = 0; m < 12; m++) {
    const advanceDay = Math.min(30, getDaysInMonth(year, m));
    const earnedMonthName = MONTH_NAMES_RU[m];
    lines.push(
      ...buildEvent({
        uid: `kopilka-advance-${year}-${pad2(m + 1)}@kopilka-budget.local`,
        dtstamp,
        dtstart: formatIcsDate(year, m, advanceDay),
        summary: `Аванс за ${earnedMonthName}`,
        description: `Выплата аванса за ${earnedMonthName} ${year}. Проверьте план отложений в Инвесткопилку.`,
      }),
    );

    const prevMonthName = MONTH_NAMES_RU[m === 0 ? 11 : m - 1];
    const prevYear = m === 0 ? year - 1 : year;
    lines.push(
      ...buildEvent({
        uid: `kopilka-salary-${year}-${pad2(m + 1)}@kopilka-budget.local`,
        dtstamp,
        dtstart: formatIcsDate(year, m, 15),
        summary: `Зарплата за ${prevMonthName}`,
        description: `Выплата зарплаты за ${prevMonthName} ${prevYear}. Бюджет недель 3–4.`,
      }),
    );
  }

  // Monthly recurring mandatory bills
  for (const bill of bills) {
    if (bill.deleted) continue;
    const dueDay = Math.min(bill.dayOfMonth, getDaysInMonth(year, 0));
    const amountLabel = formatRub(bill.amount);
    const bucketLabel = bill.category === 'needs' ? 'Нужды' : 'Желания';
    lines.push(
      ...buildEvent({
        uid: `kopilka-bill-${bill.id}@kopilka-budget.local`,
        dtstamp,
        dtstart: formatIcsDate(year, 0, dueDay),
        summary: `Оплатить: ${bill.title} (${amountLabel})`,
        description: `Обязательный платёж «${bill.title}» · ${amountLabel} · категория: ${bucketLabel}.`,
        rrule: `FREQ=MONTHLY;BYMONTHDAY=${Math.min(28, bill.dayOfMonth)}`,
      }),
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
