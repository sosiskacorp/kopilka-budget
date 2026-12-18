import React, { useEffect, useState } from 'react';
import type { CardSummary } from '../../core/budgetEngine';
import { formatRub, parseOptionalNumber } from '../../core/numbers';
import { AdaptiveModal } from './AdaptiveModal';

interface CardBalanceModalProps {
  open: boolean;
  onClose: () => void;
  cardSummary: CardSummary;
  onSave: (balance: number) => void;
}

export const CardBalanceModal: React.FC<CardBalanceModalProps> = ({
  open,
  onClose,
  cardSummary,
  onSave,
}) => {
  const [value, setValue] = useState('');

  useEffect(() => {
    if (!open) return;
    const current = cardSummary.estimatedBalance ?? cardSummary.anchor?.balance ?? null;
    setValue(current !== null ? String(current) : '');
  }, [open, cardSummary.estimatedBalance, cardSummary.anchor]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseOptionalNumber(value);
    if (parsed === null) return;
    onSave(parsed);
    onClose();
  };

  return (
    <AdaptiveModal open={open} onClose={onClose} title="Фактический баланс карты">
      <form onSubmit={handleSubmit} className="stack" style={{ gap: 14 }}>
        <p className="muted" style={{ margin: 0 }}>
          Укажи реальный остаток на основной карте из приложения банка. Все новые траты и доходы
          после этого момента будут автоматически корректировать баланс карты — старые записи не
          задвоятся.
        </p>

        {cardSummary.anchor && (
          <div
            className="stack-sm"
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-control)',
              background: 'var(--bg-subtle)',
              fontSize: 12.5,
              gap: 4,
            }}
          >
            <div className="row-between">
              <span className="muted">Предыдущая сверка ({cardSummary.anchor.date}):</span>
              <strong className="num">{formatRub(cardSummary.anchor.balance, 2)}</strong>
            </div>
            <div className="row-between">
              <span className="muted">Движение после сверки:</span>
              <span className="num">
                +{formatRub(cardSummary.incomesSinceAnchor)} / −
                {formatRub(cardSummary.expensesSinceAnchor)}
                {cardSummary.savingsNetSinceAnchor !== 0 &&
                  ` / копилка ${cardSummary.savingsNetSinceAnchor > 0 ? '−' : '+'}${formatRub(Math.abs(cardSummary.savingsNetSinceAnchor))}`}
              </span>
            </div>
          </div>
        )}

        <label className="field">
          <span className="field-label">Сейчас на карте, ₽</span>
          <input
            className="input num"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            placeholder="Например, 18500"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoFocus
            required
          />
        </label>

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Отмена
          </button>
          <button type="submit" className="btn btn-primary">
            Сохранить баланс карты
          </button>
        </div>
      </form>
    </AdaptiveModal>
  );
};
