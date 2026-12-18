import React, { useCallback, useRef, useState } from 'react';
import { AppShell } from './components/AppShell';
import type { TabId } from './components/AppShell';
import { ActualBalanceModal } from './components/modals/ActualBalanceModal';
import { AddExpenseModal } from './components/modals/AddExpenseModal';
import { PairingQrModal } from './components/modals/PairingQrModal';
import { encodePairingUrl } from './core/syncAdapters';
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
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(() => new Date().getMonth());
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseModalWeek, setExpenseModalWeek] = useState<WeekIndex | undefined>(undefined);
  const [actualModalOpen, setActualModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const quickExcelRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3200);
  }, []);

  const { prefs, updatePrefs, resolvedPlatform, isOnline } = usePlatformTheme();
  const {
    doc,
    activeYear,
    availableYears,
    summary,
    weekly,
    lastLocalEditAt,
    replaceDocFromRemote,
    actions,
  } = useBudgetStore(selectedMonthIndex, setSelectedMonthIndex, showToast);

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

  if (!doc || !summary || !weekly) {
    return (
      <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-secondary)' }}>
        Загрузка Копилки...
      </div>
    );
  }

  const openAddExpense = (week?: WeekIndex) => {
    setExpenseModalWeek(week);
    setExpenseModalOpen(true);
  };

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
        onOpenActualBalance={() => setActualModalOpen(true)}
        onOpenAddExpense={() => openAddExpense(undefined)}
      >
        {activeTab === 'overview' && (
          <OverviewView
            summary={summary}
            weekly={weekly}
            selectedMonthIndex={selectedMonthIndex}
            onSelectMonth={setSelectedMonthIndex}
            onOpenAddExpense={openAddExpense}
            onOpenActualBalance={() => setActualModalOpen(true)}
            onLoadDemo={actions.loadDemo}
            onImportExcelClick={() => quickExcelRef.current?.click()}
          />
        )}
        {activeTab === 'weekly' && (
          <WeeklyView
            summary={summary}
            weekly={weekly}
            selectedMonthIndex={selectedMonthIndex}
            onSelectMonth={setSelectedMonthIndex}
            onOpenAddExpense={(w) => openAddExpense(w)}
            onDeleteExpense={actions.deleteExpense}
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
            onExportJsonBackup={actions.exportJsonBackup}
            onImportJsonBackup={actions.importJsonBackup}
            onLoadDemo={actions.loadDemo}
            onResetAll={actions.resetAll}
          />
        )}
      </AppShell>

      <AddExpenseModal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        defaultMonthIndex={selectedMonthIndex}
        defaultWeekIndex={expenseModalWeek}
        onAdd={actions.addExpense}
      />

      <ActualBalanceModal
        open={actualModalOpen}
        onClose={() => setActualModalOpen(false)}
        months={summary.months}
        defaultMonthIndex={selectedMonthIndex}
        onSave={(monthIndex, val) => actions.updateMonth(monthIndex, { actualBalance: val })}
      />

      <PairingQrModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        pairingUrl={encodePairingUrl(window.location.href, syncConfig)}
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
