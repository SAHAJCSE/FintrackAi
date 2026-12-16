import React from 'react';
import { useFinance } from '../context/FinanceContext';
import Panel from './Panel';
import ListRow from './ListRow';
import SpendingCard from './SpendingCard';
import InstantAddBars from './InstantAddBars';
import BudgetPrediction from './BudgetPrediction';
import LatestTransactions from './LatestTransactions';
import StockSuggestionsPanel from './StockSuggestionsPanel';
import { formatCurrency } from '../utils/finance';
import { translate } from '../utils/i18n';

function Dashboard() {
  const {
    transactions, addTransaction, financialSummary, spendingCategories,
    subscriptions, isDemoSubscriptions, insights, removeSubscription,
    currentUser, theme, toggleTheme, language, navigateTo, toggleSidebar, openAddExpense,
  } = useFinance();

  const t = (text) => translate(text, language);
  const firstName = currentUser?.name?.split(' ')[0] || 'there';
  const score = financialSummary.healthScore;
  const hasTx = transactions.length > 0;
  const scoreLabel = !hasTx ? 'No data yet' : score >= 75 ? 'Strong' : score >= 50 ? 'Moderate' : 'Needs attention';
  const scoreNote = !hasTx
    ? 'Add your first income or expense to calculate your score.'
    : score >= 75 ? 'Strong — savings and cash flow look healthy.' : 'Moderate — monitor discretionary spending.';
  const unusedSub = subscriptions.find((s) => s.status === 'unused');

  return (
    <>
      <header className="dashboard-header">
        <div className="header-left">
          <button type="button" className="sidebar-toggle-btn" onClick={toggleSidebar} title="Toggle Sidebar Menu">☰</button>
          <button type="button" className="theme-toggle-btn" onClick={toggleTheme}>
            {theme === 'dark' ? 'Light Theme' : 'Dark Theme'}
          </button>
          <div>
            <h1 className="header-title">{t('Welcome back')}, {firstName}!</h1>
            <p className="header-subtitle">{t('Your AI financial coach — Financial overview')}</p>
          </div>
        </div>
        <div className="header-actions">
          <button type="button" className="btn-primary" onClick={() => openAddExpense('Food')}>
            {t('+ Add Transaction')}
          </button>
        </div>
      </header>

      <div className="dashboard-instant-add-banner">
        <InstantAddBars onAddTransaction={addTransaction} />
      </div>

      <div className="dashboard-grid">
        <div className="grid-left-col">
          <div className="two-cards-row">
            <Panel title={t('Financial health score')} action={t('Read all')} onAction={() => navigateTo('health', '/health')}>
              <div className="score-row">
                <span className="score-number">{score}</span>
                <span className={`score-badge ${!hasTx ? '' : score >= 75 ? 'text-success' : score < 50 ? 'text-danger' : ''}`}>
                  {t(scoreLabel)}
                </span>
              </div>
              <div className="progress-bar-container">
                <div className="progress-bar-fill" style={{ width: `${hasTx ? Math.min(Math.max(score, 5), 100) : 0}%` }} />
              </div>
              <p className="score-note">{scoreNote}</p>
            </Panel>

            <Panel title={t('Total balance')}>
              <p className={`balance-number ${financialSummary.totalBalance < 0 ? 'text-danger' : ''}`}>
                {formatCurrency(financialSummary.totalBalance)}
              </p>
              <div className="balance-details">
                <div>
                  <p className="detail-label">{t('Money in')}</p>
                  <p className="detail-value text-success">{formatCurrency(financialSummary.totalIncome, true)}</p>
                </div>
                <div>
                  <p className="detail-label">{t('Money out')}</p>
                  <p className="detail-value text-danger">{formatCurrency(-financialSummary.totalExpenses, true)}</p>
                </div>
              </div>
            </Panel>
          </div>

          <Panel title={t('Spending Overview')} action="All recorded">
            <div className="spending-overview-grid">
              {spendingCategories.map((cat) => <SpendingCard key={cat.id} {...cat} />)}
            </div>
          </Panel>

          <Panel title={t('AI spending insights')}>
            <ul className="insights-list">
              {insights.map((text) => (
                <li key={text} className="insight-item"><span className="insight-bullet" /><span>{text}</span></li>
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
                {subscriptions.length === 0 ? (
                  <p className="panel-footer-note" style={{ marginTop: 0 }}>
                    No subscriptions added yet. Add your recurring bills to track monthly costs.
                  </p>
                ) : (
                  subscriptions.slice(0, 5).map((item) => (
                    <ListRow key={item.id || item.name} {...item} onDelete={() => removeSubscription(item.id || item.name)} />
                  ))
                )}
              </div>
              {unusedSub && (
                <p className="panel-footer-note">
                  Cancel unused {unusedSub.name} to save ₹{Number(unusedSub.amount || 0).toLocaleString('en-IN')} a month.
                </p>
              )}
            </Panel>
          </div>
        </div>

        <div className="grid-right-col">
          <StockSuggestionsPanel />
          <LatestTransactions transactions={transactions} />
        </div>
      </div>
    </>
  );
}

export default Dashboard;
