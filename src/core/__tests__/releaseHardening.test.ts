import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { computeRecurringBillsSummary } from '../budgetEngine';
import { formatLocalTodayIso } from '../calendar';
import {
  addExpense,
  addIncome,
  deleteExpense,
  markRecurringBillPaid,
  resetDocumentToTemplate,
  saveCushion,
  saveRecurringBill,
  updateMonth,
} from '../documentActions';
import { createTemplateDocument } from '../factories';
import { mergeDocuments } from '../merge';
import { formatNum, formatRub, formatSignedRub, parseSignedOptionalNumber } from '../numbers';
import { exportToWorkbook } from '../xlsxInterop';

describe('release hardening v1.0.0', () => {
  it('guards NaN/Infinity and never formats -0 ₽', () => {
    expect(formatNum(-0)).toBe('0');
    expect(formatNum(NaN)).toBe('0');
    expect(formatNum(Infinity, 2)).toBe('0,00');
    expect(formatRub(-0.001, 0)).toBe('0 ₽');
    expect(formatSignedRub(-0.001, 0)).toBe('0 ₽');
    expect(formatSignedRub(-0)).toBe('0 ₽');
    expect(formatSignedRub(NaN)).toBe('0 ₽');
    expect(formatSignedRub(-12.5, 2)).toContain('−12,50');
  });

  it('parses negative overdrafts for card balance calibration', () => {
    expect(parseSignedOptionalNumber('-1250,50')).toBe(-1250.5);
    expect(parseSignedOptionalNumber('−500')).toBe(-500);
    expect(parseSignedOptionalNumber('0')).toBe(0);
    expect(parseSignedOptionalNumber('')).toBeNull();
    expect(parseSignedOptionalNumber('-')).toBeNull();
  });

  it('formats local date as YYYY-MM-DD', () => {
    const dt = new Date(2026, 11, 22, 0, 15, 0).getTime();
    expect(formatLocalTodayIso(dt)).toBe('2026-12-22');
  });

  it('unlinks recurring bill paidMonths when its linked expense is deleted', () => {
    let doc = createTemplateDocument('dev-1', 2027);
    doc = saveRecurringBill(
      doc,
      'dev-1',
      { title: 'Связь', amount: 650, dayOfMonth: 5, category: 'needs', subcategory: 'telecom' },
      100,
    );
    const billId = Object.keys(doc.recurringBills!)[0];
    doc = markRecurringBillPaid(doc, 'dev-1', billId, 2027, 0, 200);

    const paidSummary = computeRecurringBillsSummary(doc.recurringBills, 2027, 0, doc.expenses);
    expect(paidSummary.paidCount).toBe(1);
    const linkedExpId = paidSummary.items[0].paidExpenseId!;
    expect(linkedExpId).toBeTruthy();

    doc = deleteExpense(doc, 'dev-1', linkedExpId, 300);
    const afterDelete = computeRecurringBillsSummary(doc.recurringBills, 2027, 0, doc.expenses);
    expect(afterDelete.paidCount).toBe(0);
    expect(afterDelete.items[0].isPaid).toBe(false);
    expect(doc.recurringBills![billId].paidMonths['2027-01']).toBeUndefined();
  });

  it('tombstones prior entries on resetDocumentToTemplate so LWW sync does not resurrect wiped data', () => {
    let doc = createTemplateDocument('dev-1', 2027);
    doc = addExpense(
      doc,
      'dev-1',
      { year: 2027, monthIndex: 0, weekIndex: 0, category: 'needs', amount: 500, title: 'Хлеб' },
      1000,
    );
    doc = saveCushion(doc, 'dev-1', { id: 'custom-goal', title: 'Отпуск', target: 90000 }, 1000);
    const beforeReset = doc;

    const reset = resetDocumentToTemplate(beforeReset, 'dev-2', 2027, 5000);
    const merged = mergeDocuments(reset, beforeReset);

    expect(Object.values(merged.expenses).every((e) => e.deleted)).toBe(true);
    expect(merged.cushions['custom-goal'].deleted).toBe(true);
    expect(merged.cardBalance?.value).toBeNull();
    expect(merged.cardBalance?.updatedAt).toBe(5000);
  });

  it('exports loggedExtraIncome into Excel column D', () => {
    let doc = createTemplateDocument('dev-1', 2027);
    doc = updateMonth(doc, 'dev-1', 2027, 0, { advance: 20000, salary: 30000, extra: 1000 }, 100);
    doc = addIncome(
      doc,
      'dev-1',
      {
        year: 2027,
        monthIndex: 0,
        weekIndex: 0,
        kind: 'transfer',
        amount: 2500,
        title: 'Подарок',
        includeInBudget: true,
      },
      200,
    );

    const bytes = exportToWorkbook(doc, 2027, 0);
    const wb = XLSX.read(bytes, { type: 'array' });
    const ws = wb.Sheets['Бюджет 2027'];
    expect(ws['A1'].v).toContain('БЮДЖЕТ');
    expect(ws['D12'].v).toBe(3500);
    expect(ws['E12'].v).toBe(53500);
  });
});
