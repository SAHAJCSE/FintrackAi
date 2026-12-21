import React from 'react';
import { motion } from 'framer-motion';
import NumberFlow from '@number-flow/react';
import CategoryIcon, { getCategoryColor } from './CategoryIcon';
import { normalizeCategory } from '../utils/finance';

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
 * Category-wise spending breakdown with icons, animated money values,
 * percentage share, transaction counts, and capsule progress bars.
 */
export function SpendingCapsuleBars({
  categoryTotals = {},
  categories = [],
  transactions = [],
  currency = 'INR',
  onSelectCategory,
}) {
  const txCounts = {};
  transactions.forEach((tx) => {
    const amt = Number(tx.amount) || 0;
    if (amt < 0) {
      const cat = normalizeCategory(tx.category);
      txCounts[cat] = (txCounts[cat] || 0) + 1;
    }
  });

  const entriesFromTotals = Object.entries(categoryTotals || {})
    .map(([name, val]) => ({
      id: name,
      name,
      numeric: Math.abs(Number(val) || 0),
      count: txCounts[name] || 0,
    }))
    .filter((item) => item.numeric > 0);

  const parsed =
    entriesFromTotals.length > 0
      ? entriesFromTotals
      : (categories || [])
          .map((c) => {
            const name = c.name || c.title || 'Others';
            const raw = Number(String(c.amount || 0).replace(/[^0-9.-]/g, '')) || 0;
            return {
              id: c.id || name,
              name,
              numeric: Math.abs(raw),
              count: txCounts[normalizeCategory(name)] || 0,
            };
          })
          .filter((item) => item.numeric > 0);

  const total = parsed.reduce((acc, c) => acc + c.numeric, 0);
  const sorted = [...parsed].sort((a, b) => b.numeric - a.numeric);

  return (
    <section className="ap-bars-card" aria-label="Category wise spending">
      <div className="ap-chart-head">
        <div>
          <span className="ap-card-kicker">Category Breakdown</span>
          <div className="ap-chart-value-row">
            <NumberFlow
              value={total}
              className="ap-chart-value"
              format={{ style: 'currency', currency, maximumFractionDigits: 0 }}
            />
            <span className="ap-chart-date">
              {sorted.length > 0
                ? `across ${sorted.length} ${sorted.length === 1 ? 'category' : 'categories'}`
                : 'spent'}
            </span>
          </div>
        </div>
      </div>

      {total <= 0 ? (
        <p className="ap-chart-empty" style={{ padding: '20px 0' }}>
          No spending recorded yet. Tap Add Expense or Scan Receipt to see your category-wise breakdown.
        </p>
      ) : (
        <div className="ap-capsule-grid">
          {sorted.map((cat, idx) => {
            const pct = total > 0 ? Math.round((cat.numeric / total) * 100) : 0;
            const barWidth = Math.max(3, pct);
            const color = getCategoryColor(cat.name);
            return (
              <button
                key={cat.id}
                type="button"
                className="ap-capsule-row"
                onClick={() => onSelectCategory?.(cat)}
              >
                <span
                  className="ap-capsule-icon"
                  style={{ backgroundColor: `${color}1f`, color }}
                  aria-hidden="true"
                >
                  <CategoryIcon category={cat.name} size={18} color={color} />
                </span>

                <div className="ap-capsule-body">
                  <div className="ap-capsule-top">
                    <div className="ap-capsule-title-wrap">
                      <span className="ap-capsule-name">{cat.name}</span>
                      {cat.count > 0 && (
                        <span className="ap-capsule-count">
                          {cat.count} {cat.count === 1 ? 'item' : 'items'}
                        </span>
                      )}
                    </div>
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
                      animate={{ width: `${barWidth}%` }}
                      transition={{ duration: 0.7, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
