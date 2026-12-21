import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import NumberFlow from '@number-flow/react';
import {
  Plus,
  ScanLine,
  Zap,
  Sparkles,
  PiggyBank,
  Users,
  Repeat,
  LayoutGrid,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronRight,
  Camera,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import Panel from './Panel';
import ListRow from './ListRow';
import InstantAddBars from './InstantAddBars';
import StockSuggestionsPanel from './StockSuggestionsPanel';
import BudgetPrediction from './BudgetPrediction';
import LatestTransactions from './LatestTransactions';
import {
  HealthRingChart,
  CashflowAreaChart,
  SpendingCapsuleBars,
} from './AppleCharts';
import { translate } from '../utils/i18n';

export default function Dashboard() {
  const {
    transactions,
    addTransaction,
    financialSummary,
    spendingCategories,
    subscriptions,
    isDemoSubscriptions,
    insights,
    removeSubscription,
    currentUser,
    profilePhoto,
    updateProfilePhoto,
    onboarding,
    language,
    navigateTo,
    openAddExpense,
    setIsMoreDrawerOpen,
    showToast,
  } = useFinance();

  const fileInputRef = useRef(null);
  const t = (text) => translate(text, language);
  const currency = onboarding?.currency || 'INR';
  const hasTx = transactions.length > 0;
  const firstName = currentUser?.name?.split(' ')[0] || 'there';
  const initials = currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'U';

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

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

  const quickActions = [
    { id: 'add', label: 'Add Expense', icon: Plus, primary: true, onClick: () => openAddExpense('Food') },
    { id: 'scan', label: 'Scan Receipt', icon: ScanLine, onClick: () => navigateTo('scanner', '/receipt-scanner') },
    { id: 'instant', label: 'Instant Add', icon: Zap, onClick: () => navigateTo('instant-add', '/instant-add') },
    { id: 'coach', label: 'AI Coach', icon: Sparkles, onClick: () => navigateTo('aicoach', '/ai-coach') },
    { id: 'jars', label: 'Money Jars', icon: PiggyBank, onClick: () => navigateTo('jars', '/jars') },
    { id: 'split', label: 'Split Bills', icon: Users, onClick: () => navigateTo('split', '/split') },
    { id: 'subs', label: 'Subscriptions', icon: Repeat, onClick: () => navigateTo('subscriptions', '/subscriptions') },
    { id: 'more', label: 'More', icon: LayoutGrid, onClick: () => setIsMoreDrawerOpen(true) },
  ];

  return (
    <div className="ap-dash">
      {/* Top Bar with Profile Picture on Top-Left */}
      <header className="ap-dash-header">
        <div className="ap-dash-user-left">
          <button
            type="button"
            className="ap-top-avatar"
            onClick={() => fileInputRef.current?.click()}
            title="Tap to change profile photo"
            aria-label="Profile photo"
          >
            {profilePhoto ? (
              <img src={profilePhoto} alt={firstName} />
            ) : (
              <span>{initials}</span>
            )}
            <span className="ap-top-avatar-dot" aria-hidden="true">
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
          <div>
            <p className="ap-greeting-kicker">{t(greeting)}</p>
            <h1 className="ap-greeting-title">{firstName}</h1>
          </div>
        </div>

        <div className="ap-header-btns">
          <button
            type="button"
            className="ap-icon-pill"
            onClick={() => navigateTo('scanner', '/receipt-scanner')}
            title="Scan Receipt"
            aria-label="Scan Receipt"
          >
            <ScanLine size={18} strokeWidth={2.1} />
          </button>
          <button
            type="button"
            className="ap-add-pill"
            onClick={() => openAddExpense('Food')}
          >
            <Plus size={17} strokeWidth={2.6} />
            <span>{t('Add')}</span>
          </button>
        </div>
      </header>

      {/* Hero Row: Apple Wallet Balance Card + Health Score Activity Ring */}
      <div className="ap-hero-grid">
        <motion.section
          className="ap-balance-card"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="ap-balance-top">
            <span className="ap-card-kicker">{t('Total balance')}</span>
            <button
              type="button"
              className="ap-balance-link"
              onClick={() => navigateTo('transactions', '/transactions')}
            >
              History <ChevronRight size={14} />
            </button>
          </div>

          <div className={`ap-balance-amount ${financialSummary.totalBalance < 0 ? 'is-neg' : ''}`}>
            <NumberFlow
              value={financialSummary.totalBalance}
              format={{ style: 'currency', currency, maximumFractionDigits: 0 }}
            />
          </div>

          <div className="ap-inout-row">
            <div className="ap-inout-pill is-in">
              <span className="ap-inout-icon" aria-hidden="true">
                <ArrowDownLeft size={15} strokeWidth={2.6} />
              </span>
              <div>
                <span className="ap-inout-label">{t('Money in')}</span>
                <span className="ap-inout-val">
                  <NumberFlow
                    value={financialSummary.totalIncome}
                    format={{ style: 'currency', currency, maximumFractionDigits: 0 }}
                  />
                </span>
              </div>
            </div>

            <div className="ap-inout-pill is-out">
              <span className="ap-inout-icon" aria-hidden="true">
                <ArrowUpRight size={15} strokeWidth={2.6} />
              </span>
              <div>
                <span className="ap-inout-label">{t('Money out')}</span>
                <span className="ap-inout-val">
                  <NumberFlow
                    value={financialSummary.totalExpenses}
                    format={{ style: 'currency', currency, maximumFractionDigits: 0 }}
                  />
                </span>
              </div>
            </div>
          </div>
        </motion.section>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
        >
          <HealthRingChart
            score={financialSummary.healthScore}
            hasData={hasTx}
            savingsRate={financialSummary.savingsRate}
            onClick={() => navigateTo('health', '/health')}
          />
        </motion.div>
      </div>

      {/* Quick Access Feature Buttons (Scan Receipt, Add Expense, AI Coach, Jars, etc.) */}
      <section className="ap-quick-grid" aria-label="Quick feature access">
        {quickActions.map((act) => {
          const IconComp = act.icon;
          return (
            <motion.button
              key={act.id}
              type="button"
              whileTap={{ scale: 0.94 }}
              className={`ap-quick-btn ${act.primary ? 'is-primary' : ''}`}
              onClick={act.onClick}
            >
              <span className="ap-quick-icon">
                <IconComp size={18} strokeWidth={2.15} />
              </span>
              <span className="ap-quick-label">{t(act.label)}</span>
            </motion.button>
          );
        })}
      </section>

      {/* Instant Natural Language Add */}
      <div className="ap-instant-wrap">
        <InstantAddBars onAddTransaction={addTransaction} />
      </div>

      {/* Apple-Style Animated Charts Row */}
      <div className="ap-charts-grid">
        <CashflowAreaChart transactions={transactions} currency={currency} />
        <SpendingCapsuleBars
          categories={spendingCategories}
          currency={currency}
          onSelectCategory={() => navigateTo('transactions', '/transactions')}
        />
      </div>

      {/* Remaining Insights, Forecast, Subscriptions, Stocks & Transactions */}
      <div className="ap-lower-grid">
        <div className="ap-lower-left">
          <Panel title={t('AI spending insights')}>
            <ul className="insights-list">
              {insights.map((text) => (
                <li key={text} className="insight-item">
                  <span className="insight-bullet" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <div className="two-cards-row">
            <Panel title={t('Budget prediction')}>
              <BudgetPrediction transactions={transactions} />
            </Panel>
            <Panel
              title={t('Detected subscriptions')}
              badge={isDemoSubscriptions ? 'Demo data' : undefined}
              action={t('Show more')}
              onAction={() => navigateTo('subscriptions', '/subscriptions')}
            >
              <div className="list-container">
                {!subscriptions.length ? (
                  <p className="panel-footer-note" style={{ marginTop: 0 }}>
                    No subscriptions added yet.
                  </p>
                ) : (
                  subscriptions.slice(0, 5).map((item) => (
                    <ListRow
                      key={item.id || item.name}
                      {...item}
                      onDelete={() => removeSubscription(item.id || item.name)}
                    />
                  ))
                )}
              </div>
            </Panel>
          </div>
        </div>

        <div className="ap-lower-right">
          <StockSuggestionsPanel />
          <LatestTransactions transactions={transactions} />
        </div>
      </div>
    </div>
  );
}
