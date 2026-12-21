import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import NumberFlow from '@number-flow/react';
import {
  ArrowUpRight,
  ArrowDownRight,
  Trophy,
  Wallet,
  TrendingUp,
  PieChart,
  Repeat,
  Users,
  ChevronRight,
  ShieldCheck,
  Target,
  Sparkles,
} from 'lucide-react';
import { calculateFinancialSummary, normalizeCategory } from '../utils/finance';
import { useFinance } from '../context/FinanceContext';
import { translate } from '../utils/i18n';

function formatMoney(value, currency = 'INR') {
  const abs = Math.abs(Number(value) || 0);
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(abs);
  } catch {
    return `₹${Math.round(abs).toLocaleString('en-IN')}`;
  }
}

function clamp(n, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function RingNode({ score, color, label, active, onClick, className, delay = 0, loaded = true }) {
  const size = 68;
  const stroke = 5.5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const targetVal = loaded ? clamp(score) : 0;
  const dash = (targetVal / 100) * circ;

  return (
    <motion.button
      type="button"
      className={`fh-ring-node ${className} ${active ? 'is-active' : ''}`}
      onClick={onClick}
      initial={{ opacity: 0, scale: 0.72 }}
      animate={{ opacity: 1, scale: active ? 1.09 : 1 }}
      transition={{ duration: 0.52, delay, ease: [0.22, 1, 0.36, 1] }}
      whileTap={{ scale: 0.94 }}
      style={{
        borderColor: color,
        boxShadow: active
          ? `0 0 0 3px ${color}33, 0 8px 20px ${color}40`
          : `0 0 0 2px ${color}26, 0 4px 12px ${color}1f`,
      }}
      aria-label={`${label} score ${score}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="var(--fh-node-bg)"
          stroke={color}
          strokeOpacity="0.22"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: circ - dash }}
          transition={{ duration: 1.05, delay: delay + 0.08, ease: [0.22, 1, 0.36, 1] }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="fh-ring-val" style={{ color }}>
        <NumberFlow value={targetVal} />
      </span>
    </motion.button>
  );
}

function FinancialHealth({ transactions: propTransactions }) {
  const finance = useFinance();
  const t = (text) => translate(text, finance.language);
  const currency = finance.onboarding?.currency || 'INR';
  const transactions = propTransactions || finance.transactions || [];
  const subscriptions = finance.subscriptions || [];
  const budgetUsage = finance.budgetUsage || {};
  const navigateTo = finance.navigateTo;

  const summary = useMemo(() => calculateFinancialSummary(transactions), [transactions]);
  const hasTransactions = transactions.length > 0;

  // Derive 4 clear pillar scores from real transaction & subscription data
  const metrics = useMemo(() => {
    const income = summary.totalIncome || 0;
    const spent = summary.totalExpenses || 0;
    const savings = Math.max(0, income - spent);
    const savingsRate = income > 0 ? Math.round(((income - spent) / income) * 100) : 0;
    const expenseRatio = income > 0 ? (spent / income) * 100 : hasTransactions ? 100 : 0;

    // 1. Budgeting score (Top node) — expense control vs income + over-budget categories
    const overBudgets = Object.values(budgetUsage).filter((u) => u?.isOver).length;
    const budgetScore = !hasTransactions
      ? 0
      : clamp(100 - Math.max(0, expenseRatio - 55) * 1.4 - overBudgets * 10, 12, 98);

    // 2. Savings score (Bottom node)
    const savingsScore = !hasTransactions
      ? 0
      : savingsRate >= 30
      ? clamp(86 + (savingsRate - 30) * 0.4, 86, 98)
      : savingsRate >= 0
      ? clamp(38 + (savingsRate / 30) * 48, 25, 86)
      : clamp(20 + savingsRate * 0.5, 5, 25);

    // 3. Investments / Growth score (Left purple node) — looks at Investment tx + positive surplus
    const investTotal = transactions
      .filter((tx) => /invest|stock|mutual|sip|fd|etf/i.test(`${tx.category || ''} ${tx.merchant || ''}`))
      .reduce((sum, tx) => sum + Math.abs(Number(tx.amount) || 0), 0);
    const investRatio = income > 0 ? (investTotal / income) * 100 : 0;
    const investmentsScore = !hasTransactions
      ? 0
      : investTotal > 0
      ? clamp(62 + investRatio * 1.6, 58, 96)
      : clamp(45 + Math.max(0, savingsRate) * 0.9, 30, 82);

    // 4. Debt & Fixed Bills health (Right green node) — active recurring burden
    const activeSubTotal = (Array.isArray(subscriptions) ? subscriptions : [])
      .filter((s) => s.status !== 'Paused' && s.status !== 'Cancelled')
      .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
    const fixedBurden = income > 0 ? (activeSubTotal / income) * 100 : 0;
    const debtScore = !hasTransactions
      ? 0
      : clamp(94 - fixedBurden * 1.35 - (summary.totalBalance < 0 ? 28 : 0), 18, 98);

    // Overall score weighted from real pillars (matches summary.healthScore closely)
    const overall = !hasTransactions
      ? 0
      : clamp(
          summary.healthScore ||
            budgetScore * 0.28 + savingsScore * 0.3 + investmentsScore * 0.18 + debtScore * 0.24
        );

    // Month-over-Month net cash flow trend
    const now = new Date();
    const curKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    let curNet = 0;
    let prevNet = 0;
    const catTotals = {};
    transactions.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      const d = String(tx.date || '');
      if (d.startsWith(curKey)) curNet += amt;
      else if (d.startsWith(prevKey)) prevNet += amt;
      if (amt < 0) {
        const c = normalizeCategory(tx.category);
        catTotals[c] = (catTotals[c] || 0) + Math.abs(amt);
      }
    });

    const momPct =
      prevNet !== 0
        ? Math.round(((curNet - prevNet) / Math.abs(prevNet)) * 100)
        : savingsRate;

    const topCategoryEntry = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0] || null;

    return {
      overall,
      income,
      spent,
      savings,
      savingsRate,
      expenseRatio: Math.round(expenseRatio),
      budgetScore,
      savingsScore,
      investmentsScore,
      debtScore,
      activeSubTotal,
      investTotal,
      momPct,
      hasPrevMonth: prevNet !== 0,
      topCategory: topCategoryEntry ? { name: topCategoryEntry[0], amount: topCategoryEntry[1] } : null,
    };
  }, [summary, transactions, subscriptions, budgetUsage, hasTransactions]);

  const [selectedPillar, setSelectedPillar] = useState('savings');
  const [chartLoaded, setChartLoaded] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setChartLoaded(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const statusLabel = !hasTransactions
    ? 'NO DATA YET'
    : metrics.overall >= 82
    ? 'EXCELLENT'
    : metrics.overall >= 65
    ? 'VERY GOOD'
    : metrics.overall >= 45
    ? 'STEADY'
    : 'NEEDS CARE';

  const tierTitle = !hasTransactions
    ? t('Start Tracking')
    : metrics.overall >= 82
    ? t('Top Tier')
    : metrics.overall >= 65
    ? t('Very Good')
    : metrics.overall >= 45
    ? t('Steady')
    : t('Building');

  const tierSub = !hasTransactions
    ? t('Add your first entry')
    : metrics.overall >= 82
    ? `${t('Savings rate')} ${metrics.savingsRate}%`
    : metrics.overall >= 65
    ? t('Above average pace')
    : t('Room to optimize');

  const pillars = [
    {
      id: 'budget',
      label: 'Budgeting',
      score: metrics.budgetScore,
      color: '#0ea5e9',
      note: `${metrics.expenseRatio}% of income spent`,
      Icon: Target,
    },
    {
      id: 'investments',
      label: 'Investments',
      score: metrics.investmentsScore,
      color: '#a855f7',
      note: metrics.investTotal > 0 ? `${formatMoney(metrics.investTotal, currency)} invested` : 'Track surplus growth',
      Icon: Sparkles,
    },
    {
      id: 'debts',
      label: 'Debts',
      score: metrics.debtScore,
      color: '#f97316',
      note: metrics.activeSubTotal > 0 ? `${formatMoney(metrics.activeSubTotal, currency)}/mo recurring` : 'Low recurring burden',
      Icon: ShieldCheck,
    },
    {
      id: 'savings',
      label: 'Savings',
      score: metrics.savingsScore,
      color: '#10b981',
      note: `${metrics.savingsRate}% savings rate`,
      Icon: Wallet,
    },
  ];

  const trendPositive = metrics.momPct >= 0;

  return (
    <div className="fh-page">
      {/* Decorative soft ambient blobs (matches reference mint aura) */}
      <div className="fh-bg-blob fh-blob-1" aria-hidden="true" />
      <div className="fh-bg-blob fh-blob-2" aria-hidden="true" />

      <div className="fh-shell">
        {/* Status headline only — top "FINANCIAL HEALTH SCORE" heading removed per request */}
        <motion.div
          className="fh-status-head"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <span className="fh-status-text">{t(statusLabel)}</span>
        </motion.div>

        {/* Orbital Radial Score Constellation */}
        <section className="fh-orbit-stage" aria-label="Health score constellation">
          {/* Decorative glowing pastel bubbles */}
          <span className="fh-dot fh-dot-1" aria-hidden="true" />
          <span className="fh-dot fh-dot-2" aria-hidden="true" />
          <span className="fh-dot fh-dot-3" aria-hidden="true" />
          <span className="fh-dot fh-dot-4" aria-hidden="true" />
          <span className="fh-dot fh-dot-5" aria-hidden="true" />
          <span className="fh-dot fh-dot-6" aria-hidden="true" />
          <span className="fh-dot fh-dot-7" aria-hidden="true" />
          <span className="fh-dot fh-dot-8" aria-hidden="true" />
          <span className="fh-dot fh-dot-9" aria-hidden="true" />
          <span className="fh-dot fh-dot-10" aria-hidden="true" />
          <span className="fh-dot fh-dot-11" aria-hidden="true" />
          <span className="fh-dot fh-dot-12" aria-hidden="true" />

          {/* Curved Arc Labels matching reference image */}
          <svg className="fh-arc-svg" viewBox="0 0 340 340" aria-hidden="true">
            <defs>
              <linearGradient id="fhOrbitGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0ea5e9" />
                <stop offset="35%" stopColor="#a855f7" />
                <stop offset="70%" stopColor="#f97316" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
              <path id="fhArcTop" d="M 88 16 A 162 162 0 0 1 252 16" />
              <path id="fhArcLeft" d="M 52 246 A 136 136 0 0 1 52 94" />
              <path id="fhArcRight" d="M 288 94 A 136 136 0 0 1 288 246" />
              <path id="fhArcBottom" d="M 88 294 A 136 136 0 0 0 252 294" />
            </defs>
            {/* Animated outer multi-color chart border drawing from 0 to score */}
            <circle
              cx="170"
              cy="170"
              r="94"
              fill="none"
              stroke="url(#fhOrbitGrad)"
              strokeOpacity="0.16"
              strokeWidth="7"
            />
            <motion.circle
              cx="170"
              cy="170"
              r="94"
              fill="none"
              stroke="url(#fhOrbitGrad)"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 94}`}
              initial={{ strokeDashoffset: 2 * Math.PI * 94 }}
              animate={{
                strokeDashoffset:
                  2 * Math.PI * 94 * (1 - (chartLoaded ? clamp(metrics.overall) : 0) / 100),
              }}
              transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
              transform="rotate(-90 170 170)"
            />
            <text className="fh-arc-label" style={{ fill: '#0ea5e9' }}>
              <textPath href="#fhArcTop" startOffset="50%" textAnchor="middle">
                BUDGETING
              </textPath>
            </text>
            <text className="fh-arc-label" style={{ fill: '#a855f7' }}>
              <textPath href="#fhArcLeft" startOffset="50%" textAnchor="middle">
                INVESTMENTS
              </textPath>
            </text>
            <text className="fh-arc-label" style={{ fill: '#f97316' }}>
              <textPath href="#fhArcRight" startOffset="50%" textAnchor="middle">
                DEBTS
              </textPath>
            </text>
            <text className="fh-arc-label" style={{ fill: '#10b981' }}>
              <textPath href="#fhArcBottom" startOffset="50%" textAnchor="middle">
                SAVINGS
              </textPath>
            </text>
          </svg>

          {/* Center Score */}
          <motion.div
            className="fh-center-score"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="fh-big-num">
              <NumberFlow value={chartLoaded ? metrics.overall : 0} />
            </span>
            <span className="fh-out-of">/100</span>
          </motion.div>

          {/* 4 Distinct-Colored Orbital Progress Ring Nodes */}
          <RingNode
            score={metrics.budgetScore}
            color="#0ea5e9"
            label="Budgeting"
            active={selectedPillar === 'budget'}
            onClick={() => setSelectedPillar('budget')}
            className="is-top"
            delay={0.05}
            loaded={chartLoaded}
          />
          <RingNode
            score={metrics.investmentsScore}
            color="#a855f7"
            label="Investments"
            active={selectedPillar === 'investments'}
            onClick={() => setSelectedPillar('investments')}
            className="is-left"
            delay={0.14}
            loaded={chartLoaded}
          />
          <RingNode
            score={metrics.debtScore}
            color="#f97316"
            label="Debts"
            active={selectedPillar === 'debts'}
            onClick={() => setSelectedPillar('debts')}
            className="is-right"
            delay={0.22}
            loaded={chartLoaded}
          />
          <RingNode
            score={metrics.savingsScore}
            color="#10b981"
            label="Savings"
            active={selectedPillar === 'savings'}
            onClick={() => setSelectedPillar('savings')}
            className="is-bottom"
            delay={0.3}
            loaded={chartLoaded}
          />
        </section>

        {/* Split Trend + Trophy Banner (matches reference horizontal pill card) */}
        <motion.section
          className="fh-banner"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.08 }}
        >
          <div className="fh-banner-half">
            <span className={`fh-banner-icon ${trendPositive ? 'is-up' : 'is-down'}`}>
              {trendPositive ? <ArrowUpRight size={22} strokeWidth={2.6} /> : <ArrowDownRight size={22} strokeWidth={2.6} />}
            </span>
            <div className="fh-banner-copy">
              <strong className={trendPositive ? 'is-pos' : 'is-neg'}>
                {metrics.momPct > 0 ? '+' : ''}
                {metrics.momPct}% {metrics.hasPrevMonth ? 'MoM' : 'Saved'}
              </strong>
              <span>
                {!hasTransactions
                  ? t('Log entries to unlock trend')
                  : trendPositive
                  ? t('Your finances are improving!')
                  : t('Watch recent spending')}
              </span>
            </div>
          </div>

          <span className="fh-banner-divider" aria-hidden="true" />

          <div className="fh-banner-half is-right">
            <div className="fh-banner-copy">
              <strong>{tierTitle}</strong>
              <span>{tierSub}</span>
            </div>
            <span className="fh-banner-icon is-trophy">
              <Trophy size={20} strokeWidth={2.2} />
            </span>
          </div>
        </motion.section>

        {/* 2-Column KPI Cards (matches reference bottom row) */}
        <section className="fh-kpi-row">
          <div className="fh-kpi-card">
            <div className="fh-kpi-top">
              <span className="fh-kpi-badge">
                <Wallet size={18} strokeWidth={2.2} />
              </span>
              <span className="fh-kpi-label">{t('Total Spending')}</span>
            </div>
            <strong className="fh-kpi-value">{formatMoney(metrics.spent, currency)}</strong>
          </div>

          <div className="fh-kpi-card">
            <div className="fh-kpi-top">
              <span className="fh-kpi-badge">
                <TrendingUp size={18} strokeWidth={2.2} />
              </span>
              <span className="fh-kpi-label">{t('Total Savings')}</span>
            </div>
            <strong className="fh-kpi-value">{formatMoney(metrics.savings, currency)}</strong>
          </div>
        </section>

        {/* Structured Cash Flow Strip */}
        <section className="fh-mini-strip">
          <div>
            <span>{t('Income')}</span>
            <strong>{formatMoney(metrics.income, currency)}</strong>
          </div>
          <div>
            <span>{t('Net Flow')}</span>
            <strong className={summary.totalBalance >= 0 ? 'is-pos' : 'is-neg'}>
              {summary.totalBalance >= 0 ? '+' : '-'}
              {formatMoney(summary.totalBalance, currency)}
            </strong>
          </div>
          <div>
            <span>{t('Top Spend')}</span>
            <strong>{metrics.topCategory ? metrics.topCategory.name : '—'}</strong>
          </div>
        </section>

        {/* Structured 2x2 Pillar Breakdown */}
        <section className="fh-pillars-grid" aria-label="Score breakdown">
          {pillars.map((p) => {
            const Icon = p.Icon;
            const active = selectedPillar === p.id;
            return (
              <button
                key={p.id}
                type="button"
                className={`fh-pillar-card ${active ? 'is-active' : ''}`}
                onClick={() => setSelectedPillar(p.id)}
              >
                <div className="fh-pillar-head">
                  <span
                    className="fh-pillar-icon"
                    style={{ background: `${p.color}20`, color: p.color }}
                  >
                    <Icon size={16} strokeWidth={2.2} />
                  </span>
                  <strong className="fh-pillar-score" style={{ color: p.color }}>
                    {p.score}
                  </strong>
                </div>
                <span className="fh-pillar-name">{t(p.label)}</span>
                <div className="fh-pillar-bar">
                  <span style={{ width: `${p.score}%`, background: p.color }} />
                </div>
                <small className="fh-pillar-note">{p.note}</small>
              </button>
            );
          })}
        </section>

        {/* Quick Structured Next Steps */}
        <section className="fh-next-list">
          <button
            type="button"
            className="fh-next-row"
            onClick={() => navigateTo?.('statistics', '/statistics')}
          >
            <span className="fh-next-icon" style={{ background: 'rgba(59, 130, 246, 0.14)', color: '#3b82f6' }}>
              <PieChart size={18} />
            </span>
            <div>
              <strong>{t('Review Category Spending')}</strong>
              <small>
                {metrics.topCategory
                  ? `${metrics.topCategory.name}: ${formatMoney(metrics.topCategory.amount, currency)}`
                  : t('See where every rupee goes')}
              </small>
            </div>
            <ChevronRight size={17} className="fh-next-arrow" />
          </button>

          <button
            type="button"
            className="fh-next-row"
            onClick={() => navigateTo?.('subscriptions', '/subscriptions')}
          >
            <span className="fh-next-icon" style={{ background: 'rgba(168, 85, 247, 0.14)', color: '#a855f7' }}>
              <Repeat size={18} />
            </span>
            <div>
              <strong>{t('Check Recurring Subscriptions')}</strong>
              <small>
                {metrics.activeSubTotal > 0
                  ? `${formatMoney(metrics.activeSubTotal, currency)}/mo active`
                  : t('Spot unused monthly plans')}
              </small>
            </div>
            <ChevronRight size={17} className="fh-next-arrow" />
          </button>

          <button
            type="button"
            className="fh-next-row"
            onClick={() => navigateTo?.('split', '/split')}
          >
            <span className="fh-next-icon" style={{ background: 'rgba(22, 196, 127, 0.14)', color: '#16c47f' }}>
              <Users size={18} />
            </span>
            <div>
              <strong>{t('Split Shared Bills')}</strong>
              <small>{t('Keep group expenses balanced')}</small>
            </div>
            <ChevronRight size={17} className="fh-next-arrow" />
          </button>
        </section>
      </div>
    </div>
  );
}

export default FinancialHealth;
