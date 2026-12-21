import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import NumberFlow from '@number-flow/react';
import {
  ScanLine,
  ArrowDownLeft,
  ArrowUpRight,
  Users,
  ChevronDown,
  Camera,
  PieChart,
  Send,
  Repeat,
  PiggyBank,
  HeartPulse,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import CategoryIcon, { getCategoryColor } from './CategoryIcon';
import { parseNaturalLanguageTransaction } from './InstantAddBars';
import { translate } from '../utils/i18n';

function formatMoney(amount, currency = 'INR') {
  const num = Number(amount) || 0;
  const abs = Math.abs(num);
  const sign = num > 0 ? '+' : num < 0 ? '-' : '';
  try {
    const formatted = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: abs % 1 === 0 ? 0 : 2,
    }).format(abs);
    return `${sign}${formatted}`;
  } catch {
    return `${sign}${abs.toLocaleString('en-IN')}`;
  }
}

function getMonthKey(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(key) {
  if (key === 'all') return 'All months';
  const [y, m] = key.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  if (Number.isNaN(d.getTime())) return key;
  return d.toLocaleDateString('en-US', { month: 'long' });
}

function formatTxMetaTime(tx) {
  if (tx?.time) return String(tx.time);
  const d = tx?.date ? new Date(tx.date) : null;
  const today = new Date();
  const isToday =
    d &&
    !Number.isNaN(d.getTime()) &&
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();

  if (isToday) {
    const numId = Number(tx?.id);
    if (Number.isFinite(numId) && numId > 1600000000000 && numId < 4102444800000) {
      return new Date(numId).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }
    return 'Today';
  }
  if (d && !Number.isNaN(d.getTime())) {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  return tx?.date || '';
}

export default function Dashboard() {
  const {
    transactions = [],
    addTransaction,
    financialSummary,
    currentUser,
    profilePhoto,
    updateProfilePhoto,
    onboarding,
    language,
    navigateTo,
    openAddExpense,
    showToast,
  } = useFinance();

  const fileInputRef = useRef(null);
  const [selectedMonth, setSelectedMonth] = useState('all');
  const [instantText, setInstantText] = useState('');

  const handleInstantSubmit = (e) => {
    e.preventDefault();
    const parsed = parseNaturalLanguageTransaction(instantText);
    if (!parsed || !parsed.displayAmount || parsed.displayAmount <= 0) {
      showToast('Enter an item and amount, e.g. Chai 40', 'error');
      return;
    }
    if (parsed.hasFutureDate) {
      showToast('Please use today or a past date.', 'error');
      return;
    }
    addTransaction({
      merchant: parsed.merchant || 'Expense',
      amount: parsed.isIncome ? Math.abs(parsed.displayAmount) : -Math.abs(parsed.displayAmount),
      category: parsed.category || 'Food',
      date: parsed.date,
    });
    showToast(`Added ${parsed.merchant}`, 'success');
    setInstantText('');
  };

  const t = (text) => translate(text, language);
  const currency = onboarding?.currency || 'INR';
  const firstName = currentUser?.name?.split(' ')[0] || 'there';
  const initials = currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'U';

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('Please choose an image smaller than 2MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateProfilePhoto(reader.result);
        showToast('Profile photo updated!', 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  const monthOptions = useMemo(() => {
    const keys = new Set();
    transactions.forEach((tx) => {
      const k = getMonthKey(tx.date);
      if (k) keys.add(k);
    });
    const sorted = Array.from(keys).sort((a, b) => b.localeCompare(a));
    return ['all', ...sorted];
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    if (selectedMonth === 'all') return transactions;
    return transactions.filter((tx) => getMonthKey(tx.date) === selectedMonth);
  }, [transactions, selectedMonth]);

  const visibleTransactions = filteredTransactions.slice(0, 8);

  const actions = [
    {
      id: 'income',
      label: t('Income'),
      icon: ArrowDownLeft,
      onClick: () => openAddExpense('Income'),
    },
    {
      id: 'expense',
      label: t('Expense'),
      icon: ArrowUpRight,
      onClick: () => openAddExpense('Food'),
    },
    {
      id: 'split',
      label: t('Split Bill'),
      icon: Users,
      onClick: () => navigateTo('split', '/split'),
    },
  ];

  return (
    <div className="nd-shell">
      {/* Top Hero Zone */}
      <section className="nd-hero">
        <header className="nd-header">
          <div className="nd-user">
            <button
              type="button"
              className="nd-avatar"
              onClick={() => fileInputRef.current?.click()}
              title="Tap to change profile photo"
              aria-label="Profile photo"
            >
              {profilePhoto ? (
                <img src={profilePhoto} alt={firstName} />
              ) : (
                <span>{initials}</span>
              )}
              <span className="nd-avatar-dot" aria-hidden="true">
                <Camera size={9} />
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              style={{ display: 'none' }}
            />
            <button
              type="button"
              className="nd-greeting"
              onClick={() => navigateTo('profile', '/profile')}
              style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer' }}
              aria-label="Open profile page"
            >
              <h1 className="nd-name">Hey, {firstName}</h1>
              <p className="nd-sub">{t('Welcome back')}</p>
            </button>
          </div>

          <button
            type="button"
            className="nd-scan-btn"
            onClick={() => navigateTo('scanner', '/receipt-scanner')}
            aria-label="Scan QR or receipt"
            title="Scan"
          >
            <ScanLine size={24} strokeWidth={1.9} />
          </button>
        </header>

        {/* Big Centered Balance */}
        <motion.button
          type="button"
          className={`nd-balance-btn ${financialSummary.totalBalance < 0 ? 'is-neg' : ''}`}
          onClick={() => navigateTo('transactions', '/transactions')}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <NumberFlow
            value={financialSummary.totalBalance}
            format={{ style: 'currency', currency, maximumFractionDigits: 1 }}
          />
        </motion.button>

        {/* Minimal Instant Add Bar */}
        <form className="nd-instant-form" onSubmit={handleInstantSubmit}>
          <input
            type="text"
            className="nd-instant-input"
            placeholder="Instant Add"
            value={instantText}
            onChange={(e) => setInstantText(e.target.value)}
            aria-label="Instant Add"
          />
          <button
            type="submit"
            className="nd-instant-send"
            aria-label="Send instant transaction"
          >
            <Send size={17} strokeWidth={2.2} />
          </button>
        </form>

        {/* 3 Bright Green Circular Actions: Income, Expense, Transfer */}
        <div className="nd-actions-row">
          {actions.map((act) => {
            const IconComp = act.icon;
            return (
              <motion.button
                key={act.id}
                type="button"
                className="nd-action-item"
                whileTap={{ scale: 0.93 }}
                onClick={act.onClick}
              >
                <span className="nd-action-circle">
                  <IconComp size={24} strokeWidth={2} />
                </span>
                <span className="nd-action-label">{act.label}</span>
              </motion.button>
            );
          })}
        </div>

        {/* Clean Icon + Name Button for Category-Wise Spending */}
        <button
          type="button"
          className="nd-cat-launch-btn"
          onClick={() => navigateTo('statistics', '/statistics')}
        >
          <PieChart size={16} strokeWidth={2.2} />
          <span>Categories</span>
        </button>
      </section>

      {/* Soft Rounded Bottom Sheet Surface */}
      <section className="nd-sheet">
        <span className="nd-sheet-handle" aria-hidden="true" />

        {/* Quick Circle Shortcuts Card: Subscriptions, Money Jar, Health Score */}
        <div className="nd-quick-card" aria-label="Quick features">
          {[
            { id: 'subs', label: t('Subscriptions'), icon: Repeat, color: '#8b5cf6', onClick: () => navigateTo('subscriptions', '/subscriptions') },
            { id: 'jars', label: t('Money Jar'), icon: PiggyBank, color: '#d9a03b', onClick: () => navigateTo('jars', '/jars') },
            { id: 'health', label: t('Health Score'), icon: HeartPulse, color: '#10b981', onClick: () => navigateTo('health', '/health') },
          ].map((item) => {
            const IconComp = item.icon;
            return (
              <motion.button
                key={item.id}
                type="button"
                className="nd-quick-item"
                whileTap={{ scale: 0.93 }}
                onClick={item.onClick}
              >
                <span
                  className="nd-quick-circle"
                  style={{
                    color: item.color,
                  }}
                >
                  <IconComp size={20} strokeWidth={2.1} />
                </span>
                <span className="nd-quick-label">{item.label}</span>
              </motion.button>
            );
          })}
        </div>

        <div className="nd-sheet-head">
          <h2 className="nd-sheet-title">{t('Transactions')}</h2>

          <div className="nd-month-select-wrap">
            <select
              className="nd-month-select"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Filter transactions by month"
            >
              {monthOptions.map((key) => (
                <option key={key} value={key}>
                  {formatMonthLabel(key)}
                </option>
              ))}
            </select>
            <ChevronDown size={15} className="nd-month-caret" aria-hidden="true" />
          </div>
        </div>

        {/* White Rounded Transaction Cards */}
        {visibleTransactions.length === 0 ? (
          <div className="nd-tx-empty">
            <p>
              {transactions.length === 0
                ? 'No transactions yet. Tap Income or Expense above to get started.'
                : 'No transactions in this month.'}
            </p>
          </div>
        ) : (
          <div className="nd-tx-list">
            {visibleTransactions.map((tx) => {
              const isIncome = Number(tx.amount) > 0;
              const catLabel = isIncome ? 'Received' : tx.category || 'Expense';
              const color = getCategoryColor(isIncome ? 'Income' : tx.category);
              const metaTime = formatTxMetaTime(tx);

              return (
                <button
                  key={tx.id}
                  type="button"
                  className="nd-tx-card"
                  onClick={() => navigateTo('transactions', '/transactions')}
                >
                  <span
                    className="nd-tx-icon"
                    style={{ backgroundColor: `${color}1c`, color }}
                    aria-hidden="true"
                  >
                    <CategoryIcon
                      category={isIncome ? 'Income' : tx.category}
                      size={20}
                      color={color}
                    />
                  </span>

                  <div className="nd-tx-mid">
                    <span className="nd-tx-merchant">{tx.merchant || 'Transaction'}</span>
                    <span className="nd-tx-sub">{catLabel}</span>
                  </div>

                  <div className="nd-tx-right">
                    <span className={`nd-tx-amt ${isIncome ? 'is-in' : 'is-out'}`}>
                      {formatMoney(tx.amount, currency)}
                    </span>
                    <span className="nd-tx-date">{metaTime}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {filteredTransactions.length > 8 && (
          <button
            type="button"
            className="nd-see-all"
            onClick={() => navigateTo('transactions', '/transactions')}
          >
            View all transactions
          </button>
        )}
      </section>
    </div>
  );
}
