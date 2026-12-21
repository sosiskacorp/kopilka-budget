import { parseOptionalNumber } from './numbers';
import type { ExpenseCategory } from './types';

export type QuickAddMode = 'expense' | 'income' | 'savings';

export interface QuickAddIntent {
  mode: QuickAddMode;
  amount?: number;
  title?: string;
  category?: ExpenseCategory;
  autosave: boolean;
}

/**
 * Parses URL query parameters for iOS Shortcuts / quick-launch deep links:
 * ?add=expense&amount=450&title=Кофе&category=wants&autosave=1
 */
export function parseQuickAddParams(search: string): QuickAddIntent | null {
  if (!search) return null;
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const addParam = params.get('add')?.trim().toLowerCase();
  if (addParam !== 'expense' && addParam !== 'income' && addParam !== 'savings') {
    return null;
  }

  const rawAmount = params.get('amount');
  const parsedAmount = rawAmount !== null ? parseOptionalNumber(rawAmount) : null;
  const amount = parsedAmount !== null && parsedAmount > 0 ? parsedAmount : undefined;

  const rawTitle = params.get('title')?.trim();
  const title = rawTitle ? rawTitle.slice(0, 120) : undefined;

  const rawCat = params.get('category')?.trim().toLowerCase();
  const category: ExpenseCategory | undefined =
    rawCat === 'needs' || rawCat === 'wants' ? rawCat : undefined;

  const rawAuto = params.get('autosave')?.trim().toLowerCase();
  const autosave = rawAuto === '1' || rawAuto === 'true';

  return {
    mode: addParam,
    amount,
    title,
    category,
    autosave,
  };
}

export type LaunchAction = 'import-pdf' | 'import-xlsx' | 'import-json';

/**
 * Parses PWA Jump List / action launch parameters (?action=import-pdf).
 */
export function parseLaunchAction(search: string): LaunchAction | null {
  if (!search) return null;
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const action = params.get('action')?.trim().toLowerCase();
  if (action === 'import-pdf' || action === 'import-xlsx' || action === 'import-json') {
    return action;
  }
  return null;
}

/**
 * Builds a clean template URL suitable for iOS Shortcuts ("Открыть URL").
 */
export function buildQuickAddTemplateUrl(
  currentHref: string,
  mode: QuickAddMode = 'expense',
): string {
  try {
    const url = new URL(currentHref);
    url.search = `?add=${mode}&amount=`;
    url.hash = '';
    return url.toString();
  } catch {
    return `./?add=${mode}&amount=`;
  }
}
