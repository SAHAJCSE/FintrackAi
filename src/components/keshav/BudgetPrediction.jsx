import React, { useMemo } from 'react';
import { useAppSelector } from '../../store/hooks';
import { selectTransactions } from '../../store/slices/transactionSlice';
import { selectBudgetUsage } from '../../store/slices/dashboardSlice';
import { selectLanguage } from '../../store/slices/uiSlice';
import { formatCurrency } from '../../utils/finance';
import { translate } from '../../utils/i18n';

function BudgetPrediction({ transactions: propTransactions }) {
  const ctxTransactions = useAppSelector(selectTransactions);
  const budgetUsage = useAppSelector(selectBudgetUsage);
  const language = useAppSelector(selectLanguage);
  const t = (text) => translate(text, language);
  const transactions = propTransactions || ctxTransactions || [];

  // Derive total spending prediction directly from Redux transactions
  const prediction = useMemo(() => {
    let totalSpent = 0;
    for (let i = 0; i < transactions.length; i += 1) {
      if (transactions[i].amount < 0) {
        totalSpent += Math.abs(transactions[i].amount);
      }
    }
    return Math.round(totalSpent);
  }, [transactions]);

  // Aggregate and sort spending by category
  const { categoryEntries, diningTotal } = useMemo(() => {
    const spendingByCategory = {};
    for (let i = 0; i < transactions.length; i += 1) {
      const transaction = transactions[i];
      if (transaction.amount < 0) {
        const category = transaction.category || 'Others';
        spendingByCategory[category] = (spendingByCategory[category] || 0) + Math.abs(transaction.amount);
      }
    }

    const entries = Object.entries(spendingByCategory).sort((a, b) => b[1] - a[1]);
    return {
      categoryEntries: entries,
      diningTotal: spendingByCategory['Food'] || 0,
    };
  }, [transactions]);

  // Active category budget warning
  const activeWarning = useMemo(() => {
    const overEntry = Object.entries(budgetUsage).find(([, u]) => u.isOver);
    if (overEntry) {
      const [cat, u] = overEntry;
      return `Alert: ${cat} exceeded monthly budget by ${formatCurrency(u.spent - u.budget)}.`;
    }
    const nearEntry = Object.entries(budgetUsage).find(([, u]) => u.isNearLimit);
    if (nearEntry) {
      const [cat, u] = nearEntry;
      return `Notice: ${cat} is at ${u.percent}% of its monthly budget limit.`;
    }
    if (diningTotal > 2000) {
      return `Possible ₹${Math.round(diningTotal * 0.1 / 10) * 10} overspend on dining by week 5.`;
    }
    return null;
  }, [budgetUsage, diningTotal]);

  return (
    <div className="budget-prediction">
      <p className="prediction-amount">₹{prediction.toLocaleString('en-IN')}</p>
      <p className="prediction-sub">{t('Total spending across all categories for this period.')}</p>
      {activeWarning ? (
        <p className="prediction-warning" role="status">
          {activeWarning}
        </p>
      ) : diningTotal > 0 ? (
        <p className="prediction-warning" role="status">
          {t('Possible overspend on dining by week 5.').replace('{amount}', `₹${Math.round(diningTotal * 0.1 / 10) * 10}`)}
        </p>
      ) : null}

      {categoryEntries.length > 0 ? (
        <div className="budget-breakdown">
          <p className="budget-breakdown-title">{t('Spending by category')}</p>
          <ul className="budget-breakdown-list">
            {categoryEntries.map(([category, amount]) => (
              <li key={category} className="budget-breakdown-row">
                <span className="budget-breakdown-name">{t(category)}</span>
                <span className="budget-breakdown-value">
                  ₹{Math.round(amount).toLocaleString('en-IN')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p style={{ color: '#8e8d9a', fontSize: '13px', marginTop: '12px', fontStyle: 'italic' }}>
          {t('No category expenses recorded yet.')}
        </p>
      )}
    </div>
  );
}

export default BudgetPrediction;
