import React, { useState } from 'react';
import { CalendarCheck2, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import type { RecurringBillsSummary } from '../core/budgetEngine';
import { MONTH_NAMES_RU } from '../core/calendar';
import { EXPENSE_CATEGORIES, getExpenseCategoryMeta } from '../core/categories';
import type { SaveRecurringBillPayload } from '../core/documentActions';
import { formatRub, parseOptionalNumber } from '../core/numbers';
import type { ExpenseCategory, ExpenseSubcategory, RecurringBill } from '../core/types';
import { SegmentedControl } from './ui';
import { AdaptiveModal } from './modals/AdaptiveModal';

interface RecurringBillsCardProps {
  monthIndex: number;
  billsSummary: RecurringBillsSummary;
  onSaveBill: (payload: SaveRecurringBillPayload) => void;
  onDeleteBill: (id: string) => void;
  onMarkPaid: (id: string) => void;
  onUnmarkPaid: (id: string) => void;
}

export const RecurringBillsCard: React.FC<RecurringBillsCardProps> = ({
  monthIndex,
  billsSummary,
  onSaveBill,
  onDeleteBill,
  onMarkPaid,
  onUnmarkPaid,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [dayOfMonth, setDayOfMonth] = useState('5');
  const [category, setCategory] = useState<ExpenseCategory>('needs');
  const [subcategory, setSubcategory] = useState<ExpenseSubcategory>('telecom');

  const openCreate = () => {
    setEditingId(undefined);
    setTitle('');
    setAmount('');
    setDayOfMonth('5');
    setCategory('needs');
    setSubcategory('telecom');
    setModalOpen(true);
  };

  const openEdit = (bill: RecurringBill) => {
    setEditingId(bill.id);
    setTitle(bill.title);
    setAmount(String(bill.amount));
    setDayOfMonth(String(bill.dayOfMonth));
    setCategory(bill.category);
    setSubcategory(bill.subcategory ?? (bill.category === 'needs' ? 'other_needs' : 'other_wants'));
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseOptionalNumber(amount);
    if (!title.trim() || num === null || num <= 0) return;
    onSaveBill({
      id: editingId,
      title: title.trim(),
      amount: num,
      dayOfMonth: Math.max(1, Math.min(31, Number(dayOfMonth) || 1)),
      category,
      subcategory,
    });
    setModalOpen(false);
  };

  return (
    <div className="card stack-sm" style={{ gap: 12 }}>
      <div className="row-between">
        <div className="row">
          <CalendarCheck2 size={18} color="var(--accent)" />
          <span style={{ fontWeight: 700, fontSize: 15 }}>
            Обязательные платежи · {MONTH_NAMES_RU[monthIndex]}
          </span>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {billsSummary.items.length > 0 && (
            <span className={`pill num ${billsSummary.allPaid ? 'pill-success' : 'pill-warn'}`}>
              {billsSummary.allPaid
                ? 'Всё оплачено'
                : `Осталось: ${formatRub(billsSummary.unpaidTotal)}`}
            </span>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={openCreate}>
            <Plus size={14} /> Добавить
          </button>
        </div>
      </div>

      {billsSummary.items.length === 0 ? (
        <div className="muted" style={{ fontSize: 13 }}>
          Добавь регулярные счета (связь, подписки, ЖКХ, налоги), чтобы видеть чистый свободный
          остаток на карте и отмечать оплату в 1 тап.
        </div>
      ) : (
        <div className="stack-sm" style={{ gap: 6 }}>
          {billsSummary.items.map(({ bill, dueDay, isPaid }) => {
            const meta = getExpenseCategoryMeta(bill.subcategory);
            return (
              <div
                key={bill.id}
                className="tx-row"
                style={{
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-control)',
                  background: 'var(--bg-subtle)',
                  opacity: isPaid ? 0.78 : 1,
                }}
              >
                <div className="tx-row-main">
                  <div
                    className="tx-row-title"
                    style={{ textDecoration: isPaid ? 'line-through' : undefined }}
                  >
                    {meta?.emoji ?? '🧾'} {bill.title}
                  </div>
                  <div className="tx-row-meta">
                    <span>до {dueDay}-го</span>
                    <span className="num">· {formatRub(bill.amount)}</span>
                    <span>· {bill.category === 'needs' ? 'Нужды' : 'Желания'}</span>
                  </div>
                </div>
                <div className="tx-row-actions">
                  <button
                    type="button"
                    className={`btn btn-sm ${isPaid ? 'btn-ghost' : 'btn-primary'}`}
                    onClick={() => (isPaid ? onUnmarkPaid(bill.id) : onMarkPaid(bill.id))}
                  >
                    {isPaid ? (
                      <>
                        <CheckCircle2 size={14} /> Оплачено
                      </>
                    ) : (
                      'Оплатить'
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Изменить ${bill.title}`}
                    onClick={() => openEdit(bill)}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Удалить ${bill.title}`}
                    onClick={() => onDeleteBill(bill.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdaptiveModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Редактировать платёж' : 'Новый обязательный платёж'}
      >
        <form onSubmit={handleSubmit} className="stack" style={{ gap: 12 }}>
          <label className="field">
            <span className="field-label">Название</span>
            <input
              className="input"
              type="text"
              placeholder="Связь, интернет, подписка, ЖКХ..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
              required
            />
          </label>

          <div className="grid-2" style={{ gap: 8 }}>
            <label className="field">
              <span className="field-label">Сумма, ₽</span>
              <input
                className="input num"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                placeholder="Например, 650"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span className="field-label">День оплаты (1–31)</span>
              <input
                className="input num"
                type="number"
                min="1"
                max="31"
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
                required
              />
            </label>
          </div>

          <label className="field">
            <span className="field-label">Категория</span>
            <select
              className="input"
              value={subcategory}
              onChange={(e) => {
                const sub = e.target.value as ExpenseSubcategory;
                setSubcategory(sub);
                const meta = getExpenseCategoryMeta(sub);
                if (meta) setCategory(meta.defaultCategory);
              }}
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.label}
                </option>
              ))}
            </select>
          </label>

          <SegmentedControl<ExpenseCategory>
            value={category}
            onChange={setCategory}
            fullWidth
            options={[
              { value: 'needs', label: 'Нужды (50%)' },
              { value: 'wants', label: 'Желания (30%)' },
            ]}
          />

          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>
              Отмена
            </button>
            <button type="submit" className="btn btn-primary">
              Сохранить
            </button>
          </div>
        </form>
      </AdaptiveModal>
    </div>
  );
};
