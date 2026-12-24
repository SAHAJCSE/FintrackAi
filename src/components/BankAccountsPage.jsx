import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, LayoutGroup, Reorder, useDragControls } from 'framer-motion';
import NumberFlow from '@number-flow/react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  GripHorizontal,
  Inbox,
  Landmark,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { formatCurrency } from '../utils/finance';
import {
  BANK_ACCOUNT_TYPES,
  INDIAN_BANKS,
  parseIndianBankCsv,
} from '../utils/indianBanks';
import {
  fetchBankAlertEmails,
  fetchGmailProfile,
  GmailAuthError,
  sendGmailEmail,
} from '../utils/gmailClient';

const EMPTY_ACCOUNT_FORM = {
  bankName: 'HDFC Bank',
  accountType: 'Savings',
  last4: '',
  balance: '',
  upiId: '',
  ifsc: '',
  color: '#6d28d9',
  isPrimary: false,
};

function getCardGradient(acc, index = 0) {
  const name = String(acc?.bankName || '').toLowerCase();
  if (name.includes('axis')) return 'linear-gradient(135deg, #be185d 0%, #831843 52%, #4c0519 100%)';
  if (name.includes('hdfc')) return 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 55%, #312e81 100%)';
  if (name.includes('sbi')) return 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 55%, #1e3a8a 100%)';
  if (name.includes('icici')) return 'linear-gradient(135deg, #ea580c 0%, #c2410c 52%, #7c2d12 100%)';
  if (name.includes('kotak')) return 'linear-gradient(135deg, #dc2626 0%, #991b1b 55%, #450a0a 100%)';
  if (name.includes('upi')) return 'linear-gradient(135deg, #059669 0%, #047857 55%, #064e3b 100%)';
  const fallbacks = [
    'linear-gradient(135deg, #7c3aed 0%, #6d28d9 55%, #4c1d95 100%)',
    'linear-gradient(135deg, #db2777 0%, #9d174d 55%, #500724 100%)',
    'linear-gradient(135deg, #0284c7 0%, #0369a1 55%, #0c4a6e 100%)',
  ];
  return fallbacks[index % fallbacks.length];
}

function GoogleConnectButton({ onClick, disabled, label = 'Sign in with Google' }) {
  return (
    <button
      type="button"
      className="gsi-material-button"
      onClick={onClick}
      disabled={disabled}
    >
      <div className="gsi-material-button-state" />
      <div className="gsi-material-button-content-wrapper">
        <div className="gsi-material-button-icon">
          <svg
            version="1.1"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 48 48"
            style={{ display: 'block' }}
            aria-hidden="true"
          >
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            <path fill="none" d="M0 0h48v48H0z" />
          </svg>
        </div>
        <span className="gsi-material-button-contents">{label}</span>
      </div>
    </button>
  );
}

function MovableBankCard({
  acc,
  index,
  hideBalances,
  isLowBalance,
  onOpen,
}) {
  const dragControls = useDragControls();

  return (
    <Reorder.Item
      value={acc}
      dragListener={false}
      dragControls={dragControls}
      className="bank-movable-item"
      whileDrag={{ scale: 1.04, zIndex: 20 }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
    >
      <motion.div
        layoutId={`bank-card-surface-${acc.id}`}
        className={`bank-visual-card ${isLowBalance ? 'is-low-bal' : ''}`}
        style={{ background: getCardGradient(acc, index) }}
        whileHover={{ y: -3 }}
        whileTap={{ scale: 0.985 }}
        onClick={() => onOpen(acc.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen(acc.id);
          }
        }}
        aria-label={`Open ${acc.bankName} ending in ${acc.last4} details`}
      >
        <div className="bank-vcard-top">
          <div className="bank-vcard-brand-wrap">
            <span className="bank-vcard-brand">{acc.bankName}</span>
            {acc.isPrimary && <span className="bank-vcard-primary">Primary</span>}
          </div>
          <div className="bank-vcard-top-right">
            <button
              type="button"
              className="bank-vcard-drag"
              aria-label={`Drag to move ${acc.bankName} card`}
              title="Drag to move card order"
              onPointerDown={(e) => {
                e.stopPropagation();
                dragControls.start(e);
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <GripHorizontal size={15} />
            </button>
            <Wifi size={16} className="bank-vcard-nfc" aria-hidden="true" />
          </div>
        </div>

        <div className="bank-vcard-mid">
          <span className="bank-vcard-bal-label">Current Balance</span>
          <div className="bank-vcard-bal-val">
            {hideBalances ? '₹ ••••••' : formatCurrency(acc.balance)}
          </div>
        </div>

        <div className="bank-vcard-bottom">
          <span className="bank-vcard-num">•••• •••• {acc.last4}</span>
          <span className="bank-vcard-type">{acc.accountType}</span>
        </div>
      </motion.div>
    </Reorder.Item>
  );
}

export default function BankAccountsPage({ onBackToDashboard, onToggleSidebar }) {
  const {
    bankAccounts,
    setBankAccounts,
    addBankAccount,
    updateBankAccount,
    deleteBankAccount,
    totalBankBalance,
    transactions,
    addTransaction,
    financialSummary,
    syncNowWithCloud,
    alertSettings,
    updateAlertSettings,
    balanceHealthStatus,
    alertQuotaStatus,
    openGmailAlertReview,
    currentUser,
    firebaseUser,
    gmailAccessToken,
    hasGmailToken,
    invalidateGmailToken,
    loginWithGoogle,
    openAddExpense,
    showToast,
  } = useFinance();

  // Minimal UI state
  const [hideBalance, setHideBalance] = useState(false);
  const [showAllCards, setShowAllCards] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Add / Edit account modal
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [accountForm, setAccountForm] = useState(EMPTY_ACCOUNT_FORM);
  const [formError, setFormError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  // CSV importer state
  const csvInputRef = useRef(null);
  const [csvAccountId, setCsvAccountId] = useState('');
  const [csvFileName, setCsvFileName] = useState('');
  const [csvRows, setCsvRows] = useState([]);
  const [selectedCsvIds, setSelectedCsvIds] = useState(() => new Set());
  const [adjustBalanceOnImport, setAdjustBalanceOnImport] = useState(true);
  const [csvModalOpen, setCsvModalOpen] = useState(false);

  // Gmail & Alert Hub modal
  const [hubOpen, setHubOpen] = useState(false);
  const [connectingGmail, setConnectingGmail] = useState(false);
  const [gmailProfileEmail, setGmailProfileEmail] = useState('');
  const [gmailError, setGmailError] = useState('');
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const [alertsFetchedOnce, setAlertsFetchedOnce] = useState(false);
  const [gmailAlerts, setGmailAlerts] = useState([]);
  const [importedAlertIds, setImportedAlertIds] = useState(() => new Set());

  // Compose & send email
  const defaultRecipient = firebaseUser?.email || currentUser?.email || '';
  const [sendTo, setSendTo] = useState(defaultRecipient);
  const [sendSubject, setSendSubject] = useState('FinTrack India: Account & Balance Summary');
  const [sendBody, setSendBody] = useState('');
  const [confirmSendOpen, setConfirmSendOpen] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);

  const primaryAccount = useMemo(
    () => bankAccounts.find((a) => a.isPrimary) || bankAccounts[0] || null,
    [bankAccounts]
  );

  const selectedCard = useMemo(
    () => bankAccounts.find((a) => a.id === selectedCardId) || null,
    [bankAccounts, selectedCardId]
  );

  const selectedCardIndex = useMemo(
    () => bankAccounts.findIndex((a) => a.id === selectedCardId),
    [bankAccounts, selectedCardId]
  );

  const selectedCardTransactions = useMemo(() => {
    if (!selectedCard) return [];
    return transactions.filter(
      (tx) =>
        tx.bankAccountId === selectedCard.id ||
        (tx.bankLabel && tx.bankLabel.includes(selectedCard.last4))
    );
  }, [selectedCard, transactions]);

  useEffect(() => {
    if (!csvAccountId && primaryAccount?.id) {
      setCsvAccountId(primaryAccount.id);
    }
  }, [csvAccountId, primaryAccount]);

  useEffect(() => {
    if (!sendTo && (gmailProfileEmail || firebaseUser?.email || currentUser?.email)) {
      setSendTo(gmailProfileEmail || firebaseUser?.email || currentUser?.email || '');
    }
  }, [sendTo, gmailProfileEmail, firebaseUser?.email, currentUser?.email]);

  useEffect(() => {
    if (!gmailAccessToken) {
      setGmailProfileEmail('');
      return;
    }
    let cancelled = false;
    fetchGmailProfile(gmailAccessToken)
      .then((profile) => {
        if (!cancelled && profile?.emailAddress) {
          setGmailProfileEmail(profile.emailAddress);
          setGmailError('');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof GmailAuthError) {
          invalidateGmailToken();
          setGmailError(err.message);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [gmailAccessToken, invalidateGmailToken]);

  const buildSummaryEmailBody = useCallback(() => {
    const accountLines = bankAccounts.length > 0
      ? bankAccounts
          .map(
            (acc) =>
              `- ${acc.bankName} (${acc.accountType}, ••${acc.last4}): ${formatCurrency(acc.balance)}${acc.upiId ? ` · UPI: ${acc.upiId}` : ''}`
          )
          .join('\n')
      : '- No Indian bank accounts linked yet.';

    return [
      `Namaste ${currentUser?.name || 'there'},`,
      '',
      'FinTrack India Account Snapshot:',
      `Total Bank Balance: ${formatCurrency(totalBankBalance)}`,
      `Financial Health Score: ${financialSummary.healthScore}/100`,
      '',
      'Linked Accounts:',
      accountLines,
      '',
      'Sent from FinTrack.',
    ].join('\n');
  }, [bankAccounts, currentUser?.name, financialSummary.healthScore, totalBankBalance]);

  useEffect(() => {
    if (!sendBody) {
      setSendBody(buildSummaryEmailBody());
    }
  }, [sendBody, buildSummaryEmailBody]);

  // Esc closes selected card full-page or modals
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (confirmSendOpen) setConfirmSendOpen(false);
      else if (accountModalOpen) setAccountModalOpen(false);
      else if (csvModalOpen) setCsvModalOpen(false);
      else if (hubOpen) setHubOpen(false);
      else if (selectedCardId) setSelectedCardId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmSendOpen, accountModalOpen, csvModalOpen, hubOpen, selectedCardId]);

  // Toolbar Actions: Refresh, Sync, Add, Import, Export
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (gmailAccessToken) {
        const items = await fetchBankAlertEmails(gmailAccessToken, 10);
        setGmailAlerts(items);
        setAlertsFetchedOnce(true);
        showToast?.(`Refreshed ${bankAccounts.length} cards & ${items.length} Gmail alerts.`, 'success');
      } else {
        showToast?.('Synced balances & health status refreshed.', 'success');
      }
    } catch (err) {
      if (err instanceof GmailAuthError) invalidateGmailToken();
      showToast?.('Balances refreshed locally.', 'info');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      if (firebaseUser?.uid) {
        await syncNowWithCloud?.();
      } else {
        setHubOpen(true);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleExportCsv = (onlyCard = null) => {
    const targetAccounts = onlyCard ? [onlyCard] : bankAccounts;
    const targetTxs = onlyCard
      ? selectedCardTransactions
      : transactions.filter((tx) => tx.bankAccountId || tx.bankLabel);

    if (targetAccounts.length === 0 && targetTxs.length === 0) {
      showToast?.('Link a bank account or log a transaction before exporting.', 'info');
      return;
    }

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Type', 'Bank / Merchant', 'Account / Category', 'Last4 / Date', 'IFSC / UPI', 'Amount (INR)'],
      ...targetAccounts.map((acc) => [
        'ACCOUNT',
        acc.bankName,
        acc.accountType,
        `••••${acc.last4}`,
        [acc.ifsc, acc.upiId].filter(Boolean).join(' · '),
        Number(acc.balance || 0).toFixed(2),
      ]),
      ...targetTxs.map((tx) => [
        'TRANSACTION',
        tx.merchant,
        tx.category,
        tx.date,
        tx.bankLabel || '',
        Number(tx.amount || 0).toFixed(2),
      ]),
    ];

    const csvContent = rows.map((r) => r.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = onlyCard
      ? `fintrack-${onlyCard.bankName.toLowerCase().replace(/\s+/g, '-')}-${onlyCard.last4}.csv`
      : `fintrack-indian-accounts-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast?.(
      onlyCard ? `Exported ${onlyCard.bankName} ••${onlyCard.last4} CSV.` : 'Exported accounts & transactions CSV.',
      'success'
    );
  };

  // Movable card ordering helpers
  const handleMoveCard = (id, direction) => {
    const idx = bankAccounts.findIndex((a) => a.id === id);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= bankAccounts.length) return;
    const next = [...bankAccounts];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    setBankAccounts(next);
  };

  // Bank Account Modal Handlers
  const openAddAccountModal = (presetBank = null) => {
    setEditingAccount(null);
    setFormError('');
    setAccountForm({
      bankName: presetBank ? presetBank.name : 'HDFC Bank',
      accountType: presetBank?.id === 'upi' ? 'UPI Wallet' : 'Savings',
      last4: '',
      balance: '',
      upiId: presetBank ? `user${presetBank.upiSuffix}` : '',
      ifsc: presetBank ? `${presetBank.ifscPrefix}0001234` : '',
      color: presetBank ? presetBank.color : '#6d28d9',
      isPrimary: bankAccounts.length === 0,
    });
    setAccountModalOpen(true);
  };

  const openEditAccountModal = (acc) => {
    setEditingAccount(acc);
    setFormError('');
    setAccountForm({
      bankName: acc.bankName || '',
      accountType: acc.accountType || 'Savings',
      last4: acc.last4 || '',
      balance: String(acc.balance ?? 0),
      upiId: acc.upiId || '',
      ifsc: acc.ifsc || '',
      color: acc.color || '#6d28d9',
      isPrimary: Boolean(acc.isPrimary),
    });
    setAccountModalOpen(true);
  };

  const handleBankPresetChange = (selectedName) => {
    const match = INDIAN_BANKS.find((b) => b.name === selectedName);
    setAccountForm((prev) => ({
      ...prev,
      bankName: selectedName,
      color: match ? match.color : prev.color,
      ifsc: match && (!prev.ifsc || INDIAN_BANKS.some((b) => prev.ifsc.startsWith(b.ifscPrefix)))
        ? `${match.ifscPrefix}0001234`
        : prev.ifsc,
      upiId: match && !prev.upiId ? `user${match.upiSuffix}` : prev.upiId,
    }));
  };

  const handleSaveAccount = (e) => {
    e.preventDefault();
    const cleanBank = String(accountForm.bankName || '').trim();
    const digits = String(accountForm.last4 || '').replace(/\D/g, '');
    const numericBalance = Number(accountForm.balance);

    if (!cleanBank) return setFormError('Please select or enter an Indian bank name.');
    if (digits.length !== 4) return setFormError('Enter the last 4 digits only (e.g. 4821).');
    if (!Number.isFinite(numericBalance)) return setFormError('Please enter a valid balance in ₹.');

    const payload = {
      bankName: cleanBank,
      accountType: accountForm.accountType,
      last4: digits,
      balance: numericBalance,
      upiId: accountForm.upiId.trim(),
      ifsc: accountForm.ifsc.trim().toUpperCase(),
      color: accountForm.color || '#6d28d9',
      isPrimary: Boolean(accountForm.isPrimary),
    };

    if (editingAccount) {
      updateBankAccount(editingAccount.id, payload);
      showToast?.(`${cleanBank} ••${digits} updated.`, 'success');
    } else {
      addBankAccount(payload);
      showToast?.(`${cleanBank} ••${digits} linked!`, 'success');
    }
    setAccountModalOpen(false);
  };

  // CSV Statement Upload
  const handleCsvFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      showToast?.('CSV file is larger than 4MB. Upload a shorter statement.', 'error');
      return;
    }
    const targetAcc = bankAccounts.find((a) => a.id === (selectedCardId || csvAccountId)) || primaryAccount || null;
    if (targetAcc?.id) setCsvAccountId(targetAcc.id);

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseIndianBankCsv(text, targetAcc);
      setCsvFileName(file.name);
      setCsvRows(parsed);
      setSelectedCsvIds(new Set(parsed.map((r) => r.id)));
      if (parsed.length === 0) {
        showToast?.('No valid rows found in CSV (needs Date, Narration, Debit/Credit).', 'info', 4500);
      } else {
        setCsvModalOpen(true);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const toggleCsvRow = (id) => {
    setSelectedCsvIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleImportCsvRows = () => {
    const chosen = csvRows.filter((r) => selectedCsvIds.has(r.id));
    if (chosen.length === 0) return;

    const targetAcc = bankAccounts.find((a) => a.id === csvAccountId) || null;
    let netDelta = 0;

    chosen.forEach((row) => {
      netDelta += Number(row.amount) || 0;
      addTransaction({
        id: row.id,
        merchant: row.merchant,
        amount: row.amount,
        category: row.category,
        date: row.date,
        note: row.note,
        bankAccountId: targetAcc?.id || row.bankAccountId || '',
        bankLabel: targetAcc ? `${targetAcc.bankName} ••${targetAcc.last4}` : row.bankLabel || '',
        skipBankSync: true,
      });
    });

    if (targetAcc && adjustBalanceOnImport && netDelta !== 0) {
      updateBankAccount(targetAcc.id, {
        balance: Math.round(((Number(targetAcc.balance) || 0) + netDelta) * 100) / 100,
      });
    }

    showToast?.(`Imported ${chosen.length} statement transaction${chosen.length === 1 ? '' : 's'}.`, 'success');
    setCsvRows([]);
    setCsvFileName('');
    setSelectedCsvIds(new Set());
    setCsvModalOpen(false);
  };

  // Gmail Auth & Inbox Handlers
  const handleConnectGmail = async () => {
    setConnectingGmail(true);
    setGmailError('');
    const res = await loginWithGoogle({ navigateAfter: false });
    setConnectingGmail(false);
    if (res?.success && res.accessToken) {
      showToast?.('Gmail connected for alert sync & sending.', 'success');
    } else if (res?.success && !res.accessToken) {
      setGmailError('Google signed in, but Gmail permission was not granted.');
    } else if (res?.error) {
      setGmailError(res.error);
    }
  };

  const handleFetchAlerts = async () => {
    if (!gmailAccessToken) return;
    setLoadingAlerts(true);
    setGmailError('');
    try {
      const items = await fetchBankAlertEmails(gmailAccessToken, 12);
      setGmailAlerts(items);
      setAlertsFetchedOnce(true);
    } catch (err) {
      if (err instanceof GmailAuthError) invalidateGmailToken();
      setGmailError(err instanceof Error ? err.message : 'Failed to read Gmail inbox.');
    } finally {
      setLoadingAlerts(false);
    }
  };

  const handleImportAlert = (alert) => {
    if (!alert || importedAlertIds.has(alert.emailId)) return;
    const matchedAccount = alert.last4
      ? bankAccounts.find((a) => a.last4 === alert.last4)
      : primaryAccount;

    const amountVal = alert.amount !== 0 ? alert.amount : -100;
    addTransaction({
      id: `gmail-${alert.emailId}`,
      merchant: alert.merchant,
      amount: amountVal,
      category: alert.category,
      date: alert.date,
      note: `Gmail Alert · ${alert.subject.slice(0, 120)}`,
      bankAccountId: matchedAccount?.id || '',
      bankLabel: matchedAccount
        ? `${matchedAccount.bankName} ••${matchedAccount.last4}`
        : alert.detectedBank,
    });

    setImportedAlertIds((prev) => new Set([...prev, alert.emailId]));
    showToast?.(`Logged "${alert.merchant}" (${formatCurrency(amountVal)}).`, 'success');
  };

  const handleOpenSendConfirm = (e) => {
    e.preventDefault();
    setGmailError('');
    const cleanTo = sendTo.trim();
    if (!cleanTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) {
      return setGmailError('Enter a valid recipient email address.');
    }
    if (!sendSubject.trim() || !sendBody.trim()) {
      return setGmailError('Subject and message body are required.');
    }
    setConfirmSendOpen(true);
  };

  const handleConfirmSendGmail = async () => {
    if (!gmailAccessToken) {
      setConfirmSendOpen(false);
      setGmailError('Please sign in with Google to authorize Gmail sending.');
      return;
    }
    setSendingEmail(true);
    setGmailError('');
    try {
      await sendGmailEmail(gmailAccessToken, {
        to: sendTo.trim(),
        subject: sendSubject.trim(),
        bodyText: sendBody.trim(),
      });
      setConfirmSendOpen(false);
      showToast?.(`Sent via Gmail to ${sendTo.trim()}`, 'success', 4000);
    } catch (err) {
      setConfirmSendOpen(false);
      if (err instanceof GmailAuthError) invalidateGmailToken();
      const msg = err instanceof Error ? err.message : 'Failed to send Gmail message.';
      setGmailError(msg);
      showToast?.(msg, 'error', 4000);
    } finally {
      setSendingEmail(false);
    }
  };

  const hiddenCsvInput = (
    <input
      ref={csvInputRef}
      type="file"
      accept=".csv,text/csv"
      onChange={handleCsvFileChange}
      style={{ display: 'none' }}
    />
  );

  return (
    <LayoutGroup>
      <div className="bank-page">
        {hiddenCsvInput}

        <AnimatePresence mode="wait">
          {selectedCard ? (
            /* =====================================================
               ANIMATED FULL-PAGE DETAILS OF PARTICULAR CARD
               ===================================================== */
            <motion.div
              key={`detail-${selectedCard.id}`}
              className="bank-card-fullpage"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 18 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Full-Page Top Bar */}
              <div className="bank-detail-topbar">
                <button
                  type="button"
                  className="bank-icon-btn"
                  onClick={() => setSelectedCardId(null)}
                  aria-label="Back to all cards"
                >
                  <ArrowLeft size={18} />
                </button>
                <div className="bank-detail-heading">
                  <h2>{selectedCard.bankName}</h2>
                  <span>{selectedCard.accountType} · •••• {selectedCard.last4}</span>
                </div>
                <div className="bank-detail-top-actions">
                  <button
                    type="button"
                    className="bank-icon-btn"
                    disabled={selectedCardIndex <= 0}
                    onClick={() => handleMoveCard(selectedCard.id, -1)}
                    title="Move card left"
                    aria-label="Move card left"
                  >
                    <ChevronLeft size={17} />
                  </button>
                  <button
                    type="button"
                    className="bank-icon-btn"
                    disabled={selectedCardIndex >= bankAccounts.length - 1}
                    onClick={() => handleMoveCard(selectedCard.id, 1)}
                    title="Move card right"
                    aria-label="Move card right"
                  >
                    <ChevronRight size={17} />
                  </button>
                  <button
                    type="button"
                    className="bank-icon-btn"
                    onClick={() => openEditAccountModal(selectedCard)}
                    title="Edit card details"
                    aria-label="Edit card details"
                  >
                    <Pencil size={16} />
                  </button>
                </div>
              </div>

              {/* Hero Card (shared layoutId opening animation) */}
              <motion.div
                layoutId={`bank-card-surface-${selectedCard.id}`}
                className="bank-detail-hero-card"
                style={{ background: getCardGradient(selectedCard, Math.max(0, selectedCardIndex)) }}
                transition={{ type: 'spring', stiffness: 310, damping: 29 }}
              >
                <div className="bank-vcard-top">
                  <div className="bank-vcard-brand-wrap">
                    <span className="bank-vcard-brand is-lg">{selectedCard.bankName}</span>
                    {selectedCard.isPrimary && <span className="bank-vcard-primary">Primary</span>}
                  </div>
                  <Wifi size={20} className="bank-vcard-nfc" aria-hidden="true" />
                </div>

                <div className="bank-vcard-mid">
                  <span className="bank-vcard-bal-label">Current Balance</span>
                  <div className="bank-detail-hero-bal">
                    <span>
                      {hideBalance ? '₹ ••••••' : formatCurrency(selectedCard.balance)}
                    </span>
                    <button
                      type="button"
                      className="bank-hero-eye"
                      onClick={() => setHideBalance((prev) => !prev)}
                      aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
                    >
                      {hideBalance ? <Eye size={17} /> : <EyeOff size={17} />}
                    </button>
                  </div>
                </div>

                <div className="bank-vcard-bottom">
                  <span className="bank-vcard-num is-lg">••••  ••••  ••••  {selectedCard.last4}</span>
                  <span className="bank-vcard-type">{selectedCard.accountType}</span>
                </div>
              </motion.div>

              {/* Single-div Lime Action Sequence for this Card */}
              <div className="bank-lime-actions" role="toolbar" aria-label="Card actions">
                <button
                  type="button"
                  className="bank-lime-btn"
                  onClick={() => openAddExpense?.('Food')}
                >
                  <Plus size={15} />
                  <span>Add Tx</span>
                </button>
                <button
                  type="button"
                  className="bank-lime-btn"
                  onClick={() => {
                    setCsvAccountId(selectedCard.id);
                    csvInputRef.current?.click();
                  }}
                >
                  <Upload size={15} />
                  <span>Import</span>
                </button>
                <button
                  type="button"
                  className="bank-lime-btn"
                  onClick={() => handleExportCsv(selectedCard)}
                >
                  <Download size={15} />
                  <span>Export</span>
                </button>
                {!selectedCard.isPrimary && (
                  <button
                    type="button"
                    className="bank-lime-btn"
                    onClick={() => {
                      updateBankAccount(selectedCard.id, { isPrimary: true });
                      showToast?.(`${selectedCard.bankName} set as primary.`, 'success');
                    }}
                  >
                    <Star size={15} />
                    <span>Primary</span>
                  </button>
                )}
                <button
                  type="button"
                  className="bank-lime-btn is-danger-soft"
                  onClick={() => setConfirmDeleteId(selectedCard.id)}
                >
                  <Trash2 size={15} />
                  <span>Remove</span>
                </button>
              </div>

              {confirmDeleteId === selectedCard.id && (
                <div className="bank-inline-confirm">
                  <span>Remove {selectedCard.bankName} ••{selectedCard.last4}?</span>
                  <div className="bank-inline-confirm-btns">
                    <button
                      type="button"
                      className="bank-btn-xs"
                      onClick={() => setConfirmDeleteId(null)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="bank-btn-xs is-danger"
                      onClick={() => {
                        deleteBankAccount(selectedCard.id);
                        setConfirmDeleteId(null);
                        setSelectedCardId(null);
                        showToast?.('Account removed.', 'info');
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}

              {/* Card Specs Grid */}
              <div className="bank-detail-specs">
                <div className="bank-spec-box">
                  <span>Bank</span>
                  <strong>{selectedCard.bankName}</strong>
                </div>
                <div className="bank-spec-box">
                  <span>Masked No.</span>
                  <strong>•••• {selectedCard.last4}</strong>
                </div>
                <div className="bank-spec-box">
                  <span>UPI ID</span>
                  <strong>{selectedCard.upiId || 'Not set'}</strong>
                </div>
                <div className="bank-spec-box">
                  <span>IFSC Code</span>
                  <strong>{selectedCard.ifsc || 'Not set'}</strong>
                </div>
              </div>

              {/* Low Balance Warning on this card if < threshold */}
              {Number(selectedCard.balance) < Number(alertSettings.lowBalanceThreshold || 100) && (() => {
                const cardKey = `bank:${selectedCard.id}`;
                const cap = alertQuotaStatus?.cap || 3;
                const usedForCard = Number(alertQuotaStatus?.counts?.[cardKey] || 0);
                const cardCapped = usedForCard >= cap;
                return (
                  <div className="bank-detail-low-alert">
                    <div className="bank-detail-low-copy">
                      <AlertTriangle size={16} />
                      <span>
                        Balance is below ₹{alertSettings.lowBalanceThreshold || 100}. Daily alerts: {usedForCard}/{cap}.
                      </span>
                    </div>
                    <button
                      type="button"
                      className="bank-lime-btn"
                      onClick={() => openGmailAlertReview(null, [cardKey])}
                    >
                      <Mail size={14} />
                      <span>{cardCapped ? `Limit (${usedForCard}/${cap})` : 'Send Alert'}</span>
                    </button>
                  </div>
                );
              })()}

              {/* Transactions for this Specific Card */}
              <section className="bank-section-card">
                <div className="bank-section-head">
                  <h3 className="bank-section-title">
                    <span>Synced Card Activity ({selectedCardTransactions.length})</span>
                  </h3>
                </div>

                {selectedCardTransactions.length === 0 ? (
                  <p className="bank-minimal-empty">
                    No transactions synced to this card yet. Add a transaction or import a CSV statement.
                  </p>
                ) : (
                  <div className="bank-tx-list">
                    {selectedCardTransactions.slice(0, 25).map((tx) => (
                      <div key={tx.id} className="bank-tx-row">
                        <div className="bank-tx-info">
                          <strong>{tx.merchant}</strong>
                          <span>{tx.category} · {tx.date}</span>
                        </div>
                        <span className={`bank-csv-amt ${tx.amount >= 0 ? 'is-credit' : 'is-debit'}`}>
                          {formatCurrency(tx.amount, true)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </motion.div>
          ) : (
            /* =====================================================
               MINIMAL MAIN VIEW: BALANCE + LIME BUTTONS + MOVABLE CARDS
               ===================================================== */
            <motion.div
              key="overview"
              className="bank-minimal-overview"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              {/* Minimal Top Bar */}
              <header className="bank-header">
                <div className="bank-header-left">
                  {onToggleSidebar && (
                    <button
                      type="button"
                      className="bank-icon-btn bank-mobile-menu-btn"
                      onClick={onToggleSidebar}
                      aria-label="Open menu"
                    >
                      <Landmark size={18} />
                    </button>
                  )}
                  {onBackToDashboard && (
                    <button
                      type="button"
                      className="bank-icon-btn"
                      onClick={onBackToDashboard}
                      aria-label="Back to dashboard"
                    >
                      <ArrowLeft size={18} />
                    </button>
                  )}
                  <h1 className="bank-title">Accounts</h1>
                </div>

                <button
                  type="button"
                  className={`bank-status-pill ${balanceHealthStatus?.hasAnyAlert ? 'is-alert' : 'is-healthy'}`}
                  onClick={() => setHubOpen(true)}
                >
                  {balanceHealthStatus?.hasAnyAlert ? (
                    <AlertTriangle size={13} />
                  ) : (
                    <Activity size={13} />
                  )}
                  <span>
                    {balanceHealthStatus?.isLowBalance
                      ? `Low < ₹${alertSettings.lowBalanceThreshold}`
                      : `Health ${financialSummary.healthScore}/100`}
                  </span>
                </button>
              </header>

              {/* Hero Balance Block (matching reference Screenshot 2) */}
              <section className="bank-hero-balance" aria-label="Total card balance">
                <div className="bank-hero-label">
                  <span>Card balance</span>
                  <CreditCard size={15} className="bank-hero-card-ico" />
                </div>

                <div className="bank-hero-value-row">
                  <strong className="bank-hero-amount">
                    {hideBalance ? (
                      '₹ ••••••'
                    ) : (
                      <>
                        ₹<NumberFlow value={Math.round(totalBankBalance)} />
                      </>
                    )}
                  </strong>
                  <button
                    type="button"
                    className="bank-eye-toggle"
                    onClick={() => setHideBalance((prev) => !prev)}
                    aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
                  >
                    {hideBalance ? <Eye size={17} /> : <EyeOff size={17} />}
                  </button>
                </div>
              </section>

              {/* Single-Div Action Sequence with Green-Lime Background & Proper Margins */}
              <div className="bank-lime-actions" role="toolbar" aria-label="Account actions">
                <button
                  type="button"
                  className="bank-lime-btn"
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                >
                  <RefreshCw size={15} className={isRefreshing ? 'is-spinning' : ''} />
                  <span>Refresh</span>
                </button>

                <button
                  type="button"
                  className="bank-lime-btn"
                  onClick={handleSync}
                  disabled={isSyncing}
                >
                  <Mail size={15} />
                  <span>{isSyncing ? 'Syncing' : 'Sync'}</span>
                </button>

                <button
                  type="button"
                  className="bank-lime-btn"
                  onClick={() => openAddAccountModal(null)}
                >
                  <Plus size={15} strokeWidth={2.5} />
                  <span>Add</span>
                </button>

                <button
                  type="button"
                  className="bank-lime-btn"
                  onClick={() => csvInputRef.current?.click()}
                >
                  <Upload size={15} />
                  <span>Import</span>
                </button>

                <button
                  type="button"
                  className="bank-lime-btn"
                  onClick={() => handleExportCsv(null)}
                >
                  <Download size={15} />
                  <span>Export</span>
                </button>
              </div>

              {/* Movable Cards Carousel / Grid Section */}
              <section className="bank-cards-section" aria-label="Linked bank cards">
                <div className="bank-cards-head">
                  <h2>Cards ({bankAccounts.length})</h2>
                  {bankAccounts.length > 0 && (
                    <button
                      type="button"
                      className="bank-see-all-btn"
                      onClick={() => setShowAllCards((prev) => !prev)}
                    >
                      <span>{showAllCards ? 'Carousel' : 'See all'}</span>
                      <ChevronRight size={15} />
                    </button>
                  )}
                </div>

                {bankAccounts.length === 0 ? (
                  <div className="bank-empty-box">
                    <Landmark size={26} className="bank-empty-icon" />
                    <h3>Link your first Indian bank card</h3>
                    <div className="bank-quick-chips">
                      {INDIAN_BANKS.slice(0, 4).map((bank) => (
                        <button
                          key={bank.id}
                          type="button"
                          className="bank-quick-chip"
                          onClick={() => openAddAccountModal(bank)}
                        >
                          <span className="bank-chip-dot" style={{ backgroundColor: bank.color }} />
                          <span>+ {bank.short}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : showAllCards ? (
                  <div className="bank-cards-expanded-grid">
                    {bankAccounts.map((acc, idx) => (
                      <motion.div
                        key={acc.id}
                        layoutId={`bank-card-surface-${acc.id}`}
                        className={`bank-visual-card is-grid ${
                          Number(acc.balance) < Number(alertSettings.lowBalanceThreshold || 100) ? 'is-low-bal' : ''
                        }`}
                        style={{ background: getCardGradient(acc, idx) }}
                        whileHover={{ y: -3 }}
                        whileTap={{ scale: 0.985 }}
                        onClick={() => setSelectedCardId(acc.id)}
                      >
                        <div className="bank-vcard-top">
                          <div className="bank-vcard-brand-wrap">
                            <span className="bank-vcard-brand">{acc.bankName}</span>
                            {acc.isPrimary && <span className="bank-vcard-primary">Primary</span>}
                          </div>
                          <Wifi size={16} className="bank-vcard-nfc" aria-hidden="true" />
                        </div>
                        <div className="bank-vcard-mid">
                          <span className="bank-vcard-bal-label">Current Balance</span>
                          <div className="bank-vcard-bal-val">
                            {hideBalance ? '₹ ••••••' : formatCurrency(acc.balance)}
                          </div>
                        </div>
                        <div className="bank-vcard-bottom">
                          <span className="bank-vcard-num">•••• •••• {acc.last4}</span>
                          <span className="bank-vcard-type">{acc.accountType}</span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <Reorder.Group
                    axis="x"
                    values={bankAccounts}
                    onReorder={setBankAccounts}
                    className="bank-cards-carousel"
                    as="div"
                  >
                    {bankAccounts.map((acc, idx) => (
                      <MovableBankCard
                        key={acc.id}
                        acc={acc}
                        index={idx}
                        hideBalances={hideBalance}
                        isLowBalance={
                          Number(acc.balance) < Number(alertSettings.lowBalanceThreshold || 100)
                        }
                        onOpen={(id) => setSelectedCardId(id)}
                      />
                    ))}
                  </Reorder.Group>
                )}
              </section>

              {/* Minimal Gmail & Alert Monitor Bar */}
              <section className="bank-minimal-hub-bar">
                <div className="bank-hub-bar-copy">
                  <BellRing size={16} />
                  <div>
                    <strong>
                      {hasGmailToken
                        ? `Gmail Ready (${gmailProfileEmail || firebaseUser?.email || 'Connected'})`
                        : 'Gmail Alerts & Balance Monitor'}
                    </strong>
                    <span>
                      {balanceHealthStatus?.hasAnyAlert
                        ? balanceHealthStatus.reasons[0]
                        : `Auto-alerts below ₹${alertSettings.lowBalanceThreshold} & Health < ${alertSettings.lowHealthScoreThreshold}`}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="bank-secondary-btn"
                  onClick={() => setHubOpen(true)}
                >
                  <span>{hasGmailToken ? 'Inbox & Rules' : 'Configure'}</span>
                </button>
              </section>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Add / Edit Indian Bank Account Modal */}
        <AnimatePresence>
          {accountModalOpen && (
            <motion.div
              className="bank-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAccountModalOpen(false)}
            >
              <motion.div
                className="bank-modal"
                role="dialog"
                aria-modal="true"
                aria-label={editingAccount ? 'Edit Bank Account' : 'Link Indian Bank Account'}
                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 18, scale: 0.98 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="bank-modal-head">
                  <h3>{editingAccount ? 'Edit Bank Card' : 'Add Indian Bank Card'}</h3>
                  <button
                    type="button"
                    className="bank-mini-btn"
                    onClick={() => setAccountModalOpen(false)}
                    aria-label="Close modal"
                  >
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleSaveAccount} className="bank-modal-form" noValidate>
                  {formError && <div className="gmail-alert-banner is-error">{formError}</div>}

                  <label className="bank-field">
                    <span>Indian Bank</span>
                    <select
                      value={INDIAN_BANKS.some((b) => b.name === accountForm.bankName) ? accountForm.bankName : '__custom__'}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setAccountForm((prev) => ({ ...prev, bankName: '' }));
                        } else {
                          handleBankPresetChange(e.target.value);
                        }
                      }}
                    >
                      {INDIAN_BANKS.map((bank) => (
                        <option key={bank.id} value={bank.name}>
                          {bank.name}
                        </option>
                      ))}
                      <option value="__custom__">Other Indian Bank…</option>
                    </select>
                  </label>

                  {!INDIAN_BANKS.some((b) => b.name === accountForm.bankName) && (
                    <label className="bank-field">
                      <span>Bank Name</span>
                      <input
                        type="text"
                        value={accountForm.bankName}
                        onChange={(e) => setAccountForm((prev) => ({ ...prev, bankName: e.target.value }))}
                        placeholder="e.g. IndusInd Bank"
                        maxLength={80}
                        required
                      />
                    </label>
                  )}

                  <div className="bank-field-row">
                    <label className="bank-field">
                      <span>Account Type</span>
                      <select
                        value={accountForm.accountType}
                        onChange={(e) => setAccountForm((prev) => ({ ...prev, accountType: e.target.value }))}
                      >
                        {BANK_ACCOUNT_TYPES.map((type) => (
                          <option key={type} value={type}>{type}</option>
                        ))}
                      </select>
                    </label>

                    <label className="bank-field">
                      <span>Last 4 Digits</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={accountForm.last4}
                        onChange={(e) =>
                          setAccountForm((prev) => ({
                            ...prev,
                            last4: e.target.value.replace(/\D/g, '').slice(0, 4),
                          }))
                        }
                        placeholder="4821"
                        required
                      />
                    </label>
                  </div>

                  <label className="bank-field">
                    <span>Current Balance (₹)</span>
                    <input
                      type="number"
                      step="1"
                      value={accountForm.balance}
                      onChange={(e) => setAccountForm((prev) => ({ ...prev, balance: e.target.value }))}
                      placeholder="e.g. 24500"
                      required
                    />
                  </label>

                  <div className="bank-field-row">
                    <label className="bank-field">
                      <span>UPI ID</span>
                      <input
                        type="text"
                        value={accountForm.upiId}
                        onChange={(e) => setAccountForm((prev) => ({ ...prev, upiId: e.target.value }))}
                        placeholder="name@okhdfcbank"
                        maxLength={80}
                      />
                    </label>

                    <label className="bank-field">
                      <span>IFSC Code</span>
                      <input
                        type="text"
                        value={accountForm.ifsc}
                        onChange={(e) =>
                          setAccountForm((prev) => ({ ...prev, ifsc: e.target.value.toUpperCase().slice(0, 11) }))
                        }
                        placeholder="HDFC0001234"
                        maxLength={16}
                      />
                    </label>
                  </div>

                  <label className="bank-checkbox-label">
                    <input
                      type="checkbox"
                      checked={accountForm.isPrimary}
                      onChange={(e) => setAccountForm((prev) => ({ ...prev, isPrimary: e.target.checked }))}
                    />
                    <span>Set as primary account</span>
                  </label>

                  <div className="bank-modal-actions">
                    <button
                      type="button"
                      className="bank-secondary-btn"
                      onClick={() => setAccountModalOpen(false)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="bank-lime-btn">
                      <Check size={15} />
                      <span>{editingAccount ? 'Save Card' : 'Add Card'}</span>
                    </button>
                  </div>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* CSV Import Preview Modal */}
        <AnimatePresence>
          {csvModalOpen && csvRows.length > 0 && (
            <motion.div
              className="bank-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCsvModalOpen(false)}
            >
              <motion.div
                className="bank-modal is-wide"
                role="dialog"
                aria-modal="true"
                aria-label="Import Bank Statement CSV"
                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 18, scale: 0.98 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="bank-modal-head">
                  <h3>Import {csvFileName}</h3>
                  <button
                    type="button"
                    className="bank-mini-btn"
                    onClick={() => setCsvModalOpen(false)}
                    aria-label="Close CSV importer"
                  >
                    <X size={16} />
                  </button>
                </div>

                {bankAccounts.length > 0 && (
                  <label className="bank-field">
                    <span>Assign to Card</span>
                    <select
                      value={csvAccountId}
                      onChange={(e) => setCsvAccountId(e.target.value)}
                    >
                      <option value="">No specific card</option>
                      {bankAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.bankName} ••{acc.last4}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="bank-checkbox-label">
                  <input
                    type="checkbox"
                    checked={adjustBalanceOnImport}
                    onChange={(e) => setAdjustBalanceOnImport(e.target.checked)}
                  />
                  <span>Update linked card balance automatically</span>
                </label>

                <div className="bank-csv-list">
                  {csvRows.slice(0, 25).map((row) => (
                    <label key={row.id} className="bank-csv-row">
                      <input
                        type="checkbox"
                        checked={selectedCsvIds.has(row.id)}
                        onChange={() => toggleCsvRow(row.id)}
                      />
                      <span className="bank-csv-date">{row.date}</span>
                      <span className="bank-csv-merchant">{row.merchant}</span>
                      <span className={`bank-csv-amt ${row.amount >= 0 ? 'is-credit' : 'is-debit'}`}>
                        {formatCurrency(row.amount, true)}
                      </span>
                    </label>
                  ))}
                </div>

                <div className="bank-modal-actions">
                  <button
                    type="button"
                    className="bank-secondary-btn"
                    onClick={() => setCsvModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="bank-lime-btn"
                    disabled={selectedCsvIds.size === 0}
                    onClick={handleImportCsvRows}
                  >
                    <Check size={15} />
                    <span>Import {selectedCsvIds.size} Rows</span>
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Gmail Sync & Balance/Health Alert Rules Modal */}
        <AnimatePresence>
          {hubOpen && (
            <motion.div
              className="bank-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setHubOpen(false)}
            >
              <motion.div
                className="bank-modal is-wide"
                role="dialog"
                aria-modal="true"
                aria-label="Gmail Sync and Balance Alert Rules"
                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 18, scale: 0.98 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="bank-modal-head">
                  <h3>Gmail &amp; Alert Monitor</h3>
                  <button
                    type="button"
                    className="bank-mini-btn"
                    onClick={() => setHubOpen(false)}
                    aria-label="Close modal"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Alert Rules */}
                <div className="bank-alert-rules-grid is-compact">
                  <label className="bank-rule-item">
                    <div className="bank-rule-copy">
                      <strong>Auto-sync card balance on expenses</strong>
                    </div>
                    <input
                      type="checkbox"
                      className="bank-rule-toggle"
                      checked={Boolean(alertSettings.syncPrimaryBankWithTx)}
                      onChange={(e) => updateAlertSettings({ syncPrimaryBankWithTx: e.target.checked })}
                    />
                  </label>

                  <div className="bank-rule-item">
                    <label className="bank-rule-copy bank-rule-check-label">
                      <input
                        type="checkbox"
                        checked={Boolean(alertSettings.lowBalanceEnabled)}
                        onChange={(e) => updateAlertSettings({ lowBalanceEnabled: e.target.checked })}
                      />
                      <strong>Low balance alert (₹)</strong>
                    </label>
                    <div className="bank-threshold-input-wrap">
                      <span>₹</span>
                      <input
                        type="number"
                        min="0"
                        step="10"
                        value={alertSettings.lowBalanceThreshold}
                        onChange={(e) => updateAlertSettings({ lowBalanceThreshold: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="bank-rule-item">
                    <label className="bank-rule-copy bank-rule-check-label">
                      <input
                        type="checkbox"
                        checked={Boolean(alertSettings.lowHealthScoreEnabled)}
                        onChange={(e) => updateAlertSettings({ lowHealthScoreEnabled: e.target.checked })}
                      />
                      <strong>Low health score alert</strong>
                    </label>
                    <div className="bank-threshold-input-wrap">
                      <input
                        type="number"
                        min="10"
                        max="95"
                        step="5"
                        value={alertSettings.lowHealthScoreThreshold}
                        onChange={(e) => updateAlertSettings({ lowHealthScoreThreshold: e.target.value })}
                      />
                      <span>/100</span>
                    </div>
                  </div>
                </div>

                <div className="bank-alert-rules-footer">
                  <span className="bank-section-desc">
                    {balanceHealthStatus?.hasAnyAlert
                      ? `${balanceHealthStatus.reasons.length} alert(s) active · Today: ${alertQuotaStatus?.usedToday ?? 0}/${alertQuotaStatus?.cap ?? 3} per account`
                      : `Balances & health look good · Limit: ${alertQuotaStatus?.usedToday ?? 0}/${alertQuotaStatus?.cap ?? 3} today`}
                  </span>
                  <button
                    type="button"
                    className="bank-lime-btn"
                    onClick={() => {
                      setHubOpen(false);
                      openGmailAlertReview();
                    }}
                  >
                    <Send size={14} />
                    <span>Review &amp; Send Alert</span>
                  </button>
                </div>

                {gmailError && (
                  <div className="gmail-alert-banner is-error" role="alert">
                    <span>{gmailError}</span>
                  </div>
                )}

                {!hasGmailToken ? (
                  <div className="gmail-connect-box">
                    <div className="gmail-connect-copy">
                      <h3>Connect Google for Gmail Sync</h3>
                      <p>Read bank alert emails and send balance/health alerts when you confirm.</p>
                    </div>
                    <div className="gmail-connect-btn-wrap">
                      <GoogleConnectButton
                        onClick={handleConnectGmail}
                        disabled={connectingGmail}
                        label={connectingGmail ? 'Connecting…' : 'Sign in with Google'}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="gmail-hub-tabs">
                    <div className="gmail-panel">
                      <div className="gmail-panel-head">
                        <div className="gmail-panel-title">
                          <Inbox size={16} />
                          <h3>Bank Alert Emails</h3>
                        </div>
                        <button
                          type="button"
                          className="bank-secondary-btn"
                          onClick={handleFetchAlerts}
                          disabled={loadingAlerts}
                        >
                          <RefreshCw size={14} className={loadingAlerts ? 'is-spinning' : ''} />
                          <span>{loadingAlerts ? 'Scanning…' : 'Fetch Alerts'}</span>
                        </button>
                      </div>

                      {!alertsFetchedOnce ? (
                        <p className="bank-minimal-empty">Tap Fetch Alerts to scan your Gmail inbox.</p>
                      ) : gmailAlerts.length === 0 ? (
                        <p className="bank-minimal-empty">No bank alert emails found.</p>
                      ) : (
                        <div className="gmail-alerts-list">
                          {gmailAlerts.map((alert) => {
                            const done = importedAlertIds.has(alert.emailId);
                            return (
                              <div key={alert.emailId} className="gmail-alert-item">
                                <div className="gmail-alert-meta">
                                  <strong>{alert.detectedBank}{alert.last4 ? ` ••${alert.last4}` : ''}</strong>
                                  <span>{alert.date}</span>
                                </div>
                                <div className="gmail-alert-subject">{alert.subject}</div>
                                <div className="gmail-alert-footer">
                                  <span className={`gmail-alert-amount ${alert.amount > 0 ? 'is-credit' : 'is-debit'}`}>
                                    {alert.amount !== 0 ? formatCurrency(alert.amount, true) : 'N/A'}
                                  </span>
                                  <button
                                    type="button"
                                    className={`bank-btn-xs ${done ? 'is-done' : 'is-primary'}`}
                                    disabled={done}
                                    onClick={() => handleImportAlert(alert)}
                                  >
                                    {done ? <CheckCircle2 size={13} /> : <Plus size={13} />}
                                    <span>{done ? 'Logged' : 'Log'}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <form className="gmail-panel" onSubmit={handleOpenSendConfirm}>
                      <div className="gmail-panel-head">
                        <div className="gmail-panel-title">
                          <Send size={16} />
                          <h3>Send Gmail Summary</h3>
                        </div>
                        <span className="bank-primary-badge is-connected">
                          <ShieldCheck size={12} />
                          <span>{gmailProfileEmail || 'Authorized'}</span>
                        </span>
                      </div>

                      <label className="bank-field">
                        <span>To</span>
                        <input
                          type="email"
                          value={sendTo}
                          onChange={(e) => setSendTo(e.target.value)}
                          required
                        />
                      </label>

                      <label className="bank-field">
                        <span>Subject</span>
                        <input
                          type="text"
                          value={sendSubject}
                          onChange={(e) => setSendSubject(e.target.value)}
                          maxLength={140}
                          required
                        />
                      </label>

                      <label className="bank-field">
                        <span>Message</span>
                        <textarea
                          rows={4}
                          value={sendBody}
                          onChange={(e) => setSendBody(e.target.value)}
                          required
                        />
                      </label>

                      <button type="submit" className="bank-lime-btn bank-full-btn">
                        <Send size={14} />
                        <span>Review &amp; Send</span>
                      </button>
                    </form>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mandatory User Confirmation Before Sending Gmail */}
        <AnimatePresence>
          {confirmSendOpen && (
            <motion.div
              className="bank-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !sendingEmail && setConfirmSendOpen(false)}
            >
              <motion.div
                className="bank-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Confirm sending Gmail message"
                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 18, scale: 0.98 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="bank-modal-head">
                  <h3>Confirm Gmail Send</h3>
                  <button
                    type="button"
                    className="bank-mini-btn"
                    disabled={sendingEmail}
                    onClick={() => setConfirmSendOpen(false)}
                    aria-label="Cancel sending"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="gmail-confirm-preview">
                  <div className="gmail-confirm-field">
                    <span>To:</span>
                    <strong>{sendTo.trim()}</strong>
                  </div>
                  <div className="gmail-confirm-field">
                    <span>Subject:</span>
                    <strong>{sendSubject.trim()}</strong>
                  </div>
                  <pre className="gmail-confirm-body">{sendBody.trim()}</pre>
                </div>

                <div className="bank-modal-actions">
                  <button
                    type="button"
                    className="bank-secondary-btn"
                    disabled={sendingEmail}
                    onClick={() => setConfirmSendOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="bank-lime-btn"
                    disabled={sendingEmail}
                    onClick={handleConfirmSendGmail}
                  >
                    <Send size={14} />
                    <span>{sendingEmail ? 'Sending…' : 'Confirm & Send'}</span>
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}
