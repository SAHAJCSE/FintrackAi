import React from 'react';
import Panel from '../chirag/Panel';
import { useFinance } from '../../context/FinanceContext';

const EMPTY_STYLE = { padding: '24px 16px', textAlign: 'center', color: '#8e8d9a', fontSize: '14px' };

function LatestTransactions({ transactions }) {
  const finance = useFinance();
  const items = (transactions || finance.transactions || []).slice(0, 5);

  return (
    <Panel
      title="Latest transactions"
      action="Show more"
      onAction={() => finance.navigateTo('transactions', '/transactions')}
    >
      <div className="list-container">
        {items.length === 0 ? (
          <div style={EMPTY_STYLE}>No transactions yet. Click "+ Add Transaction" to start.</div>
        ) : (
          items.map((tx) => {
            const isIncome = tx.amount > 0;
            return (
              <div key={tx.id} className="list-row">
                <div className="list-row-info">
                  <p className="list-row-name">{tx.merchant}</p>
                  <p className="list-row-note">{tx.category} • {tx.date}</p>
                </div>
                <p className={`list-row-value ${isIncome ? 'text-success' : 'text-danger'}`}>
                  {isIncome ? '+' : '-'}₹{Math.abs(tx.amount)}
                </p>
              </div>
            );
          })
        )}
      </div>
    </Panel>
  );
}

export default LatestTransactions;
