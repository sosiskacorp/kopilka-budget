import { describe, expect, it } from 'vitest';
import {
  formatRub,
  formatSignedRub,
  parseOptionalNumber,
  parsePositiveNumber,
  parseShare,
  round2,
} from '../numbers';

describe('numbers helpers', () => {
  it('parses numbers and optional numbers consistently', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
    expect(parsePositiveNumber('1 250,50 ₽')).toBe(1250.5);
    expect(parsePositiveNumber('-100', 0)).toBe(0);
    expect(parseOptionalNumber('')).toBeNull();
    expect(parseOptionalNumber('  48 061,86  ')).toBe(48061.86);
    expect(parseShare('50%', 0.5)).toBe(0.5);
    expect(parseShare(0.3, 0.3)).toBe(0.3);
  });

  it('formats rubles with tabular spacing and signs', () => {
    expect(formatRub(1500)).toContain('₽');
    expect(formatSignedRub(0)).toBe('0 ₽');
    expect(formatSignedRub(500)).toMatch(/^\+500/);
    expect(formatSignedRub(-500)).toMatch(/^−500/);
  });
});
