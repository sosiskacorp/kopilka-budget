import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { KopilkaChart } from '../components/KopilkaChart';
import { EditMonthModal } from '../components/modals/EditMonthModal';
import { MonthStatusPill, SegmentedControl } from '../components/ui';
import type { ComputedMonth, YearlySummary } from '../core/budgetEngine';
import type { MonthPatch } from '../core/documentActions';
import {
  formatNum,
  formatRub,
  formatSignedRub,
  parseOptionalNumber,
  parsePositiveNumber,
} from '../core/numbers';

interface YearlyPlanViewProps {
  platform: 'ios' | 'windows';
  summary: YearlySummary;
  onUpdateMonth: (monthIndex: number, patch: MonthPatch) => void;
  onSetShares: (needsShare: number, wantsShare: number) => void;
  onSetYieldApr: (apr: number) => void;
}

const SHARE_PRESETS = [
  { value: '50/30', label: '50 / 30 / 20', needs: 0.5, wants: 0.3 },
  { value: '50/25', label: '50 / 25 / 25', needs: 0.5, wants: 0.25 },
  { value: '40/30', label: '40 / 30 / 30', needs: 0.4, wants: 0.3 },
] as const;

const YIELD_PRESETS = [0, 16, 19, 21] as const;

export const YearlyPlanView: React.FC<YearlyPlanViewProps> = ({
  platform,
  summary,
  onUpdateMonth,
  onSetShares,
  onSetYieldApr,
}) => {
  const [editingMonth, setEditingMonth] = useState<ComputedMonth | null>(null);

  const currentPreset = `${Math.round(summary.needsShare * 100)}/${Math.round(summary.wantsShare * 100)}`;

  return (
    <div className="stack">
      <div className="card row-between">
        <div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>
            План и факт на {summary.year} год
          </div>
          <div className="num muted" style={{ marginTop: 2 }}>
            Доход: {formatRub(summary.totalIncome)} · План копилки:{' '}
            {formatRub(summary.totalSavingsPlan)} · Прогноз на декабрь:{' '}
            <strong>{formatRub(summary.finalForecastBalance, 2)}</strong>
            {summary.kopilkaYieldApr > 0 && (
              <>
                {' '}
                · с {summary.kopilkaYieldApr}%:{' '}
                <strong style={{ color: 'var(--status-warn-fg)' }}>
                  {formatRub(summary.finalForecastWithYield, 2)}
                </strong>{' '}
                (+{formatRub(summary.totalProjectedInterest)})
              </>
            )}
          </div>
        </div>

        <div className="row" style={{ gap: 8 }}>
          <SegmentedControl
            ariaLabel="Быстрые пропорции бюджета"
            value={currentPreset}
            options={SHARE_PRESETS.map((p) => ({ value: p.value, label: p.label }))}
            onChange={(val) => {
              const found = SHARE_PRESETS.find((p) => p.value === val);
              if (found) onSetShares(found.needs, found.wants);
            }}
          />
          <SegmentedControl
            ariaLabel="Доходность Инвесткопилки (% годовых)"
            value={String(summary.kopilkaYieldApr)}
            options={YIELD_PRESETS.map((apr) => ({
              value: String(apr),
              label: apr === 0 ? '0%' : `${apr}%`,
            }))}
            onChange={(val) => onSetYieldApr(Number(val))}
          />
        </div>
      </div>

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
                <div className="stack-sm" style={{ gap: 3, minWidth: 0 }}>
                  <div className="row">
                    <strong style={{ fontSize: 15 }}>{m.label}</strong>
                    <MonthStatusPill status={m.status} />
                  </div>
                  <div className="num muted">
                    Доход {formatRub(m.totalIncome)} · Отложить {formatRub(m.savingsPlan)}
                    {m.note ? ` · ${m.note}` : ''}
                  </div>
                </div>
                <div className="row" style={{ flexShrink: 0, flexWrap: 'nowrap' }}>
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
                  <th>Аванс (30-е пред., за прошл.), ₽</th>
                  <th>ЗП (15-е тек., за прошл.), ₽</th>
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
                      <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)', fontWeight: 400 }}>
                        выплаты за {m.earnedMonthShort}
                      </div>
                    </td>
                    <td className="cell-input">
                      <input
                        aria-label={`${m.label} Аванс`}
                        className="cell-editor"
                        type="number"
                        value={m.advance}
                        onChange={(e) =>
                          onUpdateMonth(m.monthIndex, {
                            advance: parsePositiveNumber(e.target.value),
                          })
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
                          onUpdateMonth(m.monthIndex, {
                            salary: parsePositiveNumber(e.target.value),
                          })
                        }
                      />
                    </td>
                    <td className="cell-input">
                      <div className="row" style={{ flexWrap: 'nowrap', gap: 4 }}>
                        <input
                          aria-label={`${m.label} Доп доход`}
                          className="cell-editor"
                          type="number"
                          value={m.extra}
                          onChange={(e) =>
                            onUpdateMonth(m.monthIndex, {
                              extra: parsePositiveNumber(e.target.value),
                            })
                          }
                        />
                        {m.loggedExtraIncome > 0 && (
                          <span className="pill pill-success num" title="Из журнала поступлений">
                            +{formatNum(m.loggedExtraIncome)}
                          </span>
                        )}
                      </div>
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
                        onChange={(e) =>
                          onUpdateMonth(m.monthIndex, {
                            actualBalance: parseOptionalNumber(e.target.value),
                          })
                        }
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
                    <td>
                      <MonthStatusPill status={m.status} />
                    </td>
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

      <div className="card">
        <KopilkaChart
          months={summary.months}
          cushions={summary.cushions}
          startingBalance={summary.startingBalance}
          yieldApr={summary.kopilkaYieldApr}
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
