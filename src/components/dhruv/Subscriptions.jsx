import React, { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import {
  selectSubscriptions,
  selectIsDemoSubscriptions,
  addSubscription,
  updateSubscription,
  removeSubscription,
  toggleSubscriptionPause,
} from '../../store/slices/dashboardSlice';
import { showToast as showToastAction } from '../../store/slices/uiSlice';
import { formatCurrency } from '../../utils/finance';
import { validateAmount, validateRequiredText } from '../../utils/validation';
import CategoryIcon, { getCategoryColor } from './CategoryIcon';
import '../../proFeatures.css';

const CATEGORIES = ['All', 'Entertainment', 'Fitness', 'Productivity', 'Utilities', 'Shopping'];

const EMPTY_FORM = {
  name: '',
  category: 'Entertainment',
  amount: '',
  cycle: 'monthly',
  renewalDate: '',
  plan: '',
  paymentMethod: 'UPI AutoPay',
};

function Subscriptions() {
  const dispatch = useAppDispatch();
  const subscriptions = useAppSelector(selectSubscriptions);
  const isDemoSubscriptions = useAppSelector(selectIsDemoSubscriptions);
  const showToast = (msg, type) => dispatch(showToastAction(msg, type));

  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const update = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  // Filter subscriptions by selected category and search text
  const visibleSubs = subscriptions.filter((sub) => {
    const matchCategory = category === 'All' || sub.category === category;
    const matchSearch = sub.name?.toLowerCase().includes(search.trim().toLowerCase());
    return matchCategory && matchSearch;
  });

  // Calculate active count and estimated monthly total
  let monthlyTotal = 0;
  let activeCount = 0;
  for (const sub of subscriptions) {
    if (sub.status === 'paused') continue;
    activeCount += 1;
    const amt = Number(sub.amount) || 0;
    if (sub.cycle === 'yearly') monthlyTotal += Math.round(amt / 12);
    else if (sub.cycle === 'quarterly') monthlyTotal += Math.round(amt / 3);
    else monthlyTotal += amt;
  }

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (sub) => {
    setEditingId(sub.id);
    setForm({
      name: sub.name || '',
      category: sub.category || 'Entertainment',
      amount: sub.amount || '',
      cycle: sub.cycle || 'monthly',
      renewalDate: sub.renewalDate || '',
      plan: sub.plan || '',
      paymentMethod: sub.paymentMethod || 'UPI AutoPay',
    });
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const nameCheck = validateRequiredText(form.name, 'Service name');
    if (!nameCheck.valid) return showToast(nameCheck.error, 'error');

    const amountCheck = validateAmount(form.amount, 'Amount');
    if (!amountCheck.valid) return showToast(amountCheck.error, 'error');

    const data = {
      ...form,
      name: nameCheck.value,
      amount: amountCheck.value,
      plan: form.plan || 'Standard',
      color: getCategoryColor(form.category),
      status: 'active',
    };

    if (editingId) {
      dispatch(updateSubscription({ id: editingId, updatedFields: data }));
      showToast(`Updated ${data.name}`, 'success');
    } else {
      dispatch(addSubscription(data));
      showToast(`Added ${data.name}`, 'success');
    }
    setModalOpen(false);
  };

  const handleDelete = (sub) => {
    if (!window.confirm(`Delete ${sub.name}?`)) return;
    dispatch(removeSubscription(sub.id || sub.name));
    showToast(`Deleted ${sub.name}`);
  };

  const handlePause = (sub) => {
    dispatch(toggleSubscriptionPause(sub.id));
    showToast(`${sub.name} ${sub.status === 'paused' ? 'resumed' : 'paused'}`);
  };

  return (
    <div className="sub-clean-container">
      {/* Header */}
      <div className="sub-clean-header">
        <div>
          <h1 className="sub-clean-title">
            Subscriptions {isDemoSubscriptions && <span className="demo-data-badge">Demo data</span>}
          </h1>
          <p className="sub-clean-desc">Manage all your recurring bills and memberships in one place.</p>
        </div>
        <button type="button" className="sub-clean-btn-primary" onClick={openAdd}>+ Add Subscription</button>
      </div>

      {/* Summary Cards */}
      <div className="sub-clean-summary-bar">
        <div className="sub-summary-item">
          <span className="sub-summary-label">Monthly Cost</span>
          <div className="sub-summary-val">{formatCurrency(monthlyTotal)} <small>/ month</small></div>
        </div>
        <div className="sub-summary-divider" />
        <div className="sub-summary-item">
          <span className="sub-summary-label">Yearly Estimate</span>
          <div className="sub-summary-val">{formatCurrency(monthlyTotal * 12)} <small>/ year</small></div>
        </div>
        <div className="sub-summary-divider" />
        <div className="sub-summary-item">
          <span className="sub-summary-label">Active Services</span>
          <div className="sub-summary-val">{activeCount} <small>of {subscriptions.length}</small></div>
        </div>
      </div>

      {/* Category Filter & Search */}
      <div className="sub-clean-filter-bar">
        <div className="sub-clean-tabs">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`sub-clean-tab ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="sub-clean-search">
          <input
            type="text"
            placeholder="Search subscriptions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button type="button" className="sub-search-reset" onClick={() => setSearch('')}>×</button>
          )}
        </div>
      </div>

      {/* Subscriptions Grid */}
      {visibleSubs.length === 0 ? (
        <div className="sub-clean-empty">
          <p>No subscriptions found.</p>
          <button type="button" className="sub-clean-btn-primary" onClick={openAdd}>+ Add Subscription</button>
        </div>
      ) : (
        <div className="sub-clean-grid">
          {visibleSubs.map((sub) => {
            const isPaused = sub.status === 'paused';
            const color = getCategoryColor(sub.category);

            return (
              <div key={sub.id || sub.name} className={`sub-clean-card ${isPaused ? 'card-paused' : ''}`}>
                <div className="sub-card-clean-top">
                  <div className="sub-card-brand">
                    <div className="sub-clean-icon" style={{ backgroundColor: `${color}18`, borderColor: `${color}35`, color }}>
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
                </div>

                <div className="sub-card-clean-info">
                  <span>Next bill: <strong>{sub.renewalDate || '—'}</strong></span>
                  <span>{sub.paymentMethod || 'UPI AutoPay'}</span>
                </div>

                <div className="sub-card-clean-actions">
                  <button type="button" className="sub-action-pill" onClick={() => handlePause(sub)}>
                    {isPaused ? 'Resume' : 'Pause'}
                  </button>
                  <button type="button" className="sub-action-pill" onClick={() => openEdit(sub)}>Edit</button>
                  <button type="button" className="sub-action-pill action-delete" onClick={() => handleDelete(sub)}>
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="sub-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="sub-clean-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sub-modal-clean-head">
              <h2>{editingId ? 'Edit Subscription' : 'Add Subscription'}</h2>
              <button type="button" className="sub-modal-clean-close" onClick={() => setModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleSave} className="sub-clean-form" noValidate>
              <div className="sub-clean-form-row">
                <div className="sub-clean-field flex-2">
                  <label htmlFor="sub-name">Service Name *</label>
                  <input id="sub-name" type="text" placeholder="e.g. Netflix" value={form.name} onChange={update('name')} required />
                </div>
                <div className="sub-clean-field flex-1">
                  <label htmlFor="sub-cat">Category</label>
                  <select id="sub-cat" value={form.category} onChange={update('category')}>
                    {CATEGORIES.slice(1).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div className="sub-clean-form-row">
                <div className="sub-clean-field flex-1">
                  <label htmlFor="sub-amt">Amount (₹) *</label>
                  <input id="sub-amt" type="number" min="1" placeholder="e.g. 649" value={form.amount} onChange={update('amount')} required />
                </div>
                <div className="sub-clean-field flex-1">
                  <label htmlFor="sub-cycle">Billing</label>
                  <select id="sub-cycle" value={form.cycle} onChange={update('cycle')}>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                    <option value="quarterly">Quarterly</option>
                  </select>
                </div>
                <div className="sub-clean-field flex-1">
                  <label htmlFor="sub-date">Renewal Date</label>
                  <input id="sub-date" type="date" value={form.renewalDate} onChange={update('renewalDate')} />
                </div>
              </div>

              <div className="sub-clean-form-row">
                <div className="sub-clean-field flex-1">
                  <label htmlFor="sub-plan">Plan</label>
                  <input id="sub-plan" type="text" placeholder="e.g. Premium" value={form.plan} onChange={update('plan')} />
                </div>
                <div className="sub-clean-field flex-1">
                  <label htmlFor="sub-pay">Payment Method</label>
                  <input id="sub-pay" type="text" placeholder="e.g. UPI AutoPay" value={form.paymentMethod} onChange={update('paymentMethod')} />
                </div>
              </div>

              <div className="sub-clean-modal-foot">
                <button type="button" className="sub-clean-btn-ghost" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="sub-clean-btn-primary">
                  {editingId ? 'Save Changes' : 'Add Subscription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Subscriptions;
