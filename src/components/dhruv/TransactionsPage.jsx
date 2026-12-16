import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { useDebounce } from '../../hooks/useDebounce';

const PAGE_SIZE = Math.max(1, Number(import.meta.env.VITE_PAGE_SIZE) || 10);

function TransactionsPage() {
  const {
    transactions = [],
    openAddExpense,
  } = useFinance();

  // Search, Date Filter, Pagination & Infinite Scroll States
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 250);
  const activeSearch = searchQuery.trim() === '' ? '' : debouncedSearch;
  const [selectedDate, setSelectedDate] = useState('');
  const [browseMode, setBrowseMode] = useState('pages'); // 'pages' | 'infinite'
  const [currentPage, setCurrentPage] = useState(1);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef(null);

  // Filtered transactions (derived purely from FinanceContext transactions)
  const filteredTransactions = useMemo(() => {
    let list = Array.isArray(transactions) ? [...transactions] : [];

    // Debounced search filter: matching name or merchant
    if (activeSearch.trim()) {
      const q = activeSearch.toLowerCase().trim();
      list = list.filter((tx) =>
        (tx.merchant || '').toLowerCase().includes(q)
      );
    }

    // Date filter: exact date match
    if (selectedDate) {
      list = list.filter((tx) => tx.date === selectedDate);
    }

    return list;
  }, [transactions, activeSearch, selectedDate]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    setCurrentPage(1);
    setVisibleCount(PAGE_SIZE);
  }, [activeSearch, selectedDate, browseMode]);

  useEffect(() => {
    if (browseMode !== 'infinite') return undefined;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) =>
            prev < filteredTransactions.length ? Math.min(filteredTransactions.length, prev + PAGE_SIZE) : prev
          );
        }
      },
      { rootMargin: '120px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [browseMode, filteredTransactions.length]);

  const visibleTransactions = useMemo(() => {
    if (browseMode === 'infinite') {
      return filteredTransactions.slice(0, visibleCount);
    }
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTransactions.slice(start, start + PAGE_SIZE);
  }, [filteredTransactions, browseMode, safePage, visibleCount]);

  const clearDateFilter = () => {
    setSelectedDate('');
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedDate('');
  };

  return (
    <div className="tx-page-container">
      {/* 1. Header */}
      <div className="tx-page-header">
        <div>
          <h1 className="tx-page-title">Transactions</h1>
          <p className="tx-page-subtitle">
            All your recorded income and expenses in one place.
          </p>
        </div>
        <button
          type="button"
          className="tx-btn-primary"
          onClick={() => openAddExpense('Food')}
        >
          + Add Transaction
        </button>
      </div>

      {/* 2. Filter & Search Bar */}
      <div className="tx-filter-bar">
        {/* Search Box */}
        <div className="tx-search-box">
          <span className="tx-search-icon">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <input
            type="text"
            className="tx-search-input"
            placeholder="Search by name or merchant..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search transactions by name or merchant"
          />
          {searchQuery && (
            <button
              type="button"
              className="tx-input-clear"
              onClick={() => setSearchQuery('')}
              title="Clear search"
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        {/* Date Picker Box */}
        <div className="tx-date-box">
          <label htmlFor="tx-date-filter" className="tx-date-label">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span>Date:</span>
          </label>
          <input
            id="tx-date-filter"
            type="date"
            className="tx-date-input"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Filter transactions by date"
          />
          {selectedDate && (
            <button
              type="button"
              className="tx-date-clear-btn"
              onClick={clearDateFilter}
              title="Clear date filter"
            >
              Clear
            </button>
          )}
        </div>

        {/* Clear All Filters button */}
        {(searchQuery || selectedDate) && (
          <button
            type="button"
            className="tx-clear-all-btn"
            onClick={clearAllFilters}
          >
            Clear all filters
          </button>
        )}
      </div>

      {/* 3. Transactions Content (Table or Empty State) */}
      {transactions.length === 0 ? (
        /* Empty state: No transactions recorded at all */
        <div className="tx-empty-state">
          <div className="tx-empty-icon">
            <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <line x1="2" y1="10" x2="22" y2="10" />
              <line x1="6" y1="15" x2="10" y2="15" />
            </svg>
          </div>
          <h3>No transactions recorded</h3>
          <p>You haven't recorded any transactions yet. Add your income and expenses to start tracking.</p>
          <button
            type="button"
            className="tx-btn-primary"
            onClick={() => openAddExpense('Food')}
          >
            + Add Transaction
          </button>
        </div>
      ) : filteredTransactions.length === 0 ? (
        /* Helpful empty state when search or date returns no matches */
        <div className="tx-empty-state">
          <div className="tx-empty-icon">
            <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>
          <h3>No matching transactions</h3>
          <p>
            {searchQuery && selectedDate
              ? `No transactions found matching "${searchQuery}" on ${selectedDate}.`
              : searchQuery
              ? `No transactions found matching "${searchQuery}".`
              : `No transactions recorded on ${selectedDate}.`}
          </p>
          <button
            type="button"
            className="tx-btn-secondary"
            onClick={clearAllFilters}
          >
            Clear filters
          </button>
        </div>
      ) : (
        /* Clean Transactions Table */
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
              {visibleTransactions.map((tx) => {
                const isIncome = Number(tx.amount) > 0;
                const absAmount = Math.abs(Number(tx.amount) || 0).toLocaleString('en-IN');
                const formattedAmount = isIncome ? `+₹${absAmount}` : `-₹${absAmount}`;

                return (
                  <tr key={tx.id} className="tx-row">
                    <td data-label="Merchant">
                      <div className="tx-merchant-wrap">
                        <span className="tx-merchant-name">{tx.merchant}</span>
                      </div>
                    </td>
                    <td data-label="Category">
                      <span
                        className="tx-category-badge"
                        style={{
                          background: 'var(--bg-secondary, #161a22)',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                          color: 'var(--text-main, #f5f5f7)',
                        }}
                      >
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
                        {formattedAmount}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="tx-pagination-bar">
            <div className="tx-pagination-info">
              <span>
                Showing {visibleTransactions.length} of {filteredTransactions.length}
                {searchQuery !== activeSearch ? ' (searching...)' : ''}
              </span>
              <div className="tx-mode-switch" role="group" aria-label="Browse mode">
                <button
                  type="button"
                  className={`tx-mode-btn ${browseMode === 'pages' ? 'active' : ''}`}
                  onClick={() => setBrowseMode('pages')}
                >
                  Pages
                </button>
                <button
                  type="button"
                  className={`tx-mode-btn ${browseMode === 'infinite' ? 'active' : ''}`}
                  onClick={() => setBrowseMode('infinite')}
                >
                  Infinite Scroll
                </button>
              </div>
            </div>

            {browseMode === 'pages' ? (
              <div className="tx-pagination-controls">
                <button
                  type="button"
                  className="tx-page-btn"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </button>
                <span className="tx-page-indicator">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  className="tx-page-btn"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </button>
              </div>
            ) : (
              <div ref={sentinelRef} className="tx-infinite-footer">
                {visibleCount < filteredTransactions.length ? (
                  <button
                    type="button"
                    className="tx-page-btn"
                    onClick={() => setVisibleCount((prev) => Math.min(filteredTransactions.length, prev + PAGE_SIZE))}
                  >
                    Load more ({filteredTransactions.length - visibleCount} remaining)
                  </button>
                ) : (
                  <span className="tx-page-indicator">All {filteredTransactions.length} loaded</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default TransactionsPage;
