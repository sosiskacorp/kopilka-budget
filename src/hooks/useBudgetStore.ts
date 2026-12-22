import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  computeCardSummary,
  computeMonthlyCategoryBreakdown,
  computeRecurringBillsSummary,
  computeWeeklyMonth,
  computeYearSummary,
} from '../core/budgetEngine';
import {
  addExpense,
  addIncome,
  addNextYear,
  addSavingsTransfer,
  deleteCushion,
  deleteExpense,
  deleteIncome,
  deleteRecurringBill,
  deleteSavingsTransfer,
  ensureYear,
  markRecurringBillPaid,
  resetDocumentToTemplate,
  saveCushion,
  saveRecurringBill,
  setActiveYear,
  setCardBalance,
  setKopilkaYieldApr,
  setYearShares,
  toggleExpenseCategory,
  unmarkRecurringBillPaid,
  updateExpense,
  updateIncome,
  updateMonth,
  updateSavingsTransfer,
  updateStartingBalance,
  updateWeekManual,
} from '../core/documentActions';
import type {
  ExpensePatch,
  IncomePatch,
  MonthPatch,
  SaveRecurringBillPayload,
  SavingsTransferPatch,
  WeekManualPatch,
} from '../core/documentActions';
import {
  createDemoDocument,
  createTemplateDocument,
  createYearPlan,
  normalizeDocument,
} from '../core/factories';
import { generateBudgetIcs } from '../core/calendarExport';
import { saveBlobToDisk, shareOrDownloadBlob } from '../core/fileUtils';
import { mergeDocuments } from '../core/merge';
import {
  getOrCreateDeviceId,
  loadBudgetDocument,
  saveBudgetDocument,
} from '../core/storage';
import {
  applyBankStatementImport,
  type BankImportOptions,
  type ParsedBankStatement,
} from '../core/tbankParser';
import type {
  BudgetDocument,
  CushionGoal,
  ExpenseCategory,
  ExpenseSubcategory,
  IncomeKind,
  SavingsDirection,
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
  const skipNextSaveRef = useRef<boolean>(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const id = await getOrCreateDeviceId();
        const loaded = await loadBudgetDocument(id);
        if (!mounted) return;
        skipNextSaveRef.current = true;
        setDeviceId(id);
        setDoc(loaded);
      } catch {
        if (!mounted) return;
        const fallbackId = `dev-fallback-${Date.now()}`;
        setDeviceId(fallbackId);
        setDoc(createTemplateDocument(fallbackId, 2027));
        showToast('Не удалось прочитать локальную базу — создан новый шаблон');
      }
    })();
    return () => {
      mounted = false;
    };
  }, [showToast]);

  // Persist every committed document change outside React state updaters (StrictMode-safe)
  useEffect(() => {
    if (!doc) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    void saveBudgetDocument(doc);
  }, [doc]);

  const mutateDoc = useCallback((updater: (prev: BudgetDocument) => BudgetDocument) => {
    setDoc((prev) => (prev ? updater(prev) : prev));
    setLastLocalEditAt(Date.now());
  }, []);

  const replaceDocFromRemote = useCallback(
    (remoteMerged: BudgetDocument) => {
      const normalized = normalizeDocument(remoteMerged, deviceId);
      setDoc((prev) => (prev ? mergeDocuments(prev, normalized) : normalized));
    },
    [deviceId],
  );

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
    return computeYearSummary(
      activePlan,
      doc.cushions,
      doc.incomes ?? {},
      doc.savingsTransfers ?? {},
    );
  }, [doc, activePlan]);

  const weekly = useMemo(() => {
    if (!doc || !activePlan || !summary) return null;
    const m = summary.months[selectedMonthIndex] ?? summary.months[0];
    return computeWeeklyMonth(
      activePlan,
      m,
      doc.expenses,
      selectedMonthIndex,
      doc.incomes ?? {},
      doc.savingsTransfers ?? {},
    );
  }, [doc, activePlan, summary, selectedMonthIndex]);

  const categoryBreakdown = useMemo(() => {
    if (!doc) return [];
    return computeMonthlyCategoryBreakdown(doc.expenses, activeYear, selectedMonthIndex);
  }, [doc, activeYear, selectedMonthIndex]);

  const billsSummary = useMemo(() => {
    if (!doc) {
      return computeRecurringBillsSummary({}, activeYear, selectedMonthIndex);
    }
    return computeRecurringBillsSummary(
      doc.recurringBills ?? {},
      activeYear,
      selectedMonthIndex,
      doc.expenses,
    );
  }, [doc, activeYear, selectedMonthIndex]);

  const cardSummary = useMemo(() => {
    if (!doc || !weekly) return null;
    return computeCardSummary(doc, weekly, new Date(), billsSummary.unpaidTotal);
  }, [doc, weekly, billsSummary.unpaidTotal]);

  const availableYears = useMemo(
    () => (doc ? Object.keys(doc.years).map(Number).sort((a, b) => a - b) : [2027]),
    [doc],
  );

  const actions = useMemo(
    () => ({
      addExpense: (payload: {
        year?: number;
        monthIndex: number;
        weekIndex: WeekIndex;
        category: ExpenseCategory;
        subcategory?: ExpenseSubcategory;
        amount: number;
        title: string;
        date?: string;
      }) => {
        const targetYear = payload.year ?? activeYear;
        mutateDoc((prev) => {
          const ensured = prev.years[String(targetYear)]
            ? prev
            : ensureYear(prev, deviceId, targetYear).doc;
          return addExpense(ensured, deviceId, { ...payload, year: targetYear });
        });
        onSelectMonth(payload.monthIndex);
        showToast('Трата сохранена');
      },
      deleteExpense: (id: string) => {
        mutateDoc((prev) => deleteExpense(prev, deviceId, id));
        showToast('Трата удалена');
      },
      addIncome: (payload: {
        year?: number;
        monthIndex: number;
        weekIndex: WeekIndex;
        kind: IncomeKind;
        amount: number;
        title: string;
        date?: string;
        forYear?: number;
        forMonthIndex?: number;
        includeInBudget: boolean;
      }) => {
        const targetYear = payload.year ?? activeYear;
        mutateDoc((prev) => {
          const ensured = prev.years[String(targetYear)]
            ? prev
            : ensureYear(prev, deviceId, targetYear).doc;
          return addIncome(ensured, deviceId, { ...payload, year: targetYear });
        });
        onSelectMonth(payload.monthIndex);
        showToast('Поступление сохранено');
      },
      deleteIncome: (id: string) => {
        mutateDoc((prev) => deleteIncome(prev, deviceId, id));
        showToast('Доход удалён');
      },
      addSavingsTransfer: (payload: {
        year?: number;
        monthIndex: number;
        weekIndex: WeekIndex;
        direction: SavingsDirection;
        amount: number;
        title: string;
        date?: string;
      }) => {
        const targetYear = payload.year ?? activeYear;
        mutateDoc((prev) => {
          const ensured = prev.years[String(targetYear)]
            ? prev
            : ensureYear(prev, deviceId, targetYear).doc;
          return addSavingsTransfer(ensured, deviceId, { ...payload, year: targetYear });
        });
        onSelectMonth(payload.monthIndex);
        showToast(
          payload.direction === 'to_kopilka'
            ? 'Перевод в копилку сохранён'
            : 'Возврат из копилки сохранён',
        );
      },
      deleteSavingsTransfer: (id: string) => {
        mutateDoc((prev) => deleteSavingsTransfer(prev, deviceId, id));
        showToast('Перевод удалён');
      },
      updateExpense: (id: string, patch: ExpensePatch) => {
        mutateDoc((prev) => updateExpense(prev, deviceId, id, patch));
        showToast('Трата обновлена');
      },
      toggleExpenseCategory: (id: string) => {
        mutateDoc((prev) => toggleExpenseCategory(prev, deviceId, id));
        showToast('Категория переключена');
      },
      updateIncome: (id: string, patch: IncomePatch) => {
        mutateDoc((prev) => updateIncome(prev, deviceId, id, patch));
        showToast('Доход обновлён');
      },
      updateSavingsTransfer: (id: string, patch: SavingsTransferPatch) => {
        mutateDoc((prev) => updateSavingsTransfer(prev, deviceId, id, patch));
        showToast('Перевод обновлён');
      },
      setKopilkaYieldApr: (apr: number) =>
        mutateDoc((prev) => setKopilkaYieldApr(prev, deviceId, activeYear, apr)),
      saveRecurringBill: (payload: SaveRecurringBillPayload) => {
        mutateDoc((prev) => saveRecurringBill(prev, deviceId, payload));
        showToast(payload.id ? 'Платёж обновлён' : 'Платёж добавлен');
      },
      deleteRecurringBill: (id: string) => {
        mutateDoc((prev) => deleteRecurringBill(prev, deviceId, id));
        showToast('Платёж удалён');
      },
      markRecurringBillPaid: (billId: string) => {
        mutateDoc((prev) =>
          markRecurringBillPaid(prev, deviceId, billId, activeYear, selectedMonthIndex),
        );
        showToast('Отмечено оплаченным и добавлено в траты');
      },
      unmarkRecurringBillPaid: (billId: string) => {
        mutateDoc((prev) =>
          unmarkRecurringBillPaid(prev, deviceId, billId, activeYear, selectedMonthIndex),
        );
        showToast('Отметка оплаты снята');
      },
      setCardBalance: (balance: number) => {
        mutateDoc((prev) => setCardBalance(prev, deviceId, balance));
        showToast('Баланс карты обновлён');
      },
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
      deleteCushion: (id: string) => {
        mutateDoc((prev) => deleteCushion(prev, deviceId, id));
        showToast('Цель удалена');
      },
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
        setLastLocalEditAt(Date.now());
        showToast('Загружены демо-данные');
      },
      resetAll: () => {
        mutateDoc((prev) => resetDocumentToTemplate(prev, deviceId, activeYear));
        showToast('Данные сброшены к пустому шаблону');
      },
      exportExcel: () => {
        if (!doc) return;
        void (async () => {
          try {
            const { exportToWorkbook } = await import('../core/xlsxInterop');
            const bytes = exportToWorkbook(doc, activeYear, selectedMonthIndex);
            const mode = await saveBlobToDisk(
              bytes,
              `Бюджет_${activeYear}_Инвесткопилка.xlsx`,
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              '.xlsx',
              'Таблица Excel (.xlsx)',
            );
            showToast(
              mode === 'shared'
                ? 'Файл Excel передан в «Поделиться»'
                : 'Файл Excel (.xlsx) сохранён',
            );
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Не удалось сформировать Excel-файл');
          }
        })();
      },
      exportCalendarIcs: () => {
        if (!doc) return;
        const ics = generateBudgetIcs(activeYear, Object.values(doc.recurringBills ?? {}));
        void shareOrDownloadBlob(
          ics,
          `kopilka-paydays-${activeYear}.ics`,
          'text/calendar;charset=utf-8',
          `Календарь Копилки ${activeYear}`,
        ).then((mode) => {
          showToast(
            mode === 'shared'
              ? 'Календарь передан в «Поделиться»'
              : 'Календарь (.ics) сохранён — откройте для импорта',
          );
        });
      },
      importExcelFile: async (file: File) => {
        if (!doc) return;
        try {
          const [{ importFromWorkbook }, buffer] = await Promise.all([
            import('../core/xlsxInterop'),
            file.arrayBuffer(),
          ]);
          const { doc: importedDoc, importedYear } = importFromWorkbook(
            buffer,
            deviceId,
            doc,
            selectedMonthIndex,
          );
          const normalized = normalizeDocument(importedDoc, deviceId);
          setDoc(normalized);
          setLastLocalEditAt(Date.now());
          showToast(`Импортирован план из Excel (${importedYear} г.)`);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Не удалось прочитать Excel-файл');
        }
      },
      exportJsonBackup: () => {
        if (!doc) return;
        void saveBlobToDisk(
          JSON.stringify(doc, null, 2),
          `kopilka-backup-${activeYear}.json`,
          'application/json',
          '.json',
          'Резервная копия JSON',
        ).then(() => showToast('Резервная копия JSON сохранена'));
      },
      importJsonBackup: async (file: File) => {
        if (!doc) return;
        try {
          const parsed = JSON.parse(await file.text()) as BudgetDocument;
          if (parsed.schemaVersion !== 1 || !parsed.years) {
            throw new Error('Некорректный JSON-файл Копилки');
          }
          const merged = mergeDocuments(doc, normalizeDocument(parsed, deviceId));
          setDoc(merged);
          setLastLocalEditAt(Date.now());
          showToast('Бэкап объединён с текущими данными');
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Ошибка чтения JSON');
        }
      },
      applyBankImport: async (parsed: ParsedBankStatement, options: BankImportOptions) => {
        if (!doc) return;
        const result = applyBankStatementImport(doc, deviceId, parsed, options);
        const normalized = normalizeDocument(result.doc, deviceId);
        setDoc(normalized);
        setLastLocalEditAt(Date.now());
        const parts: string[] = [];
        if (result.addedExpenses > 0 || result.addedIncomes > 0 || result.addedSavings > 0) {
          parts.push(
            `трат: ${result.addedExpenses}, поступлений: ${result.addedIncomes}${result.addedSavings > 0 ? `, в копилку: ${result.addedSavings}` : ''}`,
          );
        }
        if (result.cardBalanceUpdated) {
          parts.push('баланс карты обновлён');
        }
        if (result.planMonthsFilled > 0) {
          parts.push('заполнен план по Авансу/ЗП');
        }
        if (result.skippedDuplicates > 0 && parts.length === 0) {
          parts.push(`все ${result.skippedDuplicates} операций уже в базе`);
        }
        showToast(parts.length > 0 ? `Импорт Т-Банк: ${parts.join(' · ')}` : 'Импорт выполнен');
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
    cardSummary,
    categoryBreakdown,
    billsSummary,
    lastLocalEditAt,
    replaceDocFromRemote,
    actions,
  };
}
