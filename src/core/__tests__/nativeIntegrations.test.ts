import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearBiometricConfig,
  loadBiometricConfig,
  saveBiometricConfig,
} from '../biometricLock';
import { generateBudgetIcs } from '../calendarExport';
import { parseLaunchAction } from '../quickAddUrl';
import type { RecurringBill } from '../types';

describe('native OS integrations', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('generates valid RFC 5545 .ics calendar with paydays, Feb clamping, and recurring bills', () => {
    const bills: RecurringBill[] = [
      {
        id: 'b1',
        title: 'Интернет',
        amount: 800,
        dayOfMonth: 5,
        category: 'needs',
        paidMonths: {},
        updatedAt: 1,
        deviceId: 'd1',
      },
      {
        id: 'b-del',
        title: 'Удалённый счёт',
        amount: 100,
        dayOfMonth: 10,
        category: 'wants',
        paidMonths: {},
        updatedAt: 2,
        deviceId: 'd1',
        deleted: true,
      },
    ];

    const ics = generateBudgetIcs(2027, bills, new Date('2027-01-01T10:00:00Z'));
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270228'); // Feb 2027 advance clamped to 28th
    expect(ics).toContain('DTSTART;VALUE=DATE:20270115'); // Salary on 15th
    expect(ics).toContain('RRULE:FREQ=MONTHLY;BYMONTHDAY=5');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('TRIGGER:-P1D');
    expect(ics).toContain('Интернет');
    expect(ics).not.toContain('Удалённый счёт');
    // 12 advance + 12 salary + 1 active bill = 25 VEVENTs
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(25);
  });

  it('parses PWA Jump List actions and persists biometric config safely', () => {
    expect(parseLaunchAction('?action=import-pdf')).toBe('import-pdf');
    expect(parseLaunchAction('?action=import-xlsx')).toBe('import-xlsx');
    expect(parseLaunchAction('?action=import-json')).toBe('import-json');
    expect(parseLaunchAction('?action=unknown')).toBeNull();
    expect(parseLaunchAction('')).toBeNull();

    expect(loadBiometricConfig()).toEqual({ enabled: false });
    saveBiometricConfig({ enabled: true, credentialId: 'abc123==' });
    expect(loadBiometricConfig()).toEqual({ enabled: true, credentialId: 'abc123==' });
    clearBiometricConfig();
    expect(loadBiometricConfig()).toEqual({ enabled: false });
  });
});
