import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import NumberFlow from '@number-flow/react';
import {
  Plus,
  Calendar,
  Info,
  ChevronRight,
  ArrowUpDown,
  Repeat,
  User,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { validateAmount, validateRequiredText } from '../utils/validation';
import CategoryIcon, { getCategoryColor } from './CategoryIcon';

const CATEGORIES = ['All', 'Entertainment', 'Food', 'Fitness', 'Productivity', 'Utilities'];

const POPULAR_BRANDS = [
  { name: 'Netflix', category: 'Entertainment', amount: 199 },
  { name: 'JioHotstar', category: 'Entertainment', amount: 299 },
  { name: 'Hotstar', category: 'Entertainment', amount: 149 },
  { name: 'Spotify', category: 'Entertainment', amount: 119 },
  { name: 'YouTube Premium', category: 'Entertainment', amount: 149 },
  { name: 'Amazon Prime', category: 'Entertainment', amount: 299 },
  { name: 'Swiggy One', category: 'Food', amount: 99 },
  { name: 'Zomato Gold', category: 'Food', amount: 99 },
  { name: 'Apple One', category: 'Productivity', amount: 195 },
  { name: 'Canva Pro', category: 'Productivity', amount: 499 },
];

const EMPTY_FORM = {
  name: '',
  category: 'Entertainment',
  amount: '',
  cycle: 'monthly',
  renewalDate: '',
  plan: '',
  paymentMethod: 'UPI AutoPay',
};

function getBrandMeta(name = '', category = '') {
  const n = String(name).toLowerCase();
  if (n.includes('netflix')) {
    return { key: 'netflix', bg: '#111111', fg: '#E50914', tint: 'rgba(229,9,20,0.18)' };
  }
  if (n.includes('jiohotstar') || n.includes('jio hotstar') || n.includes('jiohitstar')) {
    return { key: 'jiohotstar', bg: 'linear-gradient(135deg,#0f3ec7,#e11d74)', fg: '#fde047', tint: 'rgba(225,29,116,0.2)' };
  }
  if (n.includes('hotstar') || n.includes('disney')) {
    return { key: 'hotstar', bg: 'linear-gradient(135deg,#091f5c,#0b63e5)', fg: '#fbbf24', tint: 'rgba(11,99,229,0.2)' };
  }
  if (n.includes('spotify')) {
    return { key: 'spotify', bg: '#1DB954', fg: '#041c0d', tint: 'rgba(29,185,84,0.2)' };
  }
  if (n.includes('youtube')) {
    return { key: 'youtube', bg: '#FF0000', fg: '#ffffff', tint: 'rgba(255,0,0,0.18)' };
  }
  if (n.includes('prime') || n.includes('amazon')) {
    return { key: 'prime', bg: '#00A8E1', fg: '#ffffff', tint: 'rgba(0,168,225,0.2)' };
  }
  if (n.includes('swiggy')) {
    return { key: 'swiggy', bg: '#FC8019', fg: '#ffffff', tint: 'rgba(252,128,25,0.2)' };
  }
  if (n.includes('zomato')) {
    return { key: 'zomato', bg: '#E23744', fg: '#ffffff', tint: 'rgba(226,55,68,0.2)' };
  }
  if (n.includes('sonyliv') || n.includes('sony')) {
    return { key: 'sonyliv', bg: '#18181b', fg: '#fbbf24', tint: 'rgba(251,191,36,0.18)' };
  }
  if (n.includes('zee5') || n.includes('zee')) {
    return { key: 'zee5', bg: '#6d28d9', fg: '#ffffff', tint: 'rgba(109,40,217,0.2)' };
  }
  if (n.includes('duolingo')) {
    return { key: 'duolingo', bg: '#58CC02', fg: '#ffffff', tint: 'rgba(88,204,2,0.22)' };
  }
  if (n.includes('canva')) {
    return { key: 'canva', bg: 'linear-gradient(135deg,#00c4cc,#7d2ae8)', fg: '#ffffff', tint: 'rgba(0,196,204,0.2)' };
  }
  if (n.includes('apple') || n.includes('icloud')) {
    return { key: 'apple', bg: '#1f2937', fg: '#ffffff', tint: 'rgba(148,163,184,0.2)' };
  }
  if (n.includes('jio')) {
    return { key: 'jio', bg: '#0f3cc9', fg: '#ffffff', tint: 'rgba(15,60,201,0.2)' };
  }
  if (n.includes('airtel')) {
    return { key: 'airtel', bg: '#ed1c24', fg: '#ffffff', tint: 'rgba(237,28,36,0.2)' };
  }
  const color = getCategoryColor(category);
  return { key: 'custom', bg: color, fg: '#ffffff', tint: `${color}2b`, category };
}

function BrandBadge({ name, category, size = 42 }) {
  const meta = getBrandMeta(name, category);
  const iconSize = Math.round(size * 0.56);

  let glyph = null;
  if (meta.key === 'netflix') {
    glyph = (
      <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} aria-hidden="true">
        <path d="M6 3h3.2l5.6 12.2V3H18v18h-3.2L9.2 8.8V21H6V3z" fill="#E50914" />
      </svg>
    );
  } else if (meta.key === 'jiohotstar' || meta.key === 'hotstar') {
    glyph = (
      <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} aria-hidden="true">
        <path
          d="M12 2.5l2.6 6.2 6.6.6-5 4.4 1.5 6.5L12 16.7 6.3 20.2l1.5-6.5-5-4.4 6.6-.6L12 2.5z"
          fill="#fde047"
        />
      </svg>
    );
  } else if (meta.key === 'spotify') {
    glyph = (
      <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} fill="none" stroke="#041c0d" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <path d="M4.5 9.2c4.8-1.4 10.6-1 15 1.3" />
        <path d="M6 13c3.9-1.1 8.5-.7 12.1 1.1" />
        <path d="M7.5 16.7c3-.8 6.4-.5 9.2.9" />
      </svg>
    );
  } else if (meta.key === 'youtube') {
    glyph = (
      <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} aria-hidden="true">
        <polygon points="9.5 7.5 17 12 9.5 16.5 9.5 7.5" fill="#ffffff" />
      </svg>
    );
  } else if (meta.key === 'prime') {
    glyph = <span style={{ fontSize: Math.round(size * 0.34), fontWeight: 900, letterSpacing: '-0.04em' }}>P</span>;
  } else if (meta.key === 'swiggy') {
    glyph = <span style={{ fontSize: Math.round(size * 0.4), fontWeight: 900 }}>S</span>;
  } else if (meta.key === 'zomato') {
    glyph = <span style={{ fontSize: Math.round(size * 0.36), fontWeight: 900, fontStyle: 'italic' }}>Z</span>;
  } else if (meta.key === 'jio') {
    glyph = <span style={{ fontSize: Math.round(size * 0.28), fontWeight: 900 }}>Jio</span>;
  } else if (meta.key === 'airtel') {
    glyph = <span style={{ fontSize: Math.round(size * 0.38), fontWeight: 900 }}>a</span>;
  } else if (meta.key === 'canva') {
    glyph = <span style={{ fontSize: Math.round(size * 0.38), fontWeight: 800, fontStyle: 'italic' }}>C</span>;
  } else if (meta.key === 'duolingo') {
    glyph = <span style={{ fontSize: Math.round(size * 0.38), fontWeight: 900 }}>D</span>;
  } else if (meta.key === 'sonyliv') {
    glyph = <span style={{ fontSize: Math.round(size * 0.28), fontWeight: 900 }}>LIV</span>;
  } else if (meta.key === 'zee5') {
    glyph = <span style={{ fontSize: Math.round(size * 0.28), fontWeight: 900 }}>Z5</span>;
  } else if (meta.key === 'apple') {
    glyph = <span style={{ fontSize: Math.round(size * 0.38), fontWeight: 800 }}></span>;
  } else {
    glyph = <CategoryIcon category={category} size={Math.round(size * 0.45)} color={meta.fg} />;
  }

  return (
    <span
      className="subx-brand-circle"
      style={{
        width: size,
        height: size,
        background: meta.bg,
        color: meta.fg,
      }}
      aria-hidden="true"
    >
      {glyph}
    </span>
  );
}

function getDaysUntil(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

function formatRenewalText(dateStr) {
  if (!dateStr) return { text: 'Auto-renews', urgent: false, badge: 'Upcoming' };
  const days = getDaysUntil(dateStr);
  if (days === null) return { text: `Renews ${dateStr}`, urgent: false, badge: dateStr };
  if (days === 0) return { text: 'Renews today', urgent: true, badge: 'Today' };
  if (days === 1) return { text: 'Renews tomorrow', urgent: true, badge: 'Tomorrow' };
  if (days > 1 && days <= 7) return { text: `Renews in ${days} days`, urgent: true, badge: `in ${days} days` };
  if (days < 0) return { text: `Renewed ${Math.abs(days)}d ago`, urgent: false, badge: 'Paid' };
  const d = new Date(dateStr);
  const label = d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
  return { text: `Renews on ${label}`, urgent: false, badge: label };
}

function formatMoney(amount, currency = 'INR') {
  const num = Number(amount) || 0;
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: num % 1 === 0 ? 0 : 2,
    }).format(num);
  } catch {
    return `${num.toLocaleString('en-IN')}`;
  }
}

export default function Subscriptions() {
  const {
    subscriptions = [],
    onboarding,
    profilePhoto,
    addSubscription,
    updateSubscription,
    removeSubscription,
    toggleSubscriptionPause,
    navigateTo,
    showToast,
  } = useFinance();

  const currency = onboarding?.currency || 'INR';
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortDir, setSortDir] = useState('desc');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const activeSubs = useMemo(
    () => subscriptions.filter((s) => s.status !== 'paused'),
    [subscriptions]
  );

  const monthlyAvg = useMemo(() => {
    return activeSubs.reduce((sum, sub) => {
      const amt = Number(sub.amount) || 0;
      if (sub.cycle === 'yearly') return sum + amt / 12;
      if (sub.cycle === 'quarterly') return sum + amt / 3;
      return sum + amt;
    }, 0);
  }, [activeSubs]);

  const dueThisMonth = useMemo(() => {
    return activeSubs.reduce((sum, sub) => {
      const amt = Number(sub.amount) || 0;
      if (sub.cycle === 'yearly') {
        const d = sub.renewalDate ? new Date(sub.renewalDate) : null;
        if (d && !Number.isNaN(d.getTime()) && d.getMonth() === new Date().getMonth()) {
          return sum + amt;
        }
        return sum;
      }
      return sum + amt;
    }, 0);
  }, [activeSubs]);

  const upNextSubs = useMemo(() => {
    return [...activeSubs]
      .sort((a, b) => {
        const da = getDaysUntil(a.renewalDate);
        const db = getDaysUntil(b.renewalDate);
        if (da === null && db === null) return 0;
        if (da === null) return 1;
        if (db === null) return -1;
        return Math.abs(da) - Math.abs(db);
      })
      .slice(0, 6);
  }, [activeSubs]);

  const filteredSubs = useMemo(() => {
    const base =
      selectedCategory === 'All'
        ? subscriptions
        : subscriptions.filter((s) => (s.category || 'Entertainment') === selectedCategory);
    return [...base].sort((a, b) => {
      const diff = (Number(b.amount) || 0) - (Number(a.amount) || 0);
      return sortDir === 'desc' ? diff : -diff;
    });
  }, [subscriptions, selectedCategory, sortDir]);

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

  const handleQuickPick = (brand) => {
    setForm((prev) => ({
      ...prev,
      name: brand.name,
      category: brand.category,
      amount: String(brand.amount),
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    const nameCheck = validateRequiredText(form.name, 'Service name');
    if (!nameCheck.valid) return showToast?.(nameCheck.error, 'error');
    const amountCheck = validateAmount(form.amount, 'Amount');
    if (!amountCheck.valid) return showToast?.(amountCheck.error, 'error');

    const payload = {
      ...form,
      name: nameCheck.value,
      amount: amountCheck.value,
      plan: form.plan || 'Standard',
      color: getCategoryColor(form.category),
      status: 'active',
    };

    if (editingId) {
      updateSubscription(editingId, payload);
      showToast?.(`Updated ${payload.name}`, 'success');
    } else {
      addSubscription(payload);
      showToast?.(`Added ${payload.name}`, 'success');
    }
    setModalOpen(false);
  };

  const handleDelete = () => {
    if (!editingId) return;
    const sub = subscriptions.find((s) => s.id === editingId);
    removeSubscription(editingId);
    showToast?.(`Deleted ${sub?.name || 'subscription'}`);
    setModalOpen(false);
  };

  const handleTogglePause = () => {
    if (!editingId) return;
    toggleSubscriptionPause(editingId);
    setModalOpen(false);
  };

  const clusterPreview = activeSubs.length > 0 ? activeSubs.slice(0, 6) : POPULAR_BRANDS.slice(0, 6);

  return (
    <div className="subx-page">
      <div className="subx-glow" aria-hidden="true" />

      {/* Top Header */}
      <header className="subx-header">
        <h1 className="subx-title">Overview</h1>
        <button
          type="button"
          className="subx-profile-btn"
          onClick={() => navigateTo('profile', '/profile')}
          aria-label="Profile"
        >
          {profilePhoto ? <img src={profilePhoto} alt="Profile" /> : <User size={20} />}
        </button>
      </header>

      {/* Responsive 2-Card Summary Grid */}
      <section className="subx-summary-grid">
        <div className="subx-summary-card">
          <div className="subx-sum-head">
            <span className="subx-sum-label">
              <Calendar size={14} className="subx-orange-icon" />
              Monthly average
            </span>
            <Info size={14} className="subx-muted-icon" />
          </div>
          <div className="subx-sum-big">
            <NumberFlow
              value={monthlyAvg}
              format={{ style: 'currency', currency, maximumFractionDigits: 0 }}
            />
          </div>

          <div className="subx-due-row">
            <div>
              <span className="subx-due-label">
                <Calendar size={12} /> Due this month
              </span>
              <span className="subx-due-val">
                <NumberFlow
                  value={dueThisMonth}
                  format={{ style: 'currency', currency, maximumFractionDigits: 0 }}
                />
              </span>
            </div>
            <span className="subx-dots" aria-hidden="true">
              <i className="is-hot" />
              <i />
            </span>
          </div>
        </div>

        <div className="subx-summary-card subx-active-card">
          <div className="subx-cluster" aria-hidden="true">
            {clusterPreview.map((item) => (
              <BrandBadge key={item.id || item.name} name={item.name} category={item.category} size={30} />
            ))}
          </div>
          <div className="subx-active-foot">
            <NumberFlow value={activeSubs.length} className="subx-active-num" />
            <span className="subx-active-lbl">Active</span>
          </div>
        </div>
      </section>

      {/* Green Circular + Add Icon Button */}
      <div className="subx-add-row">
        <button
          type="button"
          className="subx-add-circle-btn"
          onClick={openAdd}
          aria-label="Add subscription"
          title="Add subscription"
        >
          <Plus size={22} strokeWidth={2.6} />
        </button>
      </div>

      {/* Simple Category Chips */}
      <div className="subx-cat-chips" role="tablist" aria-label="Subscription categories">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={selectedCategory === cat}
            className={`subx-cat-chip ${selectedCategory === cat ? 'is-active' : ''}`}
            onClick={() => setSelectedCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Up Next Horizontal Cards */}
      {upNextSubs.length > 0 && (
        <section className="subx-section">
          <h2 className="subx-sec-title">Up next</h2>
          <div className="subx-upnext-strip">
            {upNextSubs.map((sub) => {
              const meta = getBrandMeta(sub.name, sub.category);
              const renew = formatRenewalText(sub.renewalDate);
              return (
                <button
                  key={sub.id || sub.name}
                  type="button"
                  className="subx-upnext-card"
                  style={{ '--card-tint': meta.tint }}
                  onClick={() => openEdit(sub)}
                >
                  <div className="subx-upnext-top">
                    <BrandBadge name={sub.name} category={sub.category} size={42} />
                    <span className="subx-upnext-when">
                      {renew.urgent && <i className="subx-orange-dot" />}
                      {renew.badge}
                    </span>
                  </div>
                  <div className="subx-upnext-name">{sub.name}</div>
                  <div className="subx-upnext-meta">
                    <Repeat size={12} />
                    <span>
                      {sub.cycle === 'yearly' ? 'Yearly' : sub.cycle === 'quarterly' ? 'Quarterly' : 'Monthly'} for{' '}
                      {formatMoney(sub.amount, currency)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Subscriptions List Section */}
      <section className="subx-section">
        <div className="subx-list-head">
          <h2 className="subx-sec-title inline">
            <span>Subscriptions</span>
            <ChevronRight size={19} className="subx-muted-icon" />
          </h2>
          <button
            type="button"
            className="subx-sort-btn"
            onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
          >
            <span>Price</span>
            <ArrowUpDown size={14} />
          </button>
        </div>

        {filteredSubs.length === 0 ? (
          <div className="subx-empty">
            <p>
              {subscriptions.length === 0
                ? 'No subscriptions yet. Tap + Add above and pick Netflix, JioHotstar, Spotify, and more.'
                : 'No subscriptions in this category.'}
            </p>
          </div>
        ) : (
          <div className="subx-list-card">
            {filteredSubs.map((sub) => {
              const renew = formatRenewalText(sub.renewalDate);
              const isPaused = sub.status === 'paused';

              return (
                <button
                  key={sub.id || sub.name}
                  type="button"
                  className={`subx-row ${isPaused ? 'is-paused' : ''}`}
                  onClick={() => openEdit(sub)}
                >
                  <BrandBadge name={sub.name} category={sub.category} size={42} />

                  <div className="subx-row-mid">
                    <span className="subx-row-name">{sub.name}</span>
                    <span className={`subx-row-sub ${renew.urgent && !isPaused ? 'is-urgent' : ''}`}>
                      {isPaused ? 'Paused' : renew.text}
                    </span>
                  </div>

                  <div className="subx-row-right">
                    <span className="subx-row-price">{formatMoney(sub.amount, currency)}</span>
                    <span className="subx-row-cycle">
                      {sub.cycle === 'yearly' ? 'Yearly' : sub.cycle === 'quarterly' ? 'Quarterly' : 'Monthly'}
                      <Repeat size={11} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Theme-Adaptive Add / Edit Bottom Sheet Modal */}
      <AnimatePresence>
        {modalOpen && (
          <>
            <motion.div
              className="subx-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
            />
            <motion.form
              className="subx-modal-sheet"
              onSubmit={handleSave}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            >
              <div className="vt-handle" aria-hidden="true" />
              <div className="subx-modal-head">
                <h2>{editingId ? 'Edit Subscription' : 'New Subscription'}</h2>
                <button
                  type="button"
                  className="subx-modal-close"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {!editingId && (
                <div className="subx-quick-brands">
                  {POPULAR_BRANDS.map((brand) => (
                    <button
                      key={brand.name}
                      type="button"
                      className={`subx-qb-item ${form.name === brand.name ? 'is-active' : ''}`}
                      onClick={() => handleQuickPick(brand)}
                    >
                      <BrandBadge name={brand.name} category={brand.category} size={34} />
                      <span>{brand.name.replace(' Premium', '').replace('Amazon ', '')}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="subx-form-fields">
                <label>
                  <span>Service Name</span>
                  <input
                    type="text"
                    placeholder="e.g. Netflix, JioHotstar, Spotify"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </label>

                <div className="subx-form-row">
                  <label>
                    <span>Amount</span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      placeholder="0"
                      value={form.amount}
                      onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                      required
                    />
                  </label>
                  <label>
                    <span>Cycle</span>
                    <select
                      value={form.cycle}
                      onChange={(e) => setForm((p) => ({ ...p, cycle: e.target.value }))}
                    >
                      <option value="monthly">Monthly</option>
                      <option value="quarterly">Quarterly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </label>
                </div>

                <div className="subx-form-row">
                  <label>
                    <span>Category</span>
                    <select
                      value={form.category}
                      onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    >
                      {CATEGORIES.slice(1).map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Renewal Date</span>
                    <input
                      type="date"
                      value={form.renewalDate}
                      onChange={(e) => setForm((p) => ({ ...p, renewalDate: e.target.value }))}
                    />
                  </label>
                </div>
              </div>

              <button type="submit" className="vt-save-btn">
                {editingId ? 'Save Changes' : 'Add Subscription'}
              </button>

              {editingId && (
                <div className="subx-modal-extra">
                  <button type="button" onClick={handleTogglePause}>
                    {subscriptions.find((s) => s.id === editingId)?.status === 'paused' ? 'Resume' : 'Pause'}
                  </button>
                  <button type="button" className="is-danger" onClick={handleDelete}>
                    Delete
                  </button>
                </div>
              )}
            </motion.form>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
