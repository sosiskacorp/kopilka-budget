export function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const rounded = Math.round((n + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function parsePositiveNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number') {
    return Number.isFinite(val) && val >= 0 ? round2(val) : fallback;
  }
  if (typeof val === 'string') {
    const cleaned = val
      .replace(/[^\d.,\-−]/g, '')
      .replace('−', '-')
      .replace(',', '.');
    if (!cleaned) return fallback;
    const num = Number(cleaned);
    return Number.isFinite(num) && num >= 0 ? round2(num) : fallback;
  }
  return fallback;
}

export function parseOptionalNumber(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) && val >= 0 ? round2(val) : null;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const cleaned = trimmed
      .replace(/[^\d.,\-−]/g, '')
      .replace('−', '-')
      .replace(',', '.');
    if (!cleaned) return null;
    const num = Number(cleaned);
    return Number.isFinite(num) && num >= 0 ? round2(num) : null;
  }
  return null;
}

export function parseSignedOptionalNumber(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? round2(val) : null;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const cleaned = trimmed
      .replace(/[^\d.,\-−]/g, '')
      .replace('−', '-')
      .replace(',', '.');
    if (!cleaned || cleaned === '-') return null;
    const num = Number(cleaned);
    return Number.isFinite(num) ? round2(num) : null;
  }
  return null;
}

export function parseShare(val: unknown, fallback: number): number {
  const num = parsePositiveNumber(val, fallback);
  if (num > 1 && num <= 100) return round2(num / 100);
  if (num >= 0 && num <= 1) return num;
  return fallback;
}

function normalizeForFormat(amount: number, decimals: number): number {
  if (!Number.isFinite(amount)) return 0;
  const factor = 10 ** Math.max(0, decimals);
  const rounded = Math.round(amount * factor) / factor;
  return rounded === 0 || Object.is(rounded, -0) ? 0 : rounded;
}

export function formatNum(amount: number, decimals = 0): string {
  const safe = normalizeForFormat(amount, decimals);
  return new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatRub(amount: number, decimals = 0): string {
  return `${formatNum(amount, decimals)} ₽`;
}

export function formatSignedRub(amount: number, decimals = 0): string {
  const safe = normalizeForFormat(amount, decimals);
  if (safe === 0) return '0 ₽';
  const sign = safe > 0 ? '+' : '−';
  return `${sign}${formatRub(Math.abs(safe), decimals)}`;
}
