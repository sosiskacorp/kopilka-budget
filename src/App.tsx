import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from './components/AppShell';
import type { TabId } from './components/AppShell';
import { ActualBalanceModal } from './components/modals/ActualBalanceModal';
import { AddTransactionModal } from './components/modals/AddTransactionModal';
import type { TransactionMode } from './components/modals/AddTransactionModal';
import { CardBalanceModal } from './components/modals/CardBalanceModal';
import { BankStatementImportModal } from './components/modals/BankStatementImportModal';
import { PairingQrModal } from './components/modals/PairingQrModal';
import { getYearTimeline, resolveDefaultMonthIndex } from './core/budgetEngine';
import { extractPdfPagesText } from './core/pdfTextExtractor';
import { encodePairingUrl } from './core/syncAdapters';
import { parseTbankStatementText, type ParsedBankStatement } from './core/tbankParser';
import type { WeekIndex } from './core/types';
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
    lastLocalEditAt,
    replaceDocFromRemote,
    actions,
  } = useBudgetStore(selectedMonthIndex, setSelectedMonthIndex, showToast);

  useEffect(() => {
    setSelectedMonthIndex(resolveDefaultMonthIndex(activeYear));
  }, [activeYear]);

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
    setTxModalMode(mode);
    setTxModalWeek(week);
    setTxModalAmount(suggestedAmount);
    setTxModalOpen(true);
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
          />
        )}
      </AppShell>

      <AddTransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        initialMode={txModalMode}
        activeYear={activeYear}
        defaultMonthIndex={selectedMonthIndex}
        defaultWeekIndex={txModalWeek}
        defaultAmount={txModalAmount}
        onAddExpense={actions.addExpense}
        onAddIncome={actions.addIncome}
        onAddSavingsTransfer={actions.addSavingsTransfer}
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
