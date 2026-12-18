import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { YearlySummary } from '../../core/budgetEngine';
import { parsePositiveNumber } from '../../core/numbers';
import type { CushionGoal } from '../../core/types';

interface CushionsSectionProps {
  summary: YearlySummary;
  onSaveCushion: (goal: Partial<CushionGoal> & { id?: string; title: string; target: number }) => void;
  onDeleteCushion: (id: string) => void;
}

export const CushionsSection: React.FC<CushionsSectionProps> = ({
  summary,
  onSaveCushion,
  onDeleteCushion,
}) => {
  const [newCushionTitle, setNewCushionTitle] = useState('');
  const [newCushionTarget, setNewCushionTarget] = useState('');

  const handleAddCushion = (e: React.FormEvent) => {
    e.preventDefault();
    const t = parsePositiveNumber(newCushionTarget, 0);
    if (!newCushionTitle.trim() || t <= 0) return;
    onSaveCushion({
      title: newCushionTitle.trim(),
      subtitle: 'Пользовательская цель',
      target: Math.round(t),
    });
    setNewCushionTitle('');
    setNewCushionTarget('');
  };

  return (
    <div className="card stack-sm" style={{ gap: 12 }}>
      <div style={{ fontWeight: 700, fontSize: 15 }}>Уровни подушки безопасности</div>
      <div className="stack-sm" style={{ gap: 8 }}>
        {summary.cushions.map((c) => (
          <div
            key={c.goal.id}
            className="row-between"
            style={{
              padding: '8px 10px',
              borderRadius: 'var(--radius-control)',
              background: 'var(--bg-subtle)',
            }}
          >
            <div style={{ flex: 1, minWidth: 160 }}>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>{c.goal.title}</div>
              <div className="muted" style={{ fontSize: 12 }}>
                {c.goal.subtitle}
              </div>
            </div>
            <div className="row">
              <input
                className="input num"
                style={{ width: 130 }}
                type="number"
                aria-label={`Цель ${c.goal.title}`}
                value={c.goal.target}
                onChange={(e) =>
                  onSaveCushion({
                    ...c.goal,
                    target: parsePositiveNumber(e.target.value),
                  })
                }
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

      <form onSubmit={handleAddCushion} className="row">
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
  );
};
