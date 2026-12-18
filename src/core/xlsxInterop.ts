import * as XLSX from 'xlsx';
import {
  MONTH_NAMES_RU,
  WEEK_LABELS_RU,
  computeWeeklyMonth,
  computeYearSummary,
  createEmptyMonth,
  createEmptyWeek,
  createTemplateDocument,
  createYearPlan,
  ts,
} from './budgetEngine';
import type { BudgetDocument, CushionGoal, WeekIndex, YearPlan } from './types';

function cellVal(sheet: XLSX.WorkSheet, addr: string): unknown {
  return sheet[addr]?.v;
}

function parseNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val
      .replace(/[^\d.,\-−]/g, '')
      .replace('−', '-')
      .replace(',', '.');
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : fallback;
  }
  return fallback;
}

function parseOptionalNumber(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const cleaned = trimmed
      .replace(/[^\d.,\-−]/g, '')
      .replace('−', '-')
      .replace(',', '.');
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

function parseShare(val: unknown, fallback: number): number {
  const num = parseNumber(val, fallback);
  if (num > 1 && num <= 100) return num / 100;
  if (num >= 0 && num <= 1) return num;
  return fallback;
}

export function importFromWorkbook(
  arrayBuffer: ArrayBuffer,
  deviceId: string,
  existingDoc?: BudgetDocument,
  targetWeekMonthIndex = 0,
): { doc: BudgetDocument; importedYear: number } {
  const wb = XLSX.read(new Uint8Array(arrayBuffer), { type: 'array' });
  const budgetSheetName =
    wb.SheetNames.find((name) => /бюджет/i.test(name)) ?? wb.SheetNames[0];

  if (!budgetSheetName) {
    throw new Error('В Excel-файле не найдено ни одного листа');
  }

  const sheet = wb.Sheets[budgetSheetName];
  const yearMatch =
    budgetSheetName.match(/20\d{2}/) ??
    String(cellVal(sheet, 'A1') ?? '').match(/20\d{2}/);
  const year = yearMatch ? Number(yearMatch[0]) : 2027;

  const now = Date.now();
  const baseDoc: BudgetDocument = existingDoc
    ? structuredClone(existingDoc)
    : createTemplateDocument(deviceId, year);

  const startingBalance = parseNumber(cellVal(sheet, 'C5'), 0);
  const needsShare = parseShare(cellVal(sheet, 'C6'), 0.5);
  const wantsShare = parseShare(cellVal(sheet, 'C7'), 0.3);

  const plan: YearPlan = baseDoc.years[String(year)]
    ? structuredClone(baseDoc.years[String(year)])
    : createYearPlan(year, deviceId, { updatedAt: now });

  plan.startingBalance = ts(startingBalance, deviceId, now);
  plan.needsShare = ts(needsShare, deviceId, now);
  plan.wantsShare = ts(wantsShare, deviceId, now);

  // Import cushions from F6:H8 if present
  const cushionKeys = ['cushion-mini', 'cushion-base', 'cushion-full'];
  const parsedCushions: CushionGoal[] = [];
  for (let row = 6; row <= 8; row++) {
    const title = String(cellVal(sheet, `F${row}`) ?? '').trim();
    const target = parseOptionalNumber(cellVal(sheet, `H${row}`));
    if (title && target !== null && target > 0) {
      const idx = row - 6;
      const id = cushionKeys[idx] ?? `cushion-xlsx-${idx + 1}`;
      parsedCushions.push({
        id,
        title,
        subtitle: baseDoc.cushions[id]?.subtitle ?? 'Ориентир подушки безопасности',
        target,
        order: idx + 1,
        updatedAt: now,
        deviceId,
      });
    }
  }
  if (parsedCushions.length > 0) {
    for (const c of parsedCushions) {
      baseDoc.cushions[c.id] = c;
    }
  }

  // Import 12 months from rows 12..23
  for (let i = 0; i < 12; i++) {
    const row = 12 + i;
    const month = plan.months[i] ?? createEmptyMonth(i, deviceId, now);
    month.advance = ts(parseNumber(cellVal(sheet, `B${row}`), 0), deviceId, now);
    month.salary = ts(parseNumber(cellVal(sheet, `C${row}`), 0), deviceId, now);
    month.extra = ts(parseNumber(cellVal(sheet, `D${row}`), 0), deviceId, now);
    month.actualBalance = ts(parseOptionalNumber(cellVal(sheet, `L${row}`)), deviceId, now);
    month.note = ts(String(cellVal(sheet, `P${row}`) ?? '').trim(), deviceId, now);
    plan.months[i] = month;
  }

  // Import weekly sheet if present (C5:C8 manual needs, E5:E8 manual wants, G5:G8 comment)
  const weeklySheetName = wb.SheetNames.find((name) => /недел/i.test(name));
  if (weeklySheetName) {
    const wSheet = wb.Sheets[weeklySheetName];
    for (let w = 0; w < 4; w++) {
      const row = 5 + w;
      const manualNeeds = parseNumber(cellVal(wSheet, `C${row}`), 0);
      const manualWants = parseNumber(cellVal(wSheet, `E${row}`), 0);
      const comment = String(cellVal(wSheet, `G${row}`) ?? '').trim();

      const existingIdx = plan.weeks.findIndex(
        (item) => item.monthIndex === targetWeekMonthIndex && item.weekIndex === w,
      );
      const updatedWeek =
        existingIdx >= 0
          ? plan.weeks[existingIdx]
          : createEmptyWeek(targetWeekMonthIndex, w as WeekIndex, deviceId, now);
      updatedWeek.manualNeeds = ts(manualNeeds, deviceId, now);
      updatedWeek.manualWants = ts(manualWants, deviceId, now);
      updatedWeek.comment = ts(comment, deviceId, now);

      if (existingIdx >= 0) {
        plan.weeks[existingIdx] = updatedWeek;
      } else {
        plan.weeks.push(updatedWeek);
      }
    }
  }

  baseDoc.years[String(year)] = plan;
  baseDoc.activeYear = ts(year, deviceId, now);

  return { doc: baseDoc, importedYear: year };
}

export function exportToWorkbook(
  doc: BudgetDocument,
  year: number,
  weekMonthIndex = 0,
): Uint8Array {
  const plan = doc.years[String(year)] ?? createYearPlan(year, 'export', { updatedAt: 0 });
  const summary = computeYearSummary(plan, doc.cushions);

  const wb = XLSX.utils.book_new();
  const sheetName = `Бюджет ${year}`;

  const ws: XLSX.WorkSheet = {};
  const setCell = (
    addr: string,
    v: string | number,
    t: 's' | 'n' = typeof v === 'number' ? 'n' : 's',
    f?: string,
    z?: string,
  ) => {
    const cell: XLSX.CellObject = { t, v };
    if (f) cell.f = f;
    if (z) cell.z = z;
    ws[addr] = cell;
  };

  setCell('A1', `УМНЫЙ ГОДОВОЙ БЮДЖЕТ 50/30/20 И ТРЕКЕР ИНВЕСТКОПИЛКИ (${year})`);
  setCell(
    'A2',
    'Синие ячейки — для ввода (доход и реальный остаток Инвесткопилки раз в месяц). Всё остальное пересчитывается автоматически.',
  );

  setCell('A4', '1. БАЗОВЫЕ НАСТРОЙКИ');
  setCell('F4', '2. ОРИЕНТИРЫ ПОДУШКИ БЕЗОПАСНОСТИ');
  setCell('M4', '3. СВОДКА ЗА ГОД');

  setCell('A5', `Стартовый остаток Инвесткопилки`);
  setCell('C5', summary.startingBalance, 'n', undefined, '#,##0.00" ₽"');

  setCell('A6', 'Доля «Нужды»');
  setCell('C6', summary.needsShare, 'n', undefined, '0%');

  setCell('A7', 'Доля «Желания»');
  setCell('C7', summary.wantsShare, 'n', undefined, '0%');

  setCell('A8', 'Доля «Накопления»');
  setCell('C8', summary.savingsShare, 'n', '1-C6-C7', '0%');

  setCell('F5', 'Уровень финансовой подушки');
  setCell('H5', 'Цель, ₽');
  setCell('I5', 'Сейчас, ₽');
  setCell('J5', 'Осталось, ₽');
  setCell('K5', 'Статус');

  summary.cushions.slice(0, 3).forEach((c, idx) => {
    const r = 6 + idx;
    setCell(`F${r}`, c.goal.title);
    setCell(`H${r}`, c.goal.target, 'n', undefined, '#,##0" ₽"');
    setCell(`I${r}`, c.current, 'n', 'MAX(C5,MAX(L12:L23))', '#,##0" ₽"');
    setCell(`J${r}`, c.remaining, 'n', `MAX(0,H${r}-I${r})`, '#,##0" ₽"');
    setCell(`K${r}`, c.completed ? '✅ Выполнено' : 'В процессе', 's', `IF(I${r}>=H${r},"✅ Выполнено","В процессе")`);
  });

  setCell('M5', 'Общий доход за год');
  setCell('O5', summary.totalIncome, 'n', 'E24', '#,##0" ₽"');
  setCell('M6', 'План пополнений копилки');
  setCell('O6', summary.totalSavingsPlan, 'n', 'H24', '#,##0" ₽"');
  setCell('M7', 'Факт пополнений за год');
  setCell('O7', summary.totalActualGain, 'n', 'SUM(M12:M23)', '#,##0" ₽"');
  setCell('M8', 'Итоговый баланс копилки');
  setCell('O8', summary.currentBalance, 'n', 'MAX(C5,MAX(L12:L23))', '#,##0.00" ₽"');

  setCell('A10', `4. ПОМЕСЯЧНЫЙ ПЛАН И ФАКТ НА ${year} ГОД`);
  const headers = [
    'Месяц',
    'Аванс, ₽',
    'Зарплата, ₽',
    'Доп. доход, ₽',
    'Итого доход, ₽',
    'Нужды — План, ₽',
    'Желания — План, ₽',
    'Копилка — План, ₽',
    'Отложить с аванса, ₽',
    'Отложить с ЗП, ₽',
    'Прогноз остатка копилки, ₽',
    'Факт остатка Инвесткопилки, ₽',
    'Прирост за мес., ₽',
    'Разница Факт vs План, ₽',
    'Статус цели',
    'Заметки / крупные траты',
  ];
  const cols = 'ABCDEFGHIJKLMNOP'.split('');
  headers.forEach((h, idx) => setCell(`${cols[idx]}11`, h));

  summary.months.forEach((m, idx) => {
    const r = 12 + idx;
    setCell(`A${r}`, `${MONTH_NAMES_RU[idx]} ${year}`);
    setCell(`B${r}`, m.advance, 'n', undefined, '#,##0');
    setCell(`C${r}`, m.salary, 'n', undefined, '#,##0');
    setCell(`D${r}`, m.extra, 'n', undefined, '#,##0');
    setCell(`E${r}`, m.totalIncome, 'n', `SUM(B${r}:D${r})`, '#,##0');
    setCell(`F${r}`, m.needsPlan, 'n', `E${r}*$C$6`, '#,##0');
    setCell(`G${r}`, m.wantsPlan, 'n', `E${r}*$C$7`, '#,##0');
    setCell(`H${r}`, m.savingsPlan, 'n', `E${r}*$C$8`, '#,##0');
    setCell(`I${r}`, m.saveFromAdvance, 'n', `B${r}*$C$8`, '#,##0');
    setCell(`J${r}`, m.saveFromSalary, 'n', `(C${r}+D${r})*$C$8`, '#,##0');

    const forecastFormula = idx === 0 ? `$C$5+H12` : `IF(ISNUMBER(L${r - 1}),L${r - 1}+H${r},K${r - 1}+H${r})`;
    setCell(`K${r}`, m.forecastBalance, 'n', forecastFormula, '#,##0.00');

    if (m.actualBalance !== null) {
      setCell(`L${r}`, m.actualBalance, 'n', undefined, '#,##0.00');
    }

    const gainFormula =
      idx === 0
        ? `IF(ISNUMBER(L12),L12-$C$5,0)`
        : `IF(ISNUMBER(L${r}),L${r}-IF(ISNUMBER(L${r - 1}),L${r - 1},K${r - 1}),0)`;
    setCell(`M${r}`, m.monthlyGain, 'n', gainFormula, '+#,##0.00;-#,##0.00;0');
    setCell(`N${r}`, m.diffActualVsPlan, 'n', `IF(ISNUMBER(L${r}),M${r}-H${r},0)`, '+#,##0.00;-#,##0.00;0');

    const statusText =
      m.status === 'pending'
        ? '⏳ Ожидает ввод'
        : m.status === 'on_track'
          ? '🔥 В графике / выше'
          : '⚠️ Ниже плана';
    setCell(
      `O${r}`,
      statusText,
      's',
      `IF(NOT(ISNUMBER(L${r})),"⏳ Ожидает ввод",IF(M${r}>=H${r},"🔥 В графике / выше","⚠️ Ниже плана"))`,
    );
    if (m.note) {
      setCell(`P${r}`, m.note);
    }
  });

  setCell('A24', 'ИТОГО ЗА ГОД');
  setCell('B24', summary.totalAdvance, 'n', 'SUM(B12:B23)', '#,##0');
  setCell('C24', summary.totalSalary, 'n', 'SUM(C12:C23)', '#,##0');
  setCell('D24', summary.totalExtra, 'n', 'SUM(D12:D23)', '#,##0');
  setCell('E24', summary.totalIncome, 'n', 'SUM(E12:E23)', '#,##0');
  setCell('F24', summary.totalNeedsPlan, 'n', 'SUM(F12:F23)', '#,##0');
  setCell('G24', summary.totalWantsPlan, 'n', 'SUM(G12:G23)', '#,##0');
  setCell('H24', summary.totalSavingsPlan, 'n', 'SUM(H12:H23)', '#,##0');
  setCell('I24', summary.totalSaveFromAdvance, 'n', 'SUM(I12:I23)', '#,##0');
  setCell('J24', summary.totalSaveFromSalary, 'n', 'SUM(J12:J23)', '#,##0');
  setCell('K24', summary.finalForecastBalance, 'n', 'K23', '#,##0.00');
  setCell('L24', summary.currentBalance, 'n', 'MAX(L12:L23)', '#,##0.00');
  setCell('M24', summary.totalActualGain, 'n', 'SUM(M12:M23)', '#,##0');
  setCell('N24', summary.totalDiffVsPlan, 'n', 'SUM(N12:N23)', '#,##0');
  setCell('O24', `${summary.filledMonthsCount} из 12 мес.`, 's', 'COUNT(L12:L23)&" из 12 мес."');

  ws['!ref'] = 'A1:P24';
  ws['!merges'] = [
    XLSX.utils.decode_range('A1:P1'),
    XLSX.utils.decode_range('A2:P2'),
    XLSX.utils.decode_range('A4:D4'),
    XLSX.utils.decode_range('F4:K4'),
    XLSX.utils.decode_range('M4:P4'),
    XLSX.utils.decode_range('A5:B5'),
    XLSX.utils.decode_range('A6:B6'),
    XLSX.utils.decode_range('A7:B7'),
    XLSX.utils.decode_range('A8:B8'),
    XLSX.utils.decode_range('F5:G5'),
    XLSX.utils.decode_range('F6:G6'),
    XLSX.utils.decode_range('F7:G7'),
    XLSX.utils.decode_range('F8:G8'),
    XLSX.utils.decode_range('M5:N5'),
    XLSX.utils.decode_range('O5:P5'),
    XLSX.utils.decode_range('M6:N6'),
    XLSX.utils.decode_range('O6:P6'),
    XLSX.utils.decode_range('M7:N7'),
    XLSX.utils.decode_range('O7:P7'),
    XLSX.utils.decode_range('M8:N8'),
    XLSX.utils.decode_range('O8:P8'),
    XLSX.utils.decode_range('A10:P10'),
  ];
  ws['!cols'] = [
    { wch: 18 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 20 },
    { wch: 20 },
    { wch: 16 },
    { wch: 18 },
    { wch: 20 },
    { wch: 30 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  // Sheet 2: Weekly Control for selected month
  const weekly = computeWeeklyMonth(plan, summary.months[weekMonthIndex], doc.expenses, weekMonthIndex);
  const ws2: XLSX.WorkSheet = {};
  const setCell2 = (
    addr: string,
    v: string | number,
    t: 's' | 'n' = typeof v === 'number' ? 'n' : 's',
    f?: string,
    z?: string,
  ) => {
    const cell: XLSX.CellObject = { t, v };
    if (f) cell.f = f;
    if (z) cell.z = z;
    ws2[addr] = cell;
  };

  setCell2('A1', `НЕДЕЛЬНЫЙ КОНТРОЛЬ ТРАТ (${MONTH_NAMES_RU[weekMonthIndex].toUpperCase()} ${year})`);
  setCell2(
    'A2',
    `Лимиты месяца: Нужды ${Math.round(summary.months[weekMonthIndex].needsPlan)} ₽ и Желания ${Math.round(summary.months[weekMonthIndex].wantsPlan)} ₽.`,
  );
  setCell2('A4', 'Неделя месяца');
  setCell2('B4', 'Лимит Нужды, ₽');
  setCell2('C4', 'Факт Нужды, ₽');
  setCell2('D4', 'Лимит Желания, ₽');
  setCell2('E4', 'Факт Желания, ₽');
  setCell2('F4', 'Остаток бюджета недели, ₽');
  setCell2('G4', 'Комментарий');

  const monthRow = 12 + weekMonthIndex;
  weekly.weeks.forEach((w, idx) => {
    const r = 5 + idx;
    setCell2(`A${r}`, WEEK_LABELS_RU[idx]);
    setCell2(`B${r}`, w.needsLimit, 'n', `'${sheetName}'!F${monthRow}/4`, '#,##0');
    setCell2(`C${r}`, w.actualNeeds, 'n', undefined, '#,##0');
    setCell2(`D${r}`, w.wantsLimit, 'n', `'${sheetName}'!G${monthRow}/4`, '#,##0');
    setCell2(`E${r}`, w.actualWants, 'n', undefined, '#,##0');
    setCell2(`F${r}`, w.remainingTotal, 'n', `(B${r}+D${r})-(C${r}+E${r})`, '+#,##0;-#,##0;0');
    if (w.comment) setCell2(`G${r}`, w.comment);
  });

  setCell2('A9', 'ИТОГО ЗА МЕСЯЦ');
  setCell2('B9', weekly.needsLimitTotal, 'n', 'SUM(B5:B8)', '#,##0');
  setCell2('C9', weekly.needsActualTotal, 'n', 'SUM(C5:C8)', '#,##0');
  setCell2('D9', weekly.wantsLimitTotal, 'n', 'SUM(D5:D8)', '#,##0');
  setCell2('E9', weekly.wantsActualTotal, 'n', 'SUM(E5:E8)', '#,##0');
  setCell2('F9', weekly.remainingTotal, 'n', 'SUM(F5:F8)', '#,##0');

  ws2['!ref'] = 'A1:G9';
  ws2['!merges'] = [XLSX.utils.decode_range('A1:G1'), XLSX.utils.decode_range('A2:G2')];
  ws2['!cols'] = [
    { wch: 24 },
    { wch: 18 },
    { wch: 16 },
    { wch: 18 },
    { wch: 16 },
    { wch: 24 },
    { wch: 30 },
  ];

  XLSX.utils.book_append_sheet(wb, ws2, 'Контроль трат по неделям');

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Uint8Array(out);
}
