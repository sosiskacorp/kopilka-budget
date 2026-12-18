import React, { useRef, useState } from 'react';
import {
  Cloud,
  Download,
  FileSpreadsheet,
  Laptop,
  Lock,
  Plus,
  QrCode,
  RefreshCw,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { formatRub } from '../core/budgetEngine';
import type { YearlySummary } from '../core/budgetEngine';
import type {
  CushionGoal,
  PlatformChoice,
  SyncConfig,
  ThemeChoice,
  UiPreferences,
} from '../core/types';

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
  onSaveCushion: (goal: Partial<CushionGoal> & { id?: string; title: string; target: number }) => void;
  onDeleteCushion: (id: string) => void;
  onSaveSyncConfig: (config: SyncConfig) => void;
  onSyncNow: () => Promise<void>;
  onOpenPairingQr: () => void;
  onExportExcel: () => void;
  onImportExcelFile: (file: File) => void;
  onExportJsonBackup: (encrypted: boolean) => void;
  onImportJsonBackup: (file: File) => void;
  onLoadDemo: () => void;
  onResetAll: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  summary,
  availableYears,
  prefs,
  syncConfig,
  isOnline,
  isSyncing,
  syncError,
  onChangePrefs,
  onSelectYear,
  onAddNextYear,
  onUpdateStartingBalance,
  onSetShares,
  onSaveCushion,
  onDeleteCushion,
  onSaveSyncConfig,
  onSyncNow,
  onOpenPairingQr,
  onExportExcel,
  onImportExcelFile,
  onExportJsonBackup,
  onImportJsonBackup,
  onLoadDemo,
  onResetAll,
}) => {
  const excelInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const [newCushionTitle, setNewCushionTitle] = useState('');
  const [newCushionTarget, setNewCushionTarget] = useState('');

  const [draftSync, setDraftSync] = useState<SyncConfig>(syncConfig);

  const needsPct = Math.round(summary.needsShare * 100);
  const wantsPct = Math.round(summary.wantsShare * 100);
  const savingsPct = Math.round(summary.savingsShare * 100);

  const handleAddCushion = (e: React.FormEvent) => {
    e.preventDefault();
    const t = Number(newCushionTarget);
    if (!newCushionTitle.trim() || !Number.isFinite(t) || t <= 0) return;
    onSaveCushion({
      title: newCushionTitle.trim(),
      subtitle: 'Пользовательская цель',
      target: Math.round(t),
    });
    setNewCushionTitle('');
    setNewCushionTarget('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Appearance & Native Platform Switcher */}
      <div className="grid-2">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Интерфейс платформы</div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Авто-режим включает <strong>Apple HIG</strong> на iPhone/iPad и{' '}
            <strong>Microsoft Fluent 2</strong> на Windows ПК. Можно переключить вручную:
          </div>
          <div className="segmented" style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr' }}>
            {(['auto', 'ios', 'windows'] as PlatformChoice[]).map((p) => (
              <button
                key={p}
                type="button"
                className={prefs.platform === p ? 'active' : ''}
                onClick={() => onChangePrefs({ platform: p })}
              >
                {p === 'auto' ? 'Авто' : p === 'ios' ? 'Apple HIG' : 'Fluent 2'}
              </button>
            ))}
          </div>

          <div style={{ fontWeight: 600, fontSize: 13, marginTop: 4 }}>Тема оформления</div>
          <div className="segmented" style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr' }}>
            {(['system', 'light', 'dark'] as ThemeChoice[]).map((t) => (
              <button
                key={t}
                type="button"
                className={prefs.theme === t ? 'active' : ''}
                onClick={() => onChangePrefs({ theme: t })}
              >
                {t === 'system' ? 'Системная' : t === 'light' ? 'Светлая' : 'Тёмная'}
              </button>
            ))}
          </div>
        </div>

        {/* Budget Base Parameters */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Базовые параметры бюджета</div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <select
                aria-label="Выбор года"
                className="input"
                style={{ width: 'auto', padding: '4px 10px', fontSize: 13 }}
                value={summary.year}
                onChange={(e) => onSelectYear(Number(e.target.value))}
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onAddNextYear}>
                <Plus size={14} /> Год
              </button>
            </div>
          </div>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Стартовый остаток Инвесткопилки (до начала {summary.year}), ₽
            </span>
            <input
              className="input num"
              type="number"
              step="0.01"
              value={summary.startingBalance}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n) && n >= 0) onUpdateStartingBalance(n);
              }}
            />
          </label>

          <div className="grid-3" style={{ gap: 8 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Нужды, %</span>
              <input
                className="input num"
                type="number"
                min="0"
                max="100"
                value={needsPct}
                onChange={(e) => {
                  const n = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                  const w = Math.min(wantsPct, 100 - n);
                  onSetShares(n / 100, w / 100);
                }}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Желания, %</span>
              <input
                className="input num"
                type="number"
                min="0"
                max="100"
                value={wantsPct}
                onChange={(e) => {
                  const w = Math.min(100 - needsPct, Math.max(0, Number(e.target.value) || 0));
                  onSetShares(needsPct / 100, w / 100);
                }}
              />
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Копилка (авто)</span>
              <div
                className="input num"
                style={{
                  background: 'var(--status-success-bg)',
                  color: 'var(--status-success-fg)',
                  fontWeight: 700,
                }}
              >
                {savingsPct}%
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cushions Editor */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>Уровни подушки безопасности</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {summary.cushions.map((c) => (
            <div
              key={c.goal.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                padding: '8px 10px',
                borderRadius: 'var(--radius-control)',
                background: 'var(--bg-subtle)',
              }}
            >
              <div style={{ flex: 1, minWidth: 160 }}>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>{c.goal.title}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{c.goal.subtitle}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  className="input num"
                  style={{ width: 130 }}
                  type="number"
                  aria-label={`Цель ${c.goal.title}`}
                  value={c.goal.target}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n) && n >= 0) {
                      onSaveCushion({ ...c.goal, target: n });
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  aria-label={`Удалить ${c.goal.title}`}
                  onClick={() => onDeleteCushion(c.goal.id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddCushion} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: 2, minWidth: 160 }}
            type="text"
            placeholder="Новый уровень (например, Отпуск)"
            value={newCushionTitle}
            onChange={(e) => setNewCushionTitle(e.target.value)}
          />
          <input
            className="input num"
            style={{ flex: 1, minWidth: 120 }}
            type="number"
            placeholder="Сумма, ₽"
            value={newCushionTarget}
            onChange={(e) => setNewCushionTarget(e.target.value)}
          />
          <button type="submit" className="btn btn-secondary">
            <Plus size={15} /> Добавить цель
          </button>
        </form>
      </div>

      {/* E2E Sync Center */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Lock size={17} color="var(--accent)" />
            <span style={{ fontWeight: 700, fontSize: 15 }}>
              E2E-синхронизация (iPhone ↔ Windows)
            </span>
          </div>
          <span className={`pill ${isOnline ? 'pill-success' : 'pill-warn'}`}>
            {isOnline ? 'В сети' : 'Оффлайн (данные сохраняются локально)'}
          </span>
        </div>

        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
          Перед отправкой данные шифруются локально (AES-256-GCM + PBKDF2). Сервер видит только
          шифротекст, а оффлайн-правки на телефоне и ПК объединяются без потери данных (LWW-слияние).
        </div>

        <div className="segmented" style={{ width: 'fit-content' }}>
          <button
            type="button"
            className={draftSync.provider === 'none' ? 'active' : ''}
            onClick={() => setDraftSync({ ...draftSync, provider: 'none' })}
          >
            Только оффлайн
          </button>
          <button
            type="button"
            className={draftSync.provider === 'gist' ? 'active' : ''}
            onClick={() => setDraftSync({ ...draftSync, provider: 'gist' })}
          >
            GitHub Gist (рекомендуется)
          </button>
          <button
            type="button"
            className={draftSync.provider === 'webdav' ? 'active' : ''}
            onClick={() => setDraftSync({ ...draftSync, provider: 'webdav' })}
          >
            WebDAV
          </button>
        </div>

        {draftSync.provider === 'gist' && (
          <div className="grid-2" style={{ gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                GitHub Token (право gist)
              </span>
              <input
                className="input"
                type="password"
                placeholder="ghp_... или github_pat_..."
                value={draftSync.gistToken ?? ''}
                onChange={(e) => setDraftSync({ ...draftSync, gistToken: e.target.value })}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Gist ID (оставь пустым — создастся сам)
              </span>
              <input
                className="input"
                type="text"
                placeholder="Автоматически при 1-й синхронизации"
                value={draftSync.gistId ?? ''}
                onChange={(e) => setDraftSync({ ...draftSync, gistId: e.target.value })}
              />
            </label>
          </div>
        )}

        {draftSync.provider === 'webdav' && (
          <div className="grid-3" style={{ gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>WebDAV URL файла</span>
              <input
                className="input"
                type="url"
                placeholder="https://webdav.yandex.ru/kopilka.enc.json"
                value={draftSync.webdavUrl ?? ''}
                onChange={(e) => setDraftSync({ ...draftSync, webdavUrl: e.target.value })}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Логин</span>
              <input
                className="input"
                type="text"
                value={draftSync.webdavUser ?? ''}
                onChange={(e) => setDraftSync({ ...draftSync, webdavUser: e.target.value })}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Пароль приложения</span>
              <input
                className="input"
                type="password"
                value={draftSync.webdavPassword ?? ''}
                onChange={(e) => setDraftSync({ ...draftSync, webdavPassword: e.target.value })}
              />
            </label>
          </div>
        )}

        {draftSync.provider !== 'none' && (
          <div className="grid-2" style={{ gap: 10, alignItems: 'end' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Пароль E2E-шифрования (минимум 4 символа)
              </span>
              <input
                className="input"
                type="password"
                placeholder="Твой секретный ключ"
                value={draftSync.passphrase ?? ''}
                onChange={(e) => setDraftSync({ ...draftSync, passphrase: e.target.value })}
              />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 8 }}>
              <input
                type="checkbox"
                checked={draftSync.autoSyncOnChange ?? true}
                onChange={(e) =>
                  setDraftSync({ ...draftSync, autoSyncOnChange: e.target.checked })
                }
              />
              <span style={{ fontSize: 13 }}>Автосинхронизация при изменениях</span>
            </label>
          </div>
        )}

        {syncError && (
          <div className="pill pill-danger" style={{ borderRadius: 'var(--radius-control)', padding: '8px 12px' }}>
            {syncError}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onSaveSyncConfig(draftSync)}
          >
            Сохранить настройки синка
          </button>

          {syncConfig.provider !== 'none' && (
            <>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!isOnline || isSyncing}
                onClick={onSyncNow}
              >
                <RefreshCw size={15} />
                {isSyncing ? 'Синхронизация...' : 'Синхронизировать сейчас'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={onOpenPairingQr}>
                <QrCode size={15} /> QR-код для iPhone
              </button>
            </>
          )}

          {syncConfig.lastSyncedAt && (
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Последний синк: {new Date(syncConfig.lastSyncedAt).toLocaleString('ru-RU')}
            </span>
          )}
        </div>
      </div>

      {/* Excel & JSON Backup */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>Excel (.xlsx) и резервные копии</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={onExportExcel}>
            <FileSpreadsheet size={15} /> Экспорт в Excel (.xlsx)
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => excelInputRef.current?.click()}
          >
            <Upload size={15} /> Импорт из Excel (.xlsx)
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => onExportJsonBackup(false)}>
            <Download size={15} /> Экспорт JSON-бэкапа
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => jsonInputRef.current?.click()}
          >
            <Cloud size={15} /> Слить JSON-бэкап
          </button>
          <button type="button" className="btn btn-ghost" onClick={onLoadDemo}>
            Загрузить демо-данные
          </button>
          <button type="button" className="btn btn-danger" onClick={onResetAll}>
            Сбросить данные
          </button>
        </div>

        <input
          ref={excelInputRef}
          type="file"
          accept=".xlsx,.xls"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImportExcelFile(file);
            e.target.value = '';
          }}
        />
        <input
          ref={jsonInputRef}
          type="file"
          accept=".json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImportJsonBackup(file);
            e.target.value = '';
          }}
        />
      </div>

      {/* Install Guide for iPhone & Windows */}
      <div className="grid-2">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14 }}>
            <Smartphone size={16} color="var(--accent)" /> Установка на iPhone (без Mac)
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            1. Открой сайт в <strong>Safari</strong>.<br />
            2. Нажми «Поделиться» → <strong>«На экран „Домой“»</strong>.<br />
            3. Запускай с иконки — работает на весь экран, оффлайн и в стиле Apple HIG.
          </div>
        </div>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14 }}>
            <Laptop size={16} color="var(--accent)" /> Установка на Windows ПК
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            1. Открой сайт в <strong>Microsoft Edge</strong> или Chrome.<br />
            2. Нажми иконку установки в адресной строке → <strong>«Установить приложение»</strong>.<br />
            3. Откроется отдельное окно в стиле Fluent 2 с оффлайн-базой. Текущий баланс:{' '}
            <span className="num">{formatRub(summary.currentBalance, 2)}</span>.
          </div>
        </div>
      </div>
    </div>
  );
};
