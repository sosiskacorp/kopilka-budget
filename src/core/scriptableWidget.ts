import type { CardSummary, RecurringBillsSummary, YearlySummary } from './budgetEngine';

export interface WidgetSummaryPayload {
  cardBalance: number | null;
  dailySafeSpend: number | null;
  kopilkaBalance: number;
  unpaidBillsCount: number;
  unpaidBillsTotal: number;
  nextPaydayLabel: string;
  updatedAt: number;
}

export function buildWidgetSummaryPayload(
  summary: YearlySummary,
  cardSummary: CardSummary,
  billsSummary: RecurringBillsSummary,
  now = Date.now(),
): WidgetSummaryPayload {
  const unpaidBillsCount = billsSummary.items.filter((i) => !i.isPaid).length;
  const nextPaydayLabel =
    cardSummary.nextPayday.kind === 'advance'
      ? `Аванс ${cardSummary.nextPayday.dateLabel}`
      : `ЗП ${cardSummary.nextPayday.dateLabel}`;

  return {
    cardBalance: cardSummary.estimatedBalance,
    dailySafeSpend: cardSummary.dailySafeSpend,
    kopilkaBalance: summary.currentBalance,
    unpaidBillsCount,
    unpaidBillsTotal: billsSummary.unpaidTotal,
    nextPaydayLabel,
    updatedAt: now,
  };
}

/**
 * Generates a ready-to-paste Scriptable widget JS script for iPhone Home / Lock Screen.
 * Fetches strictly the aggregate `kopilka-widget.json` file from the user's secret GitHub Gist.
 */
export function generateScriptableWidgetCode(params: {
  gistId?: string;
  gistToken?: string;
  appUrl: string;
}): string {
  const gistId = params.gistId ?? 'ВАШ_GIST_ID';
  const gistToken = params.gistToken ?? 'ВАШ_GITHUB_TOKEN';
  const cleanUrl = (() => {
    try {
      const u = new URL(params.appUrl);
      u.search = '';
      u.hash = '';
      return u.toString();
    } catch {
      return 'https://sosiskacorp.github.io/kopilka-budget/';
    }
  })();

  return `// Виджет «Копилка 50/30/20» для iPhone (приложение Scriptable)
// Вставьте этот код в Scriptable → добавьте виджет на экран «Домой» или экран блокировки.
const GIST_ID = ${JSON.stringify(gistId)};
const GITHUB_TOKEN = ${JSON.stringify(gistToken)};
const APP_URL = ${JSON.stringify(cleanUrl)};

function fmt(n) {
  if (n === null || n === undefined) return '—';
  return Math.round(n).toLocaleString('ru-RU') + ' ₽';
}

async function loadSummary() {
  const req = new Request('https://api.github.com/gists/' + GIST_ID);
  req.headers = {
    Accept: 'application/vnd.github+json',
    Authorization: 'Bearer ' + GITHUB_TOKEN,
  };
  const gist = await req.loadJSON();
  const file = gist.files && gist.files['kopilka-widget.json'];
  if (!file || !file.content) throw new Error('Сначала выполните синк в Копилке');
  return JSON.parse(file.content);
}

const w = new ListWidget();
w.url = APP_URL;
w.backgroundColor = Color.dynamic(new Color('#FFFFFF'), new Color('#1C1C1E'));
w.setPadding(14, 14, 14, 14);

try {
  const d = await loadSummary();
  const title = w.addText('КОПИЛКА 50/30/20');
  title.font = Font.semiboldSystemFont(10);
  title.textColor = new Color('#0A84FF');

  w.addSpacer(4);

  const cardLabel = w.addText('Карта');
  cardLabel.font = Font.systemFont(11);
  cardLabel.textColor = Color.dynamic(new Color('#6C6C70'), new Color('#AEAEB2'));

  const cardVal = w.addText(fmt(d.cardBalance));
  cardVal.font = Font.boldSystemFont(22);
  cardVal.textColor = Color.dynamic(new Color('#000000'), new Color('#FFFFFF'));
  cardVal.minimumScaleFactor = 0.7;

  w.addSpacer(6);

  const daily = w.addText('В день: ~' + fmt(d.dailySafeSpend) + ' · ' + (d.nextPaydayLabel || ''));
  daily.font = Font.mediumSystemFont(11);
  daily.textColor = Color.dynamic(new Color('#3A3A3C'), new Color('#EBEBF5'));
  daily.minimumScaleFactor = 0.75;

  w.addSpacer(4);

  const kop = w.addText('Копилка: ' + fmt(d.kopilkaBalance));
  kop.font = Font.semiboldSystemFont(11);
  kop.textColor = new Color('#30D158');

  if (d.unpaidBillsCount > 0) {
    w.addSpacer(2);
    const bills = w.addText('Счета: ' + d.unpaidBillsCount + ' (' + fmt(d.unpaidBillsTotal) + ')');
    bills.font = Font.mediumSystemFont(10);
    bills.textColor = new Color('#FF9F0A');
  }
} catch (err) {
  const msg = w.addText('Копилка: ' + err.message);
  msg.font = Font.systemFont(12);
  msg.textColor = new Color('#FF453A');
}

if (config.runsInWidget) {
  Script.setWidget(w);
} else {
  await w.presentSmall();
}
Script.complete();
`;
}
