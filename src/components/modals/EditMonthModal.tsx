import React, { useEffect, useState } from 'react';
import type { ComputedMonth } from '../../core/budgetEngine';
import type { MonthPatch } from '../../core/documentActions';
import { formatRub, parseOptionalNumber, parsePositiveNumber } from '../../core/numbers';
import { AdaptiveModal } from './AdaptiveModal';

interface EditMonthModalProps {
  open: boolean;
  onClose: () => void;
  month: ComputedMonth | null;
  onSave: (monthIndex: number, patch: MonthPatch) => void;
}

export const EditMonthModal: React.FC<EditMonthModalProps> = ({
  open,
  onClose,
  month,
  onSave,
}) => {
  const [advance, setAdvance] = useState('0');
  const [salary, setSalary] = useState('0');
  const [extra, setExtra] = useState('0');
  const [actual, setActual] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open && month) {
      setAdvance(String(month.advance));
      setSalary(String(month.salary));
      setExtra(String(month.extra));
      setActual(month.actualBalance !== null ? String(month.actualBalance) : '');
      setNote(month.note);
    }
  }, [open, month]);

  if (!month) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(month.monthIndex, {
      advance: parsePositiveNumber(advance),
      salary: parsePositiveNumber(salary),
      extra: parsePositiveNumber(extra),
      actualBalance: parseOptionalNumber(actual),
      note: note.trim(),
    });
    onClose();
  };

  return (
    <AdaptiveModal open={open} onClose={onClose} title={month.label}>
      <form onSubmit={handleSubmit} className="stack-sm" style={{ gap: 12 }}>
        <div className="muted" style={{ fontSize: 12 }}>
          Выплаты на бюджет этого месяца (заработаны за <strong>{month.earnedMonthLabel}</strong>):
        </div>
        <div className="grid-2" style={{ gap: 10 }}>
          <label className="field">
            <span className="field-label">
              Аванс за {month.earnedMonthShort} (приход {month.advancePaydayLabel}), ₽
            </span>
            <input
              className="input num"
              type="number"
              inputMode="decimal"
              value={advance}
              onChange={(e) => setAdvance(e.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">
              Зарплата за {month.earnedMonthShort} (приход {month.salaryPaydayLabel}), ₽
            </span>
            <input
              className="input num"
              type="number"
              inputMode="decimal"
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
            />
          </label>
        </div>

        <div className="grid-2" style={{ gap: 10 }}>
          <label className="field">
            <span className="field-label">Доп. доход / премия, ₽</span>
            <input
              className="input num"
              type="number"
              inputMode="decimal"
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">Факт копилки, ₽</span>
            <input
              className="input num"
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder="Ожидает ввод"
              value={actual}
              onChange={(e) => setActual(e.target.value)}
            />
          </label>
        </div>

        <label className="field">
          <span className="field-label">Заметка / крупные траты</span>
          <input
            className="input"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Например, отпуск или подарок"
          />
        </label>

        <div
          className="row-between"
          style={{
            padding: '10px 12px',
            borderRadius: 'var(--radius-control)',
            background: 'var(--bg-subtle)',
            fontSize: 13,
          }}
        >
          <span className="muted">Прогноз на конец месяца:</span>
          <strong className="num">{formatRub(month.forecastBalance, 2)}</strong>
        </div>

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Отмена
          </button>
          <button type="submit" className="btn btn-primary">
            Сохранить
          </button>
        </div>
      </form>
    </AdaptiveModal>
  );
};
