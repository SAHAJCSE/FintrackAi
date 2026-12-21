import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  SlidersHorizontal,
  X,
  Plus,
  Minus,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';

function formatDateLabel(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatTimeLabel(tx) {
  if (tx?.time) return String(tx.time);
  const src =
    tx?.createdAt ||
    (typeof tx?.date === 'string' && tx.date.includes('T') ? tx.date : null);
  if (src) {
    const d = new Date(src);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }
  }
  const numId = Number(tx?.id);
  if (Number.isFinite(numId) && numId > 1600000000000 && numId < 4102444800000) {
    const d = new Date(numId);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }
  }
  return '';
}

function formatMoney(amount, currency = 'INR') {
  const abs = Math.abs(Number(amount) || 0);
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(abs);
  } catch {
    return `${abs.toLocaleString('en-IN')}`;
  }
}

export default function TransactionsPage() {
  const { transactions = [], onboarding, openAddExpense } = useFinance();
  const [search, setSearch] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'in' | 'out'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');

  const currency = onboarding?.currency || 'INR';
  const list = useMemo(() => (Array.isArray(transactions) ? transactions : []), [transactions]);

  const categories = useMemo(() => {
    const set = new Set();
    list.forEach((tx) => {
      if (tx?.category) set.add(String(tx.category));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [list]);

  const hasActiveFilter =
    typeFilter !== 'all' || categoryFilter !== 'all' || Boolean(dateFilter);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((tx) => {
      const merchant = String(tx.merchant || '').toLowerCase();
      const category = String(tx.category || '').toLowerCase();
      const matchSearch = !q || merchant.includes(q) || category.includes(q);
      const amt = Number(tx.amount) || 0;
      const matchType =
        typeFilter === 'all' ||
        (typeFilter === 'in' && amt > 0) ||
        (typeFilter === 'out' && amt < 0);
      const matchCategory =
        categoryFilter === 'all' || String(tx.category || '') === categoryFilter;
      const matchDate = !dateFilter || String(tx.date || '').slice(0, 10) === dateFilter;
      return matchSearch && matchType && matchCategory && matchDate;
    });
  }, [list, search, typeFilter, categoryFilter, dateFilter]);

  const clearAll = () => {
    setSearch('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setDateFilter('');
  };

  return (
    <div className="txn-page">
      {/* Top Single Rounded Search Bar + Filter Icon Button */}
      <div className="txn-top-bar">
        <div className="txn-search-pill">
          <Search size={18} strokeWidth={2.1} className="txn-search-icon" aria-hidden="true" />
          <input
            type="text"
            className="txn-search-input"
            placeholder="Search transactions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search transactions"
          />
          {search && (
            <button
              type="button"
              className="txn-search-clear"
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              <X size={15} strokeWidth={2.4} />
            </button>
          )}
        </div>

        <button
          type="button"
          className={`txn-filter-btn ${filterOpen || hasActiveFilter ? 'is-active' : ''}`}
          onClick={() => setFilterOpen((v) => !v)}
          aria-expanded={filterOpen}
          aria-label="Filter transactions"
          title="Filter"
        >
          <SlidersHorizontal size={19} strokeWidth={2.1} />
          {hasActiveFilter && <span className="txn-filter-dot" aria-hidden="true" />}
        </button>
      </div>

      {/* Expandable Filter Sheet */}
      <AnimatePresence initial={false}>
        {filterOpen && (
          <motion.div
            className="txn-filter-panel"
            initial={{ opacity: 0, height: 0, marginTop: 0 }}
            animate={{ opacity: 1, height: 'auto', marginTop: 2 }}
            exit={{ opacity: 0, height: 0, marginTop: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="txn-filter-inner">
              <div className="txn-filter-row">
                <div className="txn-type-seg" role="group" aria-label="Transaction type">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'in', label: 'Money in' },
                    { id: 'out', label: 'Money out' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`txn-seg-btn ${typeFilter === opt.id ? 'is-active' : ''}`}
                      onClick={() => setTypeFilter(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <input
                  type="date"
                  className="txn-date-pill"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  aria-label="Filter by date"
                />
              </div>

              {categories.length > 0 && (
                <div className="txn-cat-chips">
                  <button
                    type="button"
                    className={`txn-chip ${categoryFilter === 'all' ? 'is-active' : ''}`}
                    onClick={() => setCategoryFilter('all')}
                  >
                    All categories
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`txn-chip ${categoryFilter === cat ? 'is-active' : ''}`}
                      onClick={() => setCategoryFilter(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}

              {(hasActiveFilter || search) && (
                <div className="txn-filter-foot">
                  <button type="button" className="txn-reset-link" onClick={clearAll}>
                    Reset filters
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Clean Transaction Rows: Merchant + Date/Time (Left) | Green + / Red - Amount (Right) */}
      {filtered.length === 0 ? (
        <div className="txn-empty">
          <h3>{list.length === 0 ? 'No transactions yet' : 'No matching transactions'}</h3>
          <p>
            {list.length === 0
              ? 'Add an expense or income to see it here.'
              : 'Try adjusting your search or filters.'}
          </p>
          {list.length === 0 ? (
            <button type="button" className="txn-cta-btn" onClick={() => openAddExpense('Food')}>
              <Plus size={16} strokeWidth={2.6} />
              <span>Add transaction</span>
            </button>
          ) : (
            <button type="button" className="txn-cta-secondary" onClick={clearAll}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="txn-list-card">
          {filtered.map((tx) => {
            const isIncome = Number(tx.amount) > 0;
            const dateText = formatDateLabel(tx.date);
            const timeText = formatTimeLabel(tx);
            const moneyText = formatMoney(tx.amount, currency);

            return (
              <div key={tx.id} className="txn-row">
                <div className="txn-row-left">
                  <span className="txn-merchant">{tx.merchant || 'Transaction'}</span>
                  <span className="txn-datetime">
                    <span>{dateText}</span>
                    {timeText && <span className="txn-time">{timeText}</span>}
                  </span>
                </div>

                <div className={`txn-row-right ${isIncome ? 'is-in' : 'is-out'}`}>
                  <span className="txn-sign-badge" aria-hidden="true">
                    {isIncome ? (
                      <Plus size={13} strokeWidth={3} />
                    ) : (
                      <Minus size={13} strokeWidth={3} />
                    )}
                  </span>
                  <span className="txn-amount">{moneyText}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
