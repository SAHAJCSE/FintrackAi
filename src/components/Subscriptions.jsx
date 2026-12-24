import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import NumberFlow from '@number-flow/react';
import {
  ArrowLeft,
  ArrowUpDown,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Pause,
  Play,
  Plus,
  Repeat,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { validateAmount, validateRequiredText } from '../utils/validation';
import CategoryIcon, { getCategoryColor } from './CategoryIcon';

const CATEGORIES = ['All', 'Entertainment', 'Food', 'Fitness', 'Productivity', 'Utilities'];

const POPULAR_BRANDS = [
  { name: 'Netflix', category: 'Entertainment', amount: 199 },
  { name: 'JioHotstar', category: 'Entertainment', amount: 299 },
  { name: 'Spotify', category: 'Entertainment', amount: 119 },
  { name: 'YouTube Premium', category: 'Entertainment', amount: 149 },
  { name: 'Amazon Prime', category: 'Entertainment', amount: 299 },
  { name: 'Swiggy One', category: 'Food', amount: 99 },
  { name: 'Zomato Gold', category: 'Food', amount: 99 },
  { name: 'Apple One', category: 'Productivity', amount: 195 },
  { name: 'Canva Pro', category: 'Productivity', amount: 499 },
];

const EMPTY_FORM = {
  name: '',
  category: 'Entertainment',
  amount: '',
  cycle: 'monthly',
  renewalDate: '',
  plan: '',
  paymentMethod: 'UPI AutoPay',
};

function getBrandMeta(name = '', category = '') {
  const n = String(name).toLowerCase();
  if (n.includes('netflix')) return { key: 'netflix', bg: '#111111', fg: '#E50914' };
  if (n.includes('jiohotstar') || n.includes('jio hotstar')) {
    return { key: 'jiohotstar', bg: 'linear-gradient(135deg,#0f3ec7,#e11d74)', fg: '#fde047' };
  }
  if (n.includes('hotstar') || n.includes('disney')) {
    return { key: 'hotstar', bg: 'linear-gradient(135deg,#091f5c,#0b63e5)', fg: '#fbbf24' };
  }
  if (n.includes('spotify')) return { key: 'spotify', bg: '#1DB954', fg: '#041c0d' };
  if (n.includes('youtube')) return { key: 'youtube', bg: '#FF0000', fg: '#ffffff' };
  if (n.includes('prime') || n.includes('amazon')) return { key: 'prime', bg: '#00A8E1', fg: '#ffffff' };
  if (n.includes('swiggy')) return { key: 'swiggy', bg: '#FC8019', fg: '#ffffff' };
  if (n.includes('zomato')) return { key: 'zomato', bg: '#E23744', fg: '#ffffff' };
  if (n.includes('canva')) return { key: 'canva', bg: 'linear-gradient(135deg,#00c4cc,#7d2ae8)', fg: '#ffffff' };
  if (n.includes('apple') || n.includes('icloud')) return { key: 'apple', bg: '#1f2937', fg: '#ffffff' };
  if (n.includes('jio')) return { key: 'jio', bg: '#0f3cc9', fg: '#ffffff' };
  if (n.includes('airtel')) return { key: 'airtel', bg: '#ed1c24', fg: '#ffffff' };
  const color = getCategoryColor(category);
  return { key: 'custom', bg: color, fg: '#ffffff' };
}

function BrandBadge({ name, category, size = 40 }) {
  const meta = getBrandMeta(name, category);
  const iconSize = Math.round(size * 0.54);

  let glyph = null;
  if (meta.key === 'netflix') {
    glyph = (
      <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} aria-hidden="true">
        <path d="M6 3h3.2l5.6 12.2V3H18v18h-3.2L9.2 8.8V21H6V3z" fill="#E50914" />
      </svg>
    );
  } else if (meta.key === 'jiohotstar' || meta.key === 'hotstar') {
    glyph = (
      <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} aria-hidden="true">
        <path d="M12 2.5l2.6 6.2 6.6.6-5 4.4 1.5 6.5L12 16.7 6.3 20.2l1.5-6.5-5-4.4 6.6-.6L12 2.5z" fill="#fde047" />
      </svg>
    );
  } else if (meta.key === 'spotify') {
    glyph = (
      <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} fill="none" stroke="#041c0d" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <path d="M4.5 9.2c4.8-1.4 10.6-1 15 1.3" />
        <path d="M6 13c3.9-1.1 8.5-.7 12.1 1.1" />
        <path d="M7.5 16.7c3-.8 6.4-.5 9.2.9" />
      </svg>
    );
  } else if (meta.key === 'youtube') {
    glyph = (
      <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} aria-hidden="true">
        <polygon points="9.5 7.5 17 12 9.5 16.5 9.5 7.5" fill="#ffffff" />
      </svg>
    );
  } else if (meta.key === 'prime') {
    glyph = <span style={{ fontSize: Math.round(size * 0.34), fontWeight: 900 }}>P</span>;
  } else if (meta.key === 'swiggy') {
    glyph = <span style={{ fontSize: Math.round(size * 0.4), fontWeight: 900 }}>S</span>;
  } else if (meta.key === 'zomato') {
    glyph = <span style={{ fontSize: Math.round(size * 0.36), fontWeight: 900, fontStyle: 'italic' }}>Z</span>;
  } else if (meta.key === 'jio') {
    glyph = <span style={{ fontSize: Math.round(size * 0.28), fontWeight: 900 }}>Jio</span>;
  } else if (meta.key === 'airtel') {
    glyph = <span style={{ fontSize: Math.round(size * 0.38), fontWeight: 900 }}>a</span>;
  } else if (meta.key === 'canva') {
    glyph = <span style={{ fontSize: Math.round(size * 0.38), fontWeight: 800, fontStyle: 'italic' }}>C</span>;
  } else if (meta.key === 'apple') {
    glyph = <span style={{ fontSize: Math.round(size * 0.38), fontWeight: 800 }}></span>;
  } else {
    glyph = <CategoryIcon category={category} size={Math.round(size * 0.45)} color={meta.fg} />;
  }

  return (
    <span
      className="subx-brand-circle"
      style={{ width: size, height: size, background: meta.bg, color: meta.fg }}
      aria-hidden="true"
    >
      {glyph}
    </span>
  );
}

function getMonthlyEquivalent(sub) {
  const amt = Number(sub?.amount) || 0;
  if (sub?.cycle === 'yearly') return amt / 12;
  if (sub?.cycle === 'quarterly') return amt / 3;
  return amt;
}

function formatMoney(amount, currency = 'INR') {
  const num = Number(amount) || 0;
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: num % 1 === 0 ? 0 : 2,
    }).format(num);
  } catch {
    return `₹${Math.round(num).toLocaleString('en-IN')}`;
  }
}

function formatCycleShort(cycle) {
  if (cycle === 'yearly') return '/yr';
  if (cycle === 'quarterly') return '/qtr';
  return '/mo';
}

function MetricRing({ percent, color, valueLabel, title, sublabel }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(6, Math.min(100, Number(percent) || 0));
  const offset = c - (clamped / 100) * c;

  return (
    <div className="subx-ring-item">
      <div className="subx-ring-svg-wrap">
        <svg viewBox="0 0 76 76" className="subx-ring-svg" aria-hidden="true">
          <circle cx="38" cy="38" r={r} className="subx-ring-track" />
          <motion.circle
            cx="38"
            cy="38"
            r={r}
            className="subx-ring-progress"
            stroke={color}
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>
        <span className="subx-ring-center">{valueLabel}</span>
      </div>
      <div className="subx-ring-meta">
        <strong>{title}</strong>
        <span>{sublabel}</span>
      </div>
    </div>
  );
}

export default function Subscriptions({ onBackToDashboard }) {
  const {
    subscriptions = [],
    onboarding,
    addSubscription,
    updateSubscription,
    removeSubscription,
    toggleSubscriptionPause,
    navigateTo,
    showToast,
  } = useFinance();

  const currency = onboarding?.currency || 'INR';
  const [hideAmount, setHideAmount] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeOnly, setActiveOnly] = useState(false);
  const [sortDesc, setSortDesc] = useState(true);
  const [hoveredPlanIndex, setHoveredPlanIndex] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    if (!modalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const activeSubs = useMemo(
    () => subscriptions.filter((s) => s.status !== 'paused'),
    [subscriptions]
  );

  const monthlyAvg = useMemo(
    () => activeSubs.reduce((sum, sub) => sum + getMonthlyEquivalent(sub), 0),
    [activeSubs]
  );

  const dueThisMonth = useMemo(() => {
    const currentMonth = new Date().getMonth();
    return activeSubs.reduce((sum, sub) => {
      const amt = Number(sub.amount) || 0;
      if (sub.cycle === 'yearly') {
        const d = sub.renewalDate ? new Date(sub.renewalDate) : null;
        return d && !Number.isNaN(d.getTime()) && d.getMonth() === currentMonth ? sum + amt : sum;
      }
      return sum + amt;
    }, 0);
  }, [activeSubs]);

  const dailyAvg = monthlyAvg / 30;
  const activeSharePct = subscriptions.length > 0
    ? Math.round((activeSubs.length / subscriptions.length) * 100)
    : 0;

  const dueRatioPct = monthlyAvg > 0
    ? Math.min(100, Math.round((dueThisMonth / Math.max(monthlyAvg, 1)) * 75))
    : 0;

  // Graph data for active plans (monthly equivalent sorted descending, top 7)
  const chartPlans = useMemo(() => {
    return [...activeSubs]
      .map((sub) => ({
        id: sub.id || sub.name,
        name: sub.name,
        category: sub.category || 'General',
        monthly: getMonthlyEquivalent(sub),
      }))
      .sort((a, b) => b.monthly - a.monthly)
      .slice(0, 7);
  }, [activeSubs]);

  const maxChartVal = useMemo(
    () => Math.max(...chartPlans.map((p) => p.monthly), 1),
    [chartPlans]
  );

  const filteredSubs = useMemo(() => {
    const base = subscriptions.filter((s) => {
      if (activeOnly && s.status === 'paused') return false;
      if (selectedCategory !== 'All' && (s.category || 'Entertainment') !== selectedCategory) {
        return false;
      }
      return true;
    });

    return [...base].sort((a, b) => {
      const diff = getMonthlyEquivalent(b) - getMonthlyEquivalent(a);
      return sortDesc ? diff : -diff;
    });
  }, [subscriptions, activeOnly, selectedCategory, sortDesc]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (sub) => {
    setEditingId(sub.id);
    setForm({
      name: sub.name || '',
      category: sub.category || 'Entertainment',
      amount: sub.amount || '',
      cycle: sub.cycle || 'monthly',
      renewalDate: sub.renewalDate || '',
      plan: sub.plan || '',
      paymentMethod: sub.paymentMethod || 'UPI AutoPay',
    });
    setModalOpen(true);
  };

  const handleQuickPick = (brand) => {
    setForm((prev) => ({
      ...prev,
      name: brand.name,
      category: brand.category,
      amount: String(brand.amount),
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    const nameCheck = validateRequiredText(form.name, 'Service name');
    if (!nameCheck.valid) return showToast?.(nameCheck.error, 'error');
    const amountCheck = validateAmount(form.amount, 'Amount');
    if (!amountCheck.valid) return showToast?.(amountCheck.error, 'error');

    const payload = {
      ...form,
      name: nameCheck.value,
      amount: amountCheck.value,
      plan: form.plan || 'Standard',
      color: getCategoryColor(form.category),
      status: 'active',
    };

    if (editingId) {
      updateSubscription(editingId, payload);
      showToast?.(`Updated ${payload.name}`, 'success');
    } else {
      addSubscription(payload);
      showToast?.(`Added ${payload.name}`, 'success');
    }
    setModalOpen(false);
  };

  const handleDelete = () => {
    if (!editingId) return;
    const sub = subscriptions.find((s) => s.id === editingId);
    removeSubscription(editingId);
    showToast?.(`Deleted ${sub?.name || 'subscription'}`, 'info');
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    if (subscriptions.length === 0) {
      showToast?.('Add a subscription before exporting.', 'info');
      return;
    }
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Name', 'Category', 'Price', 'Cycle', 'Monthly Equivalent', 'Status', 'Renewal Date'],
      ...subscriptions.map((s) => [
        s.name,
        s.category || 'Entertainment',
        Number(s.amount || 0).toFixed(2),
        s.cycle || 'monthly',
        getMonthlyEquivalent(s).toFixed(2),
        s.status || 'active',
        s.renewalDate || '',
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fintrack-subscriptions-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast?.('Exported subscriptions CSV.', 'success');
  };

  const handleBack = onBackToDashboard || (() => navigateTo('dashboard', '/dashboard'));

  return (
    <div className="subx-page">
      {/* Minimal Header */}
      <header className="subx-header">
        <div className="subx-header-left">
          <button
            type="button"
            className="subx-back-btn"
            onClick={handleBack}
            aria-label="Back to dashboard"
          >
            <ArrowLeft size={17} strokeWidth={2.2} />
          </button>
          <h1 className="subx-title">Subscriptions</h1>
        </div>
        <span className="subx-pill-count">{activeSubs.length} active</span>
      </header>

      {/* Hero Monthly Spend */}
      <section className="subx-hero" aria-label="Monthly subscription spend">
        <span className="subx-hero-label">Monthly average</span>
        <div className="subx-hero-value-row">
          <strong className="subx-hero-amount">
            {hideAmount ? (
              '₹ •••••'
            ) : (
              <NumberFlow
                value={Math.round(monthlyAvg)}
                format={{ style: 'currency', currency, maximumFractionDigits: 0 }}
              />
            )}
          </strong>
          <button
            type="button"
            className="bank-eye-toggle"
            onClick={() => setHideAmount((p) => !p)}
            aria-label={hideAmount ? 'Show amount' : 'Hide amount'}
          >
            {hideAmount ? <Eye size={17} /> : <EyeOff size={17} />}
          </button>
        </div>
      </section>

      {/* Necessary Circle Action Buttons with Label Below */}
      <div className="subx-circle-actions" role="toolbar" aria-label="Subscription quick actions">
        <button type="button" className="subx-circle-action" onClick={openAdd}>
          <span className="subx-circle-icon">
            <Plus size={19} strokeWidth={2.4} />
          </span>
          <span className="subx-circle-label">Add</span>
        </button>

        <button
          type="button"
          className={`subx-circle-action ${activeOnly ? 'is-active' : ''}`}
          onClick={() => setActiveOnly((p) => !p)}
        >
          <span className="subx-circle-icon">
            <CheckCircle2 size={18} strokeWidth={2.2} />
          </span>
          <span className="subx-circle-label">{activeOnly ? 'Active' : 'All'}</span>
        </button>

        <button
          type="button"
          className="subx-circle-action"
          onClick={() => setSortDesc((p) => !p)}
        >
          <span className="subx-circle-icon">
            <ArrowUpDown size={18} strokeWidth={2.2} />
          </span>
          <span className="subx-circle-label">{sortDesc ? 'High' : 'Low'}</span>
        </button>

        <button type="button" className="subx-circle-action" onClick={handleExportCsv}>
          <span className="subx-circle-icon">
            <Download size={18} strokeWidth={2.2} />
          </span>
          <span className="subx-circle-label">Export</span>
        </button>
      </div>

      {/* Single Card: Circular Monthly Averages + Active Plans Graph Chart */}
      <section className="subx-insight-card" aria-label="Monthly averages and active plans graph">
        <div className="subx-circles-column">
          <div className="subx-insight-head">
            <h2>Averages &amp; Active Share</h2>
            <span>{formatMoney(monthlyAvg * 12, currency)} / yr</span>
          </div>

          <div className="subx-rings-grid">
            <MetricRing
              percent={Math.min(100, Math.round((monthlyAvg / 5000) * 100) || 12)}
              color="#84cc16"
              valueLabel={hideAmount ? '••' : formatMoney(monthlyAvg, currency)}
              title="Monthly Avg"
              sublabel={`${formatMoney(dailyAvg, currency)} / day`}
            />

            <MetricRing
              percent={dueRatioPct}
              color="#3b82f6"
              valueLabel={hideAmount ? '••' : formatMoney(dueThisMonth, currency)}
              title="This Month"
              sublabel="Scheduled due"
            />

            <MetricRing
              percent={activeSharePct}
              color="#a855f7"
              valueLabel={`${activeSubs.length}`}
              title="Active Plans"
              sublabel={`${activeSharePct}% of total`}
            />
          </div>
        </div>

        <div className="subx-chart-column">
          <div className="subx-insight-head">
            <h2>Active Plans Graph</h2>
            <span>
              {hoveredPlanIndex !== null && chartPlans[hoveredPlanIndex]
                ? `${chartPlans[hoveredPlanIndex].name} · ${formatMoney(chartPlans[hoveredPlanIndex].monthly, currency)}/mo`
                : `${chartPlans.length} active`}
            </span>
          </div>

          {chartPlans.length === 0 ? (
            <div className="subx-chart-empty">
              <Repeat size={20} />
              <span>Add an active plan to view graph</span>
            </div>
          ) : (
            <div className="subx-chart-wrap">
              <svg viewBox="0 0 320 132" className="subx-svg-chart" role="img" aria-label="Active plans monthly cost graph">
                <defs>
                  <linearGradient id="subxAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a3e635" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#a3e635" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Subtle horizontal baseline grid */}
                <line x1="12" y1="22" x2="308" y2="22" className="subx-grid-line" />
                <line x1="12" y1="62" x2="308" y2="62" className="subx-grid-line" />
                <line x1="12" y1="102" x2="308" y2="102" className="subx-grid-line" />

                {/* Area + Smooth trend path when >= 2 plans */}
                {chartPlans.length >= 2 && (() => {
                  const slot = 296 / chartPlans.length;
                  const pts = chartPlans.map((p, i) => {
                    const x = 12 + slot * i + slot / 2;
                    const y = 102 - Math.round((p.monthly / maxChartVal) * 76);
                    return [x, y];
                  });
                  const linePath = pts.map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');
                  const areaPath = `${linePath} L ${pts[pts.length - 1][0]} 102 L ${pts[0][0]} 102 Z`;
                  return (
                    <>
                      <path d={areaPath} fill="url(#subxAreaGrad)" />
                      <path d={linePath} fill="none" stroke="#84cc16" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    </>
                  );
                })()}

                {/* Bars + Interactive Nodes */}
                {chartPlans.map((plan, idx) => {
                  const slot = 296 / chartPlans.length;
                  const cx = 12 + slot * idx + slot / 2;
                  const barW = Math.min(22, Math.max(10, slot * 0.42));
                  const barH = Math.max(8, Math.round((plan.monthly / maxChartVal) * 76));
                  const topY = 102 - barH;
                  const isHovered = hoveredPlanIndex === idx;

                  return (
                    <g
                      key={plan.id}
                      onMouseEnter={() => setHoveredPlanIndex(idx)}
                      onMouseLeave={() => setHoveredPlanIndex(null)}
                      onClick={() => setHoveredPlanIndex(idx)}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect
                        x={cx - barW / 2}
                        y={topY}
                        width={barW}
                        height={barH}
                        rx={6}
                        className={`subx-chart-bar ${isHovered ? 'is-hovered' : ''}`}
                      />
                      <circle
                        cx={cx}
                        cy={topY}
                        r={isHovered ? 5 : 3.5}
                        fill="#052e16"
                        stroke="#a3e635"
                        strokeWidth="2"
                      />
                      <text
                        x={cx}
                        y="120"
                        textAnchor="middle"
                        className="subx-chart-xlabel"
                      >
                        {plan.name.slice(0, 6)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>
      </section>

      {/* Minimal Category Filter */}
      <div className="subx-cat-tabs" role="tablist" aria-label="Categories">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={selectedCategory === cat}
            className={`subx-cat-tab ${selectedCategory === cat ? 'is-active' : ''}`}
            onClick={() => setSelectedCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Minimal Active Plans List: Icon · Name · Category · Price */}
      <section className="subx-section" aria-label="Subscription plans">
        {filteredSubs.length === 0 ? (
          <div className="subx-empty">
            <p>
              {subscriptions.length === 0
                ? 'No subscriptions yet. Tap + Add to track Netflix, Spotify, or recurring bills.'
                : 'No plans in this category.'}
            </p>
            <button type="button" className="subx-empty-cta" onClick={openAdd}>
              Add Subscription
            </button>
          </div>
        ) : (
          <div className="subx-list-card">
            {filteredSubs.map((sub) => {
              const isPaused = sub.status === 'paused';
              return (
                <div
                  key={sub.id || sub.name}
                  className={`subx-row ${isPaused ? 'is-paused' : ''}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => openEdit(sub)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openEdit(sub);
                    }
                  }}
                >
                  <BrandBadge name={sub.name} category={sub.category} size={40} />

                  <div className="subx-row-mid">
                    <span className="subx-row-name">{sub.name}</span>
                    <span className="subx-row-sub">
                      {sub.category || 'Entertainment'}
                      {isPaused ? ' · Paused' : ''}
                    </span>
                  </div>

                  <div className="subx-row-right">
                    <span className="subx-row-price">
                      {hideAmount ? '₹ •••' : formatMoney(sub.amount, currency)}
                    </span>
                    <span className="subx-row-cycle">{formatCycleShort(sub.cycle)}</span>
                  </div>

                  <button
                    type="button"
                    className="subx-row-pause-circle"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSubscriptionPause(sub.id);
                    }}
                    aria-label={isPaused ? `Resume ${sub.name}` : `Pause ${sub.name}`}
                    title={isPaused ? 'Resume' : 'Pause'}
                  >
                    {isPaused ? <Play size={14} /> : <Pause size={14} />}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add / Edit Modal Sheet */}
      <AnimatePresence>
        {modalOpen && (
          <>
            <motion.div
              className="subx-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
            />
            <div className="subx-modal-positioner">
              <motion.form
                className="subx-modal-sheet"
                onSubmit={handleSave}
                noValidate
                initial={{ y: 36, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 36, opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="subx-modal-handle" aria-hidden="true" />
                <div className="subx-modal-head">
                  <h2>{editingId ? 'Edit Subscription' : 'New Subscription'}</h2>
                  <button
                    type="button"
                    className="subx-modal-close"
                    onClick={() => setModalOpen(false)}
                    aria-label="Close"
                  >
                    <X size={18} />
                  </button>
                </div>

                {!editingId && (
                  <div className="subx-quick-brands">
                    {POPULAR_BRANDS.map((brand) => (
                      <button
                        key={brand.name}
                        type="button"
                        className={`subx-qb-item ${form.name === brand.name ? 'is-active' : ''}`}
                        onClick={() => handleQuickPick(brand)}
                      >
                        <BrandBadge name={brand.name} category={brand.category} size={30} />
                        <span>{brand.name.replace(' Premium', '').replace('Amazon ', '')}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="subx-form-fields">
                  <label>
                    <span>Service Name</span>
                    <input
                      type="text"
                      placeholder="e.g. Netflix, JioHotstar, Spotify"
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      required
                    />
                  </label>

                  <div className="subx-form-row">
                    <label>
                      <span>Price (₹)</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        placeholder="0.00"
                        value={form.amount}
                        onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                        required
                      />
                    </label>
                    <label>
                      <span>Cycle</span>
                      <select
                        value={form.cycle}
                        onChange={(e) => setForm((p) => ({ ...p, cycle: e.target.value }))}
                      >
                        <option value="monthly">Monthly</option>
                        <option value="quarterly">Quarterly</option>
                        <option value="yearly">Yearly</option>
                      </select>
                    </label>
                  </div>

                  <div className="subx-form-row">
                    <label>
                      <span>Category</span>
                      <select
                        value={form.category}
                        onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                      >
                        {CATEGORIES.slice(1).map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Renewal Date</span>
                      <input
                        type="date"
                        value={form.renewalDate}
                        onChange={(e) => setForm((p) => ({ ...p, renewalDate: e.target.value }))}
                      />
                    </label>
                  </div>
                </div>

                <button type="submit" className="subx-save-btn">
                  {editingId ? 'Save Changes' : 'Add Subscription'}
                </button>

                {editingId && (
                  <div className="subx-modal-extra">
                    <button
                      type="button"
                      onClick={() => {
                        toggleSubscriptionPause(editingId);
                        setModalOpen(false);
                      }}
                    >
                      {subscriptions.find((s) => s.id === editingId)?.status === 'paused' ? 'Resume' : 'Pause'}
                    </button>
                    <button type="button" className="is-danger" onClick={handleDelete}>
                      Delete
                    </button>
                  </div>
                )}
              </motion.form>
            </div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
