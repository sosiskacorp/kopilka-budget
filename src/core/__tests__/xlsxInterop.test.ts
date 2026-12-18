import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { computeYearSummary, createDemoDocument, ts } from '../budgetEngine';
import { exportToWorkbook, importFromWorkbook } from '../xlsxInterop';

describe('xlsxInterop', () => {
  it('round-trips a BudgetDocument through exportToWorkbook and importFromWorkbook', () => {
    const doc = createDemoDocument('dev-1', 2027);
    doc.years['2027'].weeks[0].manualNeeds = ts(2200, 'dev-1', 100);
    doc.years['2027'].weeks[0].manualWants = ts(800, 'dev-1', 100);
    doc.years['2027'].weeks[0].comment = ts('Первая неделя', 'dev-1', 100);

    const bytes = exportToWorkbook(doc, 2027, 0);
    const { doc: reimported, importedYear } = importFromWorkbook(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
      'dev-2',
    );

    expect(importedYear).toBe(2027);
    const origSummary = computeYearSummary(doc.years['2027'], doc.cushions);
    const nextSummary = computeYearSummary(reimported.years['2027'], reimported.cushions);

    expect(nextSummary.startingBalance).toBe(origSummary.startingBalance);
    expect(nextSummary.totalIncome).toBe(origSummary.totalIncome);
    expect(nextSummary.totalSavingsPlan).toBe(origSummary.totalSavingsPlan);
    expect(nextSummary.months[0].actualBalance).toBe(origSummary.months[0].actualBalance);
    expect(nextSummary.months[5].extra).toBe(origSummary.months[5].extra);
    expect(nextSummary.months[5].note).toBe(origSummary.months[5].note);
    // Export sums manual + logged expenses (2200 + 3200 = 5400, 800 + 1450 = 2250)
    expect(reimported.years['2027'].weeks[0].manualNeeds.value).toBe(5400);
    expect(reimported.years['2027'].weeks[0].manualWants.value).toBe(2250);
    expect(reimported.years['2027'].weeks[0].comment.value).toBe('Первая неделя');
  });

  it('parses local-data workbook when present', () => {
    const localXlsx = path.resolve(process.cwd(), 'local-data', 'Бюджет_2027_Инвесткопилка.xlsx');
    if (!fs.existsSync(localXlsx)) return;
    const buf = fs.readFileSync(localXlsx);
    const ab = Uint8Array.from(buf).buffer;
    const { doc, importedYear } = importFromWorkbook(ab, 'dev-test');
    expect(importedYear).toBe(2027);
    const summary = computeYearSummary(doc.years['2027'], doc.cushions);
    expect(summary.totalIncome).toBe(720000);
    expect(summary.cushions.length).toBe(3);
  });
});
