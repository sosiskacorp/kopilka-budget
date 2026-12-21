import React, { useState } from 'react';
import { PieChart } from 'lucide-react';
import type { CategoryBreakdownItem } from '../core/budgetEngine';
import { MONTH_NAMES_RU } from '../core/calendar';
import { formatRub } from '../core/numbers';

interface CategoryBreakdownCardProps {
  monthIndex: number;
  items: CategoryBreakdownItem[];
}

export const CategoryBreakdownCard: React.FC<CategoryBreakdownCardProps> = ({
  monthIndex,
  items,
}) => {
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) return null;

  const totalSpent = items.reduce((s, item) => s + item.total, 0);
  const visible = expanded ? items : items.slice(0, 6);

  return (
    <div className="card stack-sm" style={{ gap: 12 }}>
      <div className="row-between">
        <div className="row">
          <PieChart size={18} color="var(--accent)" />
          <span style={{ fontWeight: 700, fontSize: 15 }}>
            Куда ушли деньги · {MONTH_NAMES_RU[monthIndex]}
          </span>
        </div>
        <span className="pill pill-neutral num">{formatRub(totalSpent)}</span>
      </div>

      <div className="stack-sm" style={{ gap: 9 }}>
        {visible.map((item) => (
          <div key={item.key} className="stack-sm" style={{ gap: 4 }}>
            <div className="row-between" style={{ fontSize: 13 }}>
              <div className="row" style={{ gap: 6, minWidth: 0 }}>
                <span>
                  {item.emoji} <strong>{item.label}</strong>
                </span>
                <span className="muted" style={{ fontSize: 11.5 }}>
                  {item.count} оп. · {item.category === 'needs' ? 'Нужды' : 'Желания'}
                </span>
              </div>
              <div className="num" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                {formatRub(item.total)}{' '}
                <span className="muted" style={{ fontWeight: 500, fontSize: 11.5 }}>
                  ({Math.round(item.sharePct)}%)
                </span>
              </div>
            </div>
            <div className="progress-track">
              <div
                className={`progress-fill ${item.category === 'wants' ? 'warn' : ''}`}
                style={{ width: `${Math.max(2, item.sharePct)}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {items.length > 6 && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ alignSelf: 'flex-start' }}
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? 'Свернуть' : `Показать все (${items.length})`}
        </button>
      )}
    </div>
  );
};
