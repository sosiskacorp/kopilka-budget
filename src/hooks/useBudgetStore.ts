import { useCallback, useEffect, useMemo, useState } from 'react';
import { computeWeeklyMonth, computeYearSummary } from '../core/budgetEngine';
import {
  addExpense,
  addNextYear,
  deleteCushion,
  deleteExpense,
  ensureYear,
  saveCushion,
  setActiveYear,
  setYearShares,
  updateMonth,
  updateStartingBalance,
  updateWeekManual,
} from '../core/documentActions';
import type { MonthPatch, WeekManualPatch } from '../core/documentActions';
import { createDemoDocument, createTemplateDocument, createYearPlan } from '../core/factories';
import { downloadBlob } from '../core/fileUtils';
import { mergeDocuments } from '../core/merge';
import {
  getOrCreateDeviceId,
  loadBudgetDocument,
  saveBudgetDocument,
} from '../core/storage';
import { exportToWorkbook, importFromWorkbook } from '../core/xlsxInterop';
import type {
  BudgetDocument,
  CushionGoal,
  ExpenseCategory,
  WeekIndex,
} from '../core/types';

export function useBudgetStore(
  selectedMonthIndex: number,
  onSelectMonth: (monthIndex: number) => void,
  showToast: (msg: string) => void,
) {
  const [deviceId, setDeviceId] = useState<string>('dev-init');
  const [doc, setDoc] = useState<BudgetDocument | null>(null);
  const [lastLocalEditAt, setLastLocalEditAt] = useState<number>(0);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const id = await getOrCreateDeviceId();
      const loaded = await loadBudgetDocument(id);
      if (!mounted) return;
      setDeviceId(id);
      setDoc(loaded);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const mutateDoc = useCallback((updater: (prev: BudgetDocument) => BudgetDocument) => {
    setDoc((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void saveBudgetDocument(next);
      return next;
    });
    setLastLocalEditAt(Date.now());
  }, []);

  const replaceDocFromRemote = useCallback((remoteMerged: BudgetDocument) => {
    setDoc(remoteMerged);
    void saveBudgetDocument(remoteMerged);
  }, []);

  const activeYear = doc ? doc.activeYear.value : 2027;
  const activePlan = useMemo(() => {
    if (!doc) return null;
    return (
      doc.years[String(activeYear)] ??
      Object.values(doc.years)[0] ??
      createYearPlan(activeYear, deviceId)
    );
  }, [doc, activeYear, deviceId]);

  const summary = useMemo(() => {
    if (!doc || !activePlan) return null;
    return computeYearSummary(activePlan, doc.cushions);
  }, [doc, activePlan]);

  const weekly = useMemo(() => {
    if (!doc || !activePlan || !summary) return null;
    const m = summary.months[selectedMonthIndex] ?? summary.months[0];
    return computeWeeklyMonth(activePlan, m, doc.expenses, selectedMonthIndex);
  }, [doc, activePlan, summary, selectedMonthIndex]);

  const availableYears = useMemo(
    () => (doc ? Object.keys(doc.years).map(Number).sort((a, b) => a - b) : [2027]),
    [doc],
  );

  const actions = useMemo(
    () => ({
      addExpense: (payload: {
        monthIndex: number;
        weekIndex: WeekIndex;
        category: ExpenseCategory;
        amount: number;
        title: string;
      }) => {
        mutateDoc((prev) => addExpense(prev, deviceId, { ...payload, year: activeYear }));
        onSelectMonth(payload.monthIndex);
        showToast('Трата сохранена');
      },
      deleteExpense: (id: string) => mutateDoc((prev) => deleteExpense(prev, deviceId, id)),
      updateMonth: (monthIndex: number, patch: MonthPatch) =>
        mutateDoc((prev) => updateMonth(prev, deviceId, activeYear, monthIndex, patch)),
      updateWeekManual: (monthIndex: number, weekIndex: WeekIndex, patch: WeekManualPatch) =>
        mutateDoc((prev) =>
          updateWeekManual(prev, deviceId, activeYear, monthIndex, weekIndex, patch),
        ),
      setShares: (needsShare: number, wantsShare: number) =>
        mutateDoc((prev) => setYearShares(prev, deviceId, activeYear, needsShare, wantsShare)),
      updateStartingBalance: (val: number) =>
        mutateDoc((prev) => updateStartingBalance(prev, deviceId, activeYear, val)),
      saveCushion: (
        goal: Partial<CushionGoal> & { id?: string; title: string; target: number },
      ) => mutateDoc((prev) => saveCushion(prev, deviceId, goal)),
      deleteCushion: (id: string) => mutateDoc((prev) => deleteCushion(prev, deviceId, id)),
      selectYear: (year: number) => mutateDoc((prev) => setActiveYear(prev, deviceId, year)),
      openCalendarYear: (targetYear: number) =>
        mutateDoc((prev) => ensureYear(prev, deviceId, targetYear).doc),
      addNextYear: () => {
        mutateDoc((prev) => {
          const res = addNextYear(prev, deviceId, summary?.finalForecastBalance ?? 0);
          showToast(`Добавлен ${res.nextYear} год`);
          return res.doc;
        });
      },
      loadDemo: () => {
        const demo = createDemoDocument(deviceId, activeYear);
        setDoc(demo);
        void saveBudgetDocument(demo);
        setLastLocalEditAt(Date.now());
        showToast('Загружены демо-данные');
      },
      resetAll: () => {
        const fresh = createTemplateDocument(deviceId, 2027);
        setDoc(fresh);
        void saveBudgetDocument(fresh);
        setLastLocalEditAt(Date.now());
        showToast('Данные сброшены к пустому шаблону');
      },
      exportExcel: () => {
        if (!doc) return;
        const bytes = exportToWorkbook(doc, activeYear, selectedMonthIndex);
        downloadBlob(
          bytes,
          `Бюджет_${activeYear}_Инвесткопилка.xlsx`,
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        );
        showToast('Файл Excel (.xlsx) сохранён');
      },
      importExcelFile: async (file: File) => {
        if (!doc) return;
        try {
          const buffer = await file.arrayBuffer();
          const { doc: importedDoc, importedYear } = importFromWorkbook(
            buffer,
            deviceId,
            doc,
            selectedMonthIndex,
          );
          setDoc(importedDoc);
          await saveBudgetDocument(importedDoc);
          setLastLocalEditAt(Date.now());
          showToast(`Импортирован план из Excel (${importedYear} г.)`);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Не удалось прочитать Excel-файл');
        }
      },
      exportJsonBackup: () => {
        if (!doc) return;
        downloadBlob(
          JSON.stringify(doc, null, 2),
          `kopilka-backup-${activeYear}.json`,
          'application/json',
        );
        showToast('Резервная копия JSON сохранена');
      },
      importJsonBackup: async (file: File) => {
        if (!doc) return;
        try {
          const parsed = JSON.parse(await file.text()) as BudgetDocument;
          if (parsed.schemaVersion !== 1 || !parsed.years) {
            throw new Error('Некорректный JSON-файл Копилки');
          }
          const merged = mergeDocuments(doc, parsed);
          setDoc(merged);
          await saveBudgetDocument(merged);
          setLastLocalEditAt(Date.now());
          showToast('Бэкап объединён с текущими данными');
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Ошибка чтения JSON');
        }
      },
    }),
    [
      doc,
      deviceId,
      activeYear,
      selectedMonthIndex,
      summary?.finalForecastBalance,
      mutateDoc,
      onSelectMonth,
      showToast,
    ],
  );

  return {
    doc,
    activeYear,
    availableYears,
    summary,
    weekly,
    lastLocalEditAt,
    replaceDocFromRemote,
    actions,
  };
}
