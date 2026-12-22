import React, { useMemo } from 'react';
import type { ComputedMonth, CushionStatus } from '../core/budgetEngine';
import { formatRub } from '../core/numbers';

interface KopilkaChartProps {
  months: ComputedMonth[];
  cushions: CushionStatus[];
  startingBalance: number;
  yieldApr?: number;
}

export const KopilkaChart: React.FC<KopilkaChartProps> = ({
  months,
  cushions,
  startingBalance,
  yieldApr = 0,
}) => {
  const showYield = yieldApr > 0;
  const width = 760;
  const height = 270;
  const padL = 62;
  const padR = 20;
  const padT = 20;
  const padB = 34;

  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const { minVal, maxVal, forecastPts, yieldPts, actualPts, gridLines } = useMemo(() => {
    const vals: number[] = [startingBalance];
    for (const m of months) {
      vals.push(m.forecastBalance);
      if (showYield) vals.push(m.forecastWithYield);
      if (m.actualBalance !== null) vals.push(m.actualBalance);
    }
    for (const c of cushions) {
      if (c.goal.target > 0) vals.push(c.goal.target);
    }

    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals, 10000);
    const min = Math.max(0, Math.floor(rawMin / 10000) * 10000);
    const max = Math.ceil((rawMax * 1.06) / 10000) * 10000;
    const span = Math.max(1000, max - min);

    const xFor = (idx: number) => padL + (idx / 11) * plotW;
    const yFor = (v: number) => padT + plotH - ((v - min) / span) * plotH;

    const fPts = months.map((m, i) => ({
      x: xFor(i),
      y: yFor(m.forecastBalance),
      val: m.forecastBalance,
      label: m.shortLabel,
    }));

    const yPts = showYield
      ? months.map((m, i) => ({
          x: xFor(i),
          y: yFor(m.forecastWithYield),
          val: m.forecastWithYield,
          label: m.shortLabel,
        }))
      : [];

    const aPts = months
      .map((m, i) =>
        m.actualBalance !== null
          ? {
              x: xFor(i),
              y: yFor(m.actualBalance),
              val: m.actualBalance,
              label: m.shortLabel,
            }
          : null,
      )
      .filter((p): p is NonNullable<typeof p> => p !== null);

    const grids: { y: number; value: number }[] = [];
    for (let s = 0; s <= 4; s++) {
      const value = min + (span * s) / 4;
      grids.push({ y: yFor(value), value });
    }

    return {
      minVal: min,
      maxVal: max,
      forecastPts: fPts,
      yieldPts: yPts,
      actualPts: aPts,
      gridLines: grids,
    };
  }, [months, cushions, startingBalance, showYield, plotW, plotH]);

  const span = Math.max(1000, maxVal - minVal);
  const yFor = (v: number) => padT + plotH - ((v - minVal) / span) * plotH;

  const forecastPath = forecastPts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const forecastArea =
    forecastPath +
    ` L ${forecastPts[forecastPts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${forecastPts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const actualPath = actualPts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const yieldPath = yieldPts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="chart-wrap">
      <div className="row-between" style={{ marginBottom: 10 }}>
        <div style={{ fontWeight: 600, fontSize: 15 }}>
          Динамика Инвесткопилки: Прогноз vs Факт
        </div>
        <div className="row" style={{ gap: 14, fontSize: 12, color: 'var(--text-secondary)' }}>
          <span className="row" style={{ gap: 5 }}>
            <span
              style={{
                width: 12,
                height: 3,
                borderRadius: 2,
                background: 'var(--accent)',
                display: 'inline-block',
              }}
            />
            Прогноз
          </span>
          {showYield && (
            <span className="row" style={{ gap: 5 }}>
              <span
                style={{
                  width: 12,
                  height: 0,
                  borderTop: '2.5px dashed var(--status-warn-fg)',
                  display: 'inline-block',
                }}
              />
              С {yieldApr}% годовых
            </span>
          )}
          <span className="row" style={{ gap: 5 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 99,
                background: 'var(--status-success-fg)',
                display: 'inline-block',
              }}
            />
            Факт Т-Банк
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="График прогноза и фактического баланса Инвесткопилки"
      >
        <defs>
          <linearGradient id="kopilkaArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {gridLines.map((g, i) => (
          <g key={i}>
            <line
              x1={padL}
              y1={g.y}
              x2={width - padR}
              y2={g.y}
              stroke="var(--border-subtle)"
              strokeDasharray="3 3"
            />
            <text
              className="num"
              x={padL - 8}
              y={g.y + 4}
              textAnchor="end"
              fontSize="11"
              fill="var(--text-tertiary)"
            >
              {Math.round(g.value / 1000)}k
            </text>
          </g>
        ))}

        {cushions.slice(0, 3).map((c) => {
          const y = yFor(c.goal.target);
          if (y < padT || y > padT + plotH) return null;
          return (
            <g key={c.goal.id}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke={c.completed ? 'var(--status-success-fg)' : 'var(--status-warn-fg)'}
                strokeWidth="1.2"
                strokeDasharray="5 4"
                opacity="0.7"
              />
              <text
                className="num"
                x={width - padR - 4}
                y={y - 4}
                textAnchor="end"
                fontSize="10.5"
                fontWeight="600"
                fill={c.completed ? 'var(--status-success-fg)' : 'var(--status-warn-fg)'}
              >
                {c.goal.title}: {formatRub(c.goal.target)}
              </text>
            </g>
          );
        })}

        <path d={forecastArea} fill="url(#kopilkaArea)" />
        <path
          d={forecastPath}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {showYield && yieldPts.length > 1 && (
          <>
            <path
              d={yieldPath}
              fill="none"
              stroke="var(--status-warn-fg)"
              strokeWidth="2.2"
              strokeDasharray="6 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {yieldPts.map((p, i) => (
              <circle
                key={`y-${i}`}
                cx={p.x}
                cy={p.y}
                r="2.8"
                fill="var(--bg-surface)"
                stroke="var(--status-warn-fg)"
                strokeWidth="1.6"
              >
                <title>{`${p.label}: с ${yieldApr}% годовых ${formatRub(p.val, 2)}`}</title>
              </circle>
            ))}
          </>
        )}

        {forecastPts.map((p, i) => (
          <g key={`f-${i}`}>
            <circle cx={p.x} cy={p.y} r="3.5" fill="var(--bg-surface)" stroke="var(--accent)" strokeWidth="2">
              <title>{`${p.label}: прогноз ${formatRub(p.val, 2)}`}</title>
            </circle>
            <text
              x={p.x}
              y={height - 10}
              textAnchor="middle"
              fontSize="11"
              fill="var(--text-secondary)"
            >
              {p.label}
            </text>
          </g>
        ))}

        {actualPts.length > 1 && (
          <path
            d={actualPath}
            fill="none"
            stroke="var(--status-success-fg)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {actualPts.map((p, i) => (
          <circle
            key={`a-${i}`}
            cx={p.x}
            cy={p.y}
            r="5"
            fill="var(--status-success-fg)"
            stroke="var(--bg-surface)"
            strokeWidth="2"
          >
            <title>{`${p.label}: факт ${formatRub(p.val, 2)}`}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
};
