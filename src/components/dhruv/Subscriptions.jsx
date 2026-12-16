import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { formatCurrency } from '../../utils/finance';
import { validateAmount, validateRequiredText, normalizeDateString } from '../../utils/validation';
import { useDebounce } from '../../hooks/useDebounce';
import CategoryIcon, { getCategoryColor } from './CategoryIcon';
import '../../proFeatures.css';

const PAGE_SIZE = Math.max(1, Number(import.meta.env.VITE_PAGE_SIZE) || 10);
const CATEGORIES = ['All', 'Entertainment', 'Fitness', 'Productivity', 'Utilities', 'Shopping'];

const POPULAR_PRESETS = [
  { name: 'Netflix', category: 'Entertainment', amount: 649, cycle: 'monthly', plan: 'Premium 4K', color: '#e50914', paymentMethod: 'Credit Card' },
  { name: 'Spotify Premium', category: 'Entertainment', amount: 119, cycle: 'monthly', plan: 'Individual', color: '#1db954', paymentMethod: 'UPI AutoPay' },
  { name: 'JioCinema Premium', category: 'Entertainment', amount: 149, cycle: 'monthly', plan: 'Standard HD', color: '#0066f5', paymentMethod: 'UPI AutoPay' },
  { name: 'Hotstar Super', category: 'Entertainment', amount: 299, cycle: 'monthly', plan: 'Super Plan', color: '#0c2045', paymentMethod: 'Debit Card' },
  { name: 'Amazon Prime', category: 'Shopping', amount: 1499, cycle: 'yearly', plan: 'Annual Membership', color: '#ff9900', paymentMethod: 'Credit Card' },
  { name: 'YouTube Premium', category: 'Entertainment', amount: 149, cycle: 'monthly', plan: 'Family / Solo', color: '#ff0000', paymentMethod: 'UPI AutoPay' },
  { name: 'ChatGPT Plus', category: 'Productivity', amount: 1999, cycle: 'monthly', plan: 'Plus Member', color: '#10a37f', paymentMethod: 'Credit Card' },
  { name: 'Cult.fit Gym', category: 'Fitness', amount: 1499, cycle: 'monthly', plan: 'Elite Pass', color: '#ff3278', paymentMethod: 'Credit Card' },
  { name: 'Google One 100GB', category: 'Utilities', amount: 130, cycle: 'monthly', plan: 'Basic 100GB', color: '#4285f4', paymentMethod: 'Play Balance' },
];

const DEFAULT_FORM = {
  name: '',
  category: 'Entertainment',
  amount: '',
  cycle: 'monthly',
  renewalDate: '',
  plan: '',
  paymentMethod: 'UPI AutoPay',
  color: '#3b82f6',
};

const FLEX_ROW = { display: 'inline-flex', alignItems: 'center', gap: '5px' };
const FLEX_ICON = { display: 'inline-flex', alignItems: 'center', gap: '4px' };

const getNextFortnightDate = () => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);

const getMonthlyAmount = (sub) => {
  const amt = Number(sub.amount) || 0;
  if (sub.cycle === 'yearly') return Math.round(amt / 12);
  if (sub.cycle === 'quarterly') return Math.round(amt / 3);
  return amt;
};

const getDaysLeft = (renewalDate) => {
  if (!renewalDate) return null;
  const now = new Date();
  const target = new Date(renewalDate);
  now.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - now.getTime()) / 86400000);
};

const formatShortDate = (date, withYear = false) => {
  if (!date) return '—';
  const opts = withYear ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' };
  return new Date(date).toLocaleDateString('en-IN', opts);
};

function Subscriptions() {
  const {
    subscriptions = [],
    isDemoSubscriptions,
    addSubscription,
    updateSubscription,
    removeSubscription,
    toggleSubscriptionPause,
    showToast,
  } = useFinance();

  const [viewMode, setViewMode] = useState('grid');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 250);
  const activeSearch = searchQuery.trim() === '' ? '' : debouncedSearch;

  const [browseMode, setBrowseMode] = useState('pages');
  const [currentPage, setCurrentPage] = useState(1);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef(null);
  const [showAiTip, setShowAiTip] = useState(true);

  // Modal and single form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState(null);
  const [form, setForm] = useState(DEFAULT_FORM);
  const updateForm = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  // Filter by search + category and sort by soonest renewal
  const filteredSubscriptions = useMemo(() => {
    const q = activeSearch.trim().toLowerCase();
    return subscriptions
      .filter((sub) => {
        const matchesCat = selectedCategory === 'All' || sub.category === selectedCategory;
        const matchesSearch = !q || [sub.name, sub.category, sub.plan, sub.paymentMethod]
          .some((val) => val?.toLowerCase().includes(q));
        return matchesCat && matchesSearch;
      })
      .sort((a, b) => (
        (a.renewalDate ? new Date(a.renewalDate).getTime() : Infinity) -
        (b.renewalDate ? new Date(b.renewalDate).getTime() : Infinity)
      ));
  }, [subscriptions, activeSearch, selectedCategory]);

  const totalPages = Math.max(1, Math.ceil(filteredSubscriptions.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    setCurrentPage(1);
    setVisibleCount(PAGE_SIZE);
  }, [activeSearch, selectedCategory, browseMode]);

  useEffect(() => {
    if (browseMode !== 'infinite') return undefined;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) {
        setVisibleCount((prev) => Math.min(filteredSubscriptions.length, prev + PAGE_SIZE));
      }
    }, { rootMargin: '120px' });

    observer.observe(node);
    return () => observer.disconnect();
  }, [browseMode, filteredSubscriptions.length]);

  const displayedSubscriptions = useMemo(() => {
    if (browseMode === 'infinite') return filteredSubscriptions.slice(0, visibleCount);
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredSubscriptions.slice(start, start + PAGE_SIZE);
  }, [filteredSubscriptions, browseMode, safePage, visibleCount]);

  // Summary metrics for the top overview bar
  const metrics = useMemo(() => {
    let totalMonthly = 0;
    let activeCount = 0;
    let closestRenewal = null;
    let closestDays = Infinity;
    let unusedSub = null;

    for (const sub of subscriptions) {
      if (sub.status !== 'paused') {
        totalMonthly += getMonthlyAmount(sub);
        activeCount += 1;
      }
      if (sub.status === 'unused' || sub.lastUsed?.includes('40 days')) unusedSub = sub;

      const days = getDaysLeft(sub.renewalDate);
      if (days !== null && days >= 0 && days < closestDays && sub.status !== 'paused') {
        closestDays = days;
        closestRenewal = { ...sub, days };
      }
    }

    return { totalMonthly, totalYearly: totalMonthly * 12, activeCount, closestRenewal, unusedSub };
  }, [subscriptions]);

  const openAddModal = () => {
    setEditingSub(null);
    setForm({ ...DEFAULT_FORM, renewalDate: getNextFortnightDate() });
    setIsModalOpen(true);
  };

  const openEditModal = (sub) => {
    setEditingSub(sub);
    setForm({
      name: sub.name || '',
      category: sub.category || 'Entertainment',
      amount: sub.amount || '',
      cycle: sub.cycle || 'monthly',
      renewalDate: sub.renewalDate || '',
      plan: sub.plan || '',
      paymentMethod: sub.paymentMethod || 'UPI AutoPay',
      color: sub.color || '#3b82f6',
    });
    setIsModalOpen(true);
  };

  const handleSaveSubscription = (e) => {
    e.preventDefault();
    const nameCheck = validateRequiredText(form.name, 'Service name');
    if (!nameCheck.valid) return showToast(nameCheck.error, 'error');

    const amountCheck = validateAmount(form.amount, 'Subscription amount');
    if (!amountCheck.valid) return showToast(amountCheck.error, 'error');

    if (form.renewalDate && !normalizeDateString(form.renewalDate)) {
      return showToast('Please enter a valid renewal date.', 'error');
    }

    const payload = {
      name: nameCheck.value,
      category: form.category,
      amount: amountCheck.value,
      cycle: form.cycle,
      renewalDate: form.renewalDate,
      plan: form.plan || 'Standard',
      paymentMethod: form.paymentMethod,
      color: form.color || getCategoryColor(form.category),
      note: `${form.category} · ${form.cycle}`,
      status: 'active',
      lastUsed: 'Recently added',
    };

    if (editingSub) {
      updateSubscription(editingSub.id, payload);
      showToast(`Updated ${payload.name}`, 'success');
    } else {
      addSubscription(payload);
      showToast(`Added ${payload.name}`, 'success');
    }
    setIsModalOpen(false);
  };

  const handleTogglePause = (sub) => {
    toggleSubscriptionPause(sub.id);
    showToast(`${sub.name} ${sub.status === 'paused' ? 'resumed' : 'paused'}`);
  };

  const handleDelete = (sub) => {
    if (!window.confirm(`Cancel and delete ${sub.name}?`)) return;
    removeSubscription(sub.id || sub.name);
    showToast(`Cancelled ${sub.name}`);
    if (editingSub) setIsModalOpen(false);
  };

  const handleCancelUnused = () => {
    if (!metrics.unusedSub) return;
    removeSubscription(metrics.unusedSub.id || metrics.unusedSub.name);
    showToast(`Cancelled ${metrics.unusedSub.name}! Saved ₹${metrics.unusedSub.amount}/mo.`);
    setShowAiTip(false);
  };

  return (
    <div className="sub-clean-container">
      {/* Page Header */}
      <div className="sub-clean-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 className="sub-clean-title">Subscriptions</h1>
            {isDemoSubscriptions && <span className="demo-data-badge">Demo data</span>}
          </div>
          <p className="sub-clean-desc">
            All your active memberships, streaming apps, and monthly bills in one place.
          </p>
        </div>

        <div className="sub-clean-header-actions">
          <div className="sub-clean-view-toggle">
            <button type="button" className={viewMode === 'grid' ? 'active' : ''} onClick={() => setViewMode('grid')} style={FLEX_ROW}>
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
              </svg>
              Grid
            </button>
            <button type="button" className={viewMode === 'table' ? 'active' : ''} onClick={() => setViewMode('table')} style={FLEX_ROW}>
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
              List
            </button>
          </div>
          <button type="button" className="sub-clean-btn-primary" onClick={openAddModal}>+ Add Subscription</button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="sub-clean-summary-bar">
        <div className="sub-summary-item">
          <span className="sub-summary-label">Total Monthly Cost</span>
          <div className="sub-summary-val">{formatCurrency(metrics.totalMonthly)} <small>/ month</small></div>
          <span className="sub-summary-subtext">~{formatCurrency(metrics.totalYearly)} per year</span>
        </div>
        <div className="sub-summary-divider" />
        <div className="sub-summary-item">
          <span className="sub-summary-label">Active Subscriptions</span>
          <div className="sub-summary-val">{metrics.activeCount} <small>services</small></div>
          <span className="sub-summary-subtext">Autopay active</span>
        </div>
        <div className="sub-summary-divider" />
        <div className="sub-summary-item">
          <span className="sub-summary-label">Next Payment Due</span>
          <div className="sub-summary-val sub-summary-highlight">
            {metrics.closestRenewal ? (
              <>{metrics.closestRenewal.name}<small>({formatCurrency(metrics.closestRenewal.amount)})</small></>
            ) : 'None'}
          </div>
          <span className="sub-summary-subtext">
            {metrics.closestRenewal
              ? `Renews in ${metrics.closestRenewal.days} days (${formatShortDate(metrics.closestRenewal.renewalDate)})`
              : 'No upcoming renewal'}
          </span>
        </div>
      </div>

      {/* Unused Subscription Tip */}
      {showAiTip && metrics.unusedSub && (
        <div className="sub-clean-ai-tip">
          <div className="sub-ai-tip-left">
            <span className="sub-ai-tip-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="9" y1="18" x2="15" y2="18" /><line x1="10" y1="22" x2="14" y2="22" />
                <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
              </svg>
            </span>
            <span>
              <strong>{metrics.unusedSub.name}</strong> hasn't been opened in 40 days. Cancel it to save{' '}
              <strong>{formatCurrency(metrics.unusedSub.amount)} every month</strong>.
            </span>
          </div>
          <div className="sub-ai-tip-actions">
            <button type="button" className="sub-ai-tip-btn-cancel" onClick={handleCancelUnused}>Cancel & Save</button>
            <button type="button" className="sub-ai-tip-btn-close" onClick={() => setShowAiTip(false)} title="Dismiss">×</button>
          </div>
        </div>
      )}

      {/* Category Tabs & Search */}
      <div className="sub-clean-filter-bar">
        <div className="sub-clean-tabs">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`sub-clean-tab ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="sub-clean-search">
          <span className="sub-search-glass" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <input
            type="text"
            placeholder="Search subscriptions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button type="button" className="sub-search-reset" onClick={() => setSearchQuery('')}>×</button>
          )}
        </div>
      </div>

      {/* Subscriptions Grid or Table */}
      {filteredSubscriptions.length === 0 ? (
        <div className="sub-clean-empty">
          <p>No subscriptions found in this category.</p>
          <button type="button" className="sub-clean-btn-primary" onClick={openAddModal}>+ Add Subscription</button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="sub-clean-grid">
          {displayedSubscriptions.map((sub) => {
            const daysLeft = getDaysLeft(sub.renewalDate);
            const isPaused = sub.status === 'paused';
            const catColor = getCategoryColor(sub.category);

            return (
              <div key={sub.id || sub.name} className={`sub-clean-card ${isPaused ? 'card-paused' : ''}`}>
                <div className="sub-card-clean-top">
                  <div className="sub-card-brand">
                    <div
                      className="sub-clean-icon"
                      style={{ backgroundColor: `${catColor}18`, borderColor: `${catColor}35`, color: catColor }}
                    >
                      <CategoryIcon category={sub.category} size={20} />
                    </div>
                    <div>
                      <h3 className="sub-clean-name">{sub.name}</h3>
                      <span className="sub-clean-category">{sub.category} · {sub.plan || 'Standard'}</span>
                    </div>
                  </div>
                  <span className={`sub-clean-badge ${isPaused ? 'badge-paused' : 'badge-active'}`}>
                    {isPaused ? 'Paused' : 'Active'}
                  </span>
                </div>

                <div className="sub-card-clean-price">
                  <div className="sub-price-big">
                    ₹{Number(sub.amount || 0).toLocaleString('en-IN')}
                    <span className="sub-price-sub">/{sub.cycle === 'yearly' ? 'yr' : 'mo'}</span>
                  </div>
                  {daysLeft !== null && !isPaused && (
                    <span className={`sub-clean-due-tag ${daysLeft <= 2 ? 'due-urgent' : ''}`}>
                      {daysLeft === 0 ? 'Due today' : daysLeft < 0 ? 'Overdue' : `In ${daysLeft} days`}
                    </span>
                  )}
                </div>

                <div className="sub-card-clean-info">
                  <span style={FLEX_ROW}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                    Next bill: <strong>{formatShortDate(sub.renewalDate)}</strong>
                  </span>
                  <span>{sub.paymentMethod || 'UPI AutoPay'}</span>
                </div>

                <div className="sub-card-clean-actions">
                  <button type="button" className="sub-action-pill" onClick={() => handleTogglePause(sub)}>
                    <span style={FLEX_ICON}>{isPaused ? '▶ Resume' : '⏸ Pause'}</span>
                  </button>
                  <button type="button" className="sub-action-pill" onClick={() => openEditModal(sub)}>
                    <span style={FLEX_ICON}>✎ Edit</span>
                  </button>
                  <button
                    type="button"
                    className="sub-action-pill action-delete"
                    onClick={() => handleDelete(sub)}
                    title="Cancel subscription"
                    aria-label="Delete subscription"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="sub-clean-table-card">
          <table className="sub-clean-table">
            <thead>
              <tr>
                <th>Subscription</th><th>Category</th><th>Cost</th>
                <th>Next Billing Date</th><th>Payment Method</th><th>Status</th>
                <th className="text-right">Manage</th>
              </tr>
            </thead>
            <tbody>
              {displayedSubscriptions.map((sub) => {
                const daysLeft = getDaysLeft(sub.renewalDate);
                const isPaused = sub.status === 'paused';
                const catColor = getCategoryColor(sub.category);

                return (
                  <tr key={sub.id || sub.name} className={isPaused ? 'row-paused' : ''}>
                    <td>
                      <div className="sub-table-clean-brand">
                        <div
                          style={{
                            width: 30, height: 30, borderRadius: 8, display: 'inline-flex',
                            alignItems: 'center', justifyContent: 'center',
                            backgroundColor: `${catColor}18`, color: catColor, flexShrink: 0, marginRight: 8,
                          }}
                        >
                          <CategoryIcon category={sub.category} size={16} />
                        </div>
                        <div>
                          <strong>{sub.name}</strong>
                          <span className="sub-table-plan-text">{sub.plan || 'Standard'}</span>
                        </div>
                      </div>
                    </td>
                    <td><span className="sub-cat-pill" style={{ color: catColor }}>{sub.category}</span></td>
                    <td>
                      <strong>₹{Number(sub.amount || 0).toLocaleString('en-IN')}</strong>
                      <small className="text-muted">/{sub.cycle === 'yearly' ? 'yr' : 'mo'}</small>
                    </td>
                    <td>
                      {formatShortDate(sub.renewalDate, true)}
                      {daysLeft !== null && !isPaused && (
                        <span className={`sub-table-due ${daysLeft <= 3 ? 'text-urgent' : ''}`}>
                          {' '}({daysLeft <= 0 ? 'due today' : `in ${daysLeft}d`})
                        </span>
                      )}
                    </td>
                    <td>{sub.paymentMethod || 'UPI AutoPay'}</td>
                    <td>
                      <span className={`sub-clean-badge ${isPaused ? 'badge-paused' : 'badge-active'}`}>
                        {isPaused ? 'Paused' : 'Active'}
                      </span>
                    </td>
                    <td className="text-right">
                      <div className="sub-table-clean-actions">
                        <button type="button" onClick={() => handleTogglePause(sub)} className="sub-table-btn">
                          {isPaused ? 'Resume' : 'Pause'}
                        </button>
                        <button type="button" onClick={() => openEditModal(sub)} className="sub-table-btn">Edit</button>
                        <button type="button" onClick={() => handleDelete(sub)} className="sub-table-btn btn-del" title="Delete" aria-label="Delete">×</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination / Infinite Scroll */}
      {filteredSubscriptions.length > 0 && (
        <div className="tx-pagination-bar">
          <div className="tx-pagination-info">
            <span>
              Showing {displayedSubscriptions.length} of {filteredSubscriptions.length}
              {searchQuery !== activeSearch ? ' (searching...)' : ''}
            </span>
            <div className="tx-mode-switch" role="group" aria-label="Subscriptions browse mode">
              <button type="button" className={`tx-mode-btn ${browseMode === 'pages' ? 'active' : ''}`} onClick={() => setBrowseMode('pages')}>
                Pages
              </button>
              <button type="button" className={`tx-mode-btn ${browseMode === 'infinite' ? 'active' : ''}`} onClick={() => setBrowseMode('infinite')}>
                Infinite Scroll
              </button>
            </div>
          </div>

          {browseMode === 'pages' ? (
            <div className="tx-pagination-controls">
              <button type="button" className="tx-page-btn" disabled={safePage <= 1} onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}>Prev</button>
              <span className="tx-page-indicator">Page {safePage} of {totalPages}</span>
              <button type="button" className="tx-page-btn" disabled={safePage >= totalPages} onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}>Next</button>
            </div>
          ) : (
            <div ref={sentinelRef} className="tx-infinite-footer">
              {visibleCount < filteredSubscriptions.length ? (
                <button type="button" className="tx-page-btn" onClick={() => setVisibleCount((prev) => Math.min(filteredSubscriptions.length, prev + PAGE_SIZE))}>
                  Load more ({filteredSubscriptions.length - visibleCount} remaining)
                </button>
              ) : (
                <span className="tx-page-indicator">All {filteredSubscriptions.length} loaded</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="sub-modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="sub-clean-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sub-modal-clean-head">
              <h2>{editingSub ? `Edit ${editingSub.name}` : 'Add Subscription'}</h2>
              <button type="button" className="sub-modal-clean-close" onClick={() => setIsModalOpen(false)}>×</button>
            </div>

            {!editingSub && (
              <div className="sub-clean-presets">
                <span className="sub-presets-label">Quick presets:</span>
                <div className="sub-presets-chips-row">
                  {POPULAR_PRESETS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      className="sub-clean-preset-pill"
                      onClick={() => setForm((prev) => ({ ...prev, ...p }))}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <CategoryIcon category={p.category} size={14} color={getCategoryColor(p.category)} />
                      <span>{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleSaveSubscription} className="sub-clean-form" noValidate>
              <div className="sub-clean-form-row">
                <div className="sub-clean-field flex-2">
                  <label htmlFor="modal-sub-name">Service Name *</label>
                  <input id="modal-sub-name" type="text" required placeholder="e.g. Netflix, Spotify" value={form.name} onChange={updateForm('name')} />
                </div>
                <div className="sub-clean-field flex-1">
                  <label htmlFor="modal-sub-cat">Category</label>
                  <select id="modal-sub-cat" value={form.category} onChange={updateForm('category')}>
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div className="sub-clean-form-row">
                <div className="sub-clean-field flex-1">
                  <label htmlFor="modal-sub-amt">Amount (₹) *</label>
                  <input id="modal-sub-amt" type="number" min="1" required placeholder="e.g. 649" value={form.amount} onChange={updateForm('amount')} />
                </div>
                <div className="sub-clean-field flex-1">
                  <label htmlFor="modal-sub-cycle">Billing Frequency</label>
                  <select id="modal-sub-cycle" value={form.cycle} onChange={updateForm('cycle')}>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                    <option value="quarterly">Quarterly</option>
                  </select>
                </div>
                <div className="sub-clean-field flex-1">
                  <label htmlFor="modal-sub-date">Next Renewal Date</label>
                  <input id="modal-sub-date" type="date" value={form.renewalDate} onChange={updateForm('renewalDate')} />
                </div>
              </div>

              <div className="sub-clean-form-row">
                <div className="sub-clean-field flex-1">
                  <label htmlFor="modal-sub-plan">Plan / Tier</label>
                  <input id="modal-sub-plan" type="text" placeholder="e.g. Premium HD" value={form.plan} onChange={updateForm('plan')} />
                </div>
                <div className="sub-clean-field flex-1">
                  <label htmlFor="modal-sub-pay">Payment Method</label>
                  <input id="modal-sub-pay" type="text" placeholder="e.g. UPI, HDFC Card" value={form.paymentMethod} onChange={updateForm('paymentMethod')} />
                </div>
              </div>

              <div className="sub-clean-modal-foot">
                {editingSub && (
                  <button type="button" className="sub-clean-btn-del" onClick={() => handleDelete(editingSub)}>
                    Delete Subscription
                  </button>
                )}
                <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
                  <button type="button" className="sub-clean-btn-ghost" onClick={() => setIsModalOpen(false)}>Cancel</button>
                  <button type="submit" className="sub-clean-btn-primary">
                    {editingSub ? 'Save Changes' : 'Add Subscription'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Subscriptions;
