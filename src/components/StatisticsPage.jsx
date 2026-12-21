import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ChevronDown, MoreHorizontal } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { normalizeCategory } from '../utils/finance';

const SEGMENT_COLORS = {
  Rent: '#93c5fd',
  Home: '#93c5fd',
  Food: '#fb923c',
  Groceries: '#86efac',
  Education: '#4ade80',
  Entertainment: '#c084fc',
  Bills: '#e9f38b',
  Utilities: '#e9f38b',
  Services: '#e9f38b',
  Health: '#86efac',
  Transport: '#818cf8',
  Shopping: '#f87171',
  Personal: '#f472b6',
  Emergency: '#fbbf24',
  Hospital: '#2dd4bf',
  Income: '#4ade80',
  Salary: '#4ade80',
  Others: '#6b7280',
};

const FALLBACK_PALETTE = [
  '#93c5fd',
  '#fb923c',
  '#c084fc',
  '#e9f38b',
  '#86efac',
  '#818cf8',
  '#f87171',
  '#6b7280',
];

function getColor(cat, idx = 0) {
  return SEGMENT_COLORS[cat] || FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length];
}

function getCurrencySymbol(currency = 'INR') {
  try {
    const parts = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value || '₹';
  } catch {
    return '₹';
  }
}

function formatCompact(value, currency = 'INR') {
  const sym = getCurrencySymbol(currency);
  const abs = Math.abs(Number(value) || 0);
  if (abs >= 1000000) return `${sym}${(abs / 1000000).toFixed(1)}M`;
  if (abs >= 1000) return `${sym}${(abs / 1000).toFixed(1)}K`;
  return `${sym}${Math.round(abs).toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US')}`;
}

function formatExact(value, currency = 'INR') {
  const abs = Math.abs(Number(value) || 0);
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(abs);
  } catch {
    return `${getCurrencySymbol(currency)}${Math.round(abs).toLocaleString('en-IN')}`;
  }
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function StatisticsPage() {
  const { transactions = [], onboarding, navigateTo, theme } = useFinance();
  const currency = onboarding?.currency || 'INR';

  const now = new Date();
  const [flow, setFlow] = useState('expense'); // 'expense' | 'income'
  const [range, setRange] = useState('month'); // 'week' | 'month' | 'quarter'
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(now.getMonth());
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [activeCat, setActiveCat] = useState(null);

  const prevMonthIdx = (selectedMonthIdx + 11) % 12;
  const nextMonthIdx = (selectedMonthIdx + 1) % 12;

  const shiftMonth = (delta) => {
    setActiveCat(null);
    const d = new Date(selectedYear, selectedMonthIdx + delta, 1);
    setSelectedMonthIdx(d.getMonth());
    setSelectedYear(d.getFullYear());
  };

  const filtered = useMemo(() => {
    return (Array.isArray(transactions) ? transactions : []).filter((tx) => {
      const amt = Number(tx.amount) || 0;
      if (flow === 'expense' && amt >= 0) return false;
      if (flow === 'income' && amt <= 0) return false;

      if (!tx.date) return true;
      const d = new Date(tx.date);
      if (Number.isNaN(d.getTime())) return true;

      if (range === 'week') {
        const diffDays = (Date.now() - d.getTime()) / (1000 * 60 * 60 * 24);
        return diffDays >= -1 && diffDays <= 7;
      }
      if (range === 'quarter') {
        const targetQ = Math.floor(selectedMonthIdx / 3);
        const txQ = Math.floor(d.getMonth() / 3);
        return d.getFullYear() === selectedYear && txQ === targetQ;
      }
      return d.getFullYear() === selectedYear && d.getMonth() === selectedMonthIdx;
    });
  }, [transactions, flow, range, selectedMonthIdx, selectedYear]);

  const items = useMemo(() => {
    const totals = {};
    filtered.forEach((tx) => {
      const cat = flow === 'income' ? (tx.merchant || 'Income') : normalizeCategory(tx.category);
      totals[cat] = (totals[cat] || 0) + Math.abs(Number(tx.amount) || 0);
    });

    const list = Object.entries(totals)
      .map(([name, value], idx) => ({
        name,
        value,
        color: getColor(name, idx),
      }))
      .sort((a, b) => b.value - a.value);

    // If empty, provide zeroed starter categories matching the clean 2-col legend style
    if (list.length === 0 && flow === 'expense') {
      return [
        { name: 'Food', value: 0, color: SEGMENT_COLORS.Food },
        { name: 'Rent', value: 0, color: SEGMENT_COLORS.Rent },
        { name: 'Transport', value: 0, color: SEGMENT_COLORS.Transport },
        { name: 'Bills', value: 0, color: SEGMENT_COLORS.Bills },
        { name: 'Health', value: 0, color: SEGMENT_COLORS.Health },
        { name: 'Entertainment', value: 0, color: SEGMENT_COLORS.Entertainment },
        { name: 'Shopping', value: 0, color: SEGMENT_COLORS.Shopping },
        { name: 'Others', value: 0, color: SEGMENT_COLORS.Others },
      ];
    }

    return list;
  }, [filtered, flow]);

  const total = useMemo(() => items.reduce((sum, i) => sum + i.value, 0), [items]);
  const nonZero = items.filter((i) => i.value > 0);
  const selectedItem = activeCat ? items.find((i) => i.name === activeCat) : null;

  // Segmented rounded-cap donut geometry
  const size = 250;
  const stroke = 28;
  const radius = (size - stroke) / 2 - 4;
  const circumference = 2 * Math.PI * radius;
  const gapPx = nonZero.length > 1 ? 34 : 0; // crisp breathing gap between rounded caps

  let cumulativeOffset = 0;
  const segments = nonZero.map((seg) => {
    const rawLen = (seg.value / total) * circumference;
    const drawLen = Math.max(8, rawLen - gapPx);
    const startOffset = cumulativeOffset;
    cumulativeOffset += rawLen;
    return {
      ...seg,
      drawLen,
      startOffset,
    };
  });

  const centerAmount = selectedItem ? selectedItem.value : total;
  const centerLabel = selectedItem ? selectedItem.name : null;

  return (
    <div className="st-page">
      {/* Header */}
      <header className="st-header">
        <button
          type="button"
          className="st-icon-btn"
          onClick={() => navigateTo('dashboard', '/dashboard')}
          aria-label="Back to dashboard"
        >
          <ArrowLeft size={22} strokeWidth={2.1} />
        </button>

        <h1 className="st-title">Statistics</h1>

        <button
          type="button"
          className="st-icon-btn"
          onClick={() => navigateTo('transactions', '/transactions')}
          aria-label="Open transactions history"
        >
          <MoreHorizontal size={22} strokeWidth={2.1} />
        </button>
      </header>

      {/* Filter Row: Flow dropdown + Week/Month/Quarter */}
      <div className="st-controls">
        <div className="st-flow-wrap">
          <select
            className="st-flow-select"
            value={flow}
            onChange={(e) => {
              setFlow(e.target.value);
              setActiveCat(null);
            }}
            aria-label="Statistics type"
          >
            <option value="expense">Expenses</option>
            <option value="income">Income</option>
          </select>
          <ChevronDown size={14} className="st-flow-caret" aria-hidden="true" />
        </div>

        <div className="st-range-seg" role="tablist" aria-label="Time period">
          {[
            { id: 'week', label: 'Week' },
            { id: 'month', label: 'Month' },
            { id: 'quarter', label: 'Quarter' },
          ].map((opt) => {
            const active = range === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`st-range-btn ${active ? 'is-active' : ''}`}
                onClick={() => {
                  setRange(opt.id);
                  setActiveCat(null);
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Horizontal Month Switcher Strip */}
      <div className="st-month-strip" role="navigation" aria-label="Select month">
        <button type="button" className="st-month-item is-muted" onClick={() => shiftMonth(-1)}>
          {MONTH_NAMES[prevMonthIdx]}
        </button>
        <button type="button" className="st-month-item is-current" onClick={() => setActiveCat(null)}>
          {range === 'week'
            ? 'Last 7 days'
            : range === 'quarter'
            ? `Q${Math.floor(selectedMonthIdx / 3) + 1} ${selectedYear}`
            : MONTH_NAMES[selectedMonthIdx]}
        </button>
        <button type="button" className="st-month-item is-muted" onClick={() => shiftMonth(1)}>
          {MONTH_NAMES[nextMonthIdx]}
        </button>
      </div>

      {/* Big Rounded Segmented Donut Ring */}
      <div className="st-ring-stage">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="st-ring-svg"
          role="img"
          aria-label="Category wise spending donut chart"
        >
          {segments.length === 0 ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={theme === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.1)'}
              strokeWidth={stroke}
            />
          ) : (
            segments.map((seg, idx) => {
              const isSelected = activeCat === seg.name;
              const dimmed = activeCat && !isSelected;
              return (
                <motion.circle
                  key={seg.name}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isSelected ? stroke + 4 : stroke}
                  strokeLinecap="round"
                  strokeDasharray={`${seg.drawLen} ${circumference}`}
                  strokeDashoffset={-seg.startOffset}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: dimmed ? 0.32 : 1 }}
                  transition={{ duration: 0.35, delay: idx * 0.04 }}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setActiveCat((prev) => (prev === seg.name ? null : seg.name))}
                />
              );
            })
          )}
        </svg>

        <button
          type="button"
          className="st-ring-center"
          onClick={() => setActiveCat(null)}
        >
          <span className="st-ring-total">{formatCompact(centerAmount, currency)}</span>
          {centerLabel && <span className="st-ring-cat-label">{centerLabel}</span>}
        </button>
      </div>

      {/* 2-Column Category Legend */}
      <div className="st-legend-grid">
        {items.map((item) => {
          const isSelected = activeCat === item.name;
          return (
            <button
              key={item.name}
              type="button"
              className={`st-legend-row ${isSelected ? 'is-active' : ''}`}
              onClick={() =>
                item.value > 0 && setActiveCat((prev) => (prev === item.name ? null : item.name))
              }
            >
              <span className="st-legend-left">
                <span className="st-dot" style={{ backgroundColor: item.color }} />
                <span className="st-legend-name">{item.name}</span>
              </span>
              <span className="st-legend-val">{formatExact(item.value, currency)}</span>
            </button>
          );
        })}
      </div>

      {/* Bottom History Pill Button */}
      <div className="st-history-wrap">
        <button
          type="button"
          className="st-history-btn"
          onClick={() => navigateTo('transactions', '/transactions')}
        >
          History
        </button>
      </div>
    </div>
  );
}
