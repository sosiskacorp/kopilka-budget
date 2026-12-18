import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { formatNum, formatRub, formatSignedRub } from '../core/budgetEngine';
import type { ComputedMonth, YearlySummary } from '../core/budgetEngine';
import { EditMonthModal } from '../components/Modals';
import { KopilkaChart } from '../components/KopilkaChart';

interface YearlyPlanViewProps {
  platform: 'ios' | 'windows';
  summary: YearlySummary;
  onUpdateMonth: (
    monthIndex: number,
    patch: {
      advance?: number;
      salary?: number;
      extra?: number;
      actualBalance?: number | null;
      note?: string;
    },
  ) => void;
  onSetShares: (needsShare: number, wantsShare: number) => void;
}

export const YearlyPlanView: React.FC<YearlyPlanViewProps> = ({
  platform,
  summary,
  onUpdateMonth,
  onSetShares,
}) => {
  const [editingMonth, setEditingMonth] = useState<ComputedMonth | null>(null);

  const parseNum = (val: string) => {
    const n = Number(val.replace(',', '.').replace(/\s+/g, ''));
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
  };

  const renderStatusPill = (m: ComputedMonth) => {
    if (m.status === 'pending') {
      return <span className="pill pill-neutral">⏳ Ожидает ввод</span>;
    }
    if (m.status === 'on_track') {
      return <span className="pill pill-success">🔥 В графике</span>;
    }
    return <span className="pill pill-warn">⚠️ Ниже плана</span>;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Rule Presets & Year Summary Bar */}
      <div
        className="card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>
            План и факт на {summary.year} год
          </div>
          <div className="num" style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            Доход: {formatRub(summary.totalIncome)} · План копилки:{' '}
            {formatRub(summary.totalSavingsPlan)} · Прогноз на декабрь:{' '}
            <strong>{formatRub(summary.finalForecastBalance, 2)}</strong>
          </div>
        </div>

        <div className="segmented" aria-label="Быстрые пропорции бюджета">
          <button
            type="button"
            className={
              Math.round(summary.needsShare * 100) === 50 &&
              Math.round(summary.wantsShare * 100) === 30
                ? 'active'
                : ''
            }
            onClick={() => onSetShares(0.5, 0.3)}
          >
            50 / 30 / 20
          </button>
          <button
            type="button"
            className={
              Math.round(summary.needsShare * 100) === 50 &&
              Math.round(summary.wantsShare * 100) === 25
                ? 'active'
                : ''
            }
            onClick={() => onSetShares(0.5, 0.25)}
          >
            50 / 25 / 25
          </button>
          <button
            type="button"
            className={
              Math.round(summary.needsShare * 100) === 40 &&
              Math.round(summary.wantsShare * 100) === 30
                ? 'active'
                : ''
            }
            onClick={() => onSetShares(0.4, 0.3)}
          >
            40 / 30 / 30
          </button>
        </div>
      </div>

      {/* Platform-adaptive view: iOS Inset Grouped List vs Windows Fluent 2 Editable DataGrid */}
      {platform === 'ios' ? (
        <div>
          <p className="ios-section-label">12 месяцев · нажми на месяц для ввода</p>
          <div className="ios-list">
            {summary.months.map((m) => (
              <button
                key={m.monthIndex}
                type="button"
                className="ios-list-row ios-list-row-interactive"
                onClick={() => setEditingMonth(m)}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 15 }}>{m.label}</strong>
                    {renderStatusPill(m)}
                  </div>
                  <div className="num" style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    Доход {formatRub(m.totalIncome)} · Отложить {formatRub(m.savingsPlan)}
                    {m.note ? ` · ${m.note}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div className="num" style={{ fontWeight: 700, fontSize: 14 }}>
                      {m.actualBalance !== null
                        ? formatRub(m.actualBalance, 2)
                        : formatRub(m.forecastBalance, 2)}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {m.actualBalance !== null ? 'Факт' : 'Прогноз'}
                    </div>
                  </div>
                  <ChevronRight size={16} color="var(--text-tertiary)" />
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="datagrid-wrap" style={{ border: 0 }}>
            <table className="datagrid">
              <thead>
                <tr>
                  <th>Месяц</th>
                  <th>Аванс, ₽</th>
                  <th>Зарплата, ₽</th>
                  <th>Доп. доход, ₽</th>
                  <th>Итого доход</th>
                  <th>Нужды ({Math.round(summary.needsShare * 100)}%)</th>
                  <th>Желания ({Math.round(summary.wantsShare * 100)}%)</th>
                  <th>Копилка ({Math.round(summary.savingsShare * 100)}%)</th>
                  <th>С аванса</th>
                  <th>С ЗП</th>
                  <th>Прогноз остатка</th>
                  <th>Факт остатка, ₽</th>
                  <th>Прирост</th>
                  <th>Факт vs План</th>
                  <th>Статус</th>
                  <th style={{ textAlign: 'left' }}>Заметка</th>
                </tr>
              </thead>
              <tbody>
                {summary.months.map((m) => (
                  <tr key={m.monthIndex}>
                    <td>
                      <strong>{m.label}</strong>
                    </td>
                    <td className="cell-input">
                      <input
                        aria-label={`${m.label} Аванс`}
                        className="cell-editor"
                        type="number"
                        value={m.advance}
                        onChange={(e) =>
                          onUpdateMonth(m.monthIndex, { advance: parseNum(e.target.value) })
                        }
                      />
                    </td>
                    <td className="cell-input">
                      <input
                        aria-label={`${m.label} Зарплата`}
                        className="cell-editor"
                        type="number"
                        value={m.salary}
                        onChange={(e) =>
                          onUpdateMonth(m.monthIndex, { salary: parseNum(e.target.value) })
                        }
                      />
                    </td>
                    <td className="cell-input">
                      <input
                        aria-label={`${m.label} Доп доход`}
                        className="cell-editor"
                        type="number"
                        value={m.extra}
                        onChange={(e) =>
                          onUpdateMonth(m.monthIndex, { extra: parseNum(e.target.value) })
                        }
                      />
                    </td>
                    <td className="num">
                      <strong>{formatNum(m.totalIncome)}</strong>
                    </td>
                    <td className="num">{formatNum(m.needsPlan)}</td>
                    <td className="num">{formatNum(m.wantsPlan)}</td>
                    <td className="num cell-savings">
                      <strong>{formatNum(m.savingsPlan)}</strong>
                    </td>
                    <td className="num">{formatNum(m.saveFromAdvance)}</td>
                    <td className="num">{formatNum(m.saveFromSalary)}</td>
                    <td className="num">{formatNum(m.forecastBalance, 2)}</td>
                    <td className="cell-input">
                      <input
                        aria-label={`${m.label} Факт остатка`}
                        className="cell-editor"
                        type="number"
                        step="0.01"
                        placeholder="—"
                        value={m.actualBalance !== null ? m.actualBalance : ''}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          onUpdateMonth(m.monthIndex, {
                            actualBalance: raw === '' ? null : parseNum(raw),
                          });
                        }}
                      />
                    </td>
                    <td className="num">
                      {m.actualBalance !== null ? formatSignedRub(m.monthlyGain, 2) : '0'}
                    </td>
                    <td
                      className="num"
                      style={{
                        color:
                          m.actualBalance === null
                            ? 'var(--text-tertiary)'
                            : m.diffActualVsPlan >= 0
                              ? 'var(--status-success-fg)'
                              : 'var(--status-warn-fg)',
                      }}
                    >
                      {m.actualBalance !== null ? formatSignedRub(m.diffActualVsPlan, 2) : '0'}
                    </td>
                    <td>{renderStatusPill(m)}</td>
                    <td className="cell-input" style={{ textAlign: 'left' }}>
                      <input
                        aria-label={`${m.label} Заметка`}
                        className="cell-editor cell-editor-note"
                        type="text"
                        placeholder="Заметка..."
                        value={m.note}
                        onChange={(e) => onUpdateMonth(m.monthIndex, { note: e.target.value })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>ИТОГО ЗА ГОД</td>
                  <td className="num">{formatNum(summary.totalAdvance)}</td>
                  <td className="num">{formatNum(summary.totalSalary)}</td>
                  <td className="num">{formatNum(summary.totalExtra)}</td>
                  <td className="num">{formatNum(summary.totalIncome)}</td>
                  <td className="num">{formatNum(summary.totalNeedsPlan)}</td>
                  <td className="num">{formatNum(summary.totalWantsPlan)}</td>
                  <td className="num">{formatNum(summary.totalSavingsPlan)}</td>
                  <td className="num">{formatNum(summary.totalSaveFromAdvance)}</td>
                  <td className="num">{formatNum(summary.totalSaveFromSalary)}</td>
                  <td className="num">{formatNum(summary.finalForecastBalance, 2)}</td>
                  <td className="num">{formatNum(summary.currentBalance, 2)}</td>
                  <td className="num">{formatSignedRub(summary.totalActualGain)}</td>
                  <td className="num">{formatSignedRub(summary.totalDiffVsPlan)}</td>
                  <td>{summary.filledMonthsCount} из 12 мес.</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Chart */}
      <div className="card">
        <KopilkaChart
          months={summary.months}
          cushions={summary.cushions}
          startingBalance={summary.startingBalance}
        />
      </div>

      <EditMonthModal
        open={editingMonth !== null}
        onClose={() => setEditingMonth(null)}
        month={editingMonth}
        onSave={(monthIndex, patch) => onUpdateMonth(monthIndex, patch)}
      />
    </div>
  );
};
