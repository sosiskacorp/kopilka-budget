import React, { useEffect, useMemo, useState } from 'react';
import { CreditCard, FileText, Info, Sparkles } from 'lucide-react';
import { getExpenseCategoryMeta, getIncomeCategoryMeta } from '../../core/categories';
import { formatRub } from '../../core/numbers';
import {
  previewBankStatementImport,
  type BankImportOptions,
  type BankImportPeriod,
  type ParsedBankStatement,
} from '../../core/tbankParser';
import type { BudgetDocument } from '../../core/types';
import { SegmentedControl } from '../ui';
import { AdaptiveModal } from './AdaptiveModal';

interface BankStatementImportModalProps {
  open: boolean;
  fileName: string | null;
  isParsing: boolean;
  error: string | null;
  parsed: ParsedBankStatement | null;
  doc: BudgetDocument;
  isEmptyPlan: boolean;
  onClose: () => void;
  onConfirm: (parsed: ParsedBankStatement, options: BankImportOptions) => void;
}

function formatIsoRu(iso: string | null): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

export const BankStatementImportModal: React.FC<BankStatementImportModalProps> = ({
  open,
  fileName,
  isParsing,
  error,
  parsed,
  doc,
  isEmptyPlan,
  onClose,
  onConfirm,
}) => {
  const [period, setPeriod] = useState<BankImportPeriod>('last_month');
  const [setCardBalance, setSetCardBalance] = useState(true);
  const [importKopilkaAsSavings, setImportKopilkaAsSavings] = useState(true);
  const [skipSelfTransfers, setSkipSelfTransfers] = useState(true);
  const [fillEmptyPlanFromPayroll, setFillEmptyPlanFromPayroll] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPeriod('last_month');
    setSetCardBalance(parsed?.availableBalance !== null);
    setImportKopilkaAsSavings(true);
    setSkipSelfTransfers(true);
    setFillEmptyPlanFromPayroll(
      isEmptyPlan &&
        Boolean(parsed && (parsed.detectedAdvance !== null || parsed.detectedSalary !== null)),
    );
  }, [open, parsed, isEmptyPlan]);

  const options: BankImportOptions = useMemo(
    () => ({
      period,
      setCardBalance: setCardBalance && parsed?.availableBalance !== null,
      skipKopilkaTransfers: true,
      importKopilkaAsSavings,
      skipSelfTransfers,
      fillEmptyPlanFromPayroll,
    }),
    [
      period,
      setCardBalance,
      parsed?.availableBalance,
      importKopilkaAsSavings,
      skipSelfTransfers,
      fillEmptyPlanFromPayroll,
    ],
  );

  const preview = useMemo(() => {
    if (!parsed) return null;
    return previewBankStatementImport(doc, parsed, options);
  }, [doc, parsed, options]);

  const totalToImport = preview
    ? preview.expensesCount + preview.incomesCount + preview.kopilkaToImportCount
    : 0;
  const canConfirm =
    Boolean(parsed) &&
    !isParsing &&
    !error &&
    (totalToImport > 0 || options.setCardBalance || options.fillEmptyPlanFromPayroll);

  const recentPreviewRows = useMemo(() => {
    if (!preview) return [];
    return preview.filteredTransactions.slice(-8).reverse();
  }, [preview]);

  return (
    <AdaptiveModal open={open} onClose={onClose} title="Импорт выписки Т-Банка (PDF)">
      {isParsing ? (
        <div className="stack" style={{ gap: 10, padding: '20px 0', textAlign: 'center' }}>
          <div style={{ fontWeight: 600 }}>Разбираем PDF выписки…</div>
          <div className="muted" style={{ fontSize: 13 }}>
            {fileName ?? 'Документ'} · читаем операции локально на устройстве без отправки в сеть
          </div>
        </div>
      ) : error ? (
        <div className="stack" style={{ gap: 14 }}>
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 'var(--radius-control)',
              background: 'var(--bg-subtle)',
              color: 'var(--status-danger-fg)',
              fontSize: 13.5,
            }}
          >
            {error}
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Закрыть
            </button>
          </div>
        </div>
      ) : parsed && parsed.transactions.length === 0 ? (
        <div className="stack" style={{ gap: 14 }}>
          <div className="muted" style={{ fontSize: 13.5 }}>
            Не удалось найти таблицу операций Т-Банка в файле {fileName ?? ''}. Убедитесь, что это
            оригинальная PDF-справка о движении средств, а не скан.
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Закрыть
            </button>
          </div>
        </div>
      ) : (
        parsed &&
        preview && (
          <div className="stack" style={{ gap: 13 }}>
            <div
              className="stack-sm"
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-control)',
                background: 'var(--bg-subtle)',
                gap: 6,
              }}
            >
              <div className="row-between">
                <span className="row" style={{ fontWeight: 600, fontSize: 13.5 }}>
                  <FileText size={15} color="var(--accent)" />
                  {parsed.bankName} · {fileName ?? 'выписка.pdf'}
                </span>
                <span className="pill pill-neutral" style={{ fontSize: 11.5 }}>
                  {parsed.transactions.length} строк
                </span>
              </div>
              <div className="row-between" style={{ fontSize: 12.5 }}>
                <span className="muted">
                  Период: {formatIsoRu(parsed.periodStart)} — {formatIsoRu(parsed.periodEnd)}
                </span>
                {parsed.availableBalance !== null && (
                  <span className="num" style={{ fontWeight: 700 }}>
                    Остаток: {formatRub(parsed.availableBalance, 2)}
                  </span>
                )}
              </div>
            </div>

            <div className="field">
              <span className="field-label">Глубина импорта операций</span>
              <SegmentedControl<BankImportPeriod>
                value={period}
                onChange={setPeriod}
                fullWidth
                options={[
                  { value: 'last_month', label: 'Последний месяц' },
                  { value: 'last_3_months', label: '3 месяца' },
                  { value: 'all', label: 'Весь период' },
                ]}
              />
            </div>

            <div className="stack-sm" style={{ gap: 8, fontSize: 13 }}>
              {parsed.availableBalance !== null && (
                <label className="row" style={{ cursor: 'pointer', alignItems: 'flex-start' }}>
                  <input
                    type="checkbox"
                    checked={setCardBalance}
                    onChange={(e) => setSetCardBalance(e.target.checked)}
                    style={{ marginTop: 2 }}
                  />
                  <span>
                    <CreditCard size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                    Установить баланс карты{' '}
                    <strong className="num">{formatRub(parsed.availableBalance, 2)}</strong> (на{' '}
                    {formatIsoRu(parsed.statementDate)}, без двойного учёта прошлых трат)
                  </span>
                </label>
              )}

              <label className="row" style={{ cursor: 'pointer', alignItems: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={importKopilkaAsSavings}
                  onChange={(e) => setImportKopilkaAsSavings(e.target.checked)}
                  style={{ marginTop: 2 }}
                />
                <span>
                  Учитывать пополнения Инвесткопилки в блоке «Отложено» (не как траты)
                  {preview.skippedKopilkaCount > 0 && (
                    <span className="muted num">
                      {' '}
                      · {preview.skippedKopilkaCount} оп. ({formatRub(preview.skippedKopilkaTotal)})
                    </span>
                  )}
                </span>
              </label>

              <label className="row" style={{ cursor: 'pointer', alignItems: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={skipSelfTransfers}
                  onChange={(e) => setSkipSelfTransfers(e.target.checked)}
                  style={{ marginTop: 2 }}
                />
                <span>
                  Пропускать «Перевод себе» и брокерские выводы
                  {preview.skippedSelfCount > 0 && (
                    <span className="muted num">
                      {' '}
                      · скрыто {preview.skippedSelfCount} ({formatRub(preview.skippedSelfTotal)})
                    </span>
                  )}
                </span>
              </label>

              {(parsed.detectedAdvance !== null || parsed.detectedSalary !== null) && (
                <label className="row" style={{ cursor: 'pointer', alignItems: 'flex-start' }}>
                  <input
                    type="checkbox"
                    checked={fillEmptyPlanFromPayroll}
                    onChange={(e) => setFillEmptyPlanFromPayroll(e.target.checked)}
                    style={{ marginTop: 2 }}
                  />
                  <span>
                    <Sparkles size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                    Заполнить пустые месяцы плана по выписке (
                    {parsed.detectedAdvance !== null
                      ? `Аванс ${formatRub(parsed.detectedAdvance)}`
                      : ''}
                    {parsed.detectedAdvance !== null && parsed.detectedSalary !== null ? ' · ' : ''}
                    {parsed.detectedSalary !== null ? `ЗП ${formatRub(parsed.detectedSalary)}` : ''}
                    )
                  </span>
                </label>
              )}
            </div>

            <div className="grid-3" style={{ gap: 8 }}>
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-control)',
                  background: 'var(--bg-subtle)',
                }}
              >
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Трат к импорту</div>
                <div className="num" style={{ fontWeight: 700, fontSize: 14.5 }}>
                  {preview.expensesCount} · {formatRub(preview.expensesTotal)}
                </div>
              </div>
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-control)',
                  background: 'var(--bg-subtle)',
                }}
              >
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Поступлений</div>
                <div className="num" style={{ fontWeight: 700, fontSize: 14.5 }}>
                  {preview.incomesCount} · +{formatRub(preview.incomesTotal)}
                </div>
              </div>
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-control)',
                  background: 'var(--bg-subtle)',
                }}
              >
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>В копилку</div>
                <div className="num" style={{ fontWeight: 700, fontSize: 14.5 }}>
                  {preview.kopilkaToImportCount} · {formatRub(preview.kopilkaToImportTotal)}
                </div>
              </div>
            </div>
            {preview.duplicatesCount > 0 && (
              <div className="muted num" style={{ fontSize: 12 }}>
                Уже в базе (дубликаты пропущены): {preview.duplicatesCount}
              </div>
            )}

            {recentPreviewRows.length > 0 ? (
              <div className="stack-sm" style={{ gap: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Предпросмотр последних операций (с автокатегорией):
                </div>
                <div
                  className="stack-sm"
                  style={{
                    maxHeight: 190,
                    overflowY: 'auto',
                    gap: 4,
                    paddingRight: 2,
                  }}
                >
                  {recentPreviewRows.map((tx) => {
                    const isExpense = tx.direction === 'expense';
                    const expMeta = isExpense
                      ? getExpenseCategoryMeta(tx.expenseSubcategory)
                      : undefined;
                    const incMeta = !isExpense
                      ? getIncomeCategoryMeta(tx.incomeKind ?? 'transfer')
                      : undefined;
                    const badgeLabel = isExpense
                      ? `${expMeta?.emoji ?? '🧾'} ${
                          tx.expenseCategory === 'needs' ? 'Нужное' : 'Желания'
                        }`
                      : `${incMeta?.emoji ?? '💸'} ${incMeta?.shortLabel ?? 'Доход'}`;

                    return (
                      <div
                        key={tx.id}
                        className="row-between"
                        style={{
                          padding: '6px 9px',
                          borderRadius: 'var(--radius-control)',
                          background: 'var(--bg-subtle)',
                          fontSize: 12.5,
                          gap: 8,
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {tx.description}
                          </div>
                          <div className="muted" style={{ fontSize: 11.5 }}>
                            {formatIsoRu(tx.date)} · {badgeLabel}
                          </div>
                        </div>
                        <div
                          className="num"
                          style={{
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            color: isExpense ? 'var(--text-primary)' : 'var(--status-success-fg)',
                          }}
                        >
                          {isExpense ? '−' : '+'}
                          {formatRub(tx.amount)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="row muted" style={{ fontSize: 12.5, gap: 6 }}>
                <Info size={14} />
                Все операции за выбранный период уже загружены (или скрыты фильтрами).
              </div>
            )}

            <div className="row" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Отмена
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!canConfirm}
                onClick={() => onConfirm(parsed, options)}
              >
                Импортировать ({totalToImport})
              </button>
            </div>
          </div>
        )
      )}
    </AdaptiveModal>
  );
};
