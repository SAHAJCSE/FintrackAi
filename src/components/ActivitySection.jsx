import React, { useState } from 'react';
import { formatCurrency } from '../utils/finance';

const CATEGORY_ICONS = {
  Food: '🍔',
  Transport: '🚌',
  Fun: '🎉',
  Entertainment: '🎬',
  Health: '💊',
  Groceries: '🥬',
  Home: '🏠',
  Rent: '🏠',
  Shopping: '🛍️',
  Learning: '📚',
  Bills: '⚡',
  Income: '💼',
  Other: '💳',
};

export default function ActivitySection({
  transactions = [],
  onDeleteTransaction,
  coachPacingText = "You're pacing well: 69% of budget used with 81% of the month gone.",
  initialLimit = 3,
  step = 3,
}) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [visibleLimit, setVisibleLimit] = useState(initialLimit);

  const categories = ['All', 'Food', 'Transport', 'Fun', 'Health', 'Groceries', 'Shopping', 'Home', 'Learning'];

  const filtered = transactions.filter((t) => {
    if (selectedCategory === 'All') return true;
    return (t.category || '').toLowerCase() === selectedCategory.toLowerCase();
  });

  const displayedTransactions = filtered.slice(0, visibleLimit);
  const hasMore = visibleLimit < filtered.length;

  return (
    <section className="activity-section-root">
      {/* Top Header Row */}
      <div className="activity-top-row">
        <div className="activity-header-left">
          <div className="activity-title-group">
            <h2 className="activity-heading">Activity</h2>
            <span className="activity-swipe-hint">swipe left to delete</span>
          </div>

          {/* Filter Pills */}
          <div className="activity-filter-pills" role="tablist" aria-label="Category filter">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                className={`activity-filter-pill ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => {
                  setSelectedCategory(cat);
                  setVisibleLimit(initialLimit);
                }}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Transaction List */}
      <div className="activity-list-container">
        {filtered.length === 0 ? (
          <div className="activity-empty-state">
            <p>No transactions found for <strong>{selectedCategory}</strong>.</p>
          </div>
        ) : (
          <>
            <ul className="activity-list" aria-label="Transactions list">
              {displayedTransactions.map((tx, idx) => {
                const isIncome = Number(tx.amount) > 0;
                const icon = CATEGORY_ICONS[tx.category] || (isIncome ? '💼' : '💳');
                const displayDate = tx.date
                  ? new Date(tx.date).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })
                  : 'Recent';

                return (
                  <li
                    key={tx.id || `${tx.merchant}-${idx}`}
                    className="activity-item-card"
                    style={{ animationDelay: `${idx * 40}ms` }}
                  >
                    <div className="activity-item-left">
                      <div className="activity-category-icon-box" aria-hidden="true">
                        {icon}
                      </div>
                      <div className="activity-item-details">
                        <h4 className="activity-item-merchant">{tx.merchant}</h4>
                        <p className="activity-item-meta">
                          <span>{tx.category || 'Expense'}</span>
                          <span className="meta-dot">•</span>
                          <span>{displayDate}</span>
                        </p>
                      </div>
                    </div>

                    <div className="activity-item-right">
                      <span
                        className={`activity-item-amount ${isIncome ? 'amount-income' : 'amount-expense'}`}
                      >
                        {formatCurrency(tx.amount, true)}
                      </span>

                      {onDeleteTransaction && (
                        <button
                          type="button"
                          className="activity-delete-btn"
                          onClick={() => onDeleteTransaction(tx.id)}
                          title="Delete transaction"
                          aria-label={`Delete ${tx.merchant}`}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Incremental Pyramid "Show More" Button */}
            {filtered.length > initialLimit && (
              <div className="activity-show-more-wrap">
                {hasMore ? (
                  <button
                    type="button"
                    className="activity-show-more-btn"
                    onClick={() => setVisibleLimit((prev) => prev + step)}
                  >
                    <span>Show more ({Math.min(step, filtered.length - visibleLimit)} more)</span>
                    <span className="show-more-arrow">↓</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="activity-show-less-btn"
                    onClick={() => setVisibleLimit(initialLimit)}
                  >
                    <span>Showing all {filtered.length} transactions • Show less</span>
                    <span className="show-more-arrow">↑</span>
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
