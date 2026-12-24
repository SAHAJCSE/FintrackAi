import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { calculateFinancialSummary, getCategoryTotals, formatCurrency } from '../utils/finance';
import { useFirebase, formatFriendlyCloudError } from './FirebaseProvider';
import {
  commitJarTransactionBatch,
  deleteCloudBankAccount,
  deleteCloudJar,
  deleteCloudSubscription,
  deleteCloudTransaction,
  upsertCloudBankAccount,
  upsertCloudJar,
  upsertCloudProfile,
  upsertCloudSettings,
  upsertCloudSplitGroup,
  upsertCloudSubscription,
  upsertCloudTransaction,
} from '../lib/firestoreSync';

// LocalStorage Keys
export const STORAGE_KEY_TRANSACTIONS = 'fintrack_transactions';
export const STORAGE_KEY_THEME = 'fintrack_theme_v2';
export const STORAGE_KEY_BUDGETS = 'fintrack_budgets';
export const STORAGE_KEY_USERS = 'fintrack_users';
export const STORAGE_KEY_CURRENT_USER = 'fintrack_current_user';
export const STORAGE_KEY_JARS = 'fintrack-pro-jars';
export const STORAGE_KEY_SPLIT = 'fintrack-pro-split';
export const STORAGE_KEY_SUBSCRIPTIONS = 'fintrack_subscriptions_v2';
export const STORAGE_KEY_BANK_ACCOUNTS = 'fintrack_bank_accounts_v1';
export const STORAGE_KEY_ALERT_SETTINGS = 'fintrack_alert_settings_v1';
export const STORAGE_KEY_DAILY_ALERT_QUOTA = 'fintrack_daily_alert_quota_v1';
export const STORAGE_KEY_DISMISSED_ALERTS = 'fintrack_dismissed_alerts_v1';
export const STORAGE_KEY_ONBOARDING = 'fintrack_onboarding_v1';
const STORAGE_KEY_PIN_ENABLED = 'fintrack_pin_lock_enabled';
const STORAGE_KEY_PIN_CODE = 'fintrack_pin_lock_code';
const STORAGE_KEY_CLEAN_START = 'fintrack_clean_start_v1';
export const MAX_GMAIL_ALERTS_PER_DAY = 3;

const DEFAULT_ALERT_SETTINGS = {
  lowBalanceEnabled: true,
  lowBalanceThreshold: 100,
  lowHealthScoreEnabled: true,
  lowHealthScoreThreshold: 50,
  syncPrimaryBankWithTx: true,
};

function getTodayQuotaDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getInitialDailyAlertQuota() {
  const today = getTodayQuotaDateKey();
  try {
    const saved = localStorage.getItem(STORAGE_KEY_DAILY_ALERT_QUOTA);
    if (!saved) return { date: today, counts: {} };
    const parsed = JSON.parse(saved);
    if (parsed && parsed.date === today && parsed.counts && typeof parsed.counts === 'object') {
      return { date: today, counts: parsed.counts };
    }
  } catch {
    // ignore
  }
  return { date: today, counts: {} };
}

function getInitialDismissedAlerts() {
  const today = getTodayQuotaDateKey();
  try {
    const saved = localStorage.getItem(STORAGE_KEY_DISMISSED_ALERTS);
    if (!saved) return { date: today, signatures: [] };
    const parsed = JSON.parse(saved);
    if (parsed && parsed.date === today && Array.isArray(parsed.signatures)) {
      return { date: today, signatures: parsed.signatures };
    }
  } catch {
    // ignore
  }
  return { date: today, signatures: [] };
}

export const starterJars = [
  { id: 'jar-emergency', name: 'Emergency fund', emoji: '🛡️', target: 50000, saved: 12500, color: '#34d399' },
  { id: 'jar-travel', name: 'Dream trip', emoji: '✈️', target: 30000, saved: 8400, color: '#60a5fa' },
  { id: 'jar-gadget', name: 'New gadget', emoji: '💻', target: 60000, saved: 18000, color: '#fbbf24' },
];

export const seedSplitGroups = [
  { id: 'group-flat', name: 'Flatmates', emoji: '🏠', members: ['You', 'Priya', 'Arjun'], expenses: [
    { id: 'e1', title: 'Groceries', amount: 1800, paidBy: 'You', splitAmong: ['You', 'Priya', 'Arjun'], date: '2026-10-20' },
    { id: 'e2', title: 'Wi-Fi bill', amount: 1200, paidBy: 'Priya', splitAmong: ['You', 'Priya', 'Arjun'], date: '2026-10-21' },
  ]},
  { id: 'group-trip', name: 'Weekend trip', emoji: '🏖️', members: ['You', 'Kabir', 'Neha'], expenses: [] },
];

function readCleanListFromStorage(storageKey, legacySeedList) {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === null) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    // One-time cleanup if localStorage only holds untouched legacy demo data
    if (!localStorage.getItem(STORAGE_KEY_CLEAN_START) && legacySeedList) {
      const legacyJson = JSON.stringify(legacySeedList);
      if (saved === legacyJson) {
        localStorage.setItem(storageKey, '[]');
        return [];
      }
    }
    return parsed;
  } catch {
    return [];
  }
}

function getInitialJars() {
  return readCleanListFromStorage(STORAGE_KEY_JARS, starterJars);
}

function getInitialSplitGroups() {
  return readCleanListFromStorage(STORAGE_KEY_SPLIT, seedSplitGroups);
}

function getInitialBankAccounts() {
  return readCleanListFromStorage(STORAGE_KEY_BANK_ACCOUNTS, null);
}

function getInitialAlertSettings() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_ALERT_SETTINGS);
    if (!saved) return DEFAULT_ALERT_SETTINGS;
    const parsed = JSON.parse(saved);
    return parsed && typeof parsed === 'object'
      ? {
          ...DEFAULT_ALERT_SETTINGS,
          ...parsed,
          lowBalanceThreshold: Math.max(0, Number(parsed.lowBalanceThreshold ?? 100) || 100),
          lowHealthScoreThreshold: Math.min(95, Math.max(10, Number(parsed.lowHealthScoreThreshold ?? 50) || 50)),
        }
      : DEFAULT_ALERT_SETTINGS;
  } catch {
    return DEFAULT_ALERT_SETTINGS;
  }
}

// Default registered users list (starts empty — users register real local accounts)
export const defaultUsers = [];

// AI insights fallback
export const initialInsights = [
  'You spent 72% of your monthly budget. Nice pace — keep dining under ₹2,000.',
  'Dining out is 38% above your 3-month average this week.',
  'Moving ₹5,000 on payday keeps your savings goal on track.',
];

// Starter Subscriptions with rich metadata
export const starterSubscriptions = [
  {
    id: 'sub-hotstar',
    name: 'Hotstar Super',
    category: 'Entertainment',
    amount: 299,
    cycle: 'monthly',
    renewalDate: '2026-10-28',
    note: 'Entertainment · renews 28 Oct',
    status: 'unused',
    lastUsed: '40 days ago',
    plan: 'Super (with Ads)',
    paymentMethod: 'Debit Card (SBI)',
    color: '#0c2045',
  },
  {
    id: 'sub-cultfit',
    name: 'Cult.fit Gym',
    category: 'Fitness',
    amount: 1499,
    cycle: 'monthly',
    renewalDate: '2026-11-02',
    note: 'Fitness · renews 02 Nov',
    status: 'active',
    lastUsed: 'Yesterday',
    plan: 'Cult Elite Pass',
    paymentMethod: 'Credit Card (ICICI)',
    color: '#ff3278',
  },
  {
    id: 'sub-spotify',
    name: 'Spotify Premium',
    category: 'Entertainment',
    amount: 119,
    cycle: 'monthly',
    renewalDate: '2026-11-05',
    note: 'Individual · ad-free audio',
    status: 'active',
    lastUsed: '3 hours ago',
    plan: 'Individual Premium',
    paymentMethod: 'Paytm UPI',
    color: '#1db954',
  },
  {
    id: 'sub-googleone',
    name: 'Google One 100GB',
    category: 'Utilities',
    amount: 130,
    cycle: 'monthly',
    renewalDate: '2026-11-12',
    note: 'Cloud storage & photo backup',
    status: 'active',
    lastUsed: 'Continuous',
    plan: 'Basic 100GB',
    paymentMethod: 'Google Play Balance',
    color: '#4285f4',
  },
  {
    id: 'sub-jiocinema',
    name: 'JioCinema Premium',
    category: 'Entertainment',
    amount: 149,
    cycle: 'monthly',
    renewalDate: '2026-11-14',
    note: 'Entertainment · renews 14 Nov',
    status: 'active',
    lastUsed: '2 days ago',
    plan: 'Standard HD',
    paymentMethod: 'UPI AutoPay (HDFC)',
    color: '#0066f5',
  },
  {
    id: 'sub-netflix',
    name: 'Netflix',
    category: 'Entertainment',
    amount: 649,
    cycle: 'monthly',
    renewalDate: '2026-11-18',
    note: 'Premium 4K HDR · 4 screens',
    status: 'active',
    lastUsed: 'Today',
    plan: 'Premium Ultra HD',
    paymentMethod: 'Credit Card (HDFC)',
    color: '#e50914',
  },
  {
    id: 'sub-chatgpt',
    name: 'ChatGPT Plus',
    category: 'Productivity',
    amount: 1999,
    cycle: 'monthly',
    renewalDate: '2026-11-22',
    note: 'OpenAI GPT-4o & Advanced Voice',
    status: 'active',
    lastUsed: 'Today',
    plan: 'Plus Membership',
    paymentMethod: 'Credit Card (Axis)',
    color: '#10a37f',
  },
  {
    id: 'sub-prime',
    name: 'Amazon Prime',
    category: 'Shopping',
    amount: 1499,
    cycle: 'yearly',
    renewalDate: '2026-12-15',
    note: 'Free 1-day delivery & Prime Video',
    status: 'active',
    lastUsed: '2 days ago',
    plan: 'Annual Prime',
    paymentMethod: 'Amazon Pay ICICI Card',
    color: '#ff9900',
  },
];

// Subscriptions backwards compatible export
export const initialSubscriptions = starterSubscriptions.map((s) => ({
  name: s.name,
  note: s.note,
  value: `₹${Number(s.amount).toLocaleString('en-IN')}`,
}));

function getInitialSubscriptions() {
  return readCleanListFromStorage(STORAGE_KEY_SUBSCRIPTIONS, starterSubscriptions);
}

// Default Category Budgets (monthly target limits in INR)
export const initialCategoryBudgets = {
  Food: 8000,
  Rent: 15000,
  Transport: 4000,
  Shopping: 5000,
  Entertainment: 3000,
  Bills: 18000,
  Health: 3500,
  Groceries: 5000,
  Personal: 3000,
  Emergency: 5000,
  Utilities: 3000,
  Others: 3000,
};

// Initial Transactions Dataset
export const initialTransactions = [
  { id: 1, merchant: 'Swiggy', amount: -850, category: 'Food', date: '2026-09-10' },
  { id: 2, merchant: 'Salary', amount: 45000, category: 'Income', date: '2026-09-01' },
  { id: 3, merchant: 'Flipkart', amount: -1299, category: 'Shopping', date: '2026-08-28' },
  { id: 4, merchant: 'Hotstar', amount: -499, category: 'Entertainment', date: '2026-08-25' },
  { id: 5, merchant: 'Ola Cabs', amount: -350, category: 'Transport', date: '2026-08-22' },
  { id: 6, merchant: 'Freelance Work', amount: 12000, category: 'Income', date: '2026-08-18' },
  { id: 7, merchant: 'Zomato', amount: -620, category: 'Food', date: '2026-09-15' },
  { id: 8, merchant: 'Netflix', amount: -649, category: 'Entertainment', date: '2026-09-14' },
  { id: 9, merchant: 'Electricity (BSES)', amount: -1850, category: 'Bills', date: '2026-09-09' },
  { id: 10, merchant: 'Airtel Broadband', amount: -999, category: 'Bills', date: '2026-09-17' },
  { id: 11, merchant: 'Spotify', amount: -199, category: 'Entertainment', date: '2026-09-12' },
  { id: 12, merchant: 'BigBasket', amount: -1420, category: 'Groceries', date: '2026-09-11' },
  { id: 13, merchant: 'House Rent', amount: -15000, category: 'Bills', date: '2026-09-03' },
  { id: 14, merchant: 'Cult.fit Gym', amount: -1499, category: 'Health', date: '2026-09-02' },
  { id: 15, merchant: 'Dunzo', amount: -380, category: 'Transport', date: '2026-09-09' },
  { id: 16, merchant: 'Domino\'s', amount: -540, category: 'Food', date: '2026-09-08' },
  { id: 17, merchant: 'Amazon Prime', amount: -149, category: 'Entertainment', date: '2026-09-01' },
  { id: 18, merchant: 'Water Bill', amount: -320, category: 'Bills', date: '2026-09-05' },
];

/**
 * Safely initialize theme preference from localStorage.
 */
function getInitialTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_THEME);
    return saved === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function getInitialOnboarding() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_ONBOARDING);
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Safely initialize monthly category budgets from localStorage.
 */
function getInitialBudgets() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_BUDGETS);
    if (saved === null) {
      return initialCategoryBudgets;
    }
    const parsed = JSON.parse(saved);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { ...initialCategoryBudgets, ...parsed };
    }
    return initialCategoryBudgets;
  } catch {
    return initialCategoryBudgets;
  }
}

/**
 * Safely initialize registered user accounts from localStorage.
 */
function getInitialUsers() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_USERS);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed.filter((u) => u && u.id !== 'user_demo_1');
      }
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Safely retrieve active user session from localStorage.
 */
function getInitialCurrentUser() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_CURRENT_USER);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object' && parsed.email) {
        return parsed;
      }
    }
  } catch {
    // fallback to null
  }
  return null;
}

export const FinanceContext = createContext(null);

export function FinanceProvider({ children }) {
  const {
    authReady,
    firebaseUser,
    gmailAccessToken,
    hasGmailToken,
    isCloudSyncing,
    cloudError,
    lastSyncedAt,
    markSyncedNow,
    signInWithGooglePopup,
    invalidateGmailToken,
    signOutGoogle,
    loadCloudData,
    loadMoreTransactionsPage,
    syncSnapshotToCloud,
  } = useFirebase();

  const firebaseUidRef = useRef(null);
  const firebaseVerifiedRef = useRef(false);
  const hydratedUidRef = useRef(null);
  const lastCloudToastAtRef = useRef(0);
  const txCursorRef = useRef(null);
  const [hasMoreTransactions, setHasMoreTransactions] = useState(false);
  const [isLoadingMoreTransactions, setIsLoadingMoreTransactions] = useState(false);

  useEffect(() => {
    firebaseUidRef.current = firebaseUser?.uid || null;
    firebaseVerifiedRef.current = Boolean(firebaseUser?.emailVerified);
    if (!firebaseUser) {
      hydratedUidRef.current = null;
      txCursorRef.current = null;
      setHasMoreTransactions(false);
      setIsLoadingMoreTransactions(false);
    }
  }, [firebaseUser]);

  // 1. Transactions State (Single Source of Truth — starts empty at ₹0 for new users)
  const [transactions, setTransactions] = useState(() => (
    readCleanListFromStorage(STORAGE_KEY_TRANSACTIONS, initialTransactions)
  ));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CLEAN_START, '1');
    } catch {
      // ignore
    }
  }, []);

  // Synchronize transactions with localStorage (handles adds, updates, deletes, and empty arrays)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TRANSACTIONS, JSON.stringify(transactions));
    } catch (error) {
      console.error('Failed to save transactions to localStorage:', error);
    }
  }, [transactions]);

  // 2. Category Budgets State
  const [categoryBudgets, setCategoryBudgets] = useState(getInitialBudgets);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BUDGETS, JSON.stringify(categoryBudgets));
    } catch (error) {
      console.error('Failed to save category budgets to localStorage:', error);
    }
  }, [categoryBudgets]);

  // Jars (Savings Goals) State (Synced with localStorage and storage events)
  const [jars, setJars] = useState(getInitialJars);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_JARS, JSON.stringify(jars));
    } catch (error) {
      console.error('Failed to save jars to localStorage:', error);
    }
  }, [jars]);

  // Real-time synchronization across window storage events
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === STORAGE_KEY_JARS && e.newValue) {
        try {
          const updatedJars = JSON.parse(e.newValue);
          if (Array.isArray(updatedJars)) {
            setJars(updatedJars);
          }
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Split (Shared Expenses) State (Synced with localStorage and storage events)
  const [splitGroups, setSplitGroups] = useState(getInitialSplitGroups);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SPLIT, JSON.stringify(splitGroups));
    } catch (error) {
      console.error('Failed to save split groups to localStorage:', error);
    }
  }, [splitGroups]);

  // Real-time synchronization across window storage events for split groups
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === STORAGE_KEY_SPLIT && e.newValue) {
        try {
          const updated = JSON.parse(e.newValue);
          if (Array.isArray(updated)) {
            setSplitGroups(updated);
          }
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Linked Indian Bank Accounts State (Synced with localStorage and storage events)
  const [bankAccounts, setBankAccounts] = useState(getInitialBankAccounts);
  const [alertSettings, setAlertSettings] = useState(getInitialAlertSettings);
  const [dailyAlertQuota, setDailyAlertQuota] = useState(getInitialDailyAlertQuota);
  const [dismissedAlerts, setDismissedAlerts] = useState(getInitialDismissedAlerts);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BANK_ACCOUNTS, JSON.stringify(bankAccounts));
    } catch (error) {
      console.error('Failed to save bank accounts to localStorage:', error);
    }
  }, [bankAccounts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ALERT_SETTINGS, JSON.stringify(alertSettings));
    } catch (error) {
      console.error('Failed to save alert settings to localStorage:', error);
    }
  }, [alertSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DAILY_ALERT_QUOTA, JSON.stringify(dailyAlertQuota));
    } catch (error) {
      console.error('Failed to save daily alert quota to localStorage:', error);
    }
  }, [dailyAlertQuota]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DISMISSED_ALERTS, JSON.stringify(dismissedAlerts));
    } catch (error) {
      console.error('Failed to save dismissed alerts to localStorage:', error);
    }
  }, [dismissedAlerts]);

  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === STORAGE_KEY_BANK_ACCOUNTS && e.newValue) {
        try {
          const updated = JSON.parse(e.newValue);
          if (Array.isArray(updated)) {
            setBankAccounts(updated);
          }
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // 3. User Accounts and Authentication State (LocalStorage backed)
  const [users, setUsers] = useState(getInitialUsers);
  const [currentUser, setCurrentUser] = useState(getInitialCurrentUser);
  const [isLoggedIn, setIsLoggedIn] = useState(() => Boolean(getInitialCurrentUser()));
  const [isRegistering, setIsRegistering] = useState(false);

  // Synchronize registered user accounts to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
    } catch (error) {
      console.error('Failed to save users to localStorage:', error);
    }
  }, [users]);

  // Synchronize active user session to localStorage
  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem(STORAGE_KEY_CURRENT_USER, JSON.stringify(currentUser));
      } else {
        localStorage.removeItem(STORAGE_KEY_CURRENT_USER);
      }
    } catch (error) {
      console.error('Failed to sync current user session:', error);
    }
  }, [currentUser]);

  // 4. UI, Theme & Onboarding State
  const [theme, setTheme] = useState(getInitialTheme);
  const [onboarding, setOnboarding] = useState(getInitialOnboarding);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [isMoreDrawerOpen, setIsMoreDrawerOpen] = useState(false);
  const [profilePhoto, setProfilePhoto] = useState(() => {
    try {
      return localStorage.getItem('fintrack_profile_photo_v1') || '';
    } catch {
      return '';
    }
  });
  const [pinEnabled, setPinEnabled] = useState(() => {
    try {
      return (
        localStorage.getItem(STORAGE_KEY_PIN_ENABLED) === '1' &&
        /^\d{4}$/.test(localStorage.getItem(STORAGE_KEY_PIN_CODE) || '')
      );
    } catch {
      return false;
    }
  });
  const [pinCode, setPinCodeState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PIN_CODE) || '';
      return /^\d{4}$/.test(saved) ? saved : '';
    } catch {
      return '';
    }
  });
  const [isAppLocked, setIsAppLocked] = useState(() => {
    try {
      const hasSession = Boolean(getInitialCurrentUser());
      const enabled = localStorage.getItem(STORAGE_KEY_PIN_ENABLED) === '1';
      const code = localStorage.getItem(STORAGE_KEY_PIN_CODE) || '';
      return hasSession && enabled && /^\d{4}$/.test(code);
    } catch {
      return false;
    }
  });
  const [language, setLanguage] = useState(() => {
    try {
      const savedLanguage = localStorage.getItem('fintrack_language');
      return ['en', 'hi', 'pa'].includes(savedLanguage) ? savedLanguage : 'en';
    } catch {
      return 'en';
    }
  });

  const navigate = useNavigate();
  const location = useLocation();

  const getPageFromPath = useCallback((pathname) => {
    const path = (pathname || '').replace(/\/+$/, '') || '/';
    if (path === '/onboarding') return 'onboarding';
    if (path === '/receipt-scanner' || path === '/scanner') return 'scanner';
    if (path === '/voice-finance' || path === '/voice') return 'voice';
    if (path === '/ai-coach' || path === '/aicoach') return 'aicoach';
    if (path === '/health') return 'health';
    if (path === '/no-spend' || path === '/nospend' || path === '/calendar' || path === '/activity-calendar') return 'nospend';
    if (path === '/jars' || path === '/money-jars') return 'jars';
    if (path === '/split' || path === '/split-bill' || path === '/split-bills') return 'split';
    if (path === '/subscriptions' || path === '/subscription' || path === '/recurring') return 'subscriptions';
    if (path === '/accounts' || path === '/bank-accounts' || path === '/banks') return 'accounts';
    if (path === '/transactions' || path === '/transaction' || path === '/all-transactions') return 'transactions';
    if (path === '/statistics' || path === '/stats' || path === '/categories') return 'statistics';
    if (path === '/profile') return 'profile';
    if (path === '/dashboard') return 'dashboard';
    if (path === '/login') return 'login';
    if (path === '/register') return 'register';
    if (path === '/' || path === '/home') return 'home';
    return 'home';
  }, []);

  const activePage = useMemo(() => getPageFromPath(location.pathname), [location.pathname, getPageFromPath]);

  const setActivePage = useCallback((page) => {
    const pageToPathMap = {
      home: '/',
      onboarding: '/onboarding',
      dashboard: '/dashboard',
      transactions: '/transactions',
      health: '/health',
      aicoach: '/ai-coach',
      scanner: '/receipt-scanner',
      statistics: '/statistics',
      voice: '/voice-finance',
      nospend: '/no-spend',
      jars: '/jars',
      split: '/split',
      subscriptions: '/subscriptions',
      accounts: '/accounts',
      profile: '/profile',
      login: '/login',
      register: '/register',
    };
    navigate(pageToPathMap[page] || `/${page}`);
  }, [navigate]);

  const [isSidebarVisible, setIsSidebarVisible] = useState(true);
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [addExpenseDefaultCategory, setAddExpenseDefaultCategory] = useState('Food');

  // Global Toast Notifications (error, success, info)
  const [toasts, setToasts] = useState([]);
  const toastTimersRef = useRef({});

  const dismissToast = useCallback((id) => {
    if (toastTimersRef.current[id]) {
      clearTimeout(toastTimersRef.current[id]);
      delete toastTimersRef.current[id];
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'error', duration = 3500) => {
    if (!message) return;
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message: String(message), type }]);
    toastTimersRef.current[id] = setTimeout(() => {
      dismissToast(id);
    }, duration);
  }, [dismissToast]);

  useEffect(() => () => {
    Object.values(toastTimersRef.current).forEach((timerId) => clearTimeout(timerId));
  }, []);

  // 5. Subscriptions Status
  const [deletedSubscriptions, setDeletedSubscriptions] = useState(new Set());
  const [subscriptionsList, setSubscriptionsList] = useState(getInitialSubscriptions);

  // Sync subscriptions with localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SUBSCRIPTIONS, JSON.stringify(subscriptionsList));
    } catch (error) {
      console.error('Failed to save subscriptions to localStorage:', error);
    }
  }, [subscriptionsList]);

  // Real-time synchronization across window storage events for subscriptions
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === STORAGE_KEY_SUBSCRIPTIONS && e.newValue) {
        try {
          const updated = JSON.parse(e.newValue);
          if (Array.isArray(updated)) {
            setSubscriptionsList(updated);
          }
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Sync theme with body class, html data-theme, meta theme-color, and localStorage
  useEffect(() => {
    document.body.classList.toggle('theme-light', theme === 'light');
    document.body.classList.toggle('theme-dark', theme === 'dark');
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f3fbf5' : '#08120e');
    try {
      localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch (error) {
      console.error('Failed to save theme to localStorage:', error);
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem('fintrack_language', language);
    } catch {
      // ignore
    }
  }, [language]);

  const transactionsRef = useRef(transactions);
  useEffect(() => {
    transactionsRef.current = transactions;
  }, [transactions]);

  const categoryBudgetsRef = useRef(categoryBudgets);
  useEffect(() => {
    categoryBudgetsRef.current = categoryBudgets;
  }, [categoryBudgets]);

  const subscriptionsRef = useRef(subscriptionsList);
  useEffect(() => {
    subscriptionsRef.current = subscriptionsList;
  }, [subscriptionsList]);

  const jarsRef = useRef(jars);
  useEffect(() => {
    jarsRef.current = jars;
  }, [jars]);

  const splitGroupsRef = useRef(splitGroups);
  useEffect(() => {
    splitGroupsRef.current = splitGroups;
  }, [splitGroups]);

  const bankAccountsRef = useRef(bankAccounts);
  useEffect(() => {
    bankAccountsRef.current = bankAccounts;
  }, [bankAccounts]);

  const alertSettingsRef = useRef(alertSettings);
  useEffect(() => {
    alertSettingsRef.current = alertSettings;
  }, [alertSettings]);

  const onboardingRef = useRef(onboarding);
  useEffect(() => {
    onboardingRef.current = onboarding;
  }, [onboarding]);

  const getActiveCloudUid = useCallback(() => {
    if (firebaseUidRef.current && firebaseVerifiedRef.current) {
      return firebaseUidRef.current;
    }
    return null;
  }, []);

  const runCloudMutation = useCallback((promise) => {
    if (!promise || typeof promise.then !== 'function') return;
    promise
      .then(() => {
        markSyncedNow?.();
      })
      .catch((error) => {
        const now = Date.now();
        if (now - lastCloudToastAtRef.current > 8000) {
          lastCloudToastAtRef.current = now;
          showToast(formatFriendlyCloudError(error), 'info', 4500);
        }
      });
  }, [markSyncedNow, showToast]);

  const hydrateFromCloud = useCallback((cloud) => {
    if (!cloud || typeof cloud !== 'object') return;
    if (Array.isArray(cloud.transactions) && cloud.transactions.length > 0) {
      setTransactions(
        cloud.transactions.map((tx) => ({
          ...tx,
          amount: Number(tx.amount) || 0,
        }))
      );
    }
    if (Array.isArray(cloud.subscriptions) && cloud.subscriptions.length > 0) {
      setSubscriptionsList(
        cloud.subscriptions.map((sub) => ({
          ...sub,
          amount: Number(sub.amount) || 0,
        }))
      );
    }
    if (Array.isArray(cloud.jars) && cloud.jars.length > 0) {
      setJars(
        cloud.jars.map((jar) => ({
          ...jar,
          target: Number(jar.target) || 0,
          saved: Number(jar.saved) || 0,
        }))
      );
    }
    if (Array.isArray(cloud.splitGroups) && cloud.splitGroups.length > 0) {
      setSplitGroups(cloud.splitGroups);
    }
    if (Array.isArray(cloud.bankAccounts) && cloud.bankAccounts.length > 0) {
      setBankAccounts(
        cloud.bankAccounts.map((acc) => ({
          ...acc,
          balance: Number(acc.balance) || 0,
        }))
      );
    }
    if (cloud.settings && typeof cloud.settings === 'object') {
      if (cloud.settings.categoryBudgets && typeof cloud.settings.categoryBudgets === 'object') {
        setCategoryBudgets((prev) => ({ ...prev, ...cloud.settings.categoryBudgets }));
      }
      if (['en', 'hi', 'pa'].includes(cloud.settings.language)) {
        setLanguage(cloud.settings.language);
      }
      if (['light', 'dark'].includes(cloud.settings.theme)) {
        setTheme(cloud.settings.theme);
      }
    }
    if (cloud.profile?.photoUrl && typeof cloud.profile.photoUrl === 'string' && cloud.profile.photoUrl.startsWith('https://')) {
      setProfilePhoto((prev) => prev || cloud.profile.photoUrl);
    }
    txCursorRef.current = cloud.nextTxCursor || null;
    setHasMoreTransactions(Boolean(cloud.hasMoreTransactions));
  }, []);

  const loadMoreTransactions = useCallback(async () => {
    const uid = firebaseUidRef.current;
    const cursor = txCursorRef.current;
    if (!uid || !cursor || isLoadingMoreTransactions) return;

    setIsLoadingMoreTransactions(true);
    try {
      const page = await loadMoreTransactionsPage(uid, cursor);
      if (page && Array.isArray(page.transactions) && page.transactions.length > 0) {
        setTransactions((prev) => {
          const existingIds = new Set((Array.isArray(prev) ? prev : []).map((tx) => String(tx.id)));
          const additions = page.transactions
            .filter((tx) => !existingIds.has(String(tx.id)))
            .map((tx) => ({ ...tx, amount: Number(tx.amount) || 0 }));
          return additions.length > 0 ? [...prev, ...additions] : prev;
        });
      }
      txCursorRef.current = page?.nextTxCursor || null;
      setHasMoreTransactions(Boolean(page?.hasMoreTransactions));
    } catch (error) {
      showToast(formatFriendlyCloudError(error), 'info', 4500);
    } finally {
      setIsLoadingMoreTransactions(false);
    }
  }, [isLoadingMoreTransactions, loadMoreTransactionsPage, showToast]);

  // Re-hydrate once per session when Firebase restores a signed-in Google user
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) return;
    if (hydratedUidRef.current === firebaseUser.uid) return;
    if (!isLoggedIn) return;
    if (currentUser?.id && currentUser.id !== firebaseUser.uid) return;

    hydratedUidRef.current = firebaseUser.uid;
    loadCloudData(firebaseUser.uid)
      .then((cloud) => {
        if (cloud) hydrateFromCloud(cloud);
      })
      .catch(() => {
        // Offline / quota errors are surfaced gracefully via cloudError
      });
  }, [authReady, firebaseUser, isLoggedIn, currentUser?.id, loadCloudData, hydrateFromCloud]);

  // Route synchronisation is handled natively by react-router-dom

  const applyBankBalanceDelta = useCallback((accountId, delta) => {
    const numericDelta = Number(delta) || 0;
    if (!accountId || numericDelta === 0) return;

    const target = bankAccountsRef.current.find((acc) => acc.id === accountId);
    if (!target) return;

    const nextBalance = Math.round(((Number(target.balance) || 0) + numericDelta) * 100) / 100;
    const updatedAcc = { ...target, balance: nextBalance };

    setBankAccounts((prev) =>
      prev.map((acc) => (acc.id === accountId ? updatedAcc : acc))
    );

    const uid = getActiveCloudUid();
    if (uid) {
      runCloudMutation(upsertCloudBankAccount(uid, updatedAcc));
    }
  }, [getActiveCloudUid, runCloudMutation]);

  // 6. Centralized Transaction Actions (Immutable state updates + synced bank balances)
  const addTransaction = useCallback((newTx) => {
    if (!newTx) return;
    const { skipBankSync, ...cleanNewTx } = newTx;
    const numericAmount = typeof cleanNewTx.amount === 'number'
      ? cleanNewTx.amount
      : Number(cleanNewTx.amount) || 0;

    let syncedBank = null;
    if (!skipBankSync) {
      if (cleanNewTx.bankAccountId) {
        syncedBank = bankAccountsRef.current.find((acc) => acc.id === cleanNewTx.bankAccountId) || null;
      } else if (alertSettingsRef.current.syncPrimaryBankWithTx && bankAccountsRef.current.length > 0) {
        syncedBank = bankAccountsRef.current.find((acc) => acc.isPrimary) || bankAccountsRef.current[0] || null;
      }
    }

    const formattedTx = {
      id: cleanNewTx.id || (Date.now() + Math.floor(Math.random() * 1000)),
      merchant: cleanNewTx.merchant ? String(cleanNewTx.merchant).trim() : 'Expense',
      amount: numericAmount,
      category: cleanNewTx.category ? String(cleanNewTx.category).trim() : 'Food',
      date: cleanNewTx.date || new Date().toISOString().split('T')[0],
      ...cleanNewTx,
    };

    if (syncedBank) {
      formattedTx.bankAccountId = syncedBank.id;
      formattedTx.bankLabel = `${syncedBank.bankName} ••${syncedBank.last4}`;
    }

    formattedTx.merchant = formattedTx.merchant || 'Expense';
    formattedTx.amount = numericAmount;
    formattedTx.category = formattedTx.category || 'Food';

    setTransactions((prev) => {
      const currentArr = Array.isArray(prev) ? prev : [];
      return [formattedTx, ...currentArr];
    });

    if (syncedBank && numericAmount !== 0) {
      applyBankBalanceDelta(syncedBank.id, numericAmount);
    }

    const uid = getActiveCloudUid();
    if (uid) {
      runCloudMutation(upsertCloudTransaction(uid, formattedTx));
    }
  }, [applyBankBalanceDelta, getActiveCloudUid, runCloudMutation]);

  const updateTransaction = useCallback((id, updatedData) => {
    if (id === undefined || id === null || !updatedData) return;
    const existing = transactionsRef.current.find((tx) => tx.id === id);
    let merged = null;
    let amountDelta = 0;
    if (existing) {
      merged = {
        ...existing,
        ...updatedData,
        id: existing.id,
      };
      if (updatedData.amount !== undefined) {
        merged.amount = typeof updatedData.amount === 'number'
          ? updatedData.amount
          : Number(updatedData.amount) || 0;
        amountDelta = merged.amount - (Number(existing.amount) || 0);
      }
    }

    setTransactions((prev) => {
      if (!Array.isArray(prev)) return [];
      return prev.map((tx) => {
        if (tx.id === id) {
          const updated = {
            ...tx,
            ...updatedData,
            id: tx.id, // ID must remain immutable
          };
          if (updatedData.amount !== undefined) {
            updated.amount = typeof updatedData.amount === 'number'
              ? updatedData.amount
              : Number(updatedData.amount) || 0;
          }
          return updated;
        }
        return tx;
      });
    });

    if (existing?.bankAccountId && amountDelta !== 0) {
      applyBankBalanceDelta(existing.bankAccountId, amountDelta);
    }

    const uid = getActiveCloudUid();
    if (uid && merged) {
      runCloudMutation(upsertCloudTransaction(uid, merged));
    }
  }, [applyBankBalanceDelta, getActiveCloudUid, runCloudMutation]);

  const deleteTransaction = useCallback((id) => {
    if (id === undefined || id === null) return;
    const existing = transactionsRef.current.find((tx) => tx.id === id);
    setTransactions((prev) => {
      if (!Array.isArray(prev)) return [];
      return prev.filter((tx) => tx.id !== id);
    });

    if (existing?.bankAccountId && Number(existing.amount)) {
      applyBankBalanceDelta(existing.bankAccountId, -(Number(existing.amount) || 0));
    }

    const uid = getActiveCloudUid();
    if (uid) {
      runCloudMutation(deleteCloudTransaction(uid, id));
    }
  }, [applyBankBalanceDelta, getActiveCloudUid, runCloudMutation]);

  const updateCategoryBudget = useCallback((category, amount) => {
    if (!category) return;
    const numericAmount = Math.max(0, Number(amount) || 0);
    const nextBudgets = {
      ...categoryBudgetsRef.current,
      [category]: numericAmount,
    };
    setCategoryBudgets((prev) => ({
      ...prev,
      [category]: numericAmount,
    }));

    const uid = getActiveCloudUid();
    if (uid) {
      runCloudMutation(
        upsertCloudSettings(uid, {
          currency: 'INR',
          language,
          theme,
          monthlyIncome: Number(onboardingRef.current?.customIncome) || 0,
          categoryBudgets: nextBudgets,
        })
      );
    }
  }, [getActiveCloudUid, language, runCloudMutation, theme]);

  // 7. Single-source-of-truth Derived Financial Metrics (Memoized)
  const financialSummary = useMemo(() => calculateFinancialSummary(transactions), [transactions]);
  const categoryTotals = useMemo(() => getCategoryTotals(transactions), [transactions]);

  // Derived Spending Categories (Calculated dynamically from transactions, no hardcoded fallbacks)
  const spendingCategories = useMemo(() => [
    {
      id: 'rent',
      icon: 'RE',
      name: 'Rent',
      amount: formatCurrency(categoryTotals['Rent'] || 0),
      subtext: 'Spent this month',
      colorClass: 'tile-blue',
    },
    {
      id: 'transport',
      icon: 'TR',
      name: 'Transport',
      amount: formatCurrency(categoryTotals['Transport'] || 0),
      subtext: 'Spent this month',
      colorClass: 'tile-pink',
    },
    {
      id: 'food',
      icon: 'FD',
      name: 'Food & Groceries',
      amount: formatCurrency(categoryTotals['Food'] || 0),
      subtext: 'Spent this month',
      colorClass: 'tile-lime',
    },
    {
      id: 'health',
      icon: 'HL',
      name: 'Health',
      amount: formatCurrency(categoryTotals['Health'] || 0),
      subtext: 'Spent this month',
      colorClass: 'tile-cyan',
    },
    {
      id: 'personal',
      icon: 'PE',
      name: 'Personal',
      amount: formatCurrency(categoryTotals['Personal'] || 0),
      subtext: 'Spent this month',
      colorClass: 'tile-purple',
    },
    {
      id: 'entertainment',
      icon: 'EN',
      name: 'Entertainment',
      amount: formatCurrency(categoryTotals['Entertainment'] || 0),
      subtext: 'Spent this month',
      colorClass: 'tile-orange',
    },
    {
      id: 'utilities',
      icon: 'UT',
      name: 'Utilities',
      amount: formatCurrency(categoryTotals['Utilities'] || 0),
      subtext: 'Spent this month',
      colorClass: 'tile-blue-light',
    },
    {
      id: 'emergency',
      icon: 'EM',
      name: 'Emergency',
      amount: formatCurrency(categoryTotals['Emergency'] || 0),
      subtext: 'Saved this month',
      colorClass: 'tile-red',
    },
    {
      id: 'hospital',
      icon: 'HO',
      name: 'Hospital',
      amount: formatCurrency(categoryTotals['Hospital'] || 0),
      subtext: 'Spent this month',
      colorClass: 'tile-cyan',
    },
    {
      id: 'others',
      icon: '⋯',
      name: 'Others',
      amount: formatCurrency((categoryTotals['Others'] || 0) + (categoryTotals['Shopping'] || 0)),
      subtext: 'Spent this month',
      colorClass: 'tile-green',
    },
  ], [categoryTotals]);

  // Derived Budget Usage & Warnings
  const budgetUsage = useMemo(() => {
    const usage = {};
    Object.keys(categoryBudgets).forEach((cat) => {
      const spent = categoryTotals[cat] || 0;
      const budget = categoryBudgets[cat] || 0;
      const percent = budget > 0 ? Math.round((spent / budget) * 100) : 0;
      usage[cat] = {
        spent,
        budget,
        percent,
        remaining: Math.max(0, budget - spent),
        isOver: spent > budget,
        isNearLimit: percent >= 80 && spent <= budget,
      };
    });
    return usage;
  }, [categoryTotals, categoryBudgets]);

  // Derived Real-Time AI Insights generated directly from live transactions and budget usage
  const insights = useMemo(() => {
    if (!transactions || transactions.length === 0) {
      return [
        'No transactions recorded yet. Add your income and expenses to unlock live AI financial coaching.',
        'Set up monthly budgets for Food, Rent, and Transport to monitor overspending.',
        'Track daily expenses consistently to boost your Financial Health Score.',
      ];
    }

    const list = [];

    // 1. Savings rate insight
    if (financialSummary.savingsRate >= 20) {
      list.push(`Strong savings rate of ${financialSummary.savingsRate}% this period. Your savings goal is on track.`);
    } else if (financialSummary.savingsRate > 0) {
      list.push(`Current savings rate is ${financialSummary.savingsRate}%. Increasing savings above 20% strengthens cash flow.`);
    } else if (financialSummary.totalExpenses > 0) {
      list.push(`Expenses exceed income this period (${formatCurrency(financialSummary.totalExpenses)} spent vs ${formatCurrency(financialSummary.totalIncome)} earned). Consider cutting discretionary spending.`);
    }

    // 2. Top spending category insight
    const sortedCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
    if (sortedCategories.length > 0 && sortedCategories[0][1] > 0) {
      const [topCategory, topAmount] = sortedCategories[0];
      const pctOfTotal = financialSummary.totalExpenses > 0
        ? Math.round((topAmount / financialSummary.totalExpenses) * 100)
        : 0;
      list.push(`${topCategory} is your highest spending category at ${formatCurrency(topAmount)} (${pctOfTotal}% of total spend).`);
    }

    // 3. Budget pacing or warning insight
    const overBudgetEntry = Object.entries(budgetUsage).find(([, u]) => u.isOver);
    const nearBudgetEntry = Object.entries(budgetUsage).find(([, u]) => u.isNearLimit);
    if (overBudgetEntry) {
      const [cat, u] = overBudgetEntry;
      list.push(`Budget alert: ${cat} is at ${u.percent}% of budget (exceeded by ${formatCurrency(u.spent - u.budget)}).`);
    } else if (nearBudgetEntry) {
      const [cat, u] = nearBudgetEntry;
      list.push(`Pacing note: ${cat} has reached ${u.percent}% of its monthly budget.`);
    } else {
      list.push('All tracked spending categories are currently within your target monthly budgets.');
    }

    return list.slice(0, 3);
  }, [transactions, financialSummary, categoryTotals, budgetUsage]);

  // Reconciled Subscriptions list
  const subscriptions = useMemo(() => {
    return subscriptionsList
      .filter((sub) => !deletedSubscriptions.has(sub.name) && !deletedSubscriptions.has(sub.id))
      .map((sub) => ({
        ...sub,
        value: sub.value || `₹${Number(sub.amount || 0).toLocaleString('en-IN')}`,
        note: sub.note || `${sub.category} · renews ${sub.renewalDate || ''}`,
      }));
  }, [subscriptionsList, deletedSubscriptions]);

  // 8. Other Action Handlers

  const addSubscription = useCallback((newSub) => {
    const id = newSub.id || `sub-${Date.now()}`;
    const subToAdd = {
      id,
      name: newSub.name,
      category: newSub.category || 'Entertainment',
      amount: Number(newSub.amount) || 0,
      cycle: newSub.cycle || 'monthly',
      renewalDate: newSub.renewalDate || new Date().toISOString().slice(0, 10),
      note: newSub.note || `${newSub.category || 'Subscription'} · renews ${newSub.renewalDate || ''}`,
      status: newSub.status || 'active',
      lastUsed: newSub.lastUsed || 'Recent',
      plan: newSub.plan || 'Standard',
      paymentMethod: newSub.paymentMethod || 'UPI AutoPay',
      color: newSub.color || '#3b82f6',
    };
    setSubscriptionsList((prev) => [subToAdd, ...prev]);

    const uid = getActiveCloudUid();
    if (uid) {
      runCloudMutation(upsertCloudSubscription(uid, subToAdd));
    }
    return subToAdd;
  }, [getActiveCloudUid, runCloudMutation]);

  const updateSubscription = useCallback((id, updatedFields) => {
    const existing = subscriptionsRef.current.find((sub) => sub.id === id);
    const merged = existing ? { ...existing, ...updatedFields } : null;
    setSubscriptionsList((prev) =>
      prev.map((sub) => (sub.id === id ? { ...sub, ...updatedFields } : sub))
    );

    const uid = getActiveCloudUid();
    if (uid && merged) {
      runCloudMutation(upsertCloudSubscription(uid, merged));
    }
  }, [getActiveCloudUid, runCloudMutation]);

  const toggleSubscriptionPause = useCallback((id) => {
    const existing = subscriptionsRef.current.find((sub) => sub.id === id);
    const merged = existing
      ? { ...existing, status: existing.status === 'paused' ? 'active' : 'paused' }
      : null;
    setSubscriptionsList((prev) =>
      prev.map((sub) => {
        if (sub.id === id) {
          const nextStatus = sub.status === 'paused' ? 'active' : 'paused';
          return { ...sub, status: nextStatus };
        }
        return sub;
      })
    );

    const uid = getActiveCloudUid();
    if (uid && merged) {
      runCloudMutation(upsertCloudSubscription(uid, merged));
    }
  }, [getActiveCloudUid, runCloudMutation]);

  const renewSubscription = useCallback((id) => {
    const existing = subscriptionsRef.current.find((sub) => sub.id === id);
    let merged = null;
    if (existing) {
      const current = existing.renewalDate ? new Date(existing.renewalDate) : new Date();
      if (existing.cycle === 'yearly') {
        current.setFullYear(current.getFullYear() + 1);
      } else {
        current.setMonth(current.getMonth() + 1);
      }
      const nextDate = current.toISOString().slice(0, 10);
      merged = {
        ...existing,
        renewalDate: nextDate,
        note: `${existing.category} · renews ${new Date(nextDate).toLocaleDateString('en-US', { day: '2-digit', month: 'short' })}`,
        status: 'active',
      };
    }

    setSubscriptionsList((prev) =>
      prev.map((sub) => (sub.id === id && merged ? merged : sub))
    );

    const uid = getActiveCloudUid();
    if (uid && merged) {
      runCloudMutation(upsertCloudSubscription(uid, merged));
    }
  }, [getActiveCloudUid, runCloudMutation]);

  const removeSubscription = useCallback((idOrName) => {
    const target = subscriptionsRef.current.find(
      (sub) => sub.id === idOrName || sub.name === idOrName
    );
    setSubscriptionsList((prev) => prev.filter((sub) => sub.id !== idOrName && sub.name !== idOrName));
    setDeletedSubscriptions((prev) => new Set([...prev, idOrName]));

    const uid = getActiveCloudUid();
    if (uid) {
      runCloudMutation(deleteCloudSubscription(uid, target?.id || idOrName));
    }
  }, [getActiveCloudUid, runCloudMutation]);

  // Jars Action Handlers (Atomic batched write for jar balance + ledger entry)
  const updateJar = useCallback((id, newSaved, options = {}) => {
    const jar = jarsRef.current.find((j) => j.id === id);
    if (!jar) return;
    const prevSaved = Number(jar.saved) || 0;
    const updatedSaved = Math.max(0, Number(newSaved) || 0);
    const delta = updatedSaved - prevSaved;
    const updatedJar = { ...jar, saved: updatedSaved };

    let ledgerTx = null;
    if (delta !== 0 && options.logTransaction !== false) {
      ledgerTx = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        merchant: delta > 0 ? `Jar Deposit: ${jar.name}` : `Jar Withdrawal: ${jar.name}`,
        amount: -delta,
        category: 'Savings',
        date: new Date().toISOString().split('T')[0],
      };
      setTransactions((prev) => [ledgerTx, ...(Array.isArray(prev) ? prev : [])]);
    }

    setJars((prev) => prev.map((j) => (j.id === id ? updatedJar : j)));

    const uid = getActiveCloudUid();
    if (uid) {
      runCloudMutation(commitJarTransactionBatch(uid, updatedJar, ledgerTx));
    }
  }, [getActiveCloudUid, runCloudMutation]);

  const depositToJar = useCallback((id, amount) => {
    const jar = jarsRef.current.find((j) => j.id === id);
    if (!jar || !amount) return;
    const num = Number(amount) || 0;
    const updatedSaved = Math.max(0, (Number(jar.saved) || 0) + num);
    const updatedJar = { ...jar, saved: updatedSaved };

    const ledgerTx = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      merchant: num > 0 ? `Jar Deposit: ${jar.name}` : `Jar Withdrawal: ${jar.name}`,
      amount: -num,
      category: 'Savings',
      date: new Date().toISOString().split('T')[0],
    };

    setTransactions((prev) => [ledgerTx, ...(Array.isArray(prev) ? prev : [])]);
    setJars((prev) => prev.map((j) => (j.id === id ? updatedJar : j)));

    const uid = getActiveCloudUid();
    if (uid) {
      runCloudMutation(commitJarTransactionBatch(uid, updatedJar, ledgerTx));
    }
  }, [getActiveCloudUid, runCloudMutation]);

  const addJar = useCallback((newJar) => {
    const COLORS = ['#34d399', '#60a5fa', '#fbbf24', '#f472b6', '#a78bfa', '#fb923c'];
    const created = {
      id: newJar.id || `jar-${Date.now()}`,
      name: newJar.name ? String(newJar.name).trim() : 'Goal',
      emoji: newJar.emoji || '🎯',
      target: Number(newJar.target) || 0,
      saved: Number(newJar.saved) || 0,
      color: newJar.color || COLORS[jarsRef.current.length % COLORS.length],
    };
    setJars((prev) => [...prev, created]);

    const uid = getActiveCloudUid();
    if (uid) {
      runCloudMutation(upsertCloudJar(uid, created));
    }
  }, [getActiveCloudUid, runCloudMutation]);

  const deleteJar = useCallback((id) => {
    setJars((prev) => prev.filter((j) => j.id !== id));

    const uid = getActiveCloudUid();
    if (uid) {
      runCloudMutation(deleteCloudJar(uid, id));
    }
  }, [getActiveCloudUid, runCloudMutation]);

  const totalJarsSaved = useMemo(() => jars.reduce((sum, j) => sum + (Number(j.saved) || 0), 0), [jars]);
  const totalJarsTarget = useMemo(() => jars.reduce((sum, j) => sum + (Number(j.target) || 0), 0), [jars]);

  // Linked Indian Bank Accounts CRUD & derived balance
  const addBankAccount = useCallback((newAccount) => {
    if (!newAccount) return null;
    const digits = String(newAccount.last4 || '').replace(/\D/g, '').slice(-4).padStart(4, '0');
    const shouldBePrimary = newAccount.isPrimary ?? bankAccountsRef.current.length === 0;
    const created = {
      id: newAccount.id || `bank-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      bankName: String(newAccount.bankName || 'Indian Bank').trim().slice(0, 80),
      accountType: newAccount.accountType || 'Savings',
      last4: digits,
      balance: Number(newAccount.balance) || 0,
      upiId: String(newAccount.upiId || '').trim().slice(0, 80),
      ifsc: String(newAccount.ifsc || '').trim().toUpperCase().slice(0, 16),
      color: newAccount.color || '#0f766e',
      isPrimary: Boolean(shouldBePrimary),
    };

    const prevList = bankAccountsRef.current;
    const demotedList = shouldBePrimary
      ? prevList.map((acc) => (acc.isPrimary ? { ...acc, isPrimary: false } : acc))
      : prevList;
    setBankAccounts([created, ...demotedList]);

    const uid = getActiveCloudUid();
    if (uid) {
      runCloudMutation(upsertCloudBankAccount(uid, created));
      if (shouldBePrimary) {
        demotedList.forEach((acc, idx) => {
          if (prevList[idx]?.isPrimary) {
            runCloudMutation(upsertCloudBankAccount(uid, acc));
          }
        });
      }
    }
    return created;
  }, [getActiveCloudUid, runCloudMutation]);

  const updateBankAccount = useCallback((id, updatedFields) => {
    if (!id || !updatedFields) return;
    const existing = bankAccountsRef.current.find((a) => a.id === id);
    if (!existing) return;

    const cleanFields = { ...updatedFields };
    if (cleanFields.last4 !== undefined) {
      cleanFields.last4 = String(cleanFields.last4).replace(/\D/g, '').slice(-4).padStart(4, '0');
    }
    if (cleanFields.balance !== undefined) {
      cleanFields.balance = Number(cleanFields.balance) || 0;
    }
    if (cleanFields.ifsc !== undefined) {
      cleanFields.ifsc = String(cleanFields.ifsc).trim().toUpperCase().slice(0, 16);
    }
    const merged = { ...existing, ...cleanFields, id: existing.id };
    const settingPrimary = Boolean(cleanFields.isPrimary);

    setBankAccounts((prev) =>
      prev.map((acc) => {
        if (acc.id === id) return merged;
        return settingPrimary ? { ...acc, isPrimary: false } : acc;
      })
    );

    const uid = getActiveCloudUid();
    if (uid) {
      runCloudMutation(upsertCloudBankAccount(uid, merged));
      if (settingPrimary) {
        bankAccountsRef.current.forEach((acc) => {
          if (acc.id !== id && acc.isPrimary) {
            runCloudMutation(upsertCloudBankAccount(uid, { ...acc, isPrimary: false }));
          }
        });
      }
    }
  }, [getActiveCloudUid, runCloudMutation]);

  const deleteBankAccount = useCallback((id) => {
    if (!id) return;
    setBankAccounts((prev) => prev.filter((acc) => acc.id !== id));
    const uid = getActiveCloudUid();
    if (uid) {
      runCloudMutation(deleteCloudBankAccount(uid, id));
    }
  }, [getActiveCloudUid, runCloudMutation]);

  const totalBankBalance = useMemo(
    () => bankAccounts.reduce((sum, acc) => sum + (Number(acc.balance) || 0), 0),
    [bankAccounts]
  );

  // Continuous Sync-in Balance (< ₹100) & Low Health Score Alert Monitoring
  const updateAlertSettings = useCallback((partial) => {
    if (!partial || typeof partial !== 'object') return;
    setAlertSettings((prev) => ({
      ...prev,
      ...partial,
      lowBalanceThreshold: partial.lowBalanceThreshold !== undefined
        ? Math.max(0, Number(partial.lowBalanceThreshold) || 0)
        : prev.lowBalanceThreshold,
      lowHealthScoreThreshold: partial.lowHealthScoreThreshold !== undefined
        ? Math.min(95, Math.max(10, Number(partial.lowHealthScoreThreshold) || 50))
        : prev.lowHealthScoreThreshold,
    }));
  }, []);

  const balanceHealthStatus = useMemo(() => {
    const balThreshold = Number(alertSettings.lowBalanceThreshold) || 100;
    const healthThreshold = Number(alertSettings.lowHealthScoreThreshold) || 50;
    const hasBankAccounts = bankAccounts.length > 0;
    const hasTransactions = transactions.length > 0;

    const lowBalanceAccounts = bankAccounts.filter((acc) => Number(acc.balance) < balThreshold);
    const isTotalBankLow = hasBankAccounts && totalBankBalance < balThreshold;
    const isNetBalanceLow = hasTransactions && financialSummary.totalBalance < balThreshold;

    const isLowBalance = Boolean(
      alertSettings.lowBalanceEnabled &&
        (hasBankAccounts || hasTransactions) &&
        (lowBalanceAccounts.length > 0 || isTotalBankLow || isNetBalanceLow)
    );

    const isLowHealthScore = Boolean(
      alertSettings.lowHealthScoreEnabled &&
        hasTransactions &&
        financialSummary.healthScore > 0 &&
        financialSummary.healthScore < healthThreshold
    );

    const reasons = [];
    if (isLowBalance) {
      if (lowBalanceAccounts.length > 0) {
        lowBalanceAccounts.forEach((acc) => {
          reasons.push(
            `${acc.bankName} ••${acc.last4} balance (${formatCurrency(acc.balance)}) is below ${formatCurrency(balThreshold)}`
          );
        });
      }
      if (isNetBalanceLow) {
        reasons.push(
          `Synced FinTrack net balance (${formatCurrency(financialSummary.totalBalance)}) is below ${formatCurrency(balThreshold)}`
        );
      } else if (isTotalBankLow && lowBalanceAccounts.length === 0) {
        reasons.push(
          `Combined bank balance (${formatCurrency(totalBankBalance)}) is below ${formatCurrency(balThreshold)}`
        );
      }
    }

    if (isLowHealthScore) {
      reasons.push(
        `Financial Health Score is low at ${financialSummary.healthScore}/100 (target ≥ ${healthThreshold}/100)`
      );
    }

    const alertSignature = isLowBalance || isLowHealthScore
      ? [
          isLowBalance ? 'BAL' : '',
          lowBalanceAccounts.map((a) => String(a.id)).sort().join(','),
          isNetBalanceLow ? 'NET' : '',
          isLowHealthScore ? 'HLTH' : '',
        ].join('|')
      : '';

    const recipientEmail = firebaseUser?.email || currentUser?.email || '';
    const subjectParts = [];
    if (isLowBalance) subjectParts.push(`Low Balance (< ₹${balThreshold})`);
    if (isLowHealthScore) subjectParts.push(`Low Health Score (${financialSummary.healthScore}/100)`);
    const suggestedSubject = subjectParts.length > 0
      ? `FinTrack Alert: ${subjectParts.join(' & ')}`
      : 'FinTrack Financial Status Summary';

    const accountSummaryLines = bankAccounts.length > 0
      ? bankAccounts
          .map(
            (acc) =>
              `- ${acc.bankName} (${acc.accountType}, ••${acc.last4}): ${formatCurrency(acc.balance)}`
          )
          .join('\n')
      : '- No Indian bank accounts linked yet.';

    const suggestedBody = [
      `Namaste ${currentUser?.name || 'there'},`,
      '',
      reasons.length > 0
        ? 'FinTrack detected the following financial alert condition(s):'
        : 'Here is your current FinTrack balance and health score report:',
      ...(reasons.length > 0 ? reasons.map((r) => `• ${r}`) : ['• All balances and health metrics are healthy.']),
      '',
      'Current Synced Snapshot:',
      `• Combined Bank Balance: ${formatCurrency(totalBankBalance)}`,
      `• FinTrack Net Balance: ${formatCurrency(financialSummary.totalBalance)}`,
      `• Monthly Income: ${formatCurrency(financialSummary.totalIncome)}`,
      `• Monthly Expenses: ${formatCurrency(financialSummary.totalExpenses)}`,
      `• Financial Health Score: ${financialSummary.healthScore}/100`,
      '',
      'Indian Bank Accounts:',
      accountSummaryLines,
      '',
      'Sent from FinTrack Alert Monitor.',
    ].join('\n');

    const targetAccountKeys = [];
    if (isLowBalance && lowBalanceAccounts.length > 0) {
      lowBalanceAccounts.forEach((acc) => {
        targetAccountKeys.push(`bank:${acc.id}`);
      });
    }
    const ledgerAccountKey = `ledger:${currentUser?.id || firebaseUser?.uid || 'default'}`;
    if (
      isLowHealthScore ||
      isNetBalanceLow ||
      (isLowBalance && lowBalanceAccounts.length === 0) ||
      targetAccountKeys.length === 0
    ) {
      targetAccountKeys.push(ledgerAccountKey);
    }

    return {
      isLowBalance,
      isLowHealthScore,
      hasAnyAlert: isLowBalance || isLowHealthScore,
      lowBalanceAccounts,
      isTotalBankLow,
      isNetBalanceLow,
      healthScore: financialSummary.healthScore,
      reasons,
      alertSignature,
      recipientEmail,
      suggestedSubject,
      suggestedBody,
      targetAccountKeys,
      ledgerAccountKey,
    };
  }, [
    alertSettings,
    bankAccounts,
    currentUser?.email,
    currentUser?.id,
    currentUser?.name,
    financialSummary,
    firebaseUser?.email,
    firebaseUser?.uid,
    totalBankBalance,
    transactions.length,
  ]);

  const alertQuotaStatus = useMemo(() => {
    const today = getTodayQuotaDateKey();
    const counts = dailyAlertQuota?.date === today ? (dailyAlertQuota.counts || {}) : {};
    const targetKeys = balanceHealthStatus.targetAccountKeys || [balanceHealthStatus.ledgerAccountKey || 'ledger:default'];
    const bankLabelMap = new Map(
      bankAccounts.map((acc) => [`bank:${acc.id}`, `${acc.bankName} ••${acc.last4}`])
    );

    const perAccount = targetKeys.map((key) => {
      const used = Math.max(0, Number(counts[key] || 0));
      const label = key.startsWith('bank:')
        ? (bankLabelMap.get(key) || 'Bank Account')
        : 'FinTrack Account';
      return {
        key,
        label,
        used,
        remaining: Math.max(0, MAX_GMAIL_ALERTS_PER_DAY - used),
        cap: MAX_GMAIL_ALERTS_PER_DAY,
        isCapped: used >= MAX_GMAIL_ALERTS_PER_DAY,
      };
    });

    const eligibleAccountKeys = perAccount.filter((item) => !item.isCapped).map((item) => item.key);
    const isCapReached = perAccount.length > 0 && eligibleAccountKeys.length === 0;
    const referenceItems = eligibleAccountKeys.length > 0
      ? perAccount.filter((item) => !item.isCapped)
      : perAccount;
    const usedToday = referenceItems.length > 0
      ? Math.max(...referenceItems.map((item) => item.used))
      : 0;
    const remainingToday = Math.max(0, MAX_GMAIL_ALERTS_PER_DAY - usedToday);

    return {
      cap: MAX_GMAIL_ALERTS_PER_DAY,
      date: today,
      counts,
      targetAccountKeys: targetKeys,
      eligibleAccountKeys,
      perAccount,
      usedToday,
      remainingToday,
      isCapReached,
    };
  }, [dailyAlertQuota, balanceHealthStatus.targetAccountKeys, balanceHealthStatus.ledgerAccountKey, bankAccounts]);

  const lastTriggeredAlertSigRef = useRef('');
  const [pendingGmailAlert, setPendingGmailAlert] = useState(null);
  const [alertModalOpen, setAlertModalOpen] = useState(false);

  const recordDismissedAlertSignature = useCallback((sig) => {
    if (!sig) return;
    const today = getTodayQuotaDateKey();
    setDismissedAlerts((prev) => {
      const existing = prev?.date === today && Array.isArray(prev.signatures) ? prev.signatures : [];
      if (existing.includes(sig)) return prev?.date === today ? prev : { date: today, signatures: existing };
      return { date: today, signatures: [...existing, sig] };
    });
  }, []);

  useEffect(() => {
    if (!isLoggedIn) {
      setPendingGmailAlert(null);
      setAlertModalOpen(false);
      lastTriggeredAlertSigRef.current = '';
      return;
    }

    if (!balanceHealthStatus.hasAnyAlert) {
      setPendingGmailAlert(null);
      lastTriggeredAlertSigRef.current = '';
      return;
    }

    if (alertQuotaStatus.isCapReached) {
      setPendingGmailAlert(null);
      return;
    }

    const today = getTodayQuotaDateKey();
    const dismissedToday = dismissedAlerts?.date === today && Array.isArray(dismissedAlerts.signatures)
      ? dismissedAlerts.signatures
      : [];

    if (
      balanceHealthStatus.alertSignature &&
      dismissedToday.includes(balanceHealthStatus.alertSignature)
    ) {
      lastTriggeredAlertSigRef.current = balanceHealthStatus.alertSignature;
      return;
    }

    if (
      balanceHealthStatus.alertSignature &&
      balanceHealthStatus.alertSignature !== lastTriggeredAlertSigRef.current
    ) {
      lastTriggeredAlertSigRef.current = balanceHealthStatus.alertSignature;
      // Show a quiet, dismissible banner only — never force open the Gmail sign-in modal automatically
      setPendingGmailAlert({
        signature: balanceHealthStatus.alertSignature,
        isLowBalance: balanceHealthStatus.isLowBalance,
        isLowHealthScore: balanceHealthStatus.isLowHealthScore,
        reasons: balanceHealthStatus.reasons,
        recipientEmail: balanceHealthStatus.recipientEmail,
        subject: balanceHealthStatus.suggestedSubject,
        bodyText: balanceHealthStatus.suggestedBody,
        targetAccountKeys: alertQuotaStatus.eligibleAccountKeys,
        detectedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      });
    }
  }, [isLoggedIn, balanceHealthStatus, alertQuotaStatus, dismissedAlerts]);

  const openGmailAlertReview = useCallback((overrideBody = null, overrideTargetAccountKeys = null) => {
    const resolvedKeys = Array.isArray(overrideTargetAccountKeys) && overrideTargetAccountKeys.length > 0
      ? overrideTargetAccountKeys
      : (alertQuotaStatus.eligibleAccountKeys.length > 0
          ? alertQuotaStatus.eligibleAccountKeys
          : alertQuotaStatus.targetAccountKeys);

    setPendingGmailAlert({
      signature: balanceHealthStatus.alertSignature || `manual-${Date.now()}`,
      isLowBalance: balanceHealthStatus.isLowBalance,
      isLowHealthScore: balanceHealthStatus.isLowHealthScore,
      reasons: balanceHealthStatus.reasons,
      recipientEmail: balanceHealthStatus.recipientEmail,
      subject: balanceHealthStatus.suggestedSubject,
      bodyText: overrideBody || balanceHealthStatus.suggestedBody,
      targetAccountKeys: resolvedKeys,
      detectedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    });
    setAlertModalOpen(true);
  }, [balanceHealthStatus, alertQuotaStatus]);

  const dismissPendingGmailAlert = useCallback(() => {
    setAlertModalOpen(false);
    if (pendingGmailAlert?.signature) {
      recordDismissedAlertSignature(pendingGmailAlert.signature);
      setPendingGmailAlert(null);
    }
  }, [pendingGmailAlert?.signature, recordDismissedAlertSignature]);

  const clearPendingGmailAlertBanner = useCallback(() => {
    setAlertModalOpen(false);
    if (pendingGmailAlert?.signature) {
      recordDismissedAlertSignature(pendingGmailAlert.signature);
    }
    setPendingGmailAlert(null);
  }, [pendingGmailAlert?.signature, recordDismissedAlertSignature]);

  const markGmailAlertSent = useCallback((signature, accountKeys = null) => {
    if (signature) {
      lastTriggeredAlertSigRef.current = signature;
      recordDismissedAlertSignature(signature);
    }
    const keysToIncrement = Array.isArray(accountKeys) && accountKeys.length > 0
      ? accountKeys
      : (alertQuotaStatus.eligibleAccountKeys.length > 0
          ? alertQuotaStatus.eligibleAccountKeys
          : alertQuotaStatus.targetAccountKeys);

    const today = getTodayQuotaDateKey();
    setDailyAlertQuota((prev) => {
      const baseCounts = prev?.date === today && prev.counts ? { ...prev.counts } : {};
      keysToIncrement.forEach((key) => {
        if (!key) return;
        baseCounts[key] = Math.min(MAX_GMAIL_ALERTS_PER_DAY, Number(baseCounts[key] || 0) + 1);
      });
      return { date: today, counts: baseCounts };
    });

    setAlertModalOpen(false);
    setPendingGmailAlert(null);
  }, [alertQuotaStatus, recordDismissedAlertSignature]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const saveOnboarding = useCallback((prefs) => {
    const saved = {
      ...prefs,
      completedAt: new Date().toISOString(),
    };
    setOnboarding(saved);
    setNeedsOnboarding(false);
    try {
      localStorage.setItem(STORAGE_KEY_ONBOARDING, JSON.stringify(saved));
    } catch (err) {
      console.error('Failed to save onboarding preferences:', err);
    }

    // Scale starter budgets proportionally to the user's selected or custom monthly income
    const scaleByRange = {
      'under-20k': 0.4,
      '20k-50k': 0.8,
      '50k-1l': 1.25,
      'over-1l': 2.0,
    };
    let scale = scaleByRange[prefs?.incomeRange];
    if (prefs?.incomeRange === 'custom') {
      const customVal = Number(prefs?.customIncome);
      if (Number.isFinite(customVal) && customVal > 0) {
        scale = Math.max(0.25, Math.min(5, customVal / 45000));
      }
    }
    if (scale) {
      const scaledBudgets = {};
      Object.entries(initialCategoryBudgets).forEach(([cat, val]) => {
        scaledBudgets[cat] = Math.round((val * scale) / 500) * 500;
      });
      setCategoryBudgets((prev) => ({ ...prev, ...scaledBudgets }));
    }
  }, []);

  const skipOnboarding = useCallback(() => {
    setNeedsOnboarding(false);
  }, []);

  const navigateTo = useCallback((page, path) => {
    setIsSidebarOpenMobile(false);
    const pageToPathMap = {
      home: '/',
      onboarding: '/onboarding',
      dashboard: '/dashboard',
      transactions: '/transactions',
      health: '/health',
      aicoach: '/ai-coach',
      scanner: '/receipt-scanner',
      statistics: '/statistics',
      voice: '/voice-finance',
      nospend: '/no-spend',
      jars: '/jars',
      split: '/split',
      subscriptions: '/subscriptions',
      accounts: '/accounts',
      profile: '/profile',
      login: '/login',
      register: '/register',
    };
    const target = path || pageToPathMap[page] || (page === 'home' ? '/' : `/${page}`);
    navigate(target);
  }, [navigate]);

  const toggleSidebar = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsSidebarOpenMobile((prev) => !prev);
    } else {
      setIsSidebarVisible((prev) => !prev);
      setIsSidebarOpenMobile(false);
    }
  }, []);

  const closeMobileSidebar = useCallback(() => {
    setIsSidebarOpenMobile(false);
  }, []);

  const updateProfilePhoto = useCallback((dataUrl) => {
    setProfilePhoto(dataUrl || '');
    try {
      if (dataUrl) localStorage.setItem('fintrack_profile_photo_v1', dataUrl);
      else localStorage.removeItem('fintrack_profile_photo_v1');
    } catch (err) {
      console.error('Failed to persist profile photo:', err);
    }
  }, []);

  const updateUserProfile = useCallback(({ name }) => {
    const cleanName = String(name || '').trim();
    if (!cleanName) return { success: false, error: 'Name cannot be empty.' };

    setCurrentUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, name: cleanName };
      try {
        localStorage.setItem(STORAGE_KEY_CURRENT_USER, JSON.stringify(updated));
      } catch (err) {
        console.error('Failed to save updated current user:', err);
      }
      return updated;
    });

    setUsers((prev) => {
      const updatedUsers = prev.map((u) => {
        if (currentUser && (u.id === currentUser.id || (u.email || '').toLowerCase() === (currentUser.email || '').toLowerCase())) {
          return { ...u, name: cleanName };
        }
        return u;
      });
      try {
        localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(updatedUsers));
      } catch (err) {
        console.error('Failed to save updated users list:', err);
      }
      return updatedUsers;
    });

    const uid = getActiveCloudUid();
    if (uid) {
      runCloudMutation(
        upsertCloudProfile(uid, {
          name: cleanName,
          email: currentUser?.email || firebaseUser?.email || '',
          photoUrl: firebaseUser?.photoURL || '',
        })
      );
    }

    return { success: true };
  }, [currentUser, firebaseUser, getActiveCloudUid, runCloudMutation]);

  const setPinCode = useCallback((code) => {
    const clean = String(code || '').trim();
    if (!/^\d{4}$/.test(clean)) return false;
    setPinCodeState(clean);
    setPinEnabled(true);
    setIsAppLocked(false);
    try {
      localStorage.setItem(STORAGE_KEY_PIN_CODE, clean);
      localStorage.setItem(STORAGE_KEY_PIN_ENABLED, '1');
    } catch (err) {
      console.error('Failed to persist PIN lock:', err);
    }
    return true;
  }, []);

  const disablePin = useCallback(() => {
    setPinCodeState('');
    setPinEnabled(false);
    setIsAppLocked(false);
    try {
      localStorage.removeItem(STORAGE_KEY_PIN_CODE);
      localStorage.removeItem(STORAGE_KEY_PIN_ENABLED);
    } catch (err) {
      console.error('Failed to clear PIN lock:', err);
    }
  }, []);

  const verifyPin = useCallback((input) => {
    return /^\d{4}$/.test(String(input || '')) && String(input) === pinCode;
  }, [pinCode]);

  const unlockApp = useCallback(() => {
    setIsAppLocked(false);
  }, []);

  const lockApp = useCallback(() => {
    if (pinEnabled && /^\d{4}$/.test(pinCode)) {
      setIsAppLocked(true);
    }
  }, [pinEnabled, pinCode]);

  const openAddExpense = useCallback((defaultCategory = 'Food') => {
    setAddExpenseDefaultCategory(defaultCategory);
    setIsAddExpenseOpen(true);
  }, []);

  const closeAddExpense = useCallback(() => {
    setIsAddExpenseOpen(false);
  }, []);

  const signup = useCallback((payload) => {
    if (!payload) return { success: false, error: 'Registration details missing.' };

    const cleanName = (payload.name || payload.fullName || '').trim();
    const cleanEmail = (payload.email || '').trim().toLowerCase();
    const cleanPassword = (payload.password || '').trim();

    if (!cleanName) {
      return { success: false, error: 'Please enter your full name.' };
    }
    if (!cleanEmail) {
      return { success: false, error: 'Please enter your email address.' };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return { success: false, error: 'Please enter a valid email address (e.g. name@domain.com).' };
    }

    if (!cleanPassword || cleanPassword.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters.' };
    }

    // Refresh users from localStorage to avoid race conditions
    let currentUsers = [];
    try {
      const saved = localStorage.getItem(STORAGE_KEY_USERS);
      currentUsers = saved ? JSON.parse(saved) : users;
      if (!Array.isArray(currentUsers)) currentUsers = defaultUsers;
    } catch {
      currentUsers = users;
    }

    const existingUser = currentUsers.find(
      (u) => (u.email || '').toLowerCase() === cleanEmail
    );

    if (existingUser) {
      return {
        success: false,
        error: 'An account with this email already exists. Please sign in instead.',
      };
    }

    const newUser = {
      id: `user_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: cleanName,
      email: cleanEmail,
      password: cleanPassword,
      createdAt: new Date().toISOString(),
    };

    const updatedUsers = [...currentUsers, newUser];
    setUsers(updatedUsers);
    try {
      localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(updatedUsers));
    } catch (err) {
      console.error('Failed to save updated users list:', err);
    }

    // Safe session without password
    const sessionUser = {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      createdAt: newUser.createdAt,
    };

    setCurrentUser(sessionUser);
    setNeedsOnboarding(true);
    setIsLoggedIn(true);
    setIsRegistering(false);
    // Ensure a newly registered account starts clean with ₹0 balance and no demo data
    setTransactions([]);
    setJars([]);
    setSplitGroups([]);
    setSubscriptionsList([]);
    setBankAccounts([]);
    try {
      localStorage.setItem(STORAGE_KEY_CURRENT_USER, JSON.stringify(sessionUser));
    } catch (err) {
      console.error('Failed to save current user session:', err);
    }

    navigateTo('onboarding', '/onboarding');
    return { success: true, user: sessionUser };
  }, [users, navigateTo]);

  const login = useCallback((credentials) => {
    if (!credentials) {
      return { success: false, error: 'Please enter your email and password.' };
    }

    const cleanEmail = (credentials.email || '').trim().toLowerCase();
    const cleanPassword = (credentials.password || '').trim();

    if (!cleanEmail) {
      return { success: false, error: 'Please enter your email address.' };
    }
    if (!cleanPassword) {
      return { success: false, error: 'Please enter your password.' };
    }

    // Refresh users from localStorage
    let currentUsers = [];
    try {
      const saved = localStorage.getItem(STORAGE_KEY_USERS);
      currentUsers = saved ? JSON.parse(saved) : users;
      if (!Array.isArray(currentUsers)) currentUsers = defaultUsers;
    } catch {
      currentUsers = users;
    }

    const foundUser = currentUsers.find(
      (u) => (u.email || '').toLowerCase() === cleanEmail
    );

    if (!foundUser) {
      return {
        success: false,
        error: 'No account found with this email. Please check your spelling or create an account.',
      };
    }

    if (foundUser.password !== cleanPassword) {
      return {
        success: false,
        error: 'Incorrect password. Please try again.',
      };
    }

    const sessionUser = {
      id: foundUser.id,
      name: foundUser.name,
      email: foundUser.email,
      createdAt: foundUser.createdAt,
    };

    setCurrentUser(sessionUser);
    setIsLoggedIn(true);
    setIsRegistering(false);
    // Ensure a newly registered account starts clean with ₹0 balance and no demo data
    setTransactions([]);
    setJars([]);
    setSplitGroups([]);
    setSubscriptionsList([]);
    setBankAccounts([]);
    try {
      localStorage.setItem(STORAGE_KEY_CURRENT_USER, JSON.stringify(sessionUser));
    } catch (err) {
      console.error('Failed to save current user session:', err);
    }

    navigateTo('dashboard', '/dashboard');
    return { success: true, user: sessionUser };
  }, [users, navigateTo]);

  const loginWithGoogle = useCallback(async ({ navigateAfter = true } = {}) => {
    const res = await signInWithGooglePopup();
    if (!res?.success || !res.user) {
      return { success: false, error: res?.error || 'Google sign-in failed.' };
    }

    const fbUser = res.user;
    const sessionUser = {
      id: fbUser.uid,
      name: fbUser.displayName || (fbUser.email ? fbUser.email.split('@')[0] : 'User'),
      email: fbUser.email || '',
      photoUrl: fbUser.photoURL || '',
      provider: 'google',
      createdAt: fbUser.metadata?.creationTime || new Date().toISOString(),
    };

    hydratedUidRef.current = fbUser.uid;
    setCurrentUser(sessionUser);
    setIsLoggedIn(true);
    setIsRegistering(false);
    setNeedsOnboarding(false);
    if (fbUser.photoURL && !profilePhoto) {
      setProfilePhoto(fbUser.photoURL);
    }

    try {
      localStorage.setItem(STORAGE_KEY_CURRENT_USER, JSON.stringify(sessionUser));
    } catch (err) {
      console.error('Failed to save Google session:', err);
    }

    try {
      await upsertCloudProfile(fbUser.uid, {
        name: sessionUser.name,
        email: sessionUser.email,
        photoUrl: sessionUser.photoUrl,
      });
      const cloud = await loadCloudData(fbUser.uid);
      if (cloud) {
        hydrateFromCloud(cloud);
      }
    } catch (error) {
      showToast(formatFriendlyCloudError(error), 'info', 4500);
    }

    if (navigateAfter) {
      navigateTo('dashboard', '/dashboard');
    }
    return { success: true, user: sessionUser, accessToken: res.accessToken || null };
  }, [hydrateFromCloud, loadCloudData, navigateTo, profilePhoto, showToast, signInWithGooglePopup]);

  const syncNowWithCloud = useCallback(async () => {
    if (!firebaseUser?.uid) {
      showToast('Connect your Google account first to enable cloud sync.', 'info');
      return { synced: false };
    }
    const result = await syncSnapshotToCloud({
      profile: {
        name: currentUser?.name || firebaseUser.displayName || 'User',
        email: currentUser?.email || firebaseUser.email || '',
        photoUrl: firebaseUser.photoURL || '',
      },
      settings: {
        currency: 'INR',
        language,
        theme,
        monthlyIncome: Number(onboardingRef.current?.customIncome) || 0,
        categoryBudgets: categoryBudgetsRef.current,
      },
      transactions: transactionsRef.current,
      subscriptions: subscriptionsRef.current,
      jars: jarsRef.current,
      splitGroups: splitGroupsRef.current,
      bankAccounts: bankAccountsRef.current,
    });
    if (result?.synced) {
      if (result.writeCount === 0) {
        showToast('Everything is already up to date in the cloud.', 'info');
      } else {
        showToast(`Synced ${result.writeCount} change${result.writeCount === 1 ? '' : 's'} to Firebase!`, 'success');
      }
    } else if (result?.error) {
      showToast(result.error, 'info', 4500);
    }
    return result;
  }, [currentUser, firebaseUser, language, showToast, syncSnapshotToCloud, theme]);

  const syncSplitGroup = useCallback((group) => {
    const uid = getActiveCloudUid();
    if (uid && group?.id) {
      runCloudMutation(upsertCloudSplitGroup(uid, group));
    }
  }, [getActiveCloudUid, runCloudMutation]);

  const logout = useCallback(() => {
    hydratedUidRef.current = null;
    setCurrentUser(null);
    setNeedsOnboarding(false);
    setIsLoggedIn(false);
    setIsRegistering(false);
    setIsAppLocked(false);
    try {
      localStorage.removeItem(STORAGE_KEY_CURRENT_USER);
    } catch (err) {
      console.error('Failed to remove current user session:', err);
    }
    signOutGoogle().catch(() => {});
    navigateTo('home', '/');
  }, [navigateTo, signOutGoogle]);

  // Value object provided to all consumers
  const value = useMemo(() => ({
    // Transactions & mutations
    transactions,
    setTransactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,

    // Budgets & usage
    categoryBudgets,
    setCategoryBudgets,
    updateCategoryBudget,
    budgetUsage,

    // Derived financial metrics
    financialSummary,
    categoryTotals,
    spendingCategories,
    subscriptions,
    subscriptionsList,
    addSubscription,
    updateSubscription,
    toggleSubscriptionPause,
    renewSubscription,
    insights,
    removeSubscription,
    toasts,
    showToast,
    dismissToast,

    // User accounts & Authentication state & actions
    currentUser,
    setCurrentUser,
    users,
    isLoggedIn,
    setIsLoggedIn,
    isRegistering,
    setIsRegistering,
    signup,
    login,
    loginWithGoogle,
    syncNowWithCloud,
    logout,
    authReady,
    firebaseUser,
    gmailAccessToken,
    hasGmailToken,
    invalidateGmailToken,
    isCloudSyncing,
    cloudError,
    lastSyncedAt,
    hasMoreTransactions,
    isLoadingMoreTransactions,
    loadMoreTransactions,

    // Theme & Onboarding state & actions
    theme,
    setTheme,
    toggleTheme,
    onboarding,
    needsOnboarding,
    saveOnboarding,
    skipOnboarding,
    language,
    setLanguage,

    // Jars & Savings Goals
    jars,
    setJars,
    updateJar,
    depositToJar,
    addJar,
    deleteJar,
    totalJarsSaved,
    totalJarsTarget,

    // Split & Shared Expenses
    splitGroups,
    setSplitGroups,
    syncSplitGroup,

    // Linked Indian Bank Accounts & Alert Monitoring
    bankAccounts,
    setBankAccounts,
    addBankAccount,
    updateBankAccount,
    deleteBankAccount,
    totalBankBalance,
    alertSettings,
    updateAlertSettings,
    balanceHealthStatus,
    alertQuotaStatus,
    maxGmailAlertsPerDay: MAX_GMAIL_ALERTS_PER_DAY,
    pendingGmailAlert,
    alertModalOpen,
    setAlertModalOpen,
    openGmailAlertReview,
    dismissPendingGmailAlert,
    clearPendingGmailAlertBanner,
    markGmailAlertSent,

    // Navigation & UI state & actions
    activePage,
    setActivePage,
    navigateTo,
    isSidebarVisible,
    setIsSidebarVisible,
    isSidebarOpenMobile,
    setIsSidebarOpenMobile,
    isMoreDrawerOpen,
    setIsMoreDrawerOpen,
    profilePhoto,
    updateProfilePhoto,
    updateUserProfile,
    pinEnabled,
    pinCode,
    isAppLocked,
    setPinCode,
    disablePin,
    verifyPin,
    unlockApp,
    lockApp,
    toggleSidebar,
    closeMobileSidebar,
    isAddExpenseOpen,
    setIsAddExpenseOpen,
    addExpenseDefaultCategory,
    setAddExpenseDefaultCategory,
    openAddExpense,
    closeAddExpense,
  }), [
    transactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    categoryBudgets,
    updateCategoryBudget,
    budgetUsage,
    financialSummary,
    categoryTotals,
    spendingCategories,
    subscriptions,
    subscriptionsList,
    addSubscription,
    updateSubscription,
    toggleSubscriptionPause,
    renewSubscription,
    insights,
    removeSubscription,
    toasts,
    showToast,
    dismissToast,
    jars,
    updateJar,
    depositToJar,
    addJar,
    deleteJar,
    totalJarsSaved,
    totalJarsTarget,
    splitGroups,
    syncSplitGroup,
    bankAccounts,
    addBankAccount,
    updateBankAccount,
    deleteBankAccount,
    totalBankBalance,
    alertSettings,
    updateAlertSettings,
    balanceHealthStatus,
    alertQuotaStatus,
    pendingGmailAlert,
    alertModalOpen,
    openGmailAlertReview,
    dismissPendingGmailAlert,
    clearPendingGmailAlertBanner,
    markGmailAlertSent,
    currentUser,
    users,
    isLoggedIn,
    isRegistering,
    signup,
    login,
    loginWithGoogle,
    syncNowWithCloud,
    logout,
    authReady,
    firebaseUser,
    gmailAccessToken,
    hasGmailToken,
    invalidateGmailToken,
    isCloudSyncing,
    cloudError,
    lastSyncedAt,
    hasMoreTransactions,
    isLoadingMoreTransactions,
    loadMoreTransactions,
    theme,
    toggleTheme,
    onboarding,
    needsOnboarding,
    saveOnboarding,
    skipOnboarding,
    language,
    setLanguage,
    activePage,
    navigateTo,
    isSidebarVisible,
    isSidebarOpenMobile,
    isMoreDrawerOpen,
    profilePhoto,
    updateProfilePhoto,
    updateUserProfile,
    pinEnabled,
    pinCode,
    isAppLocked,
    setPinCode,
    disablePin,
    verifyPin,
    unlockApp,
    lockApp,
    toggleSidebar,
    closeMobileSidebar,
    isAddExpenseOpen,
    addExpenseDefaultCategory,
    openAddExpense,
    closeAddExpense,
  ]);

  return (
    <FinanceContext.Provider value={value}>
      {children}
    </FinanceContext.Provider>
  );
}

/**
 * Custom hook to consume the Finance Context.
 * Throws a clear error if invoked outside of FinanceProvider.
 */
export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return context;
}

// Backwards compatibility alias
export const useAppContext = useFinance;
export default FinanceContext;
