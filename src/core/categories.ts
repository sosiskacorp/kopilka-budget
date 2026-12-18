import type { ExpenseCategory, ExpenseSubcategory, IncomeKind } from './types';

export interface ExpenseCategoryMeta {
  id: ExpenseSubcategory;
  label: string;
  emoji: string;
  defaultCategory: ExpenseCategory;
  keywords: string[];
}

export interface IncomeCategoryMeta {
  id: IncomeKind;
  label: string;
  shortLabel: string;
  emoji: string;
  defaultTitle: string;
  defaultIncludeInBudget: boolean;
  isPayroll?: boolean;
  keywords: string[];
}

export const EXPENSE_CATEGORIES: readonly ExpenseCategoryMeta[] = [
  {
    id: 'groceries',
    label: 'Продукты',
    emoji: '🛒',
    defaultCategory: 'needs',
    keywords: [
      'продукт', 'еда', 'магазин', 'супермаркет', 'пятёр', 'пятер', 'магнит', 'лента',
      'перекрест', 'перекрёст', 'ярче', 'мария-ра', 'вкусвилл', 'ашан', 'окей', 'дикси',
      'самокат', 'лавка', 'хлеб', 'молок', 'мясо', 'овощ', 'фрукт', 'обед', 'ужин', 'завтрак',
      'столов', 'бизнес-ланч',
      'pyaterochka', 'mariya-ra', 'yarche', 'lenta', 'monetka', 'magnit', 'bystronom', 'auchan',
      'okey', 'spar', 'prodsib', 'samokat', 'khladovar', 'grandtorg', 'mir vkusa',
      'dostavka iz pyaterochk',
    ],
  },
  {
    id: 'transport',
    label: 'Транспорт',
    emoji: '🚌',
    defaultCategory: 'needs',
    keywords: [
      'транспорт', 'метро', 'автобус', 'маршрут', 'трамвай', 'троллейбус', 'проезд', 'тройка',
      'подорожник', 'бензин', 'азс', 'топлив', 'газпром', 'лукойл', 'роснефть', 'парков',
      'мойк', 'шиномон', 'электричк', 'ржд', 'поезд', 'билет',
      'proezd', 'tpp_metro', 'prigorod', 'ekspress-prigorod', 'gazprom', 'delimobil', 'urent',
    ],
  },
  {
    id: 'telecom',
    label: 'Связь и интернет',
    emoji: '📱',
    defaultCategory: 'needs',
    keywords: [
      'связь', 'оплата телефон', 'пополнение телефон', 'сотов', 'мобильн', 'интернет', 'вайфай', 'wi-fi', 'мтс', 'билайн', 'мегафон',
      'теле2', 't2', 'тинькофф мобайл', 'т-мобайл', 'йота', 'yota', 'ростелеком', 'тариф', 'сим',
      'megafon', 'mts', 'mbank.mts', 'mbank.megafon',
    ],
  },
  {
    id: 'health',
    label: 'Здоровье и аптека',
    emoji: '💊',
    defaultCategory: 'needs',
    keywords: [
      'аптек', 'лекарств', 'таблет', 'врач', 'клиник', 'больниц', 'стоматолог', 'зуб',
      'анализ', 'здоров', 'витамин', 'очки', 'линз', 'полис', 'терапевт',
      'apteka', 'semeynay apteka',
    ],
  },
  {
    id: 'home',
    label: 'Дом и быт',
    emoji: '🏠',
    defaultCategory: 'needs',
    keywords: [
      'дом', 'быт', 'хоз', 'мыло', 'шампун', 'порошок', 'уборк', 'ремонт', 'посуд',
      'ламп', 'батарейк', 'парикмахер', 'стрижк', 'барбер', 'коммунал', 'жкх', 'свет', 'вода',
      'фикс прайс', 'fix price', 'fixprice', 'barbershop', 'klyuchik',
    ],
  },
  {
    id: 'education',
    label: 'Учёба и работа',
    emoji: '📚',
    defaultCategory: 'needs',
    keywords: [
      'учёб', 'учеб', 'курс', 'книг', 'тетрад', 'канцеляр', 'ручк', 'подписк по работе',
      'работ', 'софт', 'лиценз', 'экзамен', 'обучен',
    ],
  },
  {
    id: 'cafes',
    label: 'Кафе и доставка',
    emoji: '☕',
    defaultCategory: 'wants',
    keywords: [
      'кафе', 'кофе', 'кофейн', 'ресторан', 'бар', 'паб', 'пицц', 'суши', 'роллы', 'бургер',
      'шаурм', 'шаверм', 'доставк', 'яндекс еда', 'деливери', 'вкусно и точка', 'kfc', 'rostics',
      'бургер кинг', 'додо', 'старбакс', 'шоколадниц', 'десерт', 'торт', 'морожен', 'снек',
      'чипс', 'газировк', 'кола', 'пиво', 'вино', 'кальян',
      'burgerrus', 'vkusnoitochka', 'shashlykoff', 'gril-bar', 'grilnica', 'yandex*eda',
      'yandex*edarit', 'shaurma', 'drinkit', 'mishka bar', 'brazerz bar', 'bristol',
      'krasnoe&beloe', 'piv torg', 'tabak', 'kamelot-a',
    ],
  },
  {
    id: 'entertainment',
    label: 'Развлечения и движ',
    emoji: '🎬',
    defaultCategory: 'wants',
    keywords: [
      'кино', 'театр', 'концерт', 'движ', 'клуб', 'тусовк', 'гулянк', 'игр', 'steam', 'стим',
      'ps', 'playstation', 'xbox', 'донат', 'подписк', 'яндекс плюс', 'netflix', 'spotify',
      'вк музык', 'кинопоиск', 'такси', 'яндекс го', 'uber', 'убер', 'боулинг', 'бильярд',
      'караоке', 'аквапарк', 'аттракцион', 'отпуск', 'путешеств',
      'cinema park', 'kinoteatr', 'yandex.afisha', 'qtickets', 'yandex*go', 'colizeum',
      'vougame', 'funpay', 'telegram', 'yandex.platform',
    ],
  },
  {
    id: 'shopping',
    label: 'Покупки и одежда',
    emoji: '🛍️',
    defaultCategory: 'wants',
    keywords: [
      'одежд', 'обув', 'кроссовк', 'куртк', 'джинс', 'футболк', 'вайлдберриз', 'вб', 'wb',
      'wildberries', 'озон', 'ozon', 'яндекс маркет', 'алиэкспресс', 'aliexpress', 'ламода',
      'lamoda', 'гаджет', 'наушник', 'чехол', 'техник', 'косметик', 'парфюм', 'духи',
      'украшен', 'часы', 'аксессуар',
      'avito', 'dns', 'new yorker', '5post', 'dobropost', 'solutions',
    ],
  },
  {
    id: 'gifts',
    label: 'Подарки',
    emoji: '🎁',
    defaultCategory: 'wants',
    keywords: [
      'подарок', 'подарк', 'цветы', 'букет', 'день рожден', 'др', 'праздник', 'открытк',
      'сюрприз', 'донат друг', 'floraopt',
    ],
  },
  {
    id: 'sport',
    label: 'Спорт и хобби',
    emoji: '🏋️',
    defaultCategory: 'wants',
    keywords: [
      'спорт', 'зал', 'фитнес', 'абонемент', 'тренажер', 'бассейн', 'бег', 'протеин',
      'хобби', 'фото', 'музык', 'гитар', 'рыбалк', 'велосипед', 'самокат катан',
    ],
  },
  {
    id: 'other_needs',
    label: 'Прочие нужды',
    emoji: '🧾',
    defaultCategory: 'needs',
    keywords: [
      'налог', 'штраф', 'госуслуг', 'комисси', 'документ', 'нотариус',
      'npd.nalog.ru', 'комиссия за перевод', 'плата за обслуживание', 'sogaz',
    ],
  },
  {
    id: 'other_wants',
    label: 'Прочие желания',
    emoji: '✨',
    defaultCategory: 'wants',
    keywords: [],
  },
];

export const INCOME_CATEGORIES: readonly IncomeCategoryMeta[] = [
  {
    id: 'transfer',
    label: 'Перевод на карту',
    shortLabel: 'Перевод',
    emoji: '💸',
    defaultTitle: 'Перевод на карту',
    defaultIncludeInBudget: true,
    keywords: [
      'перевод', 'скинул', 'прислал', 'долг', 'вернул долг', 'сбп',
      'система быстрых платежей', 'перевод с договора', 'авито.безопасная сделка',
    ],
  },
  {
    id: 'cash_deposit',
    label: 'Пополнение наличными (банкомат)',
    shortLabel: 'Банкомат',
    emoji: '🏧',
    defaultTitle: 'Наличные через банкомат',
    defaultIncludeInBudget: false,
    keywords: [
      'банкомат', 'налич', 'внес налич', 'внёс налич', 'внесение наличных', 'через банкомат',
      'пополнение налич',
    ],
  },
  {
    id: 'advance',
    label: 'Аванс (30-е число)',
    shortLabel: 'Аванс',
    emoji: '💼',
    defaultTitle: 'Аванс',
    defaultIncludeInBudget: false,
    isPayroll: true,
    keywords: ['аванс'],
  },
  {
    id: 'salary',
    label: 'Зарплата (15-е число)',
    shortLabel: 'Зарплата',
    emoji: '💰',
    defaultTitle: 'Зарплата',
    defaultIncludeInBudget: false,
    isPayroll: true,
    keywords: ['зарплат', 'зп', 'оклад', 'получк'],
  },
  {
    id: 'bonus',
    label: 'Премия / подработка',
    shortLabel: 'Премия',
    emoji: '🏆',
    defaultTitle: 'Премия / подработка',
    defaultIncludeInBudget: true,
    keywords: ['преми', 'подработ', 'шабаш', 'фриланс', 'халтур', 'заказ', 'бонус'],
  },
  {
    id: 'cashback',
    label: 'Кэшбэк и проценты',
    shortLabel: 'Кэшбэк',
    emoji: '💳',
    defaultTitle: 'Кэшбэк банка',
    defaultIncludeInBudget: true,
    keywords: ['кэшбэк', 'кешбэк', 'cashback', 'процент', 'дивиденд'],
  },
  {
    id: 'refund',
    label: 'Возврат покупки',
    shortLabel: 'Возврат',
    emoji: '↩️',
    defaultTitle: 'Возврат за покупку',
    defaultIncludeInBudget: true,
    keywords: [
      'возврат', 'отмена', 'компенсац', 'рефанд', 'refund',
      'выплата по вашему обращению', 'отмена операции',
    ],
  },
  {
    id: 'gift',
    label: 'Подарок деньгами',
    shortLabel: 'Подарок',
    emoji: '🎁',
    defaultTitle: 'Денежный подарок',
    defaultIncludeInBudget: true,
    keywords: ['подарок', 'подарил', 'день рожден', 'др', 'праздник'],
  },
  {
    id: 'other',
    label: 'Другое поступление',
    shortLabel: 'Доход',
    emoji: '✨',
    defaultTitle: 'Доп. поступление',
    defaultIncludeInBudget: true,
    keywords: [],
  },
];

export interface ExpenseSuggestion {
  subcategory: ExpenseSubcategory;
  category: ExpenseCategory;
  label: string;
  emoji: string;
}

export function suggestExpenseClassification(text: string): ExpenseSuggestion | null {
  const q = text.trim().toLowerCase();
  if (q.length < 2) return null;

  for (const cat of EXPENSE_CATEGORIES) {
    if (cat.keywords.some((kw) => q.includes(kw))) {
      return {
        subcategory: cat.id,
        category: cat.defaultCategory,
        label: cat.label,
        emoji: cat.emoji,
      };
    }
  }
  return null;
}

const INCOME_MATCH_PRIORITY: readonly IncomeKind[] = [
  'advance',
  'salary',
  'cashback',
  'refund',
  'cash_deposit',
  'bonus',
  'gift',
  'transfer',
  'other',
];

export function suggestIncomeKind(text: string): IncomeKind | null {
  const q = text.trim().toLowerCase();
  if (q.length < 2) return null;

  for (const kind of INCOME_MATCH_PRIORITY) {
    const cat = INCOME_CATEGORIES.find((c) => c.id === kind);
    if (cat && cat.keywords.some((kw) => q.includes(kw))) {
      return cat.id;
    }
  }
  return null;
}

export function getExpenseCategoryMeta(id?: ExpenseSubcategory): ExpenseCategoryMeta | undefined {
  if (!id) return undefined;
  return EXPENSE_CATEGORIES.find((c) => c.id === id);
}

export function getIncomeCategoryMeta(kind: IncomeKind): IncomeCategoryMeta {
  return INCOME_CATEGORIES.find((c) => c.id === kind) ?? INCOME_CATEGORIES[INCOME_CATEGORIES.length - 1];
}
