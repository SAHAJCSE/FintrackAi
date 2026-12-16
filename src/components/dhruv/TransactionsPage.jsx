import React, { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { selectTransactions } from '../../store/slices/transactionSlice';
import { openAddExpense } from '../../store/slices/uiSlice';

const BADGE_STYLE = {
  background: 'var(--bg-secondary, #161a22)',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  color: 'var(--text-main, #f5f5f7)',
};

function TransactionsPage() {
  const dispatch = useAppDispatch();
  const transactions = useAppSelector(selectTransactions);
  const [search, setSearch] = useState('');
  const [date, setDate] = useState('');

  // Filter transactions by search text and optional date
  const list = Array.isArray(transactions) ? transactions : [];
  const filtered = list.filter((tx) => {
    const matchSearch = (tx.merchant || '').toLowerCase().includes(search.trim().toLowerCase());
    const matchDate = !date || tx.date === date;
    return matchSearch && matchDate;
  });

  const clearFilters = () => {
    setSearch('');
    setDate('');
  };

  return (
    <div className="tx-page-container">
      {/* Header */}
      <div className="tx-page-header">
        <div>
          <h1 className="tx-page-title">Transactions</h1>
          <p className="tx-page-subtitle">All your recorded income and expenses in one place.</p>
        </div>
        <button type="button" className="tx-btn-primary" onClick={() => dispatch(openAddExpense('Food'))}>
          + Add Transaction
        </button>
      </div>

      {/* Search & Date Filters */}
      <div className="tx-filter-bar">
        <div className="tx-search-box">
          <input
            type="text"
            className="tx-search-input"
            placeholder="Search by name or merchant..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button type="button" className="tx-input-clear" onClick={() => setSearch('')}>×</button>
          )}
        </div>

        <div className="tx-date-box">
          <label htmlFor="tx-date-filter" className="tx-date-label">Date:</label>
          <input
            id="tx-date-filter"
            type="date"
            className="tx-date-input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>

        {(search || date) && (
          <button type="button" className="tx-clear-all-btn" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>

      {/* Empty State or Transactions Table */}
      {filtered.length === 0 ? (
        <div className="tx-empty-state">
          <h3>{list.length === 0 ? 'No transactions recorded' : 'No matching transactions'}</h3>
          <p>
            {list.length === 0
              ? 'Add your income and expenses to start tracking.'
              : 'Try changing your search text or selected date.'}
          </p>
          {list.length === 0 ? (
            <button type="button" className="tx-btn-primary" onClick={() => dispatch(openAddExpense('Food'))}>
              + Add Transaction
            </button>
          ) : (
            <button type="button" className="tx-btn-secondary" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="tx-table-container">
          <table className="tx-table">
            <thead>
              <tr>
                <th>Transaction / Merchant</th>
                <th>Category</th>
                <th>Date</th>
                <th>Type</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((tx) => {
                const isIncome = Number(tx.amount) > 0;
                const amountText = Math.abs(Number(tx.amount) || 0).toLocaleString('en-IN');

                return (
                  <tr key={tx.id} className="tx-row">
                    <td data-label="Merchant">
                      <span className="tx-merchant-name">{tx.merchant}</span>
                    </td>
                    <td data-label="Category">
                      <span className="tx-category-badge" style={BADGE_STYLE}>
                        {tx.category || 'General'}
                      </span>
                    </td>
                    <td data-label="Date">
                      <span className="tx-date-cell">{tx.date || '—'}</span>
                    </td>
                    <td data-label="Type">
                      <span className={`tx-type-badge ${isIncome ? 'type-income' : 'type-expense'}`}>
                        {isIncome ? 'Income' : 'Expense'}
                      </span>
                    </td>
                    <td data-label="Amount">
                      <span className={`tx-amount-cell ${isIncome ? 'amount-income' : 'amount-expense'}`}>
                        {isIncome ? '+' : '-'}₹{amountText}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default TransactionsPage;
