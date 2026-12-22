import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from './components/AppShell';
import type { TabId } from './components/AppShell';
import { LockScreenOverlay } from './components/LockScreenOverlay';
import { ActualBalanceModal } from './components/modals/ActualBalanceModal';
import { AddTransactionModal } from './components/modals/AddTransactionModal';
import type {
  EditingTransaction,
  TransactionMode,
} from './components/modals/AddTransactionModal';
import { CardBalanceModal } from './components/modals/CardBalanceModal';
import { BankStatementImportModal } from './components/modals/BankStatementImportModal';
import { PairingQrModal } from './components/modals/PairingQrModal';
import {
  clearBiometricConfig,
  isBiometricSupported,
  loadBiometricConfig,
  registerBiometricCredential,
  saveBiometricConfig,
  type BiometricConfig,
} from './core/biometricLock';
import { getYearTimeline, resolveDefaultMonthIndex, resolveDefaultWeekIndex } from './core/budgetEngine';
import { formatLocalTodayIso } from './core/calendar';
import { extractPdfPagesText } from './core/pdfTextExtractor';
import { parseLaunchAction, parseQuickAddParams } from './core/quickAddUrl';
import { encodePairingUrl } from './core/syncAdapters';
import { parseTbankStatementText, type ParsedBankStatement } from './core/tbankParser';
import type { ExpenseCategory, WeekIndex } from './core/types';
import { useBudgetStore } from './hooks/useBudgetStore';
import { useNativeIntegrations } from './hooks/useNativeIntegrations';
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
  const [biometricConfig, setBiometricConfig] = useState<BiometricConfig>(() =>
    loadBiometricConfig(),
  );
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const cfg = loadBiometricConfig();
    return Boolean(cfg.enabled && cfg.credentialId);
  });
  const [toast, setToast] = useState<string | null>(null);
  const [swUpdateFn, setSwUpdateFn] = useState<(() => void) | null>(null);
  const prevActiveYearRef = useRef<number | null>(null);
  const hiddenAtRef = useRef<number | null>(null);
  const quickExcelRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void isBiometricSupported().then(setBiometricSupported);
  }, []);

  useEffect(() => {
    const onSwUpdate = (ev: Event) => {
      const fn = (ev as CustomEvent<(() => void) | undefined>).detail;
      if (typeof fn === 'function') setSwUpdateFn(() => fn);
    };
    window.addEventListener('kopilka-sw-update', onSwUpdate);
    return () => window.removeEventListener('kopilka-sw-update', onSwUpdate);
  }, []);

  // Re-lock app when returning from background after > 30 seconds
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
        return;
      }
      if (
        hiddenAtRef.current !== null &&
        Date.now() - hiddenAtRef.current > 30_000 &&
        biometricConfig.enabled &&
        biometricConfig.credentialId
      ) {
        setIsLocked(true);
      }
      hiddenAtRef.current = null;
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [biometricConfig.enabled, biometricConfig.credentialId]);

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
    if (!doc) return;
    if (prevActiveYearRef.current === activeYear) return;
    prevActiveYearRef.current = activeYear;
    setSelectedMonthIndex(resolveDefaultMonthIndex(activeYear));
  }, [doc, activeYear]);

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
      const todayIso = formatLocalTodayIso(now.getTime());
      const wk = resolveDefaultWeekIndex(now.getFullYear(), now.getMonth(), now);
      if (intent.mode === 'expense') {
        actions.addExpense({
          year: now.getFullYear(),
          monthIndex: now.getMonth(),
          weekIndex: wk,
          category: intent.category ?? 'wants',
          amount: intent.amount,
          title: intent.title ?? 'Быстрая трата',
          date: todayIso,
        });
      } else if (intent.mode === 'income') {
        actions.addIncome({
          year: now.getFullYear(),
          monthIndex: now.getMonth(),
          weekIndex: wk,
          kind: 'transfer',
          amount: intent.amount,
          title: intent.title ?? 'Быстрый доход',
          date: todayIso,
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
          date: todayIso,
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

  const unpaidBillsCount = billsSummary.items.filter((i) => !i.isPaid).length;

  const openQuickTxFromShortcut = useCallback((mode: TransactionMode) => {
    setEditingTx(null);
    setTxModalMode(mode);
    setTxModalWeek(undefined);
    setTxModalAmount(undefined);
    setTxModalTitle(undefined);
    setTxModalCategory(undefined);
    setTxModalOpen(true);
  }, []);

  const handleFileFromOs = useCallback(
    (file: File) => {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.pdf')) {
        void handlePickPdfFile(file);
      } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        void actions.importExcelFile(file);
      } else if (lower.endsWith('.json')) {
        void actions.importJsonBackup(file);
      }
    },
    [handlePickPdfFile, actions],
  );

  const { privacyMode, togglePrivacyMode } = useNativeIntegrations({
    unpaidBillsCount,
    onQuickExpense: useCallback(() => openQuickTxFromShortcut('expense'), [openQuickTxFromShortcut]),
    onQuickIncome: useCallback(() => openQuickTxFromShortcut('income'), [openQuickTxFromShortcut]),
    onFileFromOs: handleFileFromOs,
  });

  // Process PWA Jump List action (?action=import-pdf / import-xlsx / import-json)
  useEffect(() => {
    if (!doc) return;
    const action = parseLaunchAction(window.location.search);
    if (!action) return;
    const cleanUrl = window.location.pathname + window.location.hash;
    window.history.replaceState({}, '', cleanUrl);
    if (action === 'import-pdf') {
      setTimeout(() => pdfInputRef.current?.click(), 100);
    } else if (action === 'import-xlsx') {
      setTimeout(() => quickExcelRef.current?.click(), 100);
    }
  }, [doc]);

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

  const handleCopyText = (text: string, successMsg: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).then(
        () => showToast(successMsg),
        () => showToast('Не удалось скопировать в буфер обмена'),
      );
    } else {
      showToast('Буфер обмена недоступен');
    }
  };

  const handleCopyQuickAddUrl = (url: string) => {
    handleCopyText(url, 'URL для «Команд» iOS скопирован');
  };

  const handleToggleBiometric = async () => {
    if (biometricConfig.enabled) {
      clearBiometricConfig();
      setBiometricConfig({ enabled: false });
      setIsLocked(false);
      showToast('Биометрическая блокировка отключена');
      return;
    }
    try {
      const credentialId = await registerBiometricCredential();
      const next: BiometricConfig = { enabled: true, credentialId };
      saveBiometricConfig(next);
      setBiometricConfig(next);
      showToast('Face ID / Windows Hello включён!');
    } catch {
      showToast('Не удалось включить биометрию');
    }
  };

  if (isLocked && biometricConfig.enabled && biometricConfig.credentialId) {
    return (
      <LockScreenOverlay
        credentialId={biometricConfig.credentialId}
        platform={resolvedPlatform}
        onUnlock={() => setIsLocked(false)}
        onDisableFallback={() => {
          clearBiometricConfig();
          setBiometricConfig({ enabled: false });
          setIsLocked(false);
          showToast('Биометрия сброшена');
        }}
      />
    );
  }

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
        privacyMode={privacyMode}
        onTogglePrivacy={togglePrivacyMode}
        biometricEnabled={biometricConfig.enabled}
        onLockNow={() => setIsLocked(true)}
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
            privacyMode={privacyMode}
            onTogglePrivacy={togglePrivacyMode}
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
            biometricSupported={biometricSupported}
            biometricEnabled={biometricConfig.enabled}
            privacyMode={privacyMode}
            onToggleBiometric={() => void handleToggleBiometric()}
            onTogglePrivacy={togglePrivacyMode}
            onLockNow={() => setIsLocked(true)}
            onExportCalendarIcs={actions.exportCalendarIcs}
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

      {swUpdateFn && (
        <div
          className="sw-update-banner"
          role="status"
          aria-live="polite"
        >
          <span>Доступно обновление Копилки</span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => swUpdateFn()}
          >
            Обновить
          </button>
        </div>
      )}

      {toast && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </>
  );
};

export default App;
