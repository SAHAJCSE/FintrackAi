import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ChevronDown,
  MoreHorizontal,
  Calendar as CalendarIcon,
  Share2,
  ArrowUpRight,
  Plus,
  Flame,
  TrendingDown,
  TrendingUp,
  Sparkles,
  Check,
  Trash2,
} from 'lucide-react';
import './NoSpendHeatmap.css';
import { useFinance } from '../context/FinanceContext';
import { formatCurrency, normalizeCategory } from '../utils/finance';
import { translate } from '../utils/i18n';
import CategoryIcon, { getCategoryColor } from './CategoryIcon';
import { validateAmount, validateDate } from '../utils/validation';

const WEEKDAYS_MON_FIRST = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const QUICK_CATEGORIES = [
  'Food', 'Groceries', 'Transport', 'Shopping', 'Entertainment',
  'Bills', 'Utilities', 'Rent', 'Health', 'Others',
];

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateKey(key) {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function splitMoneyParts(amount, currency = 'INR') {
  const val = Math.abs(Number(amount) || 0);
  const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '₹';
  const fixed = val.toFixed(2);
  const [wholeRaw, frac] = fixed.split('.');
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  const whole = Number(wholeRaw).toLocaleString(locale);
  return { symbol, whole, frac };
}

function getActivityLevel(spent, dailyAvg) {
  if (spent <= 0) return 0; // No-spend (green win / clean)
  const base = Math.max(dailyAvg || 500, 250);
  if (spent <= base * 0.5) return 1;
  if (spent <= base) return 2;
  if (spent <= base * 1.8) return 3;
  return 4;
}

function getShortDayLabel(dateKey) {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function NoSpendHeatmap({ transactions: propTransactions, onAddExpense: propOnAddExpense }) {
  const finance = useFinance();
  const t = (text) => translate(text, finance.language);
  const currency = finance.currency || 'INR';
  const theme = finance.theme || 'dark';
  const transactions = propTransactions || finance.transactions || [];
  const onAddExpense = propOnAddExpense || finance.addTransaction;

  const { today, todayKey } = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return { today: now, todayKey: toDateKey(now) };
  }, []);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [monthMenuOpen, setMonthMenuOpen] = useState(false);
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  const [hoveredDay, setHoveredDay] = useState(null);
  const [activeMetricIdx, setActiveMetricIdx] = useState(0);
  const [copiedShare, setCopiedShare] = useState(false);

  // Add Expense inline sheet
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [newAmount, setNewAmount] = useState('');
  const [newMerchant, setNewMerchant] = useState('');
  const [newCategory, setNewCategory] = useState('Food');

  const monthMenuRef = useRef(null);
  const actionMenuRef = useRef(null);
  const detailsRef = useRef(null);

  // Close popovers on outside click
  useEffect(() => {
    const handleOutside = (e) => {
      if (monthMenuRef.current && !monthMenuRef.current.contains(e.target)) {
        setMonthMenuOpen(false);
      }
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target)) {
        setActionMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Group all transactions by YYYY-MM-DD
  const txByDate = useMemo(() => {
    const map = {};
    (Array.isArray(transactions) ? transactions : []).forEach((tx) => {
      const key = tx?.date ? String(tx.date).trim().slice(0, 10) : '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
        if (!map[key]) map[key] = [];
        map[key].push(tx);
      }
    });
    return map;
  }, [transactions]);

  // Day totals helper
  const getDaySummary = useMemo(() => {
    return (key) => {
      const list = txByDate[key] || [];
      let spent = 0;
      let income = 0;
      list.forEach((tx) => {
        const amt = Number(tx.amount) || 0;
        if (amt < 0) spent += Math.abs(amt);
        else if (amt > 0) income += amt;
      });
      return { list, spent, income, count: list.length };
    };
  }, [txByDate]);

  // Last 30 days array (oldest -> today)
  const last30Days = useMemo(() => {
    const days = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = toDateKey(d);
      const sum = getDaySummary(key);
      days.push({
        key,
        date: d,
        dayNum: d.getDate(),
        shortLabel: getShortDayLabel(key),
        weekday: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        ...sum,
      });
    }
    return days;
  }, [today, getDaySummary]);

  const stats30 = useMemo(() => {
    const totalSpent = last30Days.reduce((acc, d) => acc + d.spent, 0);
    const totalIncome = last30Days.reduce((acc, d) => acc + d.income, 0);
    const activeSpendDays = last30Days.filter((d) => d.spent > 0).length;
    const noSpendDays = 30 - activeSpendDays;
    const dailyAvg = activeSpendDays > 0 ? totalSpent / activeSpendDays : 500;

    // Current no-spend streak ending today (or yesterday)
    let streak = 0;
    for (let i = last30Days.length - 1; i >= 0; i--) {
      if (last30Days[i].spent === 0) streak++;
      else break;
    }

    return { totalSpent, totalIncome, activeSpendDays, noSpendDays, dailyAvg, streak };
  }, [last30Days]);

  // Monthly calendar cells (Monday-first: 0 = Mon ... 6 = Sun)
  const monthCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Convert Sun=0 to Mon=0

    const cells = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ empty: true, key: `empty-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      const key = toDateKey(d);
      const sum = getDaySummary(key);
      const isFuture = key > todayKey;
      const isToday = key === todayKey;
      const isNoSpend = !isFuture && sum.spent === 0;
      const isHighSpend = !isFuture && sum.spent > stats30.dailyAvg * 1.15;
      cells.push({
        empty: false,
        key,
        day,
        isFuture,
        isToday,
        isNoSpend,
        isHighSpend,
        ...sum,
      });
    }
    return cells;
  }, [viewYear, viewMonth, getDaySummary, todayKey, stats30.dailyAvg]);

  // Selected day details
  const selectedInfo = useMemo(() => {
    const d = parseDateKey(selectedDate);
    const sum = getDaySummary(selectedDate);
    const prevDate = new Date(d);
    prevDate.setDate(d.getDate() - 1);
    const prevSum = getDaySummary(toDateKey(prevDate));

    let deltaPct = 0;
    if (prevSum.spent > 0) {
      deltaPct = Math.round(((sum.spent - prevSum.spent) / prevSum.spent) * 100);
    } else if (sum.spent > 0 && stats30.dailyAvg > 0) {
      deltaPct = Math.round(((sum.spent - stats30.dailyAvg) / stats30.dailyAvg) * 100);
    }

    // Category spending for the selected month + selected day
    const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
    const monthCatTotals = {};
    const dayCatTotals = {};
    let monthTotalSpent = 0;

    (Array.isArray(transactions) ? transactions : []).forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      if (amt >= 0) return;
      const dateStr = String(tx.date || '').slice(0, 10);
      const cat = normalizeCategory(tx.category || 'Others');
      if (dateStr.startsWith(monthPrefix)) {
        monthCatTotals[cat] = (monthCatTotals[cat] || 0) + Math.abs(amt);
        monthTotalSpent += Math.abs(amt);
      }
      if (dateStr === selectedDate) {
        dayCatTotals[cat] = (dayCatTotals[cat] || 0) + Math.abs(amt);
      }
    });

    const monthlyBudgetBase = Math.max(
      Number(finance.monthlyBudget) || 0,
      Math.round(monthTotalSpent * 1.25),
      10000
    );

    const catEntries = Object.entries(monthCatTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, spent]) => {
        const share = monthTotalSpent > 0 ? Math.max(spent / monthTotalSpent, 0.14) : 0.25;
        const budget = Math.max(Math.round((monthlyBudgetBase * share) / 100) * 100, Math.round(spent * 1.2), 1000);
        const pct = Math.min(100, Math.round((spent / budget) * 100));
        const daySpent = dayCatTotals[name] || 0;
        return { name, spent, budget, pct, daySpent, color: getCategoryColor(name) };
      });

    // If no month spending yet, show clean starter bars so UI stays structured
    const progressBars = catEntries.length > 0
      ? catEntries
      : [
          { name: 'Food & Dining', spent: 0, budget: Math.round(monthlyBudgetBase * 0.35), pct: 0, daySpent: 0, color: getCategoryColor('Food') },
          { name: 'Bills & Utilities', spent: 0, budget: Math.round(monthlyBudgetBase * 0.25), pct: 0, daySpent: 0, color: getCategoryColor('Bills') },
        ];

    // 3 metrics for the dark bottom analytics card
    const dayNetSaved = Math.max(0, sum.income - sum.spent);
    const topCategoriesDay = Object.entries(dayCatTotals).sort((a, b) => b[1] - a[1]);
    const bottomMetrics = topCategoriesDay.length >= 3
      ? topCategoriesDay.slice(0, 3).map(([label, val]) => ({ label, value: val }))
      : [
          { label: 'Day Spent', value: sum.spent },
          { label: 'Day Income', value: sum.income },
          { label: sum.income > 0 ? 'Saved' : '30d Avg', value: sum.income > 0 ? dayNetSaved : Math.round(stats30.dailyAvg) },
        ];

    return {
      dateObj: d,
      dayNumber: d.getDate(),
      monthName: MONTHS[d.getMonth()],
      ...sum,
      deltaPct,
      progressBars,
      bottomMetrics,
      monthTotalSpent,
    };
  }, [selectedDate, getDaySummary, stats30.dailyAvg, transactions, viewYear, viewMonth, finance.monthlyBudget]);

  // Month options (last 6 months + current + next 1)
  const monthOptions = useMemo(() => {
    const opts = [];
    for (let offset = -5; offset <= 1; offset++) {
      const d = new Date(today.getFullYear(), today.getMonth() + offset, 1);
      opts.push({ year: d.getFullYear(), month: d.getMonth(), label: MONTHS[d.getMonth()], full: `${MONTHS[d.getMonth()]} ${d.getFullYear()}` });
    }
    return opts;
  }, [today]);

  const handleSelectDay = (dateKey, scrollToDetails = false) => {
    const d = parseDateKey(dateKey);
    setSelectedDate(dateKey);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    if (scrollToDetails && detailsRef.current) {
      detailsRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleShareDay = async () => {
    const summary = `${selectedInfo.dayNumber} ${selectedInfo.monthName} — Spent: ${formatCurrency(selectedInfo.spent, currency)} | Income: ${formatCurrency(selectedInfo.income, currency)} | ${selectedInfo.count} txn(s)`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summary);
      }
      setCopiedShare(true);
      finance.showToast?.('Day summary copied!', 'success');
      setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      finance.showToast?.(summary, 'info');
    }
  };

  const handleAddQuickExpense = (e) => {
    e.preventDefault();
    const amtCheck = validateAmount(newAmount);
    if (!amtCheck.valid) {
      finance.showToast?.(amtCheck.error || 'Enter a valid amount', 'error');
      return;
    }
    const dateCheck = validateDate(selectedDate);
    if (!dateCheck.valid) {
      finance.showToast?.(dateCheck.error || 'Invalid date', 'error');
      return;
    }
    const numericAmount = -Math.abs(Number(newAmount));
    onAddExpense({
      merchant: newMerchant.trim() || newCategory,
      category: newCategory,
      amount: numericAmount,
      date: selectedDate,
      type: 'expense',
    });
    setNewAmount('');
    setNewMerchant('');
    setShowAddSheet(false);
    finance.showToast?.(`Added ${formatCurrency(Math.abs(numericAmount), currency)} on ${getShortDayLabel(selectedDate)}`, 'success');
  };

  const badgeText = selectedInfo.spent === 0
    ? 'No Spend'
    : `${selectedInfo.deltaPct >= 0 ? '+' : ''}${selectedInfo.deltaPct}%`;

  return (
    <div className={`ac2-page ${theme === 'light' ? 'is-light' : 'is-dark'}`}>
      <div className="ac2-shell">
        {/* Top Bar: circular X close + Month dropdown pill */}
        <header className="ac2-topbar">
          <button
            type="button"
            className="ac2-close-btn"
            onClick={() => finance.navigateTo('dashboard', '/dashboard')}
            aria-label="Back to dashboard"
          >
            <X size={20} strokeWidth={2.2} />
          </button>

          <div className="ac2-month-wrap" ref={monthMenuRef}>
            <button
              type="button"
              className="ac2-month-pill"
              onClick={() => setMonthMenuOpen((v) => !v)}
              aria-expanded={monthMenuOpen}
            >
              <span>{t(MONTHS[viewMonth])}</span>
              <ChevronDown size={16} className={monthMenuOpen ? 'is-open' : ''} />
            </button>

            <AnimatePresence>
              {monthMenuOpen && (
                <motion.div
                  className="ac2-month-menu"
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: 0.16 }}
                >
                  {monthOptions.map((opt) => {
                    const isActive = opt.year === viewYear && opt.month === viewMonth;
                    return (
                      <button
                        key={`${opt.year}-${opt.month}`}
                        type="button"
                        className={`ac2-month-option ${isActive ? 'is-active' : ''}`}
                        onClick={() => {
                          setViewYear(opt.year);
                          setViewMonth(opt.month);
                          setMonthMenuOpen(false);
                        }}
                      >
                        <span>{opt.full}</span>
                        {isActive && <Check size={14} />}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        {/* Circular Monthly Calendar Grid */}
        <section className="ac2-calendar-card" aria-label="Monthly activity calendar">
          <div className="ac2-weekdays">
            {WEEKDAYS_MON_FIRST.map((w, i) => (
              <span key={`${w}-${i}`}>{w}</span>
            ))}
          </div>

          <div className="ac2-days-grid">
            {monthCells.map((cell) => {
              if (cell.empty) {
                return <div key={cell.key} className="ac2-day-spacer" />;
              }
              const isSelected = cell.key === selectedDate;
              const cls = [
                'ac2-day-btn',
                isSelected
                  ? 'is-selected'
                  : cell.isFuture
                  ? 'is-hatched'
                  : cell.isNoSpend
                  ? 'is-green'
                  : cell.isHighSpend
                  ? 'is-hatched-spend'
                  : 'is-neutral',
                cell.isToday && !isSelected ? 'is-today' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <motion.button
                  key={cell.key}
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  className={cls}
                  onClick={() => handleSelectDay(cell.key, false)}
                  title={`${cell.key}: ${cell.spent > 0 ? `${formatCurrency(cell.spent, currency)} spent` : 'No Spend'}`}
                >
                  <span>{cell.day}</span>
                </motion.button>
              );
            })}
          </div>

          <div className="ac2-cal-legend">
            <span><i className="dot is-green" /> No Spend</span>
            <span><i className="dot is-neutral" /> Spend Day</span>
            <span><i className="dot is-hatched" /> High / Future</span>
            <span><i className="dot is-selected" /> Selected</span>
          </div>
        </section>

        {/* Big Editorial Date Heading */}
        <section className="ac2-date-header">
          <div className="ac2-date-title-group">
            <h1 className="ac2-date-title">
              <span className="ac2-date-num">{selectedInfo.dayNumber}</span>{' '}
              <span className="ac2-date-month">{t(selectedInfo.monthName)}</span>
            </h1>
            <span className={`ac2-delta-pill ${selectedInfo.spent === 0 ? 'is-win' : ''}`}>
              {badgeText}
            </span>
          </div>

          <div className="ac2-more-wrap" ref={actionMenuRef}>
            <button
              type="button"
              className="ac2-more-btn"
              onClick={() => setActionMenuOpen((v) => !v)}
              aria-label="Day options"
            >
              <MoreHorizontal size={20} />
            </button>
            <AnimatePresence>
              {actionMenuOpen && (
                <motion.div
                  className="ac2-action-menu"
                  initial={{ opacity: 0, y: -4, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.96 }}
                  transition={{ duration: 0.14 }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActionMenuOpen(false);
                      setShowAddSheet(true);
                    }}
                  >
                    <Plus size={14} /> Add expense for this day
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActionMenuOpen(false);
                      handleSelectDay(todayKey, false);
                    }}
                  >
                    <CalendarIcon size={14} /> Jump to today
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActionMenuOpen(false);
                      handleShareDay();
                    }}
                  >
                    <Share2 size={14} /> Copy day summary
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* Category Progress Bars with Diagonal Hatched Secondary Strip */}
        <section className="ac2-progress-section" aria-label="Category spending progress">
          {selectedInfo.progressBars.map((bar) => (
            <div key={bar.name} className="ac2-progress-row">
              <div className="ac2-progress-head">
                <span className="ac2-progress-name">{bar.name}</span>
                <span className="ac2-progress-of">of {formatCurrency(bar.budget, currency)} spent</span>
              </div>

              <div className="ac2-progress-track">
                <motion.div
                  className="ac2-progress-fill"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(bar.spent > 0 ? 4 : 0, bar.pct)}%` }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>

              <div className="ac2-progress-sub">
                <div className="ac2-hatch-strip" style={{ width: `${Math.min(58, Math.max(18, bar.pct * 0.65))}%` }} />
                <span className="ac2-progress-caption">
                  <strong>{formatCurrency(bar.spent, currency)}</strong> of {formatCurrency(bar.budget, currency)} spent
                </span>
              </div>
            </div>
          ))}
        </section>

        {/* Compact KPI Ribbon */}
        <section className="ac2-kpi-strip">
          <div className="ac2-kpi-item">
            <span className="ac2-kpi-icon is-emerald"><Flame size={15} /></span>
            <div>
              <strong>{stats30.streak}d</strong>
              <small>No-spend streak</small>
            </div>
          </div>
          <div className="ac2-kpi-item">
            <span className="ac2-kpi-icon is-ink"><Sparkles size={15} /></span>
            <div>
              <strong>{stats30.noSpendDays}/30</strong>
              <small>Saved days</small>
            </div>
          </div>
          <div className="ac2-kpi-item">
            <span className="ac2-kpi-icon is-muted"><TrendingDown size={15} /></span>
            <div>
              <strong>{formatCurrency(Math.round(stats30.dailyAvg), currency)}</strong>
              <small>Daily avg</small>
            </div>
          </div>
        </section>

        {/* 30-Day GitHub-Style Activity Grid (Hover shows spent, Click shows details below) */}
        <section className="ac2-gh-card" aria-label="30-day spending activity">
          <div className="ac2-gh-header">
            <div>
              <h2>30-Day Activity</h2>
              <p>
                {last30Days[0]?.shortLabel} – {last30Days[last30Days.length - 1]?.shortLabel} · Hover to preview, click for details
              </p>
            </div>
            <div className="ac2-gh-total">
              {formatCurrency(stats30.totalSpent, currency)}
              <span>spent</span>
            </div>
          </div>

          <div className="ac2-gh-grid-wrap">
            <div className="ac2-gh-grid">
              {last30Days.map((day, idx) => {
                const level = getActivityLevel(day.spent, stats30.dailyAvg);
                const isSelected = day.key === selectedDate;
                const isHovered = hoveredDay?.key === day.key;
                const edgeClass = idx % 10 === 0 ? 'is-align-left' : idx % 10 === 9 ? 'is-align-right' : '';
                const motionX = idx % 10 === 0 || idx % 10 === 9 ? '0%' : '-50%';
                return (
                  <div
                    key={day.key}
                    className="ac2-gh-cell-wrap"
                    onMouseEnter={() => setHoveredDay(day)}
                    onMouseLeave={() => setHoveredDay((curr) => (curr?.key === day.key ? null : curr))}
                  >
                    <button
                      type="button"
                      className={`ac2-gh-cell level-${level} ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => handleSelectDay(day.key, true)}
                      onFocus={() => setHoveredDay(day)}
                      onBlur={() => setHoveredDay(null)}
                      aria-label={`${day.shortLabel}: ${day.spent > 0 ? `${formatCurrency(day.spent, currency)} spent` : 'No spend'}`}
                    >
                      <span className="ac2-gh-day-num">{day.dayNum}</span>
                    </button>

                    <AnimatePresence>
                      {isHovered && (
                        <motion.div
                          className={`ac2-gh-tooltip ${edgeClass}`}
                          initial={{ opacity: 0, x: motionX, y: 4, scale: 0.94 }}
                          animate={{ opacity: 1, x: motionX, y: 0, scale: 1 }}
                          exit={{ opacity: 0, x: motionX, y: 4, scale: 0.94 }}
                          transition={{ duration: 0.12 }}
                          role="tooltip"
                        >
                          <span className="ac2-tt-date">{day.weekday}, {day.shortLabel}</span>
                          <strong className={day.spent === 0 ? 'is-zero' : ''}>
                            {day.spent > 0 ? `${formatCurrency(day.spent, currency)} spent` : `${formatCurrency(0, currency)} · No Spend`}
                          </strong>
                          {day.count > 0 && <small>{day.count} transaction{day.count > 1 ? 's' : ''}</small>}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="ac2-gh-legend">
            <span>Less</span>
            <i className="ac2-gh-swatch level-0" title="No Spend" />
            <i className="ac2-gh-swatch level-1" title="Low Spend" />
            <i className="ac2-gh-swatch level-2" title="Moderate Spend" />
            <i className="ac2-gh-swatch level-3" title="High Spend" />
            <i className="ac2-gh-swatch level-4" title="Peak Spend" />
            <span>More</span>
          </div>
        </section>

        {/* Inline Selected Day Details Panel */}
        <section className="ac2-details-card" ref={detailsRef} aria-label="Selected day details">
          <div className="ac2-details-head">
            <div>
              <h3>{selectedInfo.dayNumber} {t(selectedInfo.monthName)} Details</h3>
              <p>
                {selectedInfo.count === 0
                  ? 'Zero spending logged on this day'
                  : `${selectedInfo.count} transaction${selectedInfo.count > 1 ? 's' : ''} · Spent ${formatCurrency(selectedInfo.spent, currency)}`}
              </p>
            </div>
            <button
              type="button"
              className="ac2-add-pill"
              onClick={() => setShowAddSheet((v) => !v)}
            >
              <Plus size={15} />
              <span>Add</span>
            </button>
          </div>

          <AnimatePresence>
            {showAddSheet && (
              <motion.form
                className="ac2-quick-add"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleAddQuickExpense}
              >
                <input
                  type="text"
                  placeholder="Merchant (e.g. Coffee)"
                  value={newMerchant}
                  onChange={(e) => setNewMerchant(e.target.value)}
                />
                <input
                  type="number"
                  min="1"
                  step="any"
                  placeholder="Amount"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  required
                />
                <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
                  {QUICK_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <button type="submit" className="ac2-quick-save">Save</button>
              </motion.form>
            )}
          </AnimatePresence>

          {selectedInfo.list.length === 0 ? (
            <div className="ac2-empty-day">
              <div className="ac2-empty-badge"><Check size={18} /></div>
              <div>
                <strong>No-Spend Day</strong>
                <p>Tap + Add if you want to log a transaction for {selectedInfo.dayNumber} {selectedInfo.monthName}.</p>
              </div>
            </div>
          ) : (
            <div className="ac2-tx-list">
              {selectedInfo.list.map((tx, idx) => {
                const amt = Number(tx.amount) || 0;
                const isIncome = amt > 0;
                const cat = normalizeCategory(tx.category || 'Others');
                const catColor = getCategoryColor(cat);
                return (
                  <div key={tx.id || `${selectedDate}-${idx}`} className="ac2-tx-row">
                    <div
                      className="ac2-tx-icon"
                      style={{ background: `${catColor}22`, color: catColor }}
                    >
                      <CategoryIcon category={cat} size={18} />
                    </div>
                    <div className="ac2-tx-meta">
                      <strong>{tx.merchant || tx.description || cat}</strong>
                      <span>{cat}</span>
                    </div>
                    <div className={`ac2-tx-amount ${isIncome ? 'is-income' : ''}`}>
                      {isIncome ? '+' : '-'}{formatCurrency(Math.abs(amt), currency)}
                    </div>
                    {tx.id && finance.deleteTransaction && (
                      <button
                        type="button"
                        className="ac2-tx-del"
                        onClick={() => finance.deleteTransaction(tx.id)}
                        aria-label="Delete transaction"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Bottom Dark Analytics Summary Card (Signature piece from reference) */}
        <section className="ac2-dark-card" aria-label="Day analytics summary">
          <div className="ac2-dark-top">
            <div className="ac2-dark-title-row">
              <span className="ac2-dark-cal-icon">
                <CalendarIcon size={17} />
              </span>
              <div>
                <strong>{selectedInfo.dayNumber} {t(selectedInfo.monthName)}</strong>
                <span>Analytics</span>
              </div>
            </div>

            <div className="ac2-dark-actions">
              <button type="button" onClick={handleShareDay} aria-label="Share day analytics">
                {copiedShare ? <Check size={16} /> : <Share2 size={16} />}
              </button>
              <button
                type="button"
                onClick={() => finance.navigateTo('statistics', '/statistics')}
                aria-label="Open full statistics"
              >
                <ArrowUpRight size={16} />
              </button>
            </div>
          </div>

          <div className="ac2-dark-metrics">
            {selectedInfo.bottomMetrics.map((m, i) => {
              const { symbol, whole, frac } = splitMoneyParts(m.value, currency);
              const isActive = i === activeMetricIdx;
              return (
                <button
                  key={`${m.label}-${i}`}
                  type="button"
                  className={`ac2-dark-metric ${isActive ? 'is-active' : ''}`}
                  onClick={() => setActiveMetricIdx(i)}
                >
                  <span className="ac2-dark-value">
                    {symbol} {whole}
                    <small>.{frac}</small>
                  </span>
                  <span className="ac2-dark-label">{m.label}</span>
                  {isActive && (
                    <motion.span layoutId="ac2DarkUnderline" className="ac2-dark-underline" />
                  )}
                </button>
              );
            })}
          </div>

          {selectedInfo.income > 0 && (
            <div className="ac2-dark-foot">
              <TrendingUp size={13} />
              <span>Income recorded: {formatCurrency(selectedInfo.income, currency)}</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default NoSpendHeatmap;
