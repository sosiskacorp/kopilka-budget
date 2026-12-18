import { describe, expect, it } from 'vitest';
import { suggestExpenseClassification, suggestIncomeKind } from '../categories';

describe('categories & auto-suggestion', () => {
  it('classifies common Russian expense descriptions into subcategory and Needs/Wants', () => {
    expect(suggestExpenseClassification('Пятёрочка продукты')).toMatchObject({
      subcategory: 'groceries',
      category: 'needs',
    });
    expect(suggestExpenseClassification('Кофе с круассаном')).toMatchObject({
      subcategory: 'cafes',
      category: 'wants',
    });
    expect(suggestExpenseClassification('Метро пополнение')).toMatchObject({
      subcategory: 'transport',
      category: 'needs',
    });
    expect(suggestExpenseClassification('Заказ на вайлдберриз')).toMatchObject({
      subcategory: 'shopping',
      category: 'wants',
    });
    expect(suggestExpenseClassification('Аптека витамины')).toMatchObject({
      subcategory: 'health',
      category: 'needs',
    });
    expect(suggestExpenseClassification('Оплата мобильного МТС')).toMatchObject({
      subcategory: 'telecom',
      category: 'needs',
    });
    expect(suggestExpenseClassification('х')).toBeNull();
    expect(suggestExpenseClassification('Внешний перевод по номеру телефона')).toBeNull();
    expect(suggestExpenseClassification('Оплата сотовой связи МегаФон')).toMatchObject({
      subcategory: 'telecom',
      category: 'needs',
    });
  });

  it('suggests income kind from comment keywords', () => {
    expect(suggestIncomeKind('Кэшбэк за месяц')).toBe('cashback');
    expect(suggestIncomeKind('Внёс через банкомат')).toBe('cash_deposit');
    expect(suggestIncomeKind('Аванс за декабрь')).toBe('advance');
    expect(suggestIncomeKind('Зарплата пришла')).toBe('salary');
    expect(suggestIncomeKind('Вернул долг по СБП')).toBe('transfer');
  });
});
