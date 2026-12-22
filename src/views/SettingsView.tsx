import React from 'react';
import type { YearlySummary } from '../core/budgetEngine';
import type { CushionGoal, SyncConfig, UiPreferences } from '../core/types';
import { AppearanceSection } from './settings/AppearanceSection';
import { BackupSection } from './settings/BackupSection';
import { BudgetParamsSection } from './settings/BudgetParamsSection';
import { CushionsSection } from './settings/CushionsSection';
import { NativeIntegrationsSection } from './settings/NativeIntegrationsSection';
import { SyncSection } from './settings/SyncSection';

interface SettingsViewProps {
  summary: YearlySummary;
  availableYears: number[];
  prefs: UiPreferences;
  syncConfig: SyncConfig;
  isOnline: boolean;
  isSyncing: boolean;
  syncError: string | null;
  onChangePrefs: (patch: Partial<UiPreferences>) => void;
  onSelectYear: (year: number) => void;
  onAddNextYear: () => void;
  onUpdateStartingBalance: (val: number) => void;
  onSetShares: (needsShare: number, wantsShare: number) => void;
  onSetYieldApr: (apr: number) => void;
  onSaveCushion: (goal: Partial<CushionGoal> & { id?: string; title: string; target: number }) => void;
  onDeleteCushion: (id: string) => void;
  onEnableSyncWithToken: (token: string) => Promise<boolean>;
  onConnectSyncWithCode: (codeOrUrl: string) => Promise<boolean>;
  onDisconnectSync: () => void;
  onSyncNow: () => Promise<boolean>;
  onOpenPairingQr: () => void;
  onExportExcel: () => void;
  onImportExcelFile: (file: File) => void;
  onImportPdfClick: () => void;
  onExportJsonBackup: () => void;
  onImportJsonBackup: (file: File) => void;
  onLoadDemo: () => void;
  onResetAll: () => void;
  onCopyQuickAddUrl: (url: string) => void;
  biometricSupported: boolean;
  biometricEnabled: boolean;
  privacyMode: boolean;
  onToggleBiometric: () => void;
  onTogglePrivacy: () => void;
  onLockNow: () => void;
  onExportCalendarIcs: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = (props) => (
  <div className="stack">
    <div className="grid-2">
      <AppearanceSection prefs={props.prefs} onChangePrefs={props.onChangePrefs} />
      <BudgetParamsSection
        summary={props.summary}
        availableYears={props.availableYears}
        onSelectYear={props.onSelectYear}
        onAddNextYear={props.onAddNextYear}
        onUpdateStartingBalance={props.onUpdateStartingBalance}
        onSetShares={props.onSetShares}
        onSetYieldApr={props.onSetYieldApr}
      />
    </div>

    <CushionsSection
      summary={props.summary}
      onSaveCushion={props.onSaveCushion}
      onDeleteCushion={props.onDeleteCushion}
    />

    <NativeIntegrationsSection
      biometricSupported={props.biometricSupported}
      biometricEnabled={props.biometricEnabled}
      privacyMode={props.privacyMode}
      onToggleBiometric={props.onToggleBiometric}
      onTogglePrivacy={props.onTogglePrivacy}
      onLockNow={props.onLockNow}
      onExportCalendarIcs={props.onExportCalendarIcs}
    />

    <SyncSection
      syncConfig={props.syncConfig}
      isOnline={props.isOnline}
      isSyncing={props.isSyncing}
      syncError={props.syncError}
      onEnableWithToken={props.onEnableSyncWithToken}
      onConnectWithCode={props.onConnectSyncWithCode}
      onDisconnect={props.onDisconnectSync}
      onSyncNow={props.onSyncNow}
      onOpenPairingQr={props.onOpenPairingQr}
    />

    <BackupSection
      currentBalance={props.summary.currentBalance}
      hasData={props.summary.totalIncome > 0 || props.summary.filledMonthsCount > 0 || props.summary.currentBalance > 0}
      onExportExcel={props.onExportExcel}
      onImportExcelFile={props.onImportExcelFile}
      onImportPdfClick={props.onImportPdfClick}
      onExportJsonBackup={props.onExportJsonBackup}
      onImportJsonBackup={props.onImportJsonBackup}
      onLoadDemo={props.onLoadDemo}
      onResetAll={props.onResetAll}
      onCopyQuickAddUrl={props.onCopyQuickAddUrl}
    />
  </div>
);
