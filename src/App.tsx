import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from './components/AppShell';
import type { TabId } from './components/AppShell';
import { ActualBalanceModal } from './components/modals/ActualBalanceModal';
import { AddTransactionModal } from './components/modals/AddTransactionModal';
import type {
  EditingTransaction,
  TransactionMode,
} from './components/modals/AddTransactionModal';
import { CardBalanceModal } from './components/modals/CardBalanceModal';
import { BankStatementImportModal } from './components/modals/BankStatementImportModal';
import { PairingQrModal } from './components/modals/PairingQrModal';
import { getYearTimeline, resolveDefaultMonthIndex, resolveDefaultWeekIndex } from './core/budgetEngine';
import { extractPdfPagesText } from './core/pdfTextExtractor';
import { parseQuickAddParams } from './core/quickAddUrl';
import { encodePairingUrl } from './core/syncAdapters';
import { parseTbankStatementText, type ParsedBankStatement } from './core/tbankParser';
import type { ExpenseCategory, WeekIndex } from './core/types';
import { useBudgetStore } from './hooks/useBudgetStore';
import { usePlatformTheme } from './hooks/usePlatformTheme';
import { useSync } from './hooks/useSync';
import { OverviewView } from './views/OverviewView';
import { SettingsView } from './views/SettingsView';
import { WeeklyView } from './views/WeeklyView';
import { YearlyPlanView } from './views/YearlyPlanView';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(() =>
    resolveDefaultMonthIndex(2027),
  );
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalMode, setTxModalMode] = useState<TransactionMode>('expense');
  const [txModalWeek, setTxModalWeek] = useState<WeekIndex | undefined>(undefined);
  const [txModalAmount, setTxModalAmount] = useState<number | undefined>(undefined);
  const [txModalTitle, setTxModalTitle] = useState<string | undefined>(undefined);
  const [txModalCategory, setTxModalCategory] = useState<ExpenseCategory | undefined>(undefined);
  const [editingTx, setEditingTx] = useState<EditingTransaction | null>(null);
  const quickAddHandledRef = useRef(false);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [actualModalOpen, setActualModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfFileName, setPdfFileName] = useState<string | null>(null);
  const [pdfParsing, setPdfParsing] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [parsedStatement, setParsedStatement] = useState<ParsedBankStatement | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const quickExcelRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3200);
  }, []);

  const handlePickPdfFile = useCallback(async (file: File) => {
    setPdfFileName(file.name);
    setPdfError(null);
    setParsedStatement(null);
    setPdfParsing(true);
    setPdfModalOpen(true);
    try {
      const buffer = await file.arrayBuffer();
      const pages = await extractPdfPagesText(buffer);
      const parsed = parseTbankStatementText(pages);
      setParsedStatement(parsed);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Не удалось прочитать PDF-файл');
    } finally {
      setPdfParsing(false);
    }
  }, []);

  const { prefs, updatePrefs, resolvedPlatform, isOnline } = usePlatformTheme();
  const {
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
  } = useBudgetStore(selectedMonthIndex, setSelectedMonthIndex, showToast);

  useEffect(() => {
    setSelectedMonthIndex(resolveDefaultMonthIndex(activeYear));
  }, [activeYear]);

  // Process iOS Shortcuts quick-add deep link (?add=expense&amount=...&title=...&autosave=1)
  useEffect(() => {
    if (!doc || quickAddHandledRef.current) return;
    const intent = parseQuickAddParams(window.location.search);
    if (!intent) return;
    quickAddHandledRef.current = true;

    const cleanUrl = window.location.pathname + window.location.hash;
    window.history.replaceState({}, '', cleanUrl);

    if (intent.autosave && intent.amount && intent.amount > 0) {
      const now = new Date();
      const wk = resolveDefaultWeekIndex(now.getFullYear(), now.getMonth(), now);
      if (intent.mode === 'expense') {
        actions.addExpense({
          year: now.getFullYear(),
          monthIndex: now.getMonth(),
          weekIndex: wk,
          category: intent.category ?? 'wants',
          amount: intent.amount,
          title: intent.title ?? 'Быстрая трата',
          date: now.toISOString().slice(0, 10),
        });
      } else if (intent.mode === 'income') {
        actions.addIncome({
          year: now.getFullYear(),
          monthIndex: now.getMonth(),
          weekIndex: wk,
          kind: 'transfer',
          amount: intent.amount,
          title: intent.title ?? 'Быстрый доход',
          date: now.toISOString().slice(0, 10),
          includeInBudget: true,
        });
      } else {
        actions.addSavingsTransfer({
          year: now.getFullYear(),
          monthIndex: now.getMonth(),
          weekIndex: wk,
          direction: 'to_kopilka',
          amount: intent.amount,
          title: intent.title ?? 'Перевод в Инвесткопилку',
          date: now.toISOString().slice(0, 10),
        });
      }
      return;
    }

    setEditingTx(null);
    setTxModalMode(intent.mode);
    setTxModalWeek(undefined);
    setTxModalAmount(intent.amount);
    setTxModalTitle(intent.title);
    setTxModalCategory(intent.category);
    setTxModalOpen(true);
  }, [doc, actions]);

  const {
    syncConfig,
    isSyncing,
    syncError,
    hasPendingOfflineChanges,
    enableWithGitHubToken,
    connectWithPairingCode,
    disconnectSync,
    syncNow,
  } = useSync(doc, isOnline, lastLocalEditAt, replaceDocFromRemote, showToast);

  if (!doc || !summary || !weekly || !cardSummary) {
    return (
      <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-secondary)' }}>
        Загрузка Копилки...
      </div>
    );
  }

  const openTransaction = (mode: TransactionMode, week?: WeekIndex, suggestedAmount?: number) => {
    setEditingTx(null);
    setTxModalMode(mode);
    setTxModalWeek(week);
    setTxModalAmount(suggestedAmount);
    setTxModalTitle(undefined);
    setTxModalCategory(undefined);
    setTxModalOpen(true);
  };

  const openEditTransaction = (item: EditingTransaction) => {
    setEditingTx(item);
    setTxModalMode(item.mode);
    setTxModalOpen(true);
  };

  const handleCopyQuickAddUrl = (url: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url).then(
        () => showToast('URL для «Команд» iOS скопирован'),
        () => showToast(url),
      );
    } else {
      showToast(url);
    }
  };

  const timeline = getYearTimeline(activeYear);
  const defaultActualMonthIndex = timeline.phase === 'before' ? -1 : selectedMonthIndex;

  return (
    <>
      <input
        ref={quickExcelRef}
        type="file"
        accept=".xlsx,.xls"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void actions.importExcelFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={pdfInputRef}
        type="file"
        accept=".pdf,application/pdf"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handlePickPdfFile(f);
          e.target.value = '';
        }}
      />

      <AppShell
        platform={resolvedPlatform}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        activeYear={activeYear}
        availableYears={availableYears}
        onSelectYear={actions.selectYear}
        isOnline={isOnline}
        canSync={syncConfig.provider !== 'none'}
        isSyncing={isSyncing}
        hasPendingChanges={hasPendingOfflineChanges}
        syncError={syncError}
        lastSyncedAt={syncConfig.lastSyncedAt}
        onSyncNow={() => void syncNow()}
        onExportExcel={actions.exportExcel}
        onOpenCardBalance={() => setCardModalOpen(true)}
        onOpenActualBalance={() => setActualModalOpen(true)}
        onOpenAddTransaction={(mode) => openTransaction(mode)}
      >
        {activeTab === 'overview' && (
          <OverviewView
            summary={summary}
            weekly={weekly}
            cardSummary={cardSummary}
            categoryBreakdown={categoryBreakdown}
            billsSummary={billsSummary}
            selectedMonthIndex={selectedMonthIndex}
            onSelectMonth={setSelectedMonthIndex}
            onOpenAddTransaction={openTransaction}
            onOpenSavingsTransfer={(suggestedAmount) =>
              openTransaction('savings', undefined, suggestedAmount)
            }
            onOpenCardBalance={() => setCardModalOpen(true)}
            onOpenActualBalance={() => setActualModalOpen(true)}
            onSwitchToCurrentYearWeekly={(curYear) => {
              actions.openCalendarYear(curYear);
              setActiveTab('weekly');
            }}
            onSaveBill={actions.saveRecurringBill}
            onDeleteBill={actions.deleteRecurringBill}
            onMarkBillPaid={actions.markRecurringBillPaid}
            onUnmarkBillPaid={actions.unmarkRecurringBillPaid}
            onLoadDemo={actions.loadDemo}
            onImportExcelClick={() => quickExcelRef.current?.click()}
            onImportPdfClick={() => pdfInputRef.current?.click()}
          />
        )}
        {activeTab === 'weekly' && (
          <WeeklyView
            summary={summary}
            weekly={weekly}
            selectedMonthIndex={selectedMonthIndex}
            onSelectMonth={setSelectedMonthIndex}
            onOpenAddTransaction={(mode, w) => openTransaction(mode, w)}
            onEditTransaction={openEditTransaction}
            onToggleExpenseCategory={actions.toggleExpenseCategory}
            onDeleteExpense={actions.deleteExpense}
            onDeleteIncome={actions.deleteIncome}
            onDeleteSavingsTransfer={actions.deleteSavingsTransfer}
            onUpdateWeekManual={actions.updateWeekManual}
          />
        )}
        {activeTab === 'plan' && (
          <YearlyPlanView
            platform={resolvedPlatform}
            summary={summary}
            onUpdateMonth={actions.updateMonth}
            onSetShares={actions.setShares}
            onSetYieldApr={actions.setKopilkaYieldApr}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsView
            summary={summary}
            availableYears={availableYears}
            prefs={prefs}
            syncConfig={syncConfig}
            isOnline={isOnline}
            isSyncing={isSyncing}
            syncError={syncError}
            onChangePrefs={updatePrefs}
            onSelectYear={actions.selectYear}
            onAddNextYear={actions.addNextYear}
            onUpdateStartingBalance={actions.updateStartingBalance}
            onSetShares={actions.setShares}
            onSetYieldApr={actions.setKopilkaYieldApr}
            onSaveCushion={actions.saveCushion}
            onDeleteCushion={actions.deleteCushion}
            onEnableSyncWithToken={enableWithGitHubToken}
            onConnectSyncWithCode={connectWithPairingCode}
            onDisconnectSync={disconnectSync}
            onSyncNow={syncNow}
            onOpenPairingQr={() => setQrModalOpen(true)}
            onExportExcel={actions.exportExcel}
            onImportExcelFile={actions.importExcelFile}
            onImportPdfClick={() => pdfInputRef.current?.click()}
            onExportJsonBackup={actions.exportJsonBackup}
            onImportJsonBackup={actions.importJsonBackup}
            onLoadDemo={actions.loadDemo}
            onResetAll={actions.resetAll}
            onCopyQuickAddUrl={handleCopyQuickAddUrl}
          />
        )}
      </AppShell>

      <AddTransactionModal
        open={txModalOpen}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        initialMode={txModalMode}
        activeYear={activeYear}
        defaultMonthIndex={selectedMonthIndex}
        defaultWeekIndex={txModalWeek}
        defaultAmount={txModalAmount}
        defaultTitle={txModalTitle}
        defaultCategory={txModalCategory}
        editing={editingTx}
        onAddExpense={actions.addExpense}
        onAddIncome={actions.addIncome}
        onAddSavingsTransfer={actions.addSavingsTransfer}
        onUpdateExpense={actions.updateExpense}
        onUpdateIncome={actions.updateIncome}
        onUpdateSavingsTransfer={actions.updateSavingsTransfer}
        onDeleteExpense={actions.deleteExpense}
        onDeleteIncome={actions.deleteIncome}
        onDeleteSavingsTransfer={actions.deleteSavingsTransfer}
      />

      <CardBalanceModal
        open={cardModalOpen}
        onClose={() => setCardModalOpen(false)}
        cardSummary={cardSummary}
        onSave={actions.setCardBalance}
      />

      <ActualBalanceModal
        open={actualModalOpen}
        onClose={() => setActualModalOpen(false)}
        year={activeYear}
        startingBalance={summary.startingBalance}
        months={summary.months}
        defaultMonthIndex={defaultActualMonthIndex}
        onSave={(monthIndex, val) => {
          if (monthIndex === -1) {
            actions.updateStartingBalance(val ?? 0);
          } else {
            actions.updateMonth(monthIndex, { actualBalance: val });
          }
        }}
      />

      <PairingQrModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        pairingUrl={encodePairingUrl(window.location.href, syncConfig)}
      />

      <BankStatementImportModal
        open={pdfModalOpen}
        fileName={pdfFileName}
        isParsing={pdfParsing}
        error={pdfError}
        parsed={parsedStatement}
        doc={doc}
        isEmptyPlan={summary.totalIncome === 0 && summary.filledMonthsCount === 0}
        onClose={() => setPdfModalOpen(false)}
        onConfirm={(parsed, options) => {
          void actions.applyBankImport(parsed, options);
          setPdfModalOpen(false);
        }}
      />

      {toast && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </>
  );
};

export default App;
