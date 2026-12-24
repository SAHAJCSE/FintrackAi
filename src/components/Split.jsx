import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  History,
  Send,
  ReceiptText,
  Copy,
  Share2,
  FilePenLine,
  Plus,
  Users,
  Percent,
  Check,
  Calendar,
  X,
  Trash2,
  CheckCircle2,
  UserPlus,
  RotateCcw,
  ChevronRight,
  BookmarkCheck,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { getTodayDateString, validateAmount, validateRequiredText } from '../utils/validation';

const FRIENDS_STORAGE_KEY = 'fintrack_split_friends_v1';
const DRAFT_STORAGE_KEY = 'fintrack_split_draft_v1';

const AVATAR_GRADIENTS = [
  'linear-gradient(135deg, #facc15 0%, #f59e0b 100%)',
  'linear-gradient(135deg, #a78bfa 0%, #7c3aed 100%)',
  'linear-gradient(135deg, #60a5fa 0%, #2563eb 100%)',
  'linear-gradient(135deg, #fb7185 0%, #e11d48 100%)',
  'linear-gradient(135deg, #34d399 0%, #059669 100%)',
  'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
  'linear-gradient(135deg, #2dd4bf 0%, #0d9488 100%)',
  'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)',
];

const uid = () => `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`;

function getCurrencySymbol(currency = 'INR') {
  try {
    const parts = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
    }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value || '₹';
  } catch {
    return currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '₹';
  }
}

function formatMoney(value, currency = 'INR') {
  const num = Number(value) || 0;
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${getCurrencySymbol(currency)}${num.toFixed(2)}`;
  }
}

function formatPrettyDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function pickGradient(name = '', index = 0) {
  let hash = index;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 997;
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

function loadFriends(splitGroups = []) {
  let stored = [];
  try {
    const raw = localStorage.getItem(FRIENDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) stored = parsed;
    }
  } catch {
    stored = [];
  }

  // Merge any friends from existing splitGroups so users never lose contacts
  const seen = new Set(stored.map((f) => String(f.name).toLowerCase()));
  const merged = [...stored];
  (Array.isArray(splitGroups) ? splitGroups : []).forEach((g) => {
    (g.members || []).forEach((memberName) => {
      const clean = String(memberName || '').trim();
      if (!clean || clean.toLowerCase() === 'you' || seen.has(clean.toLowerCase())) return;
      seen.add(clean.toLowerCase());
      merged.push({
        id: `fr-${clean.toLowerCase().replace(/\s+/g, '-')}-${merged.length}`,
        name: clean,
        gradient: pickGradient(clean, merged.length),
      });
    });
  });

  return merged;
}

function loadDraft(todayStr) {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          title: parsed.title || 'Shared Bill',
          amount: parsed.amount != null ? String(parsed.amount) : '',
          date: parsed.date || todayStr,
        };
      }
    }
  } catch {
    // ignore
  }
  return { title: '', amount: '', date: todayStr };
}

function distributeEqualPercent(ids) {
  if (!ids.length) return {};
  const base = Math.floor((100 / ids.length) * 10) / 10;
  const out = {};
  let running = 0;
  ids.forEach((id, idx) => {
    if (idx === ids.length - 1) {
      out[id] = Math.round((100 - running) * 10) / 10;
    } else {
      out[id] = base;
      running += base;
    }
  });
  return out;
}

export default function Split() {
  const finance = useFinance();
  const currency = finance?.onboarding?.currency || 'INR';
  const currencySymbol = getCurrencySymbol(currency);
  const splitGroups = finance?.splitGroups || [];
  const setSplitGroups = finance?.setSplitGroups;
  const syncSplitGroup = finance?.syncSplitGroup;
  const addTransaction = finance?.addTransaction;
  const showToast = finance?.showToast;
  const navigateTo = finance?.navigateTo;
  const todayStr = getTodayDateString();

  const [friends, setFriends] = useState(() => loadFriends(splitGroups));
  const [bill, setBill] = useState(() => loadDraft(todayStr));
  const [mode, setMode] = useState('friends'); // 'friends' | 'percentage'
  const [selectedIds, setSelectedIds] = useState(() =>
    loadFriends(splitGroups).slice(0, 2).map((f) => f.id)
  );
  const [percentages, setPercentages] = useState({});
  const [includeYou, setIncludeYou] = useState(true);
  const [logMyShare, setLogMyShare] = useState(true);

  // Modals / drawers
  const [editOpen, setEditOpen] = useState(false);
  const [addFriendOpen, setAddFriendOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [resultOpen, setResultOpen] = useState(false);
  const [lastSplitSummary, setLastSplitSummary] = useState(null);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState(null);

  // Form drafts
  const [editTitle, setEditTitle] = useState(bill.title);
  const [editAmount, setEditAmount] = useState(bill.amount);
  const [editDate, setEditDate] = useState(bill.date);
  const [newFriendName, setNewFriendName] = useState('');

  const friendInputRef = useRef(null);
  const editAmountRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(FRIENDS_STORAGE_KEY, JSON.stringify(friends));
    } catch {
      // ignore
    }
  }, [friends]);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(bill));
    } catch {
      // ignore
    }
  }, [bill]);

  useEffect(() => {
    if (addFriendOpen) {
      const id = setTimeout(() => friendInputRef.current?.focus(), 100);
      return () => clearTimeout(id);
    }
  }, [addFriendOpen]);

  useEffect(() => {
    if (editOpen) {
      const id = setTimeout(() => editAmountRef.current?.focus(), 100);
      return () => clearTimeout(id);
    }
  }, [editOpen]);

  // Active participant IDs (optional "You" + selected friends)
  const participantIds = useMemo(() => {
    const friendList = selectedIds.filter((id) => friends.some((f) => f.id === id));
    return includeYou ? ['__you__', ...friendList] : friendList;
  }, [selectedIds, friends, includeYou]);

  // Auto-balance percentages whenever mode switches to percentage or selection changes
  useEffect(() => {
    if (mode === 'percentage') {
      setPercentages((prev) => {
        const hasAll = participantIds.every((id) => typeof prev[id] === 'number');
        const currentSum = participantIds.reduce((s, id) => s + (Number(prev[id]) || 0), 0);
        if (!hasAll || Math.abs(currentSum - 100) > 0.2) {
          return distributeEqualPercent(participantIds);
        }
        return prev;
      });
    }
  }, [mode, participantIds]);

  const numericTotal = Math.max(0, parseFloat(String(bill.amount || '').replace(/[^0-9.]/g, '')) || 0);

  const participantShares = useMemo(() => {
    if (!participantIds.length) return [];
    const totalPct = participantIds.reduce((s, id) => s + (Number(percentages[id]) || 0), 0);

    return participantIds.map((id) => {
      const isYou = id === '__you__';
      const f = isYou ? null : friends.find((x) => x.id === id);
      const pct =
        mode === 'percentage'
          ? Number(percentages[id]) || 0
          : 100 / participantIds.length;
      const share =
        mode === 'percentage'
          ? (numericTotal * pct) / 100
          : numericTotal / participantIds.length;

      return {
        id,
        name: isYou ? 'You' : f?.name || 'Friend',
        isYou,
        gradient: isYou
          ? 'linear-gradient(135deg, #3be166 0%, #16a34a 100%)'
          : f?.gradient || AVATAR_GRADIENTS[0],
        percent: Math.round(pct * 10) / 10,
        amount: Math.round(share * 100) / 100,
        totalPct,
      };
    });
  }, [participantIds, friends, mode, percentages, numericTotal]);

  const percentSum = useMemo(
    () =>
      Math.round(
        participantIds.reduce((s, id) => s + (Number(percentages[id]) || 0), 0) * 10
      ) / 10,
    [participantIds, percentages]
  );

  // Saved split history flattened from splitGroups
  const recentSplits = useMemo(() => {
    const items = [];
    (Array.isArray(splitGroups) ? splitGroups : []).forEach((g) => {
      (g.expenses || []).forEach((e) => {
        if (e.type === 'settle') return;
        items.push({
          ...e,
          groupId: g.id,
          groupName: g.name,
        });
      });
    });
    return items.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [splitGroups]);

  const toggleFriend = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const openEditBill = () => {
    setEditTitle(bill.title);
    setEditAmount(bill.amount);
    setEditDate(bill.date);
    setEditOpen(true);
  };

  const handleSaveEditBill = (e) => {
    e?.preventDefault();
    const titleCheck = validateRequiredText(editTitle, 'Bill name');
    if (!titleCheck.valid) return showToast?.(titleCheck.error, 'error');
    const amtStr = String(editAmount || '').trim();
    if (amtStr !== '') {
      const amtCheck = validateAmount(amtStr, 'Bill balance');
      if (!amtCheck.valid) return showToast?.(amtCheck.error, 'error');
    }
    setBill({
      title: titleCheck.value,
      amount: amtStr,
      date: editDate || todayStr,
    });
    setEditOpen(false);
    showToast?.('Bill details updated', 'success');
  };

  const handleAddFriend = (e) => {
    e?.preventDefault();
    const check = validateRequiredText(newFriendName, 'Friend name');
    if (!check.valid) return showToast?.(check.error, 'error');
    const exists = friends.some((f) => f.name.toLowerCase() === check.value.toLowerCase());
    if (exists) return showToast?.('Friend is already in your list', 'info');

    const added = {
      id: `fr-${uid()}`,
      name: check.value,
      gradient: pickGradient(check.value, friends.length),
    };
    setFriends((prev) => [...prev, added]);
    setSelectedIds((prev) => [...prev, added.id]);
    setNewFriendName('');
    setAddFriendOpen(false);
    showToast?.(`Added ${added.name}`, 'success');
  };

  const handleRemoveFriend = (id, e) => {
    e?.stopPropagation();
    setFriends((prev) => prev.filter((f) => f.id !== id));
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  };

  const buildSummaryText = (summaryObj = null) => {
    const titleText = summaryObj?.title || bill.title || 'Shared Bill';
    const totalVal = summaryObj?.total ?? numericTotal;
    const dateVal = summaryObj?.date || bill.date;
    const rows = summaryObj?.shares || participantShares;

    const lines = rows.map(
      (r) => `• ${r.name}: ${formatMoney(r.amount, currency)} (${r.percent}%)`
    );
    return [
      `${titleText} (${formatPrettyDate(dateVal)})`,
      `Total: ${formatMoney(totalVal, currency)}`,
      '',
      ...lines,
    ].join('\n');
  };

  const handleCopy = async (customSummary = null) => {
    const text = buildSummaryText(customSummary);
    try {
      await navigator.clipboard.writeText(text);
      showToast?.('Split summary copied!', 'success');
    } catch {
      showToast?.('Could not copy automatically', 'info');
    }
  };

  const handleShare = async (customSummary = null) => {
    const text = buildSummaryText(customSummary);
    if (navigator.share) {
      try {
        await navigator.share({ title: bill.title || 'Split Bill', text });
        return;
      } catch {
        // User cancelled or unsupported; fallback to copy
      }
    }
    await handleCopy(customSummary);
  };

  const handleConfirmSplit = () => {
    if (numericTotal <= 0) {
      openEditBill();
      showToast?.('Enter a bill amount first', 'info');
      return;
    }
    if (participantIds.length < 2) {
      if (friends.length === 0) {
        setAddFriendOpen(true);
        showToast?.('Add a friend to split the bill', 'info');
      } else {
        showToast?.('Select at least 2 people to split the bill', 'error');
      }
      return;
    }
    if (mode === 'percentage' && Math.abs(percentSum - 100) > 0.5) {
      showToast?.(`Percentages must add up to 100% (currently ${percentSum}%)`, 'error');
      return;
    }

    const summary = {
      id: uid(),
      title: bill.title?.trim() || 'Shared Bill',
      total: numericTotal,
      date: bill.date || todayStr,
      mode,
      shares: participantShares,
    };

    // Persist into FinanceContext splitGroups so existing balances & History stay synced
    if (setSplitGroups) {
      const members = participantShares.map((s) => s.name);
      const expenseItem = {
        id: summary.id,
        title: summary.title,
        amount: summary.total,
        mode: summary.mode,
        paidBy: 'You',
        splitAmong: members,
        shares: participantShares.map(({ name, amount, percent }) => ({ name, amount, percent })),
        date: summary.date,
      };
      const currentList = Array.isArray(finance?.splitGroups) ? finance.splitGroups : [];
      const existingGroup = currentList.find((g) => g.id === 'quick-splits');
      const nextGroup = existingGroup
        ? {
            ...existingGroup,
            members: [...new Set([...(existingGroup.members || []), ...members])].slice(0, 20),
            expenses: [expenseItem, ...(existingGroup.expenses || [])].slice(0, 50),
          }
        : {
            id: 'quick-splits',
            name: 'Split Bills',
            emoji: '🧾',
            members: members.slice(0, 20),
            expenses: [expenseItem],
          };

      setSplitGroups((prev) => {
        const list = Array.isArray(prev) ? prev : [];
        const existingIdx = list.findIndex((g) => g.id === 'quick-splits');
        if (existingIdx >= 0) {
          return list.map((g, i) => (i === existingIdx ? nextGroup : g));
        }
        return [nextGroup, ...list];
      });
      syncSplitGroup?.(nextGroup);
    }

    setLastSplitSummary(summary);
    setResultOpen(true);
  };

  const clearBillDraft = (notify = true) => {
    const emptyDraft = { title: '', amount: '', date: todayStr };
    setBill(emptyDraft);
    setEditTitle('');
    setEditAmount('');
    setEditDate(todayStr);
    setSelectedIds([]);
    setPercentages({});
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
    if (notify) showToast?.('Bill cleared — ready to add a new one!', 'info');
  };

  const handleSaveAndNewBill = () => {
    if (includeYou && logMyShare && lastSplitSummary) {
      const myRow = lastSplitSummary.shares?.find((s) => s.isYou);
      const amountToLog = myRow ? myRow.amount : lastSplitSummary.total || 0;
      if (addTransaction && amountToLog > 0) {
        addTransaction({
          merchant: `${lastSplitSummary.title} (Split)`,
          amount: -Math.abs(amountToLog),
          category: 'Food',
          date: lastSplitSummary.date || todayStr,
        });
      }
    }
    clearBillDraft(false);
    setResultOpen(false);
    showToast?.('Bill saved! Form cleared for your next bill.', 'success');
  };

  const handleQuickSaveAndClear = () => {
    if (numericTotal <= 0) {
      openEditBill();
      showToast?.('Enter a bill amount to save', 'info');
      return;
    }
    if (participantIds.length < 2) {
      if (friends.length === 0) setAddFriendOpen(true);
      showToast?.('Select at least 2 people to save a split bill', 'error');
      return;
    }
    if (mode === 'percentage' && Math.abs(percentSum - 100) > 0.5) {
      showToast?.(`Percentages must add up to 100% (currently ${percentSum}%)`, 'error');
      return;
    }
    handleConfirmSplit();
  };

  const openHistorySheet = () => {
    setSelectedHistoryItem(null);
    setHistoryOpen(true);
  };

  const buildHistorySummary = (item) => {
    const fallbackShares = Array.isArray(item.splitAmong) && item.splitAmong.length > 0
      ? item.splitAmong.map((name) => ({
          id: name,
          name,
          isYou: String(name).toLowerCase() === 'you',
          gradient: String(name).toLowerCase() === 'you'
            ? 'linear-gradient(135deg, #3be166 0%, #16a34a 100%)'
            : pickGradient(name, 0),
          percent: Math.round((100 / item.splitAmong.length) * 10) / 10,
          amount: Math.round((item.amount / item.splitAmong.length) * 100) / 100,
        }))
      : [];

    const shares = Array.isArray(item.shares) && item.shares.length > 0
      ? item.shares.map((s) => ({
          id: s.name,
          name: s.name,
          isYou: String(s.name).toLowerCase() === 'you',
          gradient: String(s.name).toLowerCase() === 'you'
            ? 'linear-gradient(135deg, #3be166 0%, #16a34a 100%)'
            : pickGradient(s.name, 0),
          percent: s.percent,
          amount: s.amount,
        }))
      : fallbackShares;

    return {
      id: item.id,
      title: item.title,
      total: item.amount,
      date: item.date,
      mode: item.mode || 'friends',
      shares,
    };
  };

  const splitBtnLabel =
    participantIds.length >= 2
      ? `Split in ${participantIds.length}`
      : 'Split in';

  return (
    <div className="sb-page">
      <div className="sb-shell">
        {/* Top Navigation Row */}
        <header className="sb-topbar">
          <button
            type="button"
            className="sb-circle-nav"
            onClick={() => navigateTo?.('dashboard', '/dashboard')}
            aria-label="Back to dashboard"
          >
            <ArrowLeft size={20} strokeWidth={2.1} />
          </button>

          <div className="sb-topbar-right">
            <button
              type="button"
              className="sb-circle-nav sb-has-badge"
              onClick={openHistorySheet}
              aria-label="Saved splits history"
              title="History"
            >
              <History size={19} strokeWidth={2} />
              {recentSplits.length > 0 && (
                <span className="sb-nav-badge">{recentSplits.length}</span>
              )}
            </button>
            <button
              type="button"
              className="sb-circle-nav"
              onClick={() => handleShare()}
              aria-label="Share split summary"
              title="Share"
            >
              <Send size={19} strokeWidth={2} />
            </button>
          </div>
        </header>

        {/* Hero Title */}
        <h1 className="sb-title">Split the Bill</h1>

        {/* Bill Summary Card (matches reference mint green card in light mode) */}
        <button
          type="button"
          className="sb-bill-card"
          onClick={openEditBill}
          aria-label="Edit bill amount and name"
        >
          <div className="sb-bill-icon">
            <ReceiptText size={26} strokeWidth={2} />
          </div>

          <div className="sb-bill-balance">
            <span className="sb-bill-label">Bill Balance</span>
            <strong className="sb-bill-amount">
              {formatMoney(numericTotal, currency)}
            </strong>
          </div>

          <span className="sb-bill-divider" aria-hidden="true" />

          <div className="sb-bill-meta">
            <span className="sb-bill-date">{formatPrettyDate(bill.date)}</span>
            <span className="sb-bill-name">
              <Calendar size={14} strokeWidth={2} />
              <span>{bill.title || 'Tap to add bill'}</span>
            </span>
          </div>
        </button>

        {/* 5 Circular Action Buttons */}
        <div className="sb-actions-row">
          <button
            type="button"
            className="sb-action-item"
            onClick={() => navigateTo?.('scanner', '/receipt-scanner')}
          >
            <span className="sb-action-circle">
              <ReceiptText size={21} strokeWidth={2} />
            </span>
            <span>Receipt</span>
          </button>

          <button type="button" className="sb-action-item" onClick={() => handleCopy()}>
            <span className="sb-action-circle">
              <Copy size={20} strokeWidth={2} />
            </span>
            <span>Copy</span>
          </button>

          <button type="button" className="sb-action-item" onClick={() => handleShare()}>
            <span className="sb-action-circle">
              <Share2 size={20} strokeWidth={2} />
            </span>
            <span>Share</span>
          </button>

          <button type="button" className="sb-action-item" onClick={openEditBill}>
            <span className="sb-action-circle">
              <FilePenLine size={20} strokeWidth={2} />
            </span>
            <span>Rename</span>
          </button>

          <button
            type="button"
            className="sb-action-item is-accent"
            onClick={() => setAddFriendOpen(true)}
          >
            <span className="sb-action-circle is-green">
              <Plus size={25} strokeWidth={2.4} />
            </span>
            <span>Add</span>
          </button>
        </div>

        {/* Friends Section */}
        <section className="sb-friends-section">
          <div className="sb-section-head">
            <div>
              <h2>Your Friends</h2>
              <p>Choose friends to share the bill</p>
            </div>
            <label className="sb-you-toggle">
              <input
                type="checkbox"
                checked={includeYou}
                onChange={(e) => setIncludeYou(e.target.checked)}
              />
              <span>Include me</span>
            </label>
          </div>

          {/* Friends | Percentage Segmented Pill Toggle */}
          <div className="sb-mode-toggle" role="tablist" aria-label="Split mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'friends'}
              className={mode === 'friends' ? 'is-active' : ''}
              onClick={() => setMode('friends')}
            >
              <Users size={16} strokeWidth={2.2} />
              <span>Friends</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'percentage'}
              className={mode === 'percentage' ? 'is-active' : ''}
              onClick={() => setMode('percentage')}
            >
              <Percent size={16} strokeWidth={2.2} />
              <span>Percentage</span>
            </button>
          </div>

          {/* 4-column Circular Friend Avatar Grid */}
          <div className="sb-avatar-grid">
            {friends.map((friend) => {
              const isSelected = selectedIds.includes(friend.id);
              return (
                <button
                  key={friend.id}
                  type="button"
                  className={`sb-friend-tile ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => toggleFriend(friend.id)}
                >
                  <div className="sb-avatar-wrap">
                    <span
                      className="sb-avatar-circle"
                      style={{ background: friend.gradient }}
                    >
                      {getInitials(friend.name)}
                    </span>
                    {isSelected && (
                      <span className="sb-avatar-check" aria-hidden="true">
                        <Check size={13} strokeWidth={3.2} />
                      </span>
                    )}
                    <span
                      role="button"
                      tabIndex={0}
                      className="sb-avatar-remove"
                      aria-label={`Remove ${friend.name}`}
                      onClick={(e) => handleRemoveFriend(friend.id, e)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') handleRemoveFriend(friend.id, e);
                      }}
                    >
                      <X size={10} strokeWidth={3} />
                    </span>
                  </div>
                  <span className="sb-friend-name">{friend.name}</span>
                  {numericTotal > 0 && isSelected && mode === 'friends' && (
                    <span className="sb-friend-share">
                      {formatMoney(
                        numericTotal / Math.max(1, participantIds.length),
                        currency
                      )}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Always-available Add Friend Circle */}
            <button
              type="button"
              className="sb-friend-tile sb-add-tile"
              onClick={() => setAddFriendOpen(true)}
            >
              <div className="sb-avatar-wrap">
                <span className="sb-avatar-circle is-add">
                  <UserPlus size={22} strokeWidth={2} />
                </span>
              </div>
              <span className="sb-friend-name">Add Friend</span>
            </button>
          </div>

          {/* Percentage Controls (visible in % tab) */}
          {mode === 'percentage' && participantShares.length > 0 && (
            <div className="sb-pct-card">
              <div className="sb-pct-head">
                <span className={Math.abs(percentSum - 100) <= 0.5 ? 'is-ok' : 'is-warn'}>
                  Total: {percentSum}%
                </span>
                <button
                  type="button"
                  onClick={() => setPercentages(distributeEqualPercent(participantIds))}
                >
                  Auto-balance
                </button>
              </div>
              <div className="sb-pct-list">
                {participantShares.map((row) => (
                  <div key={row.id} className="sb-pct-row">
                    <span className="sb-pct-name">{row.name}</span>
                    <div className="sb-pct-input-wrap">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={percentages[row.id] ?? 0}
                        onChange={(e) => {
                          const v = Math.max(0, Math.min(100, parseFloat(e.target.value) || 0));
                          setPercentages((prev) => ({ ...prev, [row.id]: v }));
                        }}
                      />
                      <span>%</span>
                    </div>
                    <strong className="sb-pct-amt">{formatMoney(row.amount, currency)}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Bottom Primary CTA Pill + Save/Clear & History Row */}
        <div className="sb-cta-wrap">
          <button type="button" className="sb-cta-btn" onClick={handleConfirmSplit}>
            {splitBtnLabel}
          </button>

          <div className="sb-utility-row">
            <button type="button" className="sb-utility-btn" onClick={handleQuickSaveAndClear}>
              <BookmarkCheck size={15} />
              <span>Save Bill</span>
            </button>
            <button
              type="button"
              className="sb-utility-btn"
              onClick={() => clearBillDraft(true)}
            >
              <RotateCcw size={15} />
              <span>Clear</span>
            </button>
            <button type="button" className="sb-utility-btn" onClick={openHistorySheet}>
              <History size={15} />
              <span>History{recentSplits.length > 0 ? ` (${recentSplits.length})` : ''}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Edit / Rename Bill Sheet */}
      <AnimatePresence>
        {editOpen && (
          <motion.div
            className="sb-backdrop"
            onClick={() => setEditOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.form
              className="sb-sheet"
              onSubmit={handleSaveEditBill}
              noValidate
              onClick={(e) => e.stopPropagation()}
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className="sb-sheet-head">
                <h3>Edit Bill</h3>
                <button
                  type="button"
                  className="sb-sheet-close"
                  onClick={() => setEditOpen(false)}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <label className="sb-field">
                <span>Bill name</span>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="e.g. Coffee Moment, Dinner"
                  required
                />
              </label>

              <label className="sb-field">
                <span>Total amount ({currencySymbol})</span>
                <input
                  ref={editAmountRef}
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="1"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  placeholder="1230"
                />
              </label>

              <label className="sb-field">
                <span>Date</span>
                <input
                  type="date"
                  max={todayStr}
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                />
              </label>

              <div className="sb-result-btns">
                <button
                  type="button"
                  className="sb-sec-btn"
                  onClick={() => {
                    clearBillDraft(true);
                    setEditOpen(false);
                  }}
                >
                  <RotateCcw size={16} />
                  <span>Clear</span>
                </button>
                <button type="submit" className="sb-cta-btn">
                  Update Bill
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Friend Sheet */}
      <AnimatePresence>
        {addFriendOpen && (
          <motion.div
            className="sb-backdrop"
            onClick={() => setAddFriendOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.form
              className="sb-sheet"
              onSubmit={handleAddFriend}
              onClick={(e) => e.stopPropagation()}
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className="sb-sheet-head">
                <h3>Add Friend</h3>
                <button
                  type="button"
                  className="sb-sheet-close"
                  onClick={() => setAddFriendOpen(false)}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <label className="sb-field">
                <span>Friend's name</span>
                <input
                  ref={friendInputRef}
                  type="text"
                  value={newFriendName}
                  onChange={(e) => setNewFriendName(e.target.value)}
                  placeholder="e.g. Aarav, Priya"
                  required
                />
              </label>

              <button type="submit" className="sb-cta-btn">
                Add to Split
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Split Result / Confirmation Sheet */}
      <AnimatePresence>
        {resultOpen && lastSplitSummary && (
          <motion.div
            className="sb-backdrop"
            onClick={() => setResultOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="sb-sheet"
              onClick={(e) => e.stopPropagation()}
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className="sb-sheet-head">
                <div className="sb-result-title">
                  <CheckCircle2 size={20} color="#16c47f" />
                  <h3>Bill Split Saved</h3>
                </div>
                <button
                  type="button"
                  className="sb-sheet-close"
                  onClick={() => setResultOpen(false)}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <p className="sb-result-sub">
                {lastSplitSummary.title} · {formatMoney(lastSplitSummary.total, currency)}
              </p>

              <ul className="sb-result-list">
                {lastSplitSummary.shares.map((s) => (
                  <li key={s.id}>
                    <span className="sb-result-avatar" style={{ background: s.gradient }}>
                      {getInitials(s.name)}
                    </span>
                    <div className="sb-result-person">
                      <strong>{s.name}</strong>
                      <small>{s.percent}% share</small>
                    </div>
                    <strong className="sb-result-amt">
                      {formatMoney(s.amount, currency)}
                    </strong>
                  </li>
                ))}
              </ul>

              {includeYou && (
                <label className="sb-log-toggle">
                  <input
                    type="checkbox"
                    checked={logMyShare}
                    onChange={(e) => setLogMyShare(e.target.checked)}
                  />
                  <span>Log my share to Transactions</span>
                </label>
              )}

              <div className="sb-result-btns">
                <button
                  type="button"
                  className="sb-sec-btn"
                  onClick={() => handleShare(lastSplitSummary)}
                >
                  <Share2 size={16} />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  className="sb-cta-btn"
                  onClick={handleSaveAndNewBill}
                >
                  Save &amp; New Bill
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Split History Sheet with Interactive Detail View */}
      <AnimatePresence>
        {historyOpen && (
          <motion.div
            className="sb-backdrop"
            onClick={() => setHistoryOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="sb-sheet"
              onClick={(e) => e.stopPropagation()}
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className="sb-sheet-head">
                {selectedHistoryItem ? (
                  <div className="sb-detail-head-left">
                    <button
                      type="button"
                      className="sb-sheet-close"
                      onClick={() => setSelectedHistoryItem(null)}
                      aria-label="Back to history"
                    >
                      <ArrowLeft size={16} />
                    </button>
                    <h3>Bill Details</h3>
                  </div>
                ) : (
                  <h3>Split History</h3>
                )}
                <button
                  type="button"
                  className="sb-sheet-close"
                  onClick={() => setHistoryOpen(false)}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {selectedHistoryItem ? (
                (() => {
                  const detail = buildHistorySummary(selectedHistoryItem);
                  return (
                    <div className="sb-detail-body">
                      <div className="sb-detail-summary">
                        <div>
                          <strong>{detail.title}</strong>
                          <small>
                            {formatPrettyDate(detail.date)} ·{' '}
                            {detail.mode === 'percentage' ? 'Percentage split' : 'Equal split'}
                          </small>
                        </div>
                        <span className="sb-detail-total">
                          {formatMoney(detail.total, currency)}
                        </span>
                      </div>

                      <ul className="sb-result-list">
                        {detail.shares.map((s) => (
                          <li key={s.id}>
                            <span className="sb-result-avatar" style={{ background: s.gradient }}>
                              {getInitials(s.name)}
                            </span>
                            <div className="sb-result-person">
                              <strong>{s.name}</strong>
                              <small>{s.percent}% share</small>
                            </div>
                            <strong className="sb-result-amt">
                              {formatMoney(s.amount, currency)}
                            </strong>
                          </li>
                        ))}
                      </ul>

                      <div className="sb-detail-actions">
                        <button
                          type="button"
                          className="sb-utility-btn"
                          onClick={() => handleCopy(detail)}
                        >
                          <Copy size={15} />
                          <span>Copy</span>
                        </button>
                        <button
                          type="button"
                          className="sb-utility-btn"
                          onClick={() => handleShare(detail)}
                        >
                          <Share2 size={15} />
                          <span>Share</span>
                        </button>
                        {setSplitGroups && (
                          <button
                            type="button"
                            className="sb-utility-btn is-danger"
                            onClick={() => {
                              const currentList = Array.isArray(finance?.splitGroups) ? finance.splitGroups : [];
                              const targetGroup = currentList.find((g) => g.id === selectedHistoryItem.groupId);
                              const updatedGroup = targetGroup
                                ? {
                                    ...targetGroup,
                                    expenses: (targetGroup.expenses || []).filter(
                                      (x) => x.id !== selectedHistoryItem.id
                                    ),
                                  }
                                : null;

                              setSplitGroups((prev) =>
                                prev.map((g) =>
                                  g.id === selectedHistoryItem.groupId && updatedGroup
                                    ? updatedGroup
                                    : g
                                )
                              );
                              if (updatedGroup) syncSplitGroup?.(updatedGroup);
                              setSelectedHistoryItem(null);
                              showToast?.('Split removed from history', 'info');
                            }}
                          >
                            <Trash2 size={15} />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()
              ) : recentSplits.length === 0 ? (
                <p className="sb-empty">
                  No saved split bills yet. Enter a bill amount and tap Save Bill.
                </p>
              ) : (
                <ul className="sb-history-list">
                  {recentSplits.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className="sb-history-row-btn"
                        onClick={() => setSelectedHistoryItem(item)}
                      >
                        <div className="sb-history-info">
                          <strong>{item.title}</strong>
                          <small>
                            {formatPrettyDate(item.date)} · {(item.splitAmong || []).length} people
                            {item.mode === 'percentage' ? ' · %' : ' · Equal'}
                          </small>
                        </div>
                        <div className="sb-history-right">
                          <strong>{formatMoney(item.amount, currency)}</strong>
                          <ChevronRight size={16} className="sb-history-chevron" />
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
