import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarRange,
  FileSpreadsheet,
  LayoutDashboard,
  Plus,
  RefreshCw,
  Settings,
  TableProperties,
  Wallet,
  WifiOff,
} from 'lucide-react';
import {
  computeWeeklyMonth,
  computeYearSummary,
  createDemoDocument,
  createEmptyMonth,
  createEmptyWeek,
  createTemplateDocument,
  createYearPlan,
  ts,
} from './core/budgetEngine';
import { mergeDocuments } from './core/merge';
import {
  getOrCreateDeviceId,
  loadBudgetDocument,
  loadSyncConfig,
  loadUiPreferences,
  saveBudgetDocument,
  saveSyncConfig,
  saveUiPreferences,
} from './core/storage';
import { encodePairingUrl, parsePairingFromHash, syncNow } from './core/syncAdapters';
import { exportToWorkbook, importFromWorkbook } from './core/xlsxInterop';
import type {
  BudgetDocument,
  CushionGoal,
  ExpenseCategory,
  ExpenseEntry,
  SyncConfig,
  UiPreferences,
  WeekIndex,
} from './core/types';
import {
  ActualBalanceModal,
  AddExpenseModal,
  PairingQrModal,
} from './components/Modals';
import { OverviewView } from './views/OverviewView';
import { WeeklyView } from './views/WeeklyView';
import { YearlyPlanView } from './views/YearlyPlanView';
import { SettingsView } from './views/SettingsView';

type TabId = 'overview' | 'weekly' | 'plan' | 'settings';

function detectDefaultPlatform(): 'ios' | 'windows' {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return 'ios';
  return 'windows';
}

function detectSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function triggerDownload(bytes: Uint8Array | string, filename: string, mime: string) {
  const blobPart: BlobPart =
    typeof bytes === 'string'
      ? bytes
      : new Uint8Array(bytes).buffer;
  const blob = new Blob([blobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const TAB_TITLES: Record<TabId, string> = {
  overview: 'Обзор',
  weekly: 'Недели',
  plan: 'План на год',
  settings: 'Настройки',
};

export const App: React.FC = () => {
  const [deviceId, setDeviceId] = useState<string>('dev-init');
  const [doc, setDoc] = useState<BudgetDocument | null>(null);
  const [syncConfig, setSyncConfig] = useState<SyncConfig>({ provider: 'none' });
  const [prefs, setPrefs] = useState<UiPreferences>({ platform: 'auto', theme: 'system' });
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(detectSystemTheme);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(() =>
    new Date().getMonth(),
  );

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseModalWeek, setExpenseModalWeek] = useState<WeekIndex | undefined>(undefined);
  const [actualModalOpen, setActualModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const quickExcelRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Load initial state & pairing hash
  useEffect(() => {
    let mounted = true;
    (async () => {
      const id = await getOrCreateDeviceId();
      const [loadedDoc, loadedSync, loadedPrefs] = await Promise.all([
        loadBudgetDocument(id),
        loadSyncConfig(),
        loadUiPreferences(),
      ]);

      let nextSync = loadedSync;
      const paired = parsePairingFromHash(window.location.hash);
      if (paired) {
        nextSync = paired;
        await saveSyncConfig(paired);
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }

      if (!mounted) return;
      setDeviceId(id);
      setDoc(loadedDoc);
      setSyncConfig(nextSync);
      setPrefs(loadedPrefs);

      if (paired) {
        showToast('Настройки синхронизации подключены!');
      }
    })();
    return () => {
      mounted = false;
    };
  }, [showToast]);

  // Listen to online/offline & system color scheme
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onThemeChange = (e: MediaQueryListEvent) =>
      setSystemTheme(e.matches ? 'dark' : 'light');
    mq?.addEventListener?.('change', onThemeChange);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      mq?.removeEventListener?.('change', onThemeChange);
    };
  }, []);

  const resolvedPlatform: 'ios' | 'windows' =
    prefs.platform === 'auto' ? detectDefaultPlatform() : prefs.platform;
  const resolvedTheme: 'light' | 'dark' =
    prefs.theme === 'system' ? systemTheme : prefs.theme;

  useEffect(() => {
    document.documentElement.setAttribute('data-platform', resolvedPlatform);
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        resolvedTheme === 'dark' ? '#1c1c1e' : resolvedPlatform === 'ios' ? '#f2f2f7' : '#0067c0',
      );
    }
  }, [resolvedPlatform, resolvedTheme]);

  // Persist document changes
  const updateDoc = useCallback((updater: (prev: BudgetDocument) => BudgetDocument) => {
    setDoc((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void saveBudgetDocument(next);
      return next;
    });
  }, []);

  const handleSyncNow = useCallback(async () => {
    if (!doc || syncConfig.provider === 'none' || isSyncing) return;
    setIsSyncing(true);
    setSyncError(null);
    try {
      const res = await syncNow(doc, syncConfig);
      setDoc(res.mergedDoc);
      await saveBudgetDocument(res.mergedDoc);

      const updatedConfig: SyncConfig = {
        ...syncConfig,
        lastSyncedAt: res.syncedAt,
        gistId: res.gistId ?? syncConfig.gistId,
      };
      setSyncConfig(updatedConfig);
      await saveSyncConfig(updatedConfig);
      showToast(res.hadRemoteChanges ? 'Синхронизировано: получены обновления' : 'Синхронизировано');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка синхронизации';
      setSyncError(msg);
    } finally {
      setIsSyncing(false);
    }
  }, [doc, syncConfig, isSyncing, showToast]);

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

  // Handlers
  const handleAddExpense = (payload: {
    monthIndex: number;
    weekIndex: WeekIndex;
    category: ExpenseCategory;
    amount: number;
    title: string;
  }) => {
    const now = Date.now();
    const id = `exp-${now}-${Math.random().toString(36).slice(2, 7)}`;
    const entry: ExpenseEntry = {
      id,
      year: activeYear,
      monthIndex: payload.monthIndex,
      weekIndex: payload.weekIndex,
      category: payload.category,
      amount: payload.amount,
      title: payload.title,
      date: new Date(now).toISOString().slice(0, 10),
      updatedAt: now,
      deviceId,
    };
    updateDoc((prev) => ({
      ...prev,
      expenses: { ...prev.expenses, [id]: entry },
    }));
    setSelectedMonthIndex(payload.monthIndex);
    showToast('Трата сохранена');
  };

  const handleDeleteExpense = (expenseId: string) => {
    const now = Date.now();
    updateDoc((prev) => {
      const existing = prev.expenses[expenseId];
      if (!existing) return prev;
      return {
        ...prev,
        expenses: {
          ...prev.expenses,
          [expenseId]: { ...existing, deleted: true, updatedAt: now, deviceId },
        },
      };
    });
  };

  const handleUpdateMonth = (
    monthIndex: number,
    patch: {
      advance?: number;
      salary?: number;
      extra?: number;
      actualBalance?: number | null;
      note?: string;
    },
  ) => {
    const now = Date.now();
    updateDoc((prev) => {
      const yearKey = String(activeYear);
      const plan = prev.years[yearKey] ?? createYearPlan(activeYear, deviceId, { updatedAt: now });
      const months = [...plan.months];
      const current = months[monthIndex] ?? createEmptyMonth(monthIndex, deviceId, now);
      months[monthIndex] = {
        ...current,
        advance: patch.advance !== undefined ? ts(patch.advance, deviceId, now) : current.advance,
        salary: patch.salary !== undefined ? ts(patch.salary, deviceId, now) : current.salary,
        extra: patch.extra !== undefined ? ts(patch.extra, deviceId, now) : current.extra,
        actualBalance:
          patch.actualBalance !== undefined
            ? ts(patch.actualBalance, deviceId, now)
            : current.actualBalance,
        note: patch.note !== undefined ? ts(patch.note, deviceId, now) : current.note,
      };
      return {
        ...prev,
        years: { ...prev.years, [yearKey]: { ...plan, months } },
      };
    });
  };

  const handleUpdateWeekManual = (
    monthIndex: number,
    weekIndex: WeekIndex,
    patch: { manualNeeds?: number; manualWants?: number; comment?: string },
  ) => {
    const now = Date.now();
    updateDoc((prev) => {
      const yearKey = String(activeYear);
      const plan = prev.years[yearKey] ?? createYearPlan(activeYear, deviceId, { updatedAt: now });
      const weeks = [...plan.weeks];
      const idx = weeks.findIndex(
        (w) => w.monthIndex === monthIndex && w.weekIndex === weekIndex,
      );
      const existing =
        idx >= 0 ? weeks[idx] : createEmptyWeek(monthIndex, weekIndex, deviceId, now);
      const updated = {
        ...existing,
        manualNeeds:
          patch.manualNeeds !== undefined
            ? ts(patch.manualNeeds, deviceId, now)
            : existing.manualNeeds,
        manualWants:
          patch.manualWants !== undefined
            ? ts(patch.manualWants, deviceId, now)
            : existing.manualWants,
        comment:
          patch.comment !== undefined ? ts(patch.comment, deviceId, now) : existing.comment,
      };
      if (idx >= 0) weeks[idx] = updated;
      else weeks.push(updated);

      return {
        ...prev,
        years: { ...prev.years, [yearKey]: { ...plan, weeks } },
      };
    });
  };

  const handleSetShares = (needsShare: number, wantsShare: number) => {
    const now = Date.now();
    updateDoc((prev) => {
      const yearKey = String(activeYear);
      const plan = prev.years[yearKey];
      if (!plan) return prev;
      return {
        ...prev,
        years: {
          ...prev.years,
          [yearKey]: {
            ...plan,
            needsShare: ts(needsShare, deviceId, now),
            wantsShare: ts(wantsShare, deviceId, now),
          },
        },
      };
    });
  };

  const handleUpdateStartingBalance = (val: number) => {
    const now = Date.now();
    updateDoc((prev) => {
      const yearKey = String(activeYear);
      const plan = prev.years[yearKey];
      if (!plan) return prev;
      return {
        ...prev,
        years: {
          ...prev.years,
          [yearKey]: {
            ...plan,
            startingBalance: ts(val, deviceId, now),
          },
        },
      };
    });
  };

  const handleSaveCushion = (
    goal: Partial<CushionGoal> & { id?: string; title: string; target: number },
  ) => {
    const now = Date.now();
    const id = goal.id ?? `cushion-${now}`;
    updateDoc((prev) => {
      const existing = prev.cushions[id];
      const nextOrder =
        goal.order ??
        existing?.order ??
        Object.values(prev.cushions).filter((c) => !c.deleted).length + 1;
      return {
        ...prev,
        cushions: {
          ...prev.cushions,
          [id]: {
            id,
            title: goal.title,
            subtitle: goal.subtitle ?? existing?.subtitle ?? '',
            target: goal.target,
            order: nextOrder,
            updatedAt: now,
            deviceId,
          },
        },
      };
    });
  };

  const handleDeleteCushion = (id: string) => {
    const now = Date.now();
    updateDoc((prev) => {
      const existing = prev.cushions[id];
      if (!existing) return prev;
      return {
        ...prev,
        cushions: {
          ...prev.cushions,
          [id]: { ...existing, deleted: true, updatedAt: now, deviceId },
        },
      };
    });
  };

  const handleImportExcelFile = async (file: File) => {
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
      showToast(`Импортирован план из Excel (${importedYear} г.)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Не удалось прочитать Excel-файл');
    }
  };

  const handleExportExcel = () => {
    if (!doc) return;
    const bytes = exportToWorkbook(doc, activeYear, selectedMonthIndex);
    triggerDownload(
      bytes,
      `Бюджет_${activeYear}_Инвесткопилка.xlsx`,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    showToast('Файл Excel (.xlsx) сохранён');
  };

  const handleExportJsonBackup = () => {
    if (!doc) return;
    triggerDownload(
      JSON.stringify(doc, null, 2),
      `kopilka-backup-${activeYear}.json`,
      'application/json',
    );
    showToast('Резервная копия JSON сохранена');
  };

  const handleImportJsonBackup = async (file: File) => {
    if (!doc) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BudgetDocument;
      if (parsed.schemaVersion !== 1 || !parsed.years) {
        throw new Error('Некорректный JSON-файл Копилки');
      }
      const merged = mergeDocuments(doc, parsed);
      setDoc(merged);
      await saveBudgetDocument(merged);
      showToast('Бэкап объединён с текущими данными');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка чтения JSON');
    }
  };

  const handleLoadDemo = () => {
    const demo = createDemoDocument(deviceId, activeYear);
    setDoc(demo);
    void saveBudgetDocument(demo);
    showToast('Загружены демо-данные');
  };

  const handleResetAll = () => {
    const fresh = createTemplateDocument(deviceId, 2027);
    setDoc(fresh);
    void saveBudgetDocument(fresh);
    showToast('Данные сброшены к пустому шаблону');
  };

  const handleAddNextYear = () => {
    if (!doc) return;
    const years = Object.keys(doc.years).map(Number);
    const nextYear = Math.max(...years, activeYear) + 1;
    const now = Date.now();
    const prevPlan = doc.years[String(activeYear)];
    const prevSummary = summary;
    const newPlan = createYearPlan(nextYear, deviceId, {
      startingBalance: prevSummary?.finalForecastBalance ?? 0,
      needsShare: prevPlan?.needsShare.value ?? 0.5,
      wantsShare: prevPlan?.wantsShare.value ?? 0.3,
      defaultAdvance: prevPlan?.months[11]?.advance.value ?? 0,
      defaultSalary: prevPlan?.months[11]?.salary.value ?? 0,
      updatedAt: now,
    });
    updateDoc((prev) => ({
      ...prev,
      activeYear: ts(nextYear, deviceId, now),
      years: { ...prev.years, [String(nextYear)]: newPlan },
    }));
    showToast(`Добавлен ${nextYear} год`);
  };

  if (!doc || !summary || !weekly) {
    return (
      <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-secondary)' }}>
        Загрузка Копилки...
      </div>
    );
  }

  const availableYears = Object.keys(doc.years)
    .map(Number)
    .sort((a, b) => a - b);

  const pairingUrl = encodePairingUrl(window.location.href, syncConfig);

  const renderView = () => {
    if (activeTab === 'overview') {
      return (
        <OverviewView
          summary={summary}
          weekly={weekly}
          selectedMonthIndex={selectedMonthIndex}
          onSelectMonth={setSelectedMonthIndex}
          onOpenAddExpense={(w) => {
            setExpenseModalWeek(w);
            setExpenseModalOpen(true);
          }}
          onOpenActualBalance={() => setActualModalOpen(true)}
          onLoadDemo={handleLoadDemo}
          onImportExcelClick={() => quickExcelRef.current?.click()}
        />
      );
    }
    if (activeTab === 'weekly') {
      return (
        <WeeklyView
          summary={summary}
          weekly={weekly}
          selectedMonthIndex={selectedMonthIndex}
          onSelectMonth={setSelectedMonthIndex}
          onOpenAddExpense={(w) => {
            setExpenseModalWeek(w);
            setExpenseModalOpen(true);
          }}
          onDeleteExpense={handleDeleteExpense}
          onUpdateWeekManual={handleUpdateWeekManual}
        />
      );
    }
    if (activeTab === 'plan') {
      return (
        <YearlyPlanView
          platform={resolvedPlatform}
          summary={summary}
          onUpdateMonth={handleUpdateMonth}
          onSetShares={handleSetShares}
        />
      );
    }
    return (
      <SettingsView
        summary={summary}
        availableYears={availableYears}
        prefs={prefs}
        syncConfig={syncConfig}
        isOnline={isOnline}
        isSyncing={isSyncing}
        syncError={syncError}
        onChangePrefs={(patch) => {
          const next = { ...prefs, ...patch };
          setPrefs(next);
          void saveUiPreferences(next);
        }}
        onSelectYear={(y) => {
          const now = Date.now();
          updateDoc((prev) => ({ ...prev, activeYear: ts(y, deviceId, now) }));
        }}
        onAddNextYear={handleAddNextYear}
        onUpdateStartingBalance={handleUpdateStartingBalance}
        onSetShares={handleSetShares}
        onSaveCushion={handleSaveCushion}
        onDeleteCushion={handleDeleteCushion}
        onSaveSyncConfig={(cfg) => {
          setSyncConfig(cfg);
          void saveSyncConfig(cfg);
          setSyncError(null);
          showToast('Настройки синхронизации сохранены');
        }}
        onSyncNow={handleSyncNow}
        onOpenPairingQr={() => setQrModalOpen(true)}
        onExportExcel={handleExportExcel}
        onImportExcelFile={handleImportExcelFile}
        onExportJsonBackup={() => handleExportJsonBackup()}
        onImportJsonBackup={handleImportJsonBackup}
        onLoadDemo={handleLoadDemo}
        onResetAll={handleResetAll}
      />
    );
  };

  const navItems: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Обзор', icon: <LayoutDashboard size={18} /> },
    { id: 'weekly', label: 'Недели', icon: <CalendarRange size={18} /> },
    { id: 'plan', label: 'План', icon: <TableProperties size={18} /> },
    { id: 'settings', label: 'Настройки', icon: <Settings size={18} /> },
  ];

  return (
    <>
      <input
        ref={quickExcelRef}
        type="file"
        accept=".xlsx,.xls"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportExcelFile(f);
          e.target.value = '';
        }}
      />

      {resolvedPlatform === 'ios' ? (
        <div className="ios-shell">
          <header className="ios-navbar">
            <div className="ios-navbar-top">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="pill pill-accent">{activeYear}</span>
                {!isOnline && (
                  <span className="pill pill-warn">
                    <WifiOff size={12} /> Оффлайн
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {syncConfig.provider !== 'none' && isOnline && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={handleSyncNow}
                    disabled={isSyncing}
                    aria-label="Синхронизировать"
                  >
                    <RefreshCw size={15} />
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setExpenseModalWeek(undefined);
                    setExpenseModalOpen(true);
                  }}
                >
                  <Plus size={14} /> Трата
                </button>
              </div>
            </div>
            <h1 className="ios-large-title">{TAB_TITLES[activeTab]}</h1>
          </header>

          <main className="ios-content">{renderView()}</main>

          <nav className="ios-tabbar" aria-label="Основная навигация">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`ios-tab-btn ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>
      ) : (
        <div className="win-shell">
          <aside className="win-nav" aria-label="Боковая панель">
            <div className="win-brand">
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: 'linear-gradient(135deg, #0F766E, #0284C7)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontWeight: 800,
                }}
              >
                ₽
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14.5 }}>Копилка 50/30/20</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Бюджет {activeYear}
                </div>
              </div>
            </div>

            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`win-nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}

            <div style={{ marginTop: 'auto', padding: '12px 8px 4px' }}>
              <div
                style={{
                  fontSize: 11.5,
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 99,
                    background: isOnline ? 'var(--status-success-fg)' : 'var(--status-warn-fg)',
                  }}
                />
                {isOnline ? 'Оффлайн-база готова · В сети' : 'Автономный режим (оффлайн)'}
              </div>
            </div>
          </aside>

          <div className="win-main">
            <header className="win-commandbar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>
                  {TAB_TITLES[activeTab]}
                </h1>
                <select
                  aria-label="Активный год"
                  className="input"
                  style={{ width: 'auto', padding: '4px 10px', fontSize: 13 }}
                  value={activeYear}
                  onChange={(e) => {
                    const y = Number(e.target.value);
                    updateDoc((prev) => ({
                      ...prev,
                      activeYear: ts(y, deviceId, Date.now()),
                    }));
                  }}
                >
                  {availableYears.map((y) => (
                    <option key={y} value={y}>
                      {y} г.
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {syncConfig.provider !== 'none' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleSyncNow}
                    disabled={!isOnline || isSyncing}
                  >
                    <RefreshCw size={14} />
                    {isSyncing ? 'Синк...' : 'Синхронизация'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleExportExcel}
                >
                  <FileSpreadsheet size={14} /> Экспорт .xlsx
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActualModalOpen(true)}
                >
                  <Wallet size={14} /> Остаток копилки
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setExpenseModalWeek(undefined);
                    setExpenseModalOpen(true);
                  }}
                >
                  <Plus size={14} /> Записать трату
                </button>
              </div>
            </header>

            <main className="win-content">{renderView()}</main>
          </div>
        </div>
      )}

      <AddExpenseModal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        defaultMonthIndex={selectedMonthIndex}
        defaultWeekIndex={expenseModalWeek}
        onAdd={handleAddExpense}
      />

      <ActualBalanceModal
        open={actualModalOpen}
        onClose={() => setActualModalOpen(false)}
        months={summary.months}
        defaultMonthIndex={selectedMonthIndex}
        onSave={(monthIndex, val) => handleUpdateMonth(monthIndex, { actualBalance: val })}
      />

      <PairingQrModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        pairingUrl={pairingUrl}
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
