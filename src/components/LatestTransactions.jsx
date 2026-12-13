// LatestTransactions.jsx
// This component shows the most recent transactions.
// It receives the transactions list from App.jsx and shows only the first 5.
// Each row shows the merchant name, category, date, and the amount.

import React, { useState } from 'react';
import Panel from './Panel';
import { formatCurrency } from '../utils/finance';

function LatestTransactions({ transactions = [] }) {
  const [showAll, setShowAll] = useState(false);
  const latestTransactions = showAll ? transactions : transactions.slice(0, 5);
  const hasMore = transactions.length > 5;

  return (
    <Panel
      title="Latest transactions"
      action={hasMore ? (showAll ? 'Show less' : 'Show more') : undefined}
      onAction={hasMore ? () => setShowAll((prev) => !prev) : undefined}
    >
      <div className="list-container">
        {latestTransactions.map((transaction) => {
          const isIncome = transaction.amount > 0;
          const formattedAmount = formatCurrency(transaction.amount, true);
          const amountClass = isIncome ? 'text-success' : 'text-danger';

          return (
            <div key={transaction.id} className="list-row">
              <div className="list-row-info">
                <p className="list-row-name">{transaction.merchant}</p>
                <p className="list-row-note">
                  {transaction.category} • {transaction.date}
                </p>
              </div>
              <p className={'list-row-value ' + amountClass}>
                {formattedAmount}
              </p>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

export default LatestTransactions;
