import React from 'react';
import { Plus } from 'lucide-react';
import type { YearlySummary } from '../../core/budgetEngine';
import { parsePositiveNumber } from '../../core/numbers';

interface BudgetParamsSectionProps {
  summary: YearlySummary;
  availableYears: number[];
  onSelectYear: (year: number) => void;
  onAddNextYear: () => void;
  onUpdateStartingBalance: (val: number) => void;
  onSetShares: (needsShare: number, wantsShare: number) => void;
  onSetYieldApr: (apr: number) => void;
}

export const BudgetParamsSection: React.FC<BudgetParamsSectionProps> = ({
  summary,
  availableYears,
  onSelectYear,
  onAddNextYear,
  onUpdateStartingBalance,
  onSetShares,
  onSetYieldApr,
}) => {
  const needsPct = Math.round(summary.needsShare * 100);
  const wantsPct = Math.round(summary.wantsShare * 100);
  const savingsPct = Math.round(summary.savingsShare * 100);

  return (
    <div className="card stack-sm" style={{ gap: 12 }}>
      <div className="row-between">
        <div style={{ fontWeight: 700, fontSize: 15 }}>Базовые параметры бюджета</div>
        <div className="row" style={{ gap: 6 }}>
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

      <label className="field">
        <span className="field-label">
          Стартовый остаток Инвесткопилки (до начала {summary.year}), ₽
        </span>
        <input
          className="input num"
          type="number"
          step="0.01"
          value={summary.startingBalance}
          onChange={(e) => onUpdateStartingBalance(parsePositiveNumber(e.target.value))}
        />
      </label>

      <div className="grid-3" style={{ gap: 8 }}>
        <label className="field">
          <span className="field-label">Нужды, %</span>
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
        <label className="field">
          <span className="field-label">Желания, %</span>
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
        <div className="field">
          <span className="field-label">Копилка (авто)</span>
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

      <label className="field">
        <span className="field-label">
          Доходность Инвесткопилки (% годовых, для прогноза с капитализацией)
        </span>
        <input
          className="input num"
          type="number"
          min="0"
          max="50"
          step="0.5"
          value={summary.kopilkaYieldApr}
          onChange={(e) => onSetYieldApr(parsePositiveNumber(e.target.value))}
        />
      </label>
    </div>
  );
};
