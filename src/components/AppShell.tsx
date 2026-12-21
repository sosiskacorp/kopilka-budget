import React from 'react';
import {
  ArrowDownLeft,
  CalendarRange,
  Check,
  CreditCard,
  Eye,
  EyeOff,
  FileSpreadsheet,
  LayoutDashboard,
  Lock,
  Plus,
  RefreshCw,
  Settings,
  TableProperties,
  Wallet,
  WifiOff,
} from 'lucide-react';

export type TabId = 'overview' | 'weekly' | 'plan' | 'settings';

const TAB_TITLES: Record<TabId, string> = {
  overview: 'Обзор',
  weekly: 'Недели',
  plan: 'План на год',
  settings: 'Настройки',
};

const NAV_ITEMS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Обзор', icon: <LayoutDashboard size={18} /> },
  { id: 'weekly', label: 'Недели', icon: <CalendarRange size={18} /> },
  { id: 'plan', label: 'План', icon: <TableProperties size={18} /> },
  { id: 'settings', label: 'Настройки', icon: <Settings size={18} /> },
];

interface SyncStatusProps {
  canSync: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  hasPendingChanges: boolean;
  syncError: string | null;
  lastSyncedAt?: number;
  onSyncNow: () => void;
}

const SyncStatusPill: React.FC<SyncStatusProps> = ({
  canSync,
  isOnline,
  isSyncing,
  hasPendingChanges,
  syncError,
  lastSyncedAt,
  onSyncNow,
}) => {
  if (!canSync) return null;

  let pillClass = 'pill-success';
  let label = lastSyncedAt
    ? `Синк ${new Date(lastSyncedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`
    : 'Автосинк';
  let icon: React.ReactNode = <Check size={12} />;

  if (!isOnline) {
    pillClass = 'pill-warn';
    label = hasPendingChanges ? 'Ждёт сеть' : 'Оффлайн';
    icon = <WifiOff size={12} />;
  } else if (isSyncing) {
    pillClass = 'pill-accent';
    label = 'Синк...';
    icon = <RefreshCw size={12} />;
  } else if (syncError) {
    pillClass = 'pill-danger';
    label = 'Повторить синк';
    icon = <RefreshCw size={12} />;
  } else if (hasPendingChanges) {
    pillClass = 'pill-accent';
    label = 'Сохранение...';
    icon = <RefreshCw size={12} />;
  }

  return (
    <button
      type="button"
      className={`pill ${pillClass}`}
      style={{ border: 0 }}
      onClick={onSyncNow}
      disabled={!isOnline || isSyncing}
      title={syncError ?? 'Нажмите для внеочередной синхронизации'}
      aria-label={label}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
};

interface AppShellProps {
  platform: 'ios' | 'windows';
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  activeYear: number;
  availableYears: number[];
  onSelectYear: (year: number) => void;
  isOnline: boolean;
  canSync: boolean;
  isSyncing: boolean;
  hasPendingChanges: boolean;
  syncError: string | null;
  lastSyncedAt?: number;
  onSyncNow: () => void;
  onExportExcel: () => void;
  onOpenCardBalance: () => void;
  onOpenActualBalance: () => void;
  onOpenAddTransaction: (mode: 'expense' | 'income') => void;
  privacyMode: boolean;
  onTogglePrivacy: () => void;
  biometricEnabled: boolean;
  onLockNow: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = (props) => {
  const syncPill = (
    <SyncStatusPill
      canSync={props.canSync}
      isOnline={props.isOnline}
      isSyncing={props.isSyncing}
      hasPendingChanges={props.hasPendingChanges}
      syncError={props.syncError}
      lastSyncedAt={props.lastSyncedAt}
      onSyncNow={props.onSyncNow}
    />
  );

  if (props.platform === 'ios') {
    return (
      <div className="ios-shell">
        <header className="ios-navbar">
          <div className="ios-navbar-top">
            <div className="row" style={{ gap: 6 }}>
              <span className="pill pill-accent">{props.activeYear}</span>
              {!props.isOnline && !props.canSync && (
                <span className="pill pill-warn">
                  <WifiOff size={12} /> Оффлайн
                </span>
              )}
              {syncPill}
            </div>
            <div className="row" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label={props.privacyMode ? 'Показать суммы' : 'Скрыть суммы'}
                onClick={props.onTogglePrivacy}
              >
                {props.privacyMode ? <Eye size={14} /> : <EyeOff size={14} />}
              </button>
              {props.biometricEnabled && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  aria-label="Заблокировать"
                  onClick={props.onLockNow}
                >
                  <Lock size={14} />
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => props.onOpenAddTransaction('income')}
              >
                <ArrowDownLeft size={14} /> Доход
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => props.onOpenAddTransaction('expense')}
              >
                <Plus size={14} /> Трата
              </button>
            </div>
          </div>
          <h1 className="ios-large-title">{TAB_TITLES[props.activeTab]}</h1>
        </header>

        <main className="ios-content">{props.children}</main>

        <nav className="ios-tabbar" aria-label="Основная навигация">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`ios-tab-btn ${props.activeTab === item.id ? 'active' : ''}`}
              onClick={() => props.onSelectTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </div>
    );
  }

  return (
    <div className="win-shell">
      <div className="win-wco-bar" aria-hidden="true">
        Копилка 50/30/20 · Бюджет {props.activeYear}
      </div>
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
              Бюджет {props.activeYear}
            </div>
          </div>
        </div>

        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`win-nav-item ${props.activeTab === item.id ? 'active' : ''}`}
            onClick={() => props.onSelectTab(item.id)}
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
                background: props.isOnline ? 'var(--status-success-fg)' : 'var(--status-warn-fg)',
              }}
            />
            {props.isOnline ? 'Оффлайн-база готова · В сети' : 'Автономный режим (оффлайн)'}
          </div>
        </div>
      </aside>

      <div className="win-main">
        <header className="win-commandbar">
          <div className="row" style={{ gap: 10 }}>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>
              {TAB_TITLES[props.activeTab]}
            </h1>
            <select
              aria-label="Активный год"
              className="input"
              style={{ width: 'auto', padding: '4px 10px', fontSize: 13 }}
              value={props.activeYear}
              onChange={(e) => props.onSelectYear(Number(e.target.value))}
            >
              {props.availableYears.map((y) => (
                <option key={y} value={y}>
                  {y} г.
                </option>
              ))}
            </select>
            {syncPill}
          </div>

          <div className="row">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-label={props.privacyMode ? 'Показать суммы' : 'Скрыть суммы'}
              title="Скрыть или показать суммы (Alt+H)"
              onClick={props.onTogglePrivacy}
            >
              {props.privacyMode ? <Eye size={14} /> : <EyeOff size={14} />}
            </button>
            {props.biometricEnabled && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label="Заблокировать"
                title="Заблокировать Копилку"
                onClick={props.onLockNow}
              >
                <Lock size={14} />
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={props.onExportExcel}>
              <FileSpreadsheet size={14} /> Экспорт .xlsx
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={props.onOpenCardBalance}
            >
              <CreditCard size={14} /> Карта
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={props.onOpenActualBalance}
            >
              <Wallet size={14} /> Копилка
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => props.onOpenAddTransaction('income')}
            >
              <ArrowDownLeft size={14} /> Доход
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => props.onOpenAddTransaction('expense')}
            >
              <Plus size={14} /> Трата
            </button>
          </div>
        </header>

        <main className="win-content">{props.children}</main>
      </div>
    </div>
  );
};
