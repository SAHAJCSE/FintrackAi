import React, { useState, useMemo } from 'react';
import './NoSpendHeatmap.css';
import { formatCurrency } from '../../utils/finance';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { selectTransactions, addTransaction } from '../../store/slices/transactionSlice';
import { selectTheme, selectLanguage, showToast } from '../../store/slices/uiSlice';
import { translate } from '../../utils/i18n';
import { validateAmount, validateDate } from '../../utils/validation';

const STORAGE_KEY = 'fintrack_activity_calendar_year';
const DATE_LOCALES = { en: 'en-IN', hi: 'hi-IN', pa: 'pa-IN' };
const WEEKDAYS = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  hi: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
  pa: ['ਐਤ', 'ਸੋਮ', 'ਮੰਗਲ', 'ਬੁੱਧ', 'ਵੀਰ', 'ਸ਼ੁੱਕਰ', 'ਸ਼ਨੀ'],
};
const CATEGORIES = ['Food', 'Groceries', 'Transport', 'Shopping', 'Entertainment', 'Bills', 'Rent', 'Utilities', 'Health', 'Others'];

const SPEND_BANDS = [
  { max: 500, color: '#dcfce7', borderColor: '#bbf7d0', tag: 'Light Activity', status: 'level-1' },
  { max: 2000, color: '#86efac', borderColor: '#4ade80', tag: 'Medium Activity', status: 'level-2' },
  { max: 5000, color: '#22c55e', borderColor: '#16a34a', tag: 'High Activity', status: 'level-3' },
  { max: Infinity, color: '#15803d', borderColor: '#166534', tag: 'Heavy Spending Day', status: 'level-4' },
];

const LEGEND_ITEMS = [
  { cls: 'ns-level-empty', text: '₹0 / No Expenses' },
  { cls: 'ns-level-one', text: '₹1–₹500' },
  { cls: 'ns-level-two', text: '₹501–₹2,000' },
  { cls: 'ns-level-three', text: '₹2,001–₹5,000' },
  { cls: 'ns-level-four', text: 'Above ₹5,000' },
];

const formatDateKey = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatReadableDate = (dateStr, locale = 'en-US') => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale, {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
};

const getInitialYear = (fallback) => {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isInteger(saved) && saved >= 1970 && saved <= 9999 ? saved : fallback;
  } catch {
    return fallback;
  }
};

function NoSpendHeatmap({ transactions: propTransactions, onAddExpense: propOnAddExpense }) {
  const dispatch = useAppDispatch();
  const ctxTransactions = useAppSelector(selectTransactions);
  const theme = useAppSelector(selectTheme);
  const language = useAppSelector(selectLanguage);
  const t = (text) => translate(text, language);
  const dateLocale = DATE_LOCALES[language] || 'en-IN';
  const weekdayLabels = WEEKDAYS[language] || WEEKDAYS.en;
  const transactions = propTransactions || ctxTransactions || [];
  const onAddExpense = propOnAddExpense || ((tx) => dispatch(addTransaction(tx)));

  const { today, todayStr, currentYear } = useMemo(() => {
    const now = new Date();
    return { today: now, todayStr: formatDateKey(now), currentYear: now.getFullYear() };
  }, []);

  const [heatmapYear, setHeatmapYear] = useState(() => getInitialYear(currentYear));
  const [selectedDate, setSelectedDate] = useState(() => (heatmapYear === currentYear ? todayStr : `${heatmapYear}-01-01`));
  const [viewYear, setViewYear] = useState(heatmapYear);
  const [viewMonth, setViewMonth] = useState(heatmapYear === currentYear ? today.getMonth() : 0);

  const [isAddingExpense, setIsAddingExpense] = useState(false);
  const [newAmount, setNewAmount] = useState('');
  const [newMerchant, setNewMerchant] = useState('');
  const [newCategory, setNewCategory] = useState('Food');

  // Group transactions by YYYY-MM-DD
  const txByDate = useMemo(() => {
    const map = {};
    (Array.isArray(transactions) ? transactions : []).forEach((tx) => {
      const key = tx?.date ? String(tx.date).trim().slice(0, 10) : '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(key)) (map[key] ||= []).push(tx);
    });
    return map;
  }, [transactions]);

  // Compute spend stats & color band for a given date
  const getDateStats = (dateStr) => {
    const txList = txByDate[dateStr] || [];
    let totalSpent = 0;
    let totalIncome = 0;

    txList.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      if (amt < 0) totalSpent += Math.abs(amt);
      else if (amt > 0) totalIncome += amt;
    });

    if (totalSpent === 0) {
      const isLight = theme === 'light';
      return {
        dateStr, totalSpent: 0, totalIncome, status: 'empty', transactions: txList,
        color: isLight ? '#f1f5f9' : '#161a22',
        borderColor: isLight ? '#e2e8f0' : '#29313a',
        label: totalIncome > 0 ? `Income Logged (${formatCurrency(totalIncome)})` : 'No expenses logged',
      };
    }

    const band = SPEND_BANDS.find((b) => totalSpent <= b.max);
    return {
      dateStr, totalSpent, totalIncome, status: band.status, transactions: txList,
      color: band.color,
      borderColor: band.borderColor,
      label: `Spent ${formatCurrency(-totalSpent)} (${band.tag})`,
    };
  };

  const scrollToInspector = () =>
    document.getElementById('ns-inspector')?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  const changeHeatmapYear = (year, selectedDay = `${year}-01-01`, month = 0) => {
    setHeatmapYear(year);
    setSelectedDate(selectedDay);
    setViewYear(year);
    setViewMonth(month);
    try { localStorage.setItem(STORAGE_KEY, String(year)); } catch {}
  };

  const shiftMonth = (delta) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const handleSaveExpense = (e) => {
    e.preventDefault();
    const dateCheck = validateDate(selectedDate, { allowFuture: false, required: true, label: 'Expense date' });
    if (!dateCheck.valid) return dispatch(showToast(dateCheck.error, 'error'));

    const amountCheck = validateAmount(newAmount, 'Amount');
    if (!amountCheck.valid) return dispatch(showToast(amountCheck.error, 'error'));

    const newTx = {
      merchant: newMerchant.trim() || 'Expense',
      amount: -Math.abs(amountCheck.value),
      category: newCategory,
      date: dateCheck.value,
    };

    onAddExpense(newTx);
    dispatch(showToast(`Logged ${newTx.merchant} (₹${amountCheck.value.toLocaleString('en-IN')})`, 'success'));
    setNewAmount('');
    setNewMerchant('');
    setIsAddingExpense(false);
  };

  // Summary metrics for current month
  const { activeDaysCount, totalSpentMonth, dailyAverage } = useMemo(() => {
    const prefix = `${currentYear}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    let totalMonth = 0;
    let activeDays = 0;

    Object.entries(txByDate).forEach(([dStr, list]) => {
      if (!dStr.startsWith(prefix)) return;
      const dayExpense = list.reduce((sum, tx) => sum + (Number(tx.amount) < 0 ? Math.abs(Number(tx.amount)) : 0), 0);
      if (dayExpense > 0) {
        activeDays += 1;
        totalMonth += dayExpense;
      }
    });

    return {
      activeDaysCount: activeDays,
      totalSpentMonth: totalMonth,
      dailyAverage: activeDays > 0 ? Math.round(totalMonth / activeDays) : 0,
    };
  }, [txByDate, currentYear, today]);

  // Full-year heatmap weeks & month headers
  const { weeks, monthHeaders } = useMemo(() => {
    const jan1 = new Date(heatmapYear, 0, 1);
    const dec31 = new Date(heatmapYear, 11, 31);
    const startDate = new Date(jan1);
    startDate.setDate(jan1.getDate() - jan1.getDay());

    const endDate = new Date(dec31);
    endDate.setDate(dec31.getDate() + (6 - dec31.getDay()));

    const numWeeks = Math.ceil((Math.round((endDate - startDate) / 86400000) + 1) / 7);
    const weekList = Array.from({ length: numWeeks }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + w * 7 + d);
        return { date, dateStr: formatDateKey(date), inYear: date.getFullYear() === heatmapYear };
      })
    );

    const headers = Array.from({ length: 12 }, (_, m) => {
      const firstDay = new Date(heatmapYear, m, 1);
      return {
        name: firstDay.toLocaleDateString(dateLocale, { month: 'short' }),
        weekCol: Math.floor((firstDay - startDate) / 86400000 / 7),
      };
    });

    return { weeks: weekList, monthHeaders: headers };
  }, [heatmapYear, dateLocale]);

  const selectedStats = useMemo(() => getDateStats(selectedDate), [selectedDate, txByDate, theme]);

  // Monthly calendar cells
  const monthlyCalendarCells = useMemo(() => {
    const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay();
    const daysCount = new Date(viewYear, viewMonth + 1, 0).getDate();

    const blanks = Array.from({ length: firstDayIndex }, (_, i) => ({ empty: true, key: `empty-${i}` }));
    const days = Array.from({ length: daysCount }, (_, i) => {
      const dayNumber = i + 1;
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`;
      return {
        empty: false, key: dateStr, dayNumber, dateStr,
        stats: getDateStats(dateStr),
        isToday: dateStr === todayStr,
        isSelected: dateStr === selectedDate,
      };
    });

    return [...blanks, ...days];
  }, [viewYear, viewMonth, selectedDate, todayStr, txByDate, theme]);

  const viewMonthName = new Date(viewYear, viewMonth, 1).toLocaleDateString(dateLocale, { month: 'long', year: 'numeric' });

  return (
    <div className="ns-container">
      <div className="ns-header">
        <div className="ns-header-left">
          <span className="ns-breadcrumb">{t('Dashboard')} <span aria-hidden="true">/</span> {t('Activity Calendar')}</span>
          <h1 className="ns-title">{t('Activity Calendar & Spending Heatmap')}</h1>
          <p className="ns-subtitle">{t('Visualize your spending patterns, track your activity and stay consistent with your financial goals.')}</p>
        </div>
        <div className="ns-header-right">
          <button
            type="button"
            className="ns-btn-checkin"
            onClick={() => { setIsAddingExpense(true); scrollToInspector(); }}
            title={`${t('Log Expense')} · ${selectedDate}`}
          >
            + {t('Log Expense')}
          </button>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="ns-stats-grid">
        <div className="ns-stat-card">
          <div className="ns-stat-icon-wrapper ns-stat-icon-streak" aria-hidden="true">▦</div>
          <div className="ns-stat-info">
            <span className="ns-stat-label">{t('Active Logging Days')}</span>
            <span className="ns-stat-value">{activeDaysCount}</span>
            <span className="ns-stat-subtext">{t('Days with at least 1 expense logged.')}</span>
          </div>
        </div>
        <div className="ns-stat-card">
          <div className="ns-stat-icon-wrapper ns-stat-icon-total" aria-hidden="true">₹</div>
          <div className="ns-stat-info">
            <span className="ns-stat-label">{t('Total Spent This Month')}</span>
            <span className="ns-stat-value">{formatCurrency(totalSpentMonth)}</span>
            <span className="ns-stat-subtext">{t('Expenses in current month.')}</span>
          </div>
        </div>
        <div className="ns-stat-card">
          <div className="ns-stat-icon-wrapper ns-stat-icon-best" aria-hidden="true">↗</div>
          <div className="ns-stat-info">
            <span className="ns-stat-label">{t('Daily Average Spend')}</span>
            <span className="ns-stat-value">{formatCurrency(dailyAverage)}</span>
            <span className="ns-stat-subtext">{t('Average per active spending day.')}</span>
          </div>
        </div>
      </div>

      {/* Full-year spending heatmap */}
      <div className="ns-card">
        <div className="ns-card-header">
          <div className="ns-card-title-group">
            <h3 className="ns-card-title">{heatmapYear} {t('Spending Heatmap')}</h3>
            <p className="ns-card-subtitle">{t('Each square represents a day. Darker greens indicate higher spending.')}</p>
          </div>
          <div className="ns-year-controls" aria-label={t('Choose heatmap year')}>
            <button type="button" className="ns-cal-nav-btn" onClick={() => changeHeatmapYear(heatmapYear - 1)} aria-label={t('Previous year')}>‹</button>
            <span className="ns-year-label">{heatmapYear}</span>
            <button type="button" className="ns-cal-nav-btn" onClick={() => changeHeatmapYear(heatmapYear + 1)} aria-label={t('Next year')}>›</button>
          </div>
        </div>

        <div className="ns-heatmap-wrapper">
          <div className="ns-heatmap-container">
            <div className="ns-months-row" style={{ gridTemplateColumns: `36px repeat(${weeks.length}, 1fr)` }}>
              <div />
              {monthHeaders.map((m) => (
                <div key={m.name} className="ns-month-item" style={{ gridColumnStart: m.weekCol + 2 }}>{m.name}</div>
              ))}
            </div>

            <div className="ns-heatmap-body" style={{ gridTemplateColumns: `36px repeat(${weeks.length}, 1fr)` }}>
              <div className="ns-day-labels">
                {weekdayLabels.map((label) => <span key={label} className="ns-day-label">{label}</span>)}
              </div>

              {weeks.map((week, wIdx) => (
                <div key={`week-${wIdx}`} className="ns-week-col">
                  {week.map((dayItem, dIdx) => {
                    if (!dayItem.inYear) return <div key={`ph-${wIdx}-${dIdx}`} className="ns-cell ns-cell-placeholder" />;
                    const stats = getDateStats(dayItem.dateStr);
                    return (
                      <button
                        type="button"
                        key={dayItem.dateStr}
                        className={`ns-cell ${dayItem.dateStr === selectedDate ? 'ns-cell-selected' : ''} ${dayItem.dateStr === todayStr ? 'ns-cell-today' : ''}`}
                        style={{ backgroundColor: stats.color, borderColor: stats.borderColor }}
                        onClick={() => setSelectedDate(dayItem.dateStr)}
                        aria-label={`${formatReadableDate(dayItem.dateStr, dateLocale)}: ${stats.label}`}
                        title={`${dayItem.dateStr}: ${stats.label}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="ns-legend-row">
          <span className="ns-legend-note">{t('Selected:')} <strong>{formatReadableDate(selectedDate, dateLocale)}</strong></span>
          <div className="ns-legend-items" role="list" aria-label={t('Spending intensity legend')}>
            {LEGEND_ITEMS.map(({ cls, text }) => (
              <div key={cls} className="ns-legend-item" role="listitem">
                <span className={`ns-legend-color ${cls}`} aria-hidden="true" />
                <span>{t(text)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Month calendar & selected-day inspector */}
      <div className="ns-lower-grid">
        <div className="ns-card">
          <div className="ns-cal-header">
            <h3 className="ns-cal-title">{viewMonthName}</h3>
            <div className="ns-cal-nav">
              <button type="button" className="ns-btn-secondary" onClick={() => changeHeatmapYear(currentYear, todayStr, today.getMonth())} title={t('Jump to today')}>{t('Today')}</button>
              <button type="button" className="ns-cal-nav-btn" onClick={() => shiftMonth(-1)} title={t('Previous Month')}>‹</button>
              <button type="button" className="ns-cal-nav-btn" onClick={() => shiftMonth(1)} title={t('Next Month')}>›</button>
            </div>
          </div>

          <div className="ns-cal-grid">
            {weekdayLabels.map((label) => <div key={label} className="ns-cal-day-header">{label}</div>)}
            {monthlyCalendarCells.map((cell) => {
              if (cell.empty) return <div key={cell.key} className="ns-cal-cell ns-cal-cell-empty" />;
              const { stats, dayNumber, dateStr, isToday, isSelected } = cell;
              return (
                <button
                  type="button"
                  key={cell.key}
                  className={`ns-cal-cell ${isSelected ? 'ns-cal-cell-selected' : ''} ${isToday ? 'ns-cal-cell-today' : ''}`}
                  style={{
                    ...(stats.status !== 'empty' && { backgroundColor: stats.color }),
                    borderColor: isSelected ? '#15803d' : stats.borderColor,
                  }}
                  onClick={() => {
                    const year = Number(dateStr.slice(0, 4));
                    if (year !== heatmapYear) changeHeatmapYear(year, dateStr, viewMonth);
                    else setSelectedDate(dateStr);
                  }}
                  title={`${dateStr}: ${stats.label}`}
                >
                  <div className="ns-cal-cell-top">
                    <span className="ns-cal-day-num">{dayNumber}</span>
                    {isToday && <span className="ns-cal-today-badge">{t('Today').toUpperCase()}</span>}
                  </div>
                  <div className="ns-cal-cell-bottom">
                    <span className="ns-cal-indicator-dot" style={{ backgroundColor: stats.color }} />
                    {stats.totalSpent > 0 && (
                      <span className="ns-cal-spend-tag" style={{ backgroundColor: stats.color, color: '#0f172a' }}>
                        ₹{stats.totalSpent.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="ns-card ns-inspector" id="ns-inspector" aria-live="polite">
          <div className="ns-inspector-header">
            <span className="ns-card-subtitle">{t('Selected date')}</span>
            <h3 className="ns-inspector-date">{formatReadableDate(selectedDate, dateLocale)}</h3>
            <div className="ns-inspector-badge ns-badge-unlogged">
              {selectedStats.totalSpent > 0 ? `${formatCurrency(selectedStats.totalSpent)} ${t('spent')}` : t('No expenses logged')}
            </div>
          </div>

          <button type="button" className="ns-details-link" onClick={scrollToInspector}>
            {t('View details')} <span aria-hidden="true">→</span>
          </button>

          {!isAddingExpense ? (
            <button type="button" className="ns-inspector-action ns-btn-toggle-on" onClick={() => setIsAddingExpense(true)}>
              + {t('Log Expense')} · {selectedDate}
            </button>
          ) : (
            <form onSubmit={handleSaveExpense} className="ns-add-expense-form" noValidate>
              <span className="ns-form-title">{t('Log Expense')} · {selectedDate}</span>
              <div className="ns-form-row">
                <input
                  type="number"
                  placeholder={t('Amount (₹)')}
                  className="ns-form-input"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  min="0.01"
                  step="any"
                  required
                  autoFocus
                />
                <select className="ns-form-select" value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{t(c)}</option>)}
                </select>
              </div>
              <input
                type="text"
                placeholder={t('Merchant or note')}
                className="ns-form-input"
                value={newMerchant}
                onChange={(e) => setNewMerchant(e.target.value)}
              />
              <div className="ns-form-actions">
                <button type="submit" className="ns-btn-submit">{t('Save Expense')}</button>
                <button type="button" className="ns-btn-cancel" onClick={() => setIsAddingExpense(false)}>{t('Cancel')}</button>
              </div>
            </form>
          )}

          <div className="ns-inspector-metrics">
            <div className="ns-metric-box">
              <span className="ns-metric-title">{t('Total expenses')}</span>
              <span className={`ns-metric-value ${selectedStats.totalSpent > 0 ? 'ns-text-danger' : 'ns-text-muted'}`}>
                {formatCurrency(selectedStats.totalSpent)}
              </span>
            </div>
            <div className="ns-metric-box">
              <span className="ns-metric-title">{t('Transactions')}</span>
              <span className="ns-metric-value">{selectedStats.transactions.length}</span>
            </div>
          </div>

          <div className="ns-tx-section">
            <span className="ns-tx-title">{t('Transactions')} ({selectedStats.transactions.length})</span>
            {selectedStats.transactions.length === 0 ? (
              <div className="ns-tx-empty">{t('No transactions recorded on this date.')}</div>
            ) : (
              <div className="ns-tx-list">
                {selectedStats.transactions.map((tx, i) => {
                  const amt = Number(tx.amount) || 0;
                  return (
                    <div key={tx.id ?? `${tx.date}-${tx.merchant}-${i}`} className="ns-tx-item">
                      <div className="ns-tx-left">
                        <span className="ns-tx-merchant">{tx.merchant || 'Expense'}</span>
                        <span className="ns-tx-cat-tag">{tx.category || 'Uncategorized'}</span>
                      </div>
                      <span className={`ns-tx-amount ${amt < 0 ? 'ns-text-danger' : 'ns-text-success'}`}>
                        {formatCurrency(amt, amt > 0)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default NoSpendHeatmap;
