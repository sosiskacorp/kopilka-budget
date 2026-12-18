import React from 'react';
import { MONTH_NAMES_RU } from '../core/budgetEngine';
import type { MonthStatus } from '../core/budgetEngine';

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  fullWidth?: boolean;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  fullWidth = false,
}: SegmentedControlProps<T>) {
  return (
    <div
      className="segmented"
      aria-label={ariaLabel}
      style={
        fullWidth
          ? { width: '100%', display: 'grid', gridTemplateColumns: `repeat(${options.length}, 1fr)` }
          : undefined
      }
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={value === opt.value ? 'active' : ''}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

interface MonthSelectProps {
  value: number;
  onChange: (monthIndex: number) => void;
  ariaLabel: string;
  compact?: boolean;
}

export const MonthSelect: React.FC<MonthSelectProps> = ({
  value,
  onChange,
  ariaLabel,
  compact = false,
}) => (
  <select
    aria-label={ariaLabel}
    className="input"
    style={compact ? { width: 'auto', padding: '4px 10px', fontSize: 13 } : { width: 'auto' }}
    value={value}
    onChange={(e) => onChange(Number(e.target.value))}
  >
    {MONTH_NAMES_RU.map((name, idx) => (
      <option key={name} value={idx}>
        {name}
      </option>
    ))}
  </select>
);

export const MonthStatusPill: React.FC<{ status: MonthStatus }> = ({ status }) => {
  if (status === 'pending') return <span className="pill pill-neutral">⏳ Ожидает ввод</span>;
  if (status === 'on_track') return <span className="pill pill-success">🔥 В графике</span>;
  return <span className="pill pill-warn">⚠️ Ниже плана</span>;
};
