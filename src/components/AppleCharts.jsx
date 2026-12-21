import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import NumberFlow from '@number-flow/react';

/**
 * Apple Watch-style animated radial ring gauge for Financial Health Score.
 */
export function HealthRingChart({ score = 0, hasData = false, savingsRate = 0, onClick }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const size = 124;
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = hasData ? Math.max(0.04, clamped / 100) : 0;

  const tone = !hasData
    ? { ring: '#94a3b8', bg: 'rgba(148,163,184,0.18)', label: 'No data' }
    : clamped >= 75
    ? { ring: '#16c47f', bg: 'rgba(22,196,127,0.16)', label: 'Strong' }
    : clamped >= 50
    ? { ring: '#f59e0b', bg: 'rgba(245,158,11,0.18)', label: 'Moderate' }
    : { ring: '#ef4444', bg: 'rgba(239,68,68,0.16)', label: 'Low' };

  return (
    <button type="button" className="ap-health-ring-card" onClick={onClick}>
      <div className="ap-ring-wrap">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={tone.bg}
            strokeWidth={stroke}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={tone.ring}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: circumference * (1 - ratio) }}
            transition={{ type: 'spring', stiffness: 70, damping: 16, mass: 0.9 }}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </svg>
        <div className="ap-ring-center">
          <NumberFlow value={hasData ? clamped : 0} className="ap-ring-score" />
          <span className="ap-ring-sub">{tone.label}</span>
        </div>
      </div>

      <div className="ap-ring-meta">
        <span className="ap-card-kicker">Health Score</span>
        <p className="ap-ring-desc">
          {!hasData
            ? 'Log an entry to unlock your ring.'
            : clamped >= 75
            ? 'Savings pace is looking super healthy.'
            : clamped >= 50
            ? 'Steady flow — trim extras to boost.'
            : 'Spending exceeds comfortable pace.'}
        </p>
        <span className="ap-ring-rate" style={{ color: tone.ring }}>
          <NumberFlow
            value={(Number(savingsRate) || 0) / 100}
            format={{ style: 'percent', maximumFractionDigits: 1 }}
          />{' '}
          saved
        </span>
      </div>
    </button>
  );
}

/**
 * Smooth cubic Bezier path helper (Apple Stocks / Health spline aesthetic).
 */
function buildSmoothPath(points) {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

/**
 * Apple-style animated curved area chart with interactive hover/touch scrubbing
 * and sliding range/mode pill switcher.
 */
export function CashflowAreaChart({ transactions = [], currency = 'INR' }) {
  const [mode, setMode] = useState('all'); // 'all' | 'in' | 'out'
  const [hoverIdx, setHoverIdx] = useState(null);

  const series = useMemo(() => {
    const byDate = {};
    transactions.forEach((tx) => {
      const date = tx.date || 'Today';
      const amt = Number(tx.amount) || 0;
      if (!byDate[date]) byDate[date] = { date, net: 0, in: 0, out: 0 };
      if (amt >= 0) byDate[date].in += amt;
      else byDate[date].out += Math.abs(amt);
      byDate[date].net += amt;
    });

    const sorted = Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date));
    let running = 0;
    return sorted.slice(-14).map((entry) => {
      running += entry.net;
      return {
        label: formatShortDate(entry.date),
        all: running,
        in: entry.in,
        out: entry.out,
      };
    });
  }, [transactions]);

  const width = 560;
  const height = 190;
  const padX = 14;
  const padTop = 18;
  const padBottom = 26;

  const activeColor = mode === 'out' ? '#f43f5e' : '#16c47f';
  const values = series.map((d) => d[mode]);
  const maxVal = Math.max(...values, 100);
  const minVal = mode === 'all' ? Math.min(...values, 0) : 0;
  const span = Math.max(1, maxVal - minVal);

  const points = series.map((d, i) => {
    const x =
      series.length === 1
        ? width / 2
        : padX + (i / (series.length - 1)) * (width - padX * 2);
    const y = padTop + ((maxVal - d[mode]) / span) * (height - padTop - padBottom);
    return { x, y, label: d.label, value: d[mode] };
  });

  const linePath = buildSmoothPath(points);
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${height - padBottom} L ${points[0].x} ${height - padBottom} Z`
      : '';

  const activePoint =
    hoverIdx !== null && points[hoverIdx]
      ? points[hoverIdx]
      : points.length > 0
      ? points[points.length - 1]
      : null;

  const handlePointer = (e) => {
    if (!points.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    let closest = 0;
    let bestDist = Infinity;
    points.forEach((p, idx) => {
      const dist = Math.abs(p.x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        closest = idx;
      }
    });
    setHoverIdx(closest);
  };

  const modes = [
    { id: 'all', label: 'Balance' },
    { id: 'in', label: 'Money in' },
    { id: 'out', label: 'Money out' },
  ];

  return (
    <div className="ap-chart-card">
      <div className="ap-chart-head">
        <div>
          <span className="ap-card-kicker">Cashflow Trend</span>
          {activePoint ? (
            <div className="ap-chart-value-row">
              <NumberFlow
                value={activePoint.value}
                className="ap-chart-value"
                format={{ style: 'currency', currency, maximumFractionDigits: 0 }}
              />
              <span className="ap-chart-date">{activePoint.label}</span>
            </div>
          ) : (
            <p className="ap-chart-empty-num">No entries yet</p>
          )}
        </div>

        <div className="ap-segmented" role="tablist" aria-label="Chart series">
          {modes.map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`ap-seg-btn ${active ? 'is-active' : ''}`}
                onClick={() => {
                  setMode(item.id);
                  setHoverIdx(null);
                }}
              >
                {active && (
                  <motion.span
                    layoutId="apChartSeg"
                    className="ap-seg-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  />
                )}
                <span className="ap-seg-label">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {points.length === 0 ? (
        <div className="ap-chart-empty">
          Add an expense, income, or scan a receipt to watch your animated cashflow chart come alive.
        </div>
      ) : (
        <svg
          className="ap-area-svg"
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          onPointerMove={handlePointer}
          onPointerLeave={() => setHoverIdx(null)}
          role="img"
          aria-label="Animated cashflow area chart"
        >
          <defs>
            <linearGradient id={`apGrad-${mode}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={activeColor} stopOpacity="0.34" />
              <stop offset="100%" stopColor={activeColor} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal hairline guides */}
          {[0.25, 0.55, 0.85].map((f) => (
            <line
              key={f}
              x1={padX}
              x2={width - padX}
              y1={padTop + f * (height - padTop - padBottom)}
              y2={padTop + f * (height - padTop - padBottom)}
              stroke="currentColor"
              strokeOpacity="0.08"
              strokeDasharray="4 4"
            />
          ))}

          {/* Animated area fill */}
          <motion.path
            key={`area-${mode}`}
            d={areaPath}
            fill={`url(#apGrad-${mode})`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.55 }}
          />

          {/* Animated bezier stroke */}
          <motion.path
            key={`line-${mode}`}
            d={linePath}
            fill="none"
            stroke={activeColor}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Interactive scrub indicator */}
          {activePoint && (
            <g>
              <line
                x1={activePoint.x}
                x2={activePoint.x}
                y1={padTop}
                y2={height - padBottom}
                stroke={activeColor}
                strokeOpacity="0.4"
                strokeDasharray="3 3"
              />
              <motion.circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="6"
                fill={activeColor}
                stroke="#ffffff"
                strokeWidth="2.5"
                animate={{ cx: activePoint.x, cy: activePoint.y }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              />
            </g>
          )}
        </svg>
      )}
    </div>
  );
}

/**
 * Apple Screen-Time-style animated horizontal spending capsule bars.
 */
export function SpendingCapsuleBars({ categories = [], currency = 'INR', onSelectCategory }) {
  const palette = ['#16c47f', '#38bdf8', '#f59e0b', '#a855f7', '#fb7185', '#14b8a6'];
  const parsed = categories.map((c) => {
    const raw = Number(String(c.amount || 0).replace(/[^0-9.-]/g, '')) || 0;
    return { ...c, numeric: Math.abs(raw) };
  });
  const total = parsed.reduce((acc, c) => acc + c.numeric, 0);
  const top = [...parsed].sort((a, b) => b.numeric - a.numeric).slice(0, 5);

  return (
    <div className="ap-bars-card">
      <div className="ap-chart-head">
        <div>
          <span className="ap-card-kicker">Spending Breakdown</span>
          <div className="ap-chart-value-row">
            <NumberFlow
              value={total}
              className="ap-chart-value"
              format={{ style: 'currency', currency, maximumFractionDigits: 0 }}
            />
            <span className="ap-chart-date">recorded</span>
          </div>
        </div>
      </div>

      {total <= 0 ? (
        <p className="ap-chart-empty" style={{ padding: '18px 0' }}>
          No spending recorded yet. Tap Add Expense or Scan Receipt to start.
        </p>
      ) : (
        <div className="ap-capsule-list">
          {top.map((cat, idx) => {
            const pct = total > 0 ? Math.max(4, Math.round((cat.numeric / total) * 100)) : 0;
            const color = palette[idx % palette.length];
            return (
              <button
                key={cat.id}
                type="button"
                className="ap-capsule-row"
                onClick={() => onSelectCategory?.(cat)}
              >
                <div className="ap-capsule-top">
                  <span className="ap-capsule-name">{cat.title}</span>
                  <span className="ap-capsule-amt">
                    <NumberFlow
                      value={cat.numeric}
                      format={{ style: 'currency', currency, maximumFractionDigits: 0 }}
                    />
                    <span className="ap-capsule-pct">{pct}%</span>
                  </span>
                </div>
                <div className="ap-capsule-track">
                  <motion.div
                    className="ap-capsule-fill"
                    style={{ backgroundColor: color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.7, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function formatShortDate(iso) {
  if (!iso || iso === 'Today') return 'Today';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
