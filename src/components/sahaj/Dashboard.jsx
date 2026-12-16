import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { selectCurrentUser } from '../../store/slices/authSlice';
import { selectTransactions, selectFinancialSummary, addTransaction } from '../../store/slices/transactionSlice';
import {
  selectSpendingCategories,
  selectSubscriptions,
  selectIsDemoSubscriptions,
  selectInsights,
  removeSubscription,
} from '../../store/slices/dashboardSlice';
import { selectLanguage, toggleSidebar, openAddExpense, setIsSidebarOpenMobile } from '../../store/slices/uiSlice';
import { getPathForPage } from '../../utils/navigation';
import Panel from '../chirag/Panel';
import ListRow from '../chirag/ListRow';
import InstantAddBars from '../chirag/InstantAddBars';
import StockSuggestionsPanel from './StockSuggestionsPanel';
import SpendingCard from './SpendingCard';
import BudgetPrediction from '../keshav/BudgetPrediction';
import LatestTransactions from '../dhruv/LatestTransactions';
import { formatCurrency } from '../../utils/finance';
import { translate } from '../../utils/i18n';

export default function Dashboard() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const transactions = useAppSelector(selectTransactions);
  const financialSummary = useAppSelector(selectFinancialSummary);
  const spendingCategories = useAppSelector(selectSpendingCategories);
  const subscriptions = useAppSelector(selectSubscriptions);
  const isDemoSubscriptions = useAppSelector(selectIsDemoSubscriptions);
  const insights = useAppSelector(selectInsights);
  const currentUser = useAppSelector(selectCurrentUser);
  const language = useAppSelector(selectLanguage);

  const navigateTo = (page, path) => {
    dispatch(setIsSidebarOpenMobile(false));
    navigate(getPathForPage(page, path));
  };

  const t = (text) => translate(text, language);
  const score = financialSummary.healthScore;
  const hasTx = transactions.length > 0;
  const status = !hasTx ? 'No data yet' : score >= 75 ? 'Strong' : score >= 50 ? 'Moderate' : 'Needs attention';
  const note = !hasTx ? 'Add a transaction to calculate your score.' : score >= 75 ? 'Strong — savings look healthy.' : 'Moderate — watch extra spending.';

  return (
    <>
      <header className="dashboard-header">
        <div className="header-left">
          <button type="button" className="sidebar-toggle-btn" onClick={() => dispatch(toggleSidebar())}>☰</button>
          <div>
            <h1 className="header-title">{t('Welcome back')}, {currentUser?.name?.split(' ')[0] || 'there'}!</h1>
            <p className="header-subtitle">{t('Your AI financial coach — Financial overview')}</p>
          </div>
        </div>
        <div className="header-actions">
          <button type="button" className="btn-primary" onClick={() => dispatch(openAddExpense('Food'))}>{t('+ Add Transaction')}</button>
        </div>
      </header>

      <div className="dashboard-instant-add-banner"><InstantAddBars onAddTransaction={(tx) => dispatch(addTransaction(tx))} /></div>

      <div className="dashboard-grid">
        <div className="grid-left-col">
          <div className="two-cards-row">
            <Panel title={t('Financial health score')} action={t('Read all')} onAction={() => navigateTo('health', '/health')}>
              <div className="score-row">
                <span className="score-number">{score}</span>
                <span className={`score-badge ${!hasTx ? '' : score >= 75 ? 'text-success' : score < 50 ? 'text-danger' : ''}`}>{t(status)}</span>
              </div>
              <div className="progress-bar-container"><div className="progress-bar-fill" style={{ width: `${hasTx ? Math.max(score, 5) : 0}%` }} /></div>
              <p className="score-note">{note}</p>
            </Panel>

            <Panel title={t('Total balance')}>
              <p className={`balance-number ${financialSummary.totalBalance < 0 ? 'text-danger' : ''}`}>{formatCurrency(financialSummary.totalBalance)}</p>
              <div className="balance-details">
                <div><p className="detail-label">{t('Money in')}</p><p className="detail-value text-success">{formatCurrency(financialSummary.totalIncome, true)}</p></div>
                <div><p className="detail-label">{t('Money out')}</p><p className="detail-value text-danger">{formatCurrency(-financialSummary.totalExpenses, true)}</p></div>
              </div>
            </Panel>
          </div>

          <Panel title={t('Spending Overview')} action="All recorded">
            <div className="spending-overview-grid">{spendingCategories.map((c) => <SpendingCard key={c.id} {...c} />)}</div>
          </Panel>

          <Panel title={t('AI spending insights')}>
            <ul className="insights-list">{insights.map((text) => <li key={text} className="insight-item"><span className="insight-bullet" /><span>{text}</span></li>)}</ul>
          </Panel>

          <div className="two-cards-row">
            <Panel title={t('Budget prediction')}><BudgetPrediction transactions={transactions} /></Panel>
            <Panel title={t('Detected subscriptions')} badge={isDemoSubscriptions ? 'Demo data' : undefined} action={t('Show more')} onAction={() => navigateTo('subscriptions', '/subscriptions')}>
              <div className="list-container">
                {!subscriptions.length
                  ? <p className="panel-footer-note" style={{ marginTop: 0 }}>No subscriptions added yet.</p>
                  : subscriptions.slice(0, 5).map((item) => <ListRow key={item.id || item.name} {...item} onDelete={() => dispatch(removeSubscription(item.id || item.name))} />)}
              </div>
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
