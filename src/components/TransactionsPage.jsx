import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ChevronDown,
  Mic,
  MoreVertical,
  Plus,
  X,
  Download,
  RotateCcw,
  Trash2,
  Pencil,
  Check,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import VoiceTransactionModal from './VoiceTransactionModal';
import { getCategoryColor } from './CategoryIcon';

const AVATAR_PALETTE = [
  '#5f9e2f', // olive green
  '#7c3aed', // violet
  '#0284c7', // sky blue
  '#d97706', // amber
  '#db2777', // pink
  '#0d9488', // teal
  '#e11d48', // rose
  '#2563eb', // royal blue
];

function getAvatarColor(name = '', category = '') {
  const catColor = category ? getCategoryColor(category) : '';
  if (catColor && catColor !== '#64748b') return catColor;
  let hash = 0;
  const s = String(name || 'T');
  for (let i = 0; i < s.length; i++) {
    hash = s.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

function parseDate(tx) {
  if (tx?.date) {
    const d = new Date(tx.date);
    if (!Number.isNaN(d.getTime())) return d;
  }
  if (tx?.createdAt) {
    const d = new Date(tx.createdAt);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const numId = Number(tx?.id);
  if (Number.isFinite(numId) && numId > 1600000000000 && numId < 4102444800000) {
    return new Date(numId);
  }
  return new Date();
}

function formatDayMonth(d) {
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
  });
}

function formatMoney(amount, currency = 'INR') {
  const abs = Math.abs(Number(amount) || 0);
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: abs % 1 === 0 ? 0 : 2,
    }).format(abs);
  } catch {
    return `${abs.toLocaleString('en-IN')}`;
  }
}

export default function TransactionsPage({ onBackToDashboard }) {
  const {
    transactions = [],
    onboarding,
    openAddExpense,
    updateTransaction,
    deleteTransaction,
    navigateTo,
    showToast,
    hasMoreTransactions,
    isLoadingMoreTransactions,
    loadMoreTransactions,
  } = useFinance();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'expense' | 'income'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [dateRange, setDateRange] = useState('all'); // 'all' | 'today' | '7d' | 'month' | '30d'
  const [openDropdown, setOpenDropdown] = useState(null); // 'status' | 'category' | 'date' | 'more' | null
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState(null);
  const [isEditingTx, setIsEditingTx] = useState(false);
  const [editForm, setEditForm] = useState({
    merchant: '',
    amount: '',
    category: 'Food',
    date: '',
    type: 'expense',
  });

  const toolbarRef = useRef(null);
  const currency = onboarding?.currency || 'INR';
  const list = useMemo(() => (Array.isArray(transactions) ? transactions : []), [transactions]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const categories = useMemo(() => {
    const set = new Set();
    list.forEach((tx) => {
      if (tx?.category) set.add(String(tx.category));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [list]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const dayMs = 24 * 60 * 60 * 1000;

    return list
      .filter((tx) => {
        const merchant = String(tx.merchant || '').toLowerCase();
        const category = String(tx.category || '').toLowerCase();
        const matchSearch = !q || merchant.includes(q) || category.includes(q);
        const amt = Number(tx.amount) || 0;
        const matchStatus =
          statusFilter === 'all' ||
          (statusFilter === 'income' && amt > 0) ||
          (statusFilter === 'expense' && amt < 0);
        const matchCategory =
          categoryFilter === 'all' || String(tx.category || '') === categoryFilter;

        let matchDate = true;
        if (dateRange !== 'all') {
          const d = parseDate(tx);
          const t = d.getTime();
          if (dateRange === 'today') matchDate = t >= startOfToday;
          else if (dateRange === '7d') matchDate = t >= startOfToday - 6 * dayMs;
          else if (dateRange === '30d') matchDate = t >= startOfToday - 29 * dayMs;
          else if (dateRange === 'month') {
            matchDate =
              d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
          }
        }
        return matchSearch && matchStatus && matchCategory && matchDate;
      })
      .sort((a, b) => parseDate(b).getTime() - parseDate(a).getTime());
  }, [list, search, statusFilter, categoryFilter, dateRange]);

  const groupedMonths = useMemo(() => {
    const map = new Map();
    filtered.forEach((tx) => {
      const d = parseDate(tx);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          year: d.getFullYear(),
          month: d.toLocaleDateString('en-IN', { month: 'long' }),
          totalSpent: 0,
          items: [],
        });
      }
      const group = map.get(key);
      const amt = Number(tx.amount) || 0;
      if (amt < 0) group.totalSpent += Math.abs(amt);
      group.items.push({ tx, date: d });
    });
    return Array.from(map.values()).sort((a, b) => b.key.localeCompare(a.key));
  }, [filtered]);

  const hasFilters =
    statusFilter !== 'all' || categoryFilter !== 'all' || dateRange !== 'all' || Boolean(search);

  const clearAll = () => {
    setSearch('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setDateRange('all');
    setOpenDropdown(null);
  };

  const handleExportCsv = () => {
    if (!filtered.length) {
      showToast?.('No transactions to export.', 'info');
      setOpenDropdown(null);
      return;
    }
    const header = 'Date,Merchant,Category,Amount\n';
    const rows = filtered
      .map((tx) => {
        const dateStr = parseDate(tx).toISOString().split('T')[0];
        const m = `"${String(tx.merchant || '').replace(/"/g, '""')}"`;
        const c = `"${String(tx.category || '').replace(/"/g, '""')}"`;
        return `${dateStr},${m},${c},${Number(tx.amount) || 0}`;
      })
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'transactions.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast?.('Exported transactions CSV', 'success');
    setOpenDropdown(null);
  };

  const handleBack = () => {
    if (onBackToDashboard) onBackToDashboard();
    else navigateTo('dashboard', '/dashboard');
  };

  const openTxDetails = (tx) => {
    const amt = Number(tx.amount) || 0;
    const d = parseDate(tx);
    setSelectedTx(tx);
    setIsEditingTx(false);
    setEditForm({
      merchant: String(tx.merchant || ''),
      amount: String(Math.abs(amt)),
      category: String(tx.category || (amt > 0 ? 'Income' : 'Food')),
      date: d.toISOString().split('T')[0],
      type: amt > 0 ? 'income' : 'expense',
    });
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!selectedTx) return;
    const num = Number(editForm.amount);
    if (!Number.isFinite(num) || num <= 0) {
      showToast?.('Enter a valid amount greater than 0.', 'error');
      return;
    }
    const cleanMerchant = editForm.merchant.trim() || editForm.category || 'Transaction';
    const signedAmount = editForm.type === 'income' ? Math.abs(num) : -Math.abs(num);
    updateTransaction?.(selectedTx.id, {
      merchant: cleanMerchant,
      amount: signedAmount,
      category: editForm.category || 'Others',
      date: editForm.date || parseDate(selectedTx).toISOString().split('T')[0],
    });
    showToast?.('Transaction updated!', 'success');
    setSelectedTx(null);
    setIsEditingTx(false);
  };

  const statusLabel =
    statusFilter === 'income' ? 'Income' : statusFilter === 'expense' ? 'Expense' : 'Status';
  const categoryLabel = categoryFilter === 'all' ? 'Category' : categoryFilter;
  const dateLabel =
    dateRange === 'today'
      ? 'Today'
      : dateRange === '7d'
      ? '7 days'
      : dateRange === 'month'
      ? 'This month'
      : dateRange === '30d'
      ? '30 days'
      : 'Date';

  return (
    <div className="gpay-txn-page" ref={toolbarRef}>
      <VoiceTransactionModal open={voiceOpen} onClose={() => setVoiceOpen(false)} />

      {/* Top Rounded Pill Search Bar (Google Pay Style) */}
      <div className="gpay-top-wrap">
        <div className="gpay-search-pill">
          <button
            type="button"
            className="gpay-pill-icon-btn"
            onClick={handleBack}
            aria-label="Back to dashboard"
          >
            <ArrowLeft size={21} strokeWidth={2.1} />
          </button>

          <input
            type="text"
            className="gpay-search-input"
            placeholder="Search transactions"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search transactions"
          />

          {search ? (
            <button
              type="button"
              className="gpay-pill-icon-btn"
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              <X size={18} strokeWidth={2.2} />
            </button>
          ) : (
            <button
              type="button"
              className="gpay-pill-icon-btn"
              onClick={() => setVoiceOpen(true)}
              aria-label="Voice add or search"
              title="Voice add transaction"
            >
              <Mic size={20} strokeWidth={2} />
            </button>
          )}

          <div className="gpay-menu-anchor">
            <button
              type="button"
              className="gpay-pill-icon-btn"
              onClick={() => setOpenDropdown((v) => (v === 'more' ? null : 'more'))}
              aria-label="More options"
            >
              <MoreVertical size={20} strokeWidth={2} />
            </button>

            <AnimatePresence>
              {openDropdown === 'more' && (
                <motion.div
                  className="gpay-dropdown-menu is-right"
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: 0.14 }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setOpenDropdown(null);
                      openAddExpense('Food');
                    }}
                  >
                    <Plus size={15} />
                    <span>Add transaction</span>
                  </button>
                  <button type="button" onClick={handleExportCsv}>
                    <Download size={15} />
                    <span>Export CSV</span>
                  </button>
                  {hasFilters && (
                    <button type="button" onClick={clearAll}>
                      <RotateCcw size={15} />
                      <span>Reset filters</span>
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Filter Dropdown Pills */}
        <div className="gpay-filter-row" role="group" aria-label="Transaction filters">
          {/* Status Dropdown */}
          <div className="gpay-filter-anchor">
            <button
              type="button"
              className={`gpay-filter-pill ${statusFilter !== 'all' ? 'is-active' : ''}`}
              onClick={() => setOpenDropdown((v) => (v === 'status' ? null : 'status'))}
            >
              <span>{statusLabel}</span>
              <ChevronDown size={15} />
            </button>
            <AnimatePresence>
              {openDropdown === 'status' && (
                <motion.div
                  className="gpay-dropdown-menu"
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: 0.14 }}
                >
                  {[
                    { id: 'all', label: 'All transactions' },
                    { id: 'expense', label: 'Expense (Paid)' },
                    { id: 'income', label: 'Income (Received)' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={statusFilter === opt.id ? 'is-selected' : ''}
                      onClick={() => {
                        setStatusFilter(opt.id);
                        setOpenDropdown(null);
                      }}
                    >
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Category Dropdown */}
          <div className="gpay-filter-anchor">
            <button
              type="button"
              className={`gpay-filter-pill ${categoryFilter !== 'all' ? 'is-active' : ''}`}
              onClick={() => setOpenDropdown((v) => (v === 'category' ? null : 'category'))}
            >
              <span>{categoryLabel}</span>
              <ChevronDown size={15} />
            </button>
            <AnimatePresence>
              {openDropdown === 'category' && (
                <motion.div
                  className="gpay-dropdown-menu is-scrollable"
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: 0.14 }}
                >
                  <button
                    type="button"
                    className={categoryFilter === 'all' ? 'is-selected' : ''}
                    onClick={() => {
                      setCategoryFilter('all');
                      setOpenDropdown(null);
                    }}
                  >
                    <span>All categories</span>
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={categoryFilter === cat ? 'is-selected' : ''}
                      onClick={() => {
                        setCategoryFilter(cat);
                        setOpenDropdown(null);
                      }}
                    >
                      <span>{cat}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Date Range Dropdown */}
          <div className="gpay-filter-anchor">
            <button
              type="button"
              className={`gpay-filter-pill ${dateRange !== 'all' ? 'is-active' : ''}`}
              onClick={() => setOpenDropdown((v) => (v === 'date' ? null : 'date'))}
            >
              <span>{dateLabel}</span>
              <ChevronDown size={15} />
            </button>
            <AnimatePresence>
              {openDropdown === 'date' && (
                <motion.div
                  className="gpay-dropdown-menu is-right"
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: 0.14 }}
                >
                  {[
                    { id: 'all', label: 'All time' },
                    { id: 'today', label: 'Today' },
                    { id: '7d', label: 'Last 7 days' },
                    { id: 'month', label: 'This month' },
                    { id: '30d', label: 'Last 30 days' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={dateRange === opt.id ? 'is-selected' : ''}
                      onClick={() => {
                        setDateRange(opt.id);
                        setOpenDropdown(null);
                      }}
                    >
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Month-Grouped Flat List */}
      {groupedMonths.length === 0 ? (
        <div className="gpay-empty">
          <h3>{list.length === 0 ? 'No transactions yet' : 'No matching transactions'}</h3>
          <p>
            {list.length === 0
              ? 'Add an expense or income to see it here.'
              : 'Try adjusting your search or filters.'}
          </p>
          {list.length === 0 ? (
            <button type="button" className="gpay-empty-cta" onClick={() => openAddExpense('Food')}>
              <Plus size={16} strokeWidth={2.6} />
              <span>Add transaction</span>
            </button>
          ) : (
            <button type="button" className="gpay-empty-secondary" onClick={clearAll}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="gpay-groups">
          {groupedMonths.map((group) => (
            <section key={group.key} className="gpay-month-section">
              <div className="gpay-month-banner">
                <div className="gpay-month-left">
                  <span className="gpay-month-year">{group.year}</span>
                  <h2 className="gpay-month-name">{group.month}</h2>
                </div>
                <span className="gpay-month-total">
                  {formatMoney(group.totalSpent, currency)}
                </span>
              </div>

              <div className="gpay-tx-list">
                {group.items.map(({ tx, date }) => {
                  const amt = Number(tx.amount) || 0;
                  const isIncome = amt > 0;
                  const merchantName = String(tx.merchant || tx.category || 'Transaction').trim();
                  const initial = merchantName.charAt(0).toUpperCase() || 'T';
                  const avatarBg = getAvatarColor(merchantName, tx.category);

                  return (
                    <button
                      key={tx.id}
                      type="button"
                      className="gpay-tx-row"
                      onClick={() => openTxDetails(tx)}
                    >
                      <span
                        className="gpay-tx-avatar"
                        style={{ backgroundColor: avatarBg }}
                        aria-hidden="true"
                      >
                        {initial}
                      </span>

                      <div className="gpay-tx-mid">
                        <span className="gpay-tx-merchant">{merchantName}</span>
                        <span className="gpay-tx-date">{formatDayMonth(date)}</span>
                      </div>

                      <span className={`gpay-tx-amt ${isIncome ? 'is-in' : 'is-out'}`}>
                        {isIncome ? `+ ${formatMoney(amt, currency)}` : formatMoney(amt, currency)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}

          {hasMoreTransactions && (
            <div className="gpay-load-more-wrap">
              <button
                type="button"
                className="gpay-load-more-btn"
                onClick={loadMoreTransactions}
                disabled={isLoadingMoreTransactions}
              >
                {isLoadingMoreTransactions ? 'Loading…' : 'Load older transactions'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Clean Details / Delete Popup */}
      <AnimatePresence>
        {selectedTx && (
          <motion.div
            className="gpay-detail-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedTx(null)}
          >
            <motion.div
              className="gpay-detail-sheet"
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 18 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Transaction details"
            >
              <div className="gpay-detail-head">
                <span
                  className="gpay-tx-avatar"
                  style={{
                    backgroundColor: getAvatarColor(
                      selectedTx.merchant || selectedTx.category,
                      selectedTx.category
                    ),
                  }}
                >
                  {(selectedTx.merchant || selectedTx.category || 'T').charAt(0).toUpperCase()}
                </span>
                <div className="gpay-detail-titles">
                  <h3>{selectedTx.merchant || 'Transaction'}</h3>
                  <span>{selectedTx.category || 'General'}</span>
                </div>
                <button
                  type="button"
                  className="gpay-pill-icon-btn"
                  onClick={() => setSelectedTx(null)}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {isEditingTx ? (
                <form className="gpay-edit-form" onSubmit={handleSaveEdit} noValidate>
                  <div className="gpay-type-seg" role="group" aria-label="Transaction type">
                    <button
                      type="button"
                      className={editForm.type === 'expense' ? 'is-active' : ''}
                      onClick={() => setEditForm((p) => ({ ...p, type: 'expense' }))}
                    >
                      Expense
                    </button>
                    <button
                      type="button"
                      className={editForm.type === 'income' ? 'is-active' : ''}
                      onClick={() => setEditForm((p) => ({ ...p, type: 'income' }))}
                    >
                      Income
                    </button>
                  </div>

                  <label>
                    Merchant / Description
                    <input
                      type="text"
                      value={editForm.merchant}
                      onChange={(e) => setEditForm((p) => ({ ...p, merchant: e.target.value }))}
                      placeholder="e.g. Coffee, Salary"
                      required
                    />
                  </label>

                  <div className="gpay-edit-row">
                    <label>
                      Amount
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={editForm.amount}
                        onChange={(e) => setEditForm((p) => ({ ...p, amount: e.target.value }))}
                        required
                      />
                    </label>
                    <label>
                      Date
                      <input
                        type="date"
                        value={editForm.date}
                        onChange={(e) => setEditForm((p) => ({ ...p, date: e.target.value }))}
                      />
                    </label>
                  </div>

                  <label>
                    Category
                    <select
                      value={editForm.category}
                      onChange={(e) => setEditForm((p) => ({ ...p, category: e.target.value }))}
                    >
                      {Array.from(
                        new Set([
                          'Food',
                          'Groceries',
                          'Transport',
                          'Shopping',
                          'Bills',
                          'Entertainment',
                          'Health',
                          'Utilities',
                          'Income',
                          'Savings',
                          'Others',
                          ...categories,
                        ])
                      ).map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="gpay-detail-actions">
                    <button
                      type="button"
                      className="gpay-detail-edit-btn"
                      onClick={() => setIsEditingTx(false)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="gpay-detail-save-btn">
                      <Check size={16} />
                      <span>Save</span>
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="gpay-detail-body">
                    <div className="gpay-detail-row">
                      <span>Amount</span>
                      <strong className={Number(selectedTx.amount) > 0 ? 'is-in' : ''}>
                        {Number(selectedTx.amount) > 0 ? '+ ' : ''}
                        {formatMoney(selectedTx.amount, currency)}
                      </strong>
                    </div>
                    <div className="gpay-detail-row">
                      <span>Date</span>
                      <strong>
                        {parseDate(selectedTx).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </strong>
                    </div>
                    <div className="gpay-detail-row">
                      <span>Type</span>
                      <strong>{Number(selectedTx.amount) > 0 ? 'Income' : 'Expense'}</strong>
                    </div>
                  </div>

                  <div className="gpay-detail-actions">
                    <button
                      type="button"
                      className="gpay-detail-edit-btn"
                      onClick={() => setIsEditingTx(true)}
                    >
                      <Pencil size={15} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      className="gpay-detail-delete"
                      onClick={() => {
                        deleteTransaction?.(selectedTx.id);
                        showToast?.('Transaction deleted', 'info');
                        setSelectedTx(null);
                      }}
                    >
                      <Trash2 size={15} />
                      <span>Delete</span>
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
