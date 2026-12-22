import * as XLSX from 'xlsx';
import {
  MONTH_NAMES_RU,
  computeWeeklyMonth,
  computeYearSummary,
  getMonthWeekRanges,
} from './budgetEngine';
import {
  createEmptyMonth,
  createEmptyWeek,
  createTemplateDocument,
  createYearPlan,
  ts,
} from './factories';
import { parseOptionalNumber, parsePositiveNumber, parseShare, round2 } from './numbers';
import type { BudgetDocument, CushionGoal, WeekIndex, YearPlan } from './types';

function cellVal(sheet: XLSX.WorkSheet, addr: string): unknown {
  return sheet[addr]?.v;
}

function setSheetCell(
  sheet: XLSX.WorkSheet,
  addr: string,
  v: string | number,
  opts?: { f?: string; z?: string },
): void {
  const cell: XLSX.CellObject = { t: typeof v === 'number' ? 'n' : 's', v };
  if (opts?.f) cell.f = opts.f;
  if (opts?.z) cell.z = opts.z;
  sheet[addr] = cell;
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

  const startingBalance = parsePositiveNumber(cellVal(sheet, 'C5'), 0);
  const needsShare = parseShare(cellVal(sheet, 'C6'), 0.5);
  const wantsShare = parseShare(cellVal(sheet, 'C7'), 0.3);

  const plan: YearPlan = baseDoc.years[String(year)]
    ? structuredClone(baseDoc.years[String(year)])
    : createYearPlan(year, deviceId, { updatedAt: now });

  plan.startingBalance = ts(startingBalance, deviceId, now);
  plan.needsShare = ts(needsShare, deviceId, now);
  plan.wantsShare = ts(wantsShare, deviceId, now);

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
  for (const c of parsedCushions) {
    baseDoc.cushions[c.id] = c;
  }

  for (let i = 0; i < 12; i++) {
    const row = 12 + i;
    const month = plan.months[i] ?? createEmptyMonth(i, deviceId, now);
    month.advance = ts(parsePositiveNumber(cellVal(sheet, `B${row}`), 0), deviceId, now);
    month.salary = ts(parsePositiveNumber(cellVal(sheet, `C${row}`), 0), deviceId, now);
    month.extra = ts(parsePositiveNumber(cellVal(sheet, `D${row}`), 0), deviceId, now);
    month.actualBalance = ts(parseOptionalNumber(cellVal(sheet, `L${row}`)), deviceId, now);
    month.note = ts(String(cellVal(sheet, `P${row}`) ?? '').trim(), deviceId, now);
    plan.months[i] = month;
  }

  const weeklySheetName = wb.SheetNames.find((name) => /недел/i.test(name));
  if (weeklySheetName) {
    const wSheet = wb.Sheets[weeklySheetName];
    for (let w = 0; w < 4; w++) {
      const row = 5 + w;
      const manualNeeds = parsePositiveNumber(cellVal(wSheet, `C${row}`), 0);
      const manualWants = parsePositiveNumber(cellVal(wSheet, `E${row}`), 0);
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

      if (existingIdx >= 0) plan.weeks[existingIdx] = updatedWeek;
      else plan.weeks.push(updatedWeek);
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
  const summary = computeYearSummary(
    plan,
    doc.cushions,
    doc.incomes ?? {},
    doc.savingsTransfers ?? {},
  );

  const wb = XLSX.utils.book_new();
  const sheetName = `Бюджет ${year}`;
  const ws: XLSX.WorkSheet = {};

  setSheetCell(ws, 'A1', `УМНЫЙ ГОДОВОЙ БЮДЖЕТ 50/30/20 И ТРЕКЕР ИНВЕСТКОПИЛКИ (${year})`);
  setSheetCell(
    ws,
    'A2',
    'Синие ячейки — для ввода (доход и реальный остаток Инвесткопилки раз в месяц). Всё остальное пересчитывается автоматически.',
  );
  setSheetCell(ws, 'A4', '1. БАЗОВЫЕ НАСТРОЙКИ');
  setSheetCell(ws, 'F4', '2. ОРИЕНТИРЫ ПОДУШКИ БЕЗОПАСНОСТИ');
  setSheetCell(ws, 'M4', '3. СВОДКА ЗА ГОД');

  setSheetCell(ws, 'A5', 'Стартовый остаток Инвесткопилки');
  setSheetCell(ws, 'C5', summary.startingBalance, { z: '#,##0.00" ₽"' });
  setSheetCell(ws, 'A6', 'Доля «Нужды»');
  setSheetCell(ws, 'C6', summary.needsShare, { z: '0%' });
  setSheetCell(ws, 'A7', 'Доля «Желания»');
  setSheetCell(ws, 'C7', summary.wantsShare, { z: '0%' });
  setSheetCell(ws, 'A8', 'Доля «Накопления»');
  setSheetCell(ws, 'C8', summary.savingsShare, { f: '1-C6-C7', z: '0%' });

  setSheetCell(ws, 'F5', 'Уровень финансовой подушки');
  setSheetCell(ws, 'H5', 'Цель, ₽');
  setSheetCell(ws, 'I5', 'Сейчас, ₽');
  setSheetCell(ws, 'J5', 'Осталось, ₽');
  setSheetCell(ws, 'K5', 'Статус');

  summary.cushions.slice(0, 3).forEach((c, idx) => {
    const r = 6 + idx;
    setSheetCell(ws, `F${r}`, c.goal.title);
    setSheetCell(ws, `H${r}`, c.goal.target, { z: '#,##0" ₽"' });
    setSheetCell(ws, `I${r}`, c.current, { f: 'MAX(C5,MAX(L12:L23))', z: '#,##0" ₽"' });
    setSheetCell(ws, `J${r}`, c.remaining, { f: `MAX(0,H${r}-I${r})`, z: '#,##0" ₽"' });
    setSheetCell(ws, `K${r}`, c.completed ? '✅ Выполнено' : 'В процессе', {
      f: `IF(I${r}>=H${r},"✅ Выполнено","В процессе")`,
    });
  });

  setSheetCell(ws, 'M5', 'Общий доход за год');
  setSheetCell(ws, 'O5', summary.totalIncome, { f: 'E24', z: '#,##0" ₽"' });
  setSheetCell(ws, 'M6', 'План пополнений копилки');
  setSheetCell(ws, 'O6', summary.totalSavingsPlan, { f: 'H24', z: '#,##0" ₽"' });
  setSheetCell(ws, 'M7', 'Факт пополнений за год');
  setSheetCell(ws, 'O7', summary.totalActualGain, { f: 'SUM(M12:M23)', z: '#,##0" ₽"' });
  setSheetCell(ws, 'M8', 'Итоговый баланс копилки');
  setSheetCell(ws, 'O8', summary.currentBalance, { f: 'MAX(C5,MAX(L12:L23))', z: '#,##0.00" ₽"' });

  setSheetCell(ws, 'A10', `4. ПОМЕСЯЧНЫЙ ПЛАН И ФАКТ НА ${year} ГОД`);
  const headers = [
    'Месяц', 'Аванс (30-е пред. мес., за прошл.), ₽', 'ЗП (15-е тек. мес., за прошл.), ₽', 'Доп. доход, ₽', 'Итого доход, ₽',
    'Нужды — План, ₽', 'Желания — План, ₽', 'Копилка — План, ₽',
    'Отложить с аванса, ₽', 'Отложить с ЗП, ₽', 'Прогноз остатка копилки, ₽',
    'Факт остатка Инвесткопилки, ₽', 'Прирост за мес., ₽', 'Разница Факт vs План, ₽',
    'Статус цели', 'Заметки / крупные траты',
  ];
  const cols = 'ABCDEFGHIJKLMNOP'.split('');
  headers.forEach((h, idx) => setSheetCell(ws, `${cols[idx]}11`, h));

  summary.months.forEach((m, idx) => {
    const r = 12 + idx;
    setSheetCell(ws, `A${r}`, `${MONTH_NAMES_RU[idx]} ${year}`);
    setSheetCell(ws, `B${r}`, m.advance, { z: '#,##0' });
    setSheetCell(ws, `C${r}`, m.salary, { z: '#,##0' });
    setSheetCell(ws, `D${r}`, round2(m.extra + m.loggedExtraIncome), { z: '#,##0' });
    setSheetCell(ws, `E${r}`, m.totalIncome, { f: `SUM(B${r}:D${r})`, z: '#,##0' });
    setSheetCell(ws, `F${r}`, m.needsPlan, { f: `E${r}*$C$6`, z: '#,##0' });
    setSheetCell(ws, `G${r}`, m.wantsPlan, { f: `E${r}*$C$7`, z: '#,##0' });
    setSheetCell(ws, `H${r}`, m.savingsPlan, { f: `E${r}*$C$8`, z: '#,##0' });
    setSheetCell(ws, `I${r}`, m.saveFromAdvance, { f: `B${r}*$C$8`, z: '#,##0' });
    setSheetCell(ws, `J${r}`, m.saveFromSalary, { f: `(C${r}+D${r})*$C$8`, z: '#,##0' });

    const forecastFormula =
      idx === 0 ? '$C$5+H12' : `IF(ISNUMBER(L${r - 1}),L${r - 1}+H${r},K${r - 1}+H${r})`;
    setSheetCell(ws, `K${r}`, m.forecastBalance, { f: forecastFormula, z: '#,##0.00' });

    if (m.actualBalance !== null) {
      setSheetCell(ws, `L${r}`, m.actualBalance, { z: '#,##0.00' });
    }

    const gainFormula =
      idx === 0
        ? 'IF(ISNUMBER(L12),L12-$C$5,0)'
        : `IF(ISNUMBER(L${r}),L${r}-IF(ISNUMBER(L${r - 1}),L${r - 1},K${r - 1}),0)`;
    setSheetCell(ws, `M${r}`, m.monthlyGain, { f: gainFormula, z: '+#,##0.00;-#,##0.00;0' });
    setSheetCell(ws, `N${r}`, m.diffActualVsPlan, {
      f: `IF(ISNUMBER(L${r}),M${r}-H${r},0)`,
      z: '+#,##0.00;-#,##0.00;0',
    });

    const statusText =
      m.status === 'pending'
        ? '⏳ Ожидает ввод'
        : m.status === 'on_track'
          ? '🔥 В графике / выше'
          : '⚠️ Ниже плана';
    setSheetCell(ws, `O${r}`, statusText, {
      f: `IF(NOT(ISNUMBER(L${r})),"⏳ Ожидает ввод",IF(M${r}>=H${r},"🔥 В графике / выше","⚠️ Ниже плана"))`,
    });
    if (m.note) setSheetCell(ws, `P${r}`, m.note);
  });

  setSheetCell(ws, 'A24', 'ИТОГО ЗА ГОД');
  setSheetCell(ws, 'B24', summary.totalAdvance, { f: 'SUM(B12:B23)', z: '#,##0' });
  setSheetCell(ws, 'C24', summary.totalSalary, { f: 'SUM(C12:C23)', z: '#,##0' });
  setSheetCell(ws, 'D24', summary.totalExtra, { f: 'SUM(D12:D23)', z: '#,##0' });
  setSheetCell(ws, 'E24', summary.totalIncome, { f: 'SUM(E12:E23)', z: '#,##0' });
  setSheetCell(ws, 'F24', summary.totalNeedsPlan, { f: 'SUM(F12:F23)', z: '#,##0' });
  setSheetCell(ws, 'G24', summary.totalWantsPlan, { f: 'SUM(G12:G23)', z: '#,##0' });
  setSheetCell(ws, 'H24', summary.totalSavingsPlan, { f: 'SUM(H12:H23)', z: '#,##0' });
  setSheetCell(ws, 'I24', summary.totalSaveFromAdvance, { f: 'SUM(I12:I23)', z: '#,##0' });
  setSheetCell(ws, 'J24', summary.totalSaveFromSalary, { f: 'SUM(J12:J23)', z: '#,##0' });
  setSheetCell(ws, 'K24', summary.finalForecastBalance, { f: 'K23', z: '#,##0.00' });
  setSheetCell(ws, 'L24', summary.currentBalance, { f: 'MAX(L12:L23)', z: '#,##0.00' });
  setSheetCell(ws, 'M24', summary.totalActualGain, { f: 'SUM(M12:M23)', z: '#,##0' });
  setSheetCell(ws, 'N24', summary.totalDiffVsPlan, { f: 'SUM(N12:N23)', z: '#,##0' });
  setSheetCell(ws, 'O24', `${summary.filledMonthsCount} из 12 мес.`, {
    f: 'COUNT(L12:L23)&" из 12 мес."',
  });

  ws['!ref'] = 'A1:P24';
  ws['!merges'] = [
    'A1:P1', 'A2:P2', 'A4:D4', 'F4:K4', 'M4:P4', 'A5:B5', 'A6:B6', 'A7:B7', 'A8:B8',
    'F5:G5', 'F6:G6', 'F7:G7', 'F8:G8', 'M5:N5', 'O5:P5', 'M6:N6', 'O6:P6',
    'M7:N7', 'O7:P7', 'M8:N8', 'O8:P8', 'A10:P10',
  ].map((r) => XLSX.utils.decode_range(r));
  ws['!cols'] = [
    { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 16 },
    { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 },
    { wch: 20 }, { wch: 20 }, { wch: 16 }, { wch: 18 }, { wch: 20 }, { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const weekly = computeWeeklyMonth(
    plan,
    summary.months[weekMonthIndex],
    doc.expenses,
    weekMonthIndex,
    doc.incomes ?? {},
    doc.savingsTransfers ?? {},
  );
  const weekRanges = getMonthWeekRanges(year, weekMonthIndex);
  const ws2: XLSX.WorkSheet = {};
  setSheetCell(ws2, 'A1', `НЕДЕЛЬНЫЙ КОНТРОЛЬ ТРАТ (${MONTH_NAMES_RU[weekMonthIndex].toUpperCase()} ${year})`);
  setSheetCell(
    ws2,
    'A2',
    `Лимиты месяца: Нужды ${Math.round(summary.months[weekMonthIndex].needsPlan)} ₽ и Желания ${Math.round(summary.months[weekMonthIndex].wantsPlan)} ₽.`,
  );
  setSheetCell(ws2, 'A4', 'Неделя месяца');
  setSheetCell(ws2, 'B4', 'Лимит Нужды, ₽');
  setSheetCell(ws2, 'C4', 'Факт Нужды, ₽');
  setSheetCell(ws2, 'D4', 'Лимит Желания, ₽');
  setSheetCell(ws2, 'E4', 'Факт Желания, ₽');
  setSheetCell(ws2, 'F4', 'Остаток бюджета недели, ₽');
  setSheetCell(ws2, 'G4', 'Комментарий');

  const monthRow = 12 + weekMonthIndex;
  weekly.weeks.forEach((w, idx) => {
    const r = 5 + idx;
    setSheetCell(ws2, `A${r}`, weekRanges[idx].label);
    const needsFormula = weekly.isSplitByPayouts
      ? idx < 2
        ? `('${sheetName}'!B${monthRow}*'${sheetName}'!$C$6)/2`
        : `(('${sheetName}'!C${monthRow}+'${sheetName}'!D${monthRow})*'${sheetName}'!$C$6)/2`
      : `'${sheetName}'!F${monthRow}/4`;
    const wantsFormula = weekly.isSplitByPayouts
      ? idx < 2
        ? `('${sheetName}'!B${monthRow}*'${sheetName}'!$C$7)/2`
        : `(('${sheetName}'!C${monthRow}+'${sheetName}'!D${monthRow})*'${sheetName}'!$C$7)/2`
      : `'${sheetName}'!G${monthRow}/4`;
    setSheetCell(ws2, `B${r}`, w.needsLimit, { f: needsFormula, z: '#,##0' });
    setSheetCell(ws2, `C${r}`, w.actualNeeds, { z: '#,##0' });
    setSheetCell(ws2, `D${r}`, w.wantsLimit, { f: wantsFormula, z: '#,##0' });
    setSheetCell(ws2, `E${r}`, w.actualWants, { z: '#,##0' });
    setSheetCell(ws2, `F${r}`, w.remainingTotal, {
      f: `(B${r}+D${r})-(C${r}+E${r})`,
      z: '+#,##0;-#,##0;0',
    });
    if (w.comment) setSheetCell(ws2, `G${r}`, w.comment);
  });

  setSheetCell(ws2, 'A9', 'ИТОГО ЗА МЕСЯЦ');
  setSheetCell(ws2, 'B9', weekly.needsLimitTotal, { f: 'SUM(B5:B8)', z: '#,##0' });
  setSheetCell(ws2, 'C9', weekly.needsActualTotal, { f: 'SUM(C5:C8)', z: '#,##0' });
  setSheetCell(ws2, 'D9', weekly.wantsLimitTotal, { f: 'SUM(D5:D8)', z: '#,##0' });
  setSheetCell(ws2, 'E9', weekly.wantsActualTotal, { f: 'SUM(E5:E8)', z: '#,##0' });
  setSheetCell(ws2, 'F9', weekly.remainingTotal, { f: 'SUM(F5:F8)', z: '#,##0' });

  ws2['!ref'] = 'A1:G9';
  ws2['!merges'] = ['A1:G1', 'A2:G2'].map((r) => XLSX.utils.decode_range(r));
  ws2['!cols'] = [
    { wch: 24 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 16 }, { wch: 24 }, { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, ws2, 'Контроль трат по неделям');

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Uint8Array(out);
}
