import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { formatCurrency } from '../utils/finance';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  defaultUsers as authDefaultUsers,
  STORAGE_KEY_USERS as AUTH_STORAGE_KEY_USERS,
  STORAGE_KEY_CURRENT_USER as AUTH_STORAGE_KEY_CURRENT_USER,
  authenticateUser,
  registerUser,
  logout as logoutAction,
  setCurrentUser as setCurrentUserAction,
  setIsLoggedIn as setIsLoggedInAction,
  setIsRegistering as setIsRegisteringAction,
  selectUsers,
  selectCurrentUser,
  selectIsLoggedIn,
  selectIsRegistering,
} from '../store/slices/authSlice';
import {
  STORAGE_KEY_TRANSACTIONS as TX_STORAGE_KEY_TRANSACTIONS,
  initialTransactions as txInitialTransactions,
  setTransactions as setTransactionsAction,
  addTransaction as addTransactionAction,
  updateTransaction as updateTransactionAction,
  deleteTransaction as deleteTransactionAction,
  selectTransactions,
  selectFinancialSummary,
  selectCategoryTotals,
} from '../store/slices/transactionSlice';

// LocalStorage Keys
export const STORAGE_KEY_TRANSACTIONS = TX_STORAGE_KEY_TRANSACTIONS;
export const STORAGE_KEY_THEME = 'fintrack_theme';
export const STORAGE_KEY_BUDGETS = 'fintrack_budgets';
export const STORAGE_KEY_USERS = AUTH_STORAGE_KEY_USERS;
export const STORAGE_KEY_CURRENT_USER = AUTH_STORAGE_KEY_CURRENT_USER;
export const STORAGE_KEY_JARS = 'fintrack-pro-jars';
export const STORAGE_KEY_SPLIT = 'fintrack-pro-split';
export const STORAGE_KEY_SUBSCRIPTIONS = 'fintrack_subscriptions_v2';
const STORAGE_KEY_CLEAN_START = 'fintrack_clean_start_v1';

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

// Default registered user (re-exported from authSlice)
export const defaultUsers = authDefaultUsers;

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

// Initial Transactions Dataset (re-exported from transactionSlice)
export const initialTransactions = txInitialTransactions;

/**
 * Safely initialize theme preference from localStorage.
 */
function getInitialTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_THEME);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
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

export const FinanceContext = createContext(null);

export function FinanceProvider({ children }) {
  const dispatch = useAppDispatch();

  // 1. Transactions State (Backed by Redux transactionSlice)
  const transactions = useAppSelector(selectTransactions);
  const setTransactions = useCallback((next) => dispatch(setTransactionsAction(next)), [dispatch]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CLEAN_START, '1');
    } catch {
      // ignore
    }
  }, []);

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

  // 3. User Accounts and Authentication State (Backed by Redux authSlice)
  const users = useAppSelector(selectUsers);
  const currentUser = useAppSelector(selectCurrentUser);
  const isLoggedIn = useAppSelector(selectIsLoggedIn);
  const isRegistering = useAppSelector(selectIsRegistering);
  const setCurrentUser = useCallback((user) => dispatch(setCurrentUserAction(user)), [dispatch]);
  const setIsLoggedIn = useCallback((val) => dispatch(setIsLoggedInAction(val)), [dispatch]);
  const setIsRegistering = useCallback((val) => dispatch(setIsRegisteringAction(val)), [dispatch]);

  // 4. UI & Theme State
  const [theme, setTheme] = useState(getInitialTheme);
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
    if (path === '/receipt-scanner' || path === '/scanner') return 'scanner';
    if (path === '/voice-finance' || path === '/voice') return 'voice';
    if (path === '/ai-coach' || path === '/aicoach') return 'aicoach';
    if (path === '/health') return 'health';
    if (path === '/budget') return 'budget';
    if (path === '/no-spend' || path === '/nospend' || path === '/calendar' || path === '/activity-calendar') return 'nospend';
    if (path === '/money-river' || path === '/river') return 'river';
    if (path === '/jars' || path === '/money-jars') return 'jars';
    if (path === '/split' || path === '/split-bill' || path === '/split-bills') return 'split';
    if (path === '/instant-add' || path === '/instant' || path === '/instant-bar') return 'instant-add';
    if (path === '/subscriptions' || path === '/subscription' || path === '/recurring') return 'subscriptions';
    if (path === '/transactions' || path === '/transaction' || path === '/all-transactions') return 'transactions';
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
      dashboard: '/dashboard',
      transactions: '/transactions',
      health: '/health',
      budget: '/budget',
      aicoach: '/ai-coach',
      scanner: '/receipt-scanner',
      voice: '/voice-finance',
      nospend: '/no-spend',
      river: '/money-river',
      jars: '/jars',
      split: '/split',
      subscriptions: '/subscriptions',
      'instant-add': '/instant-add',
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

  // Sync theme with body class, html data-theme, and localStorage
  useEffect(() => {
    document.body.classList.toggle('theme-light', theme === 'light');
    document.body.classList.toggle('theme-dark', theme === 'dark');
    document.documentElement.setAttribute('data-theme', theme);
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

  // Route synchronisation is handled natively by react-router-dom

  // 6. Centralized Transaction Actions (Dispatched via Redux transactionSlice)
  const addTransaction = useCallback((newTx) => {
    if (!newTx) return;
    dispatch(addTransactionAction(newTx));
  }, [dispatch]);

  const updateTransaction = useCallback((id, updatedData) => {
    if (id === undefined || id === null || !updatedData) return;
    dispatch(updateTransactionAction({ id, updatedData }));
  }, [dispatch]);

  const deleteTransaction = useCallback((id) => {
    if (id === undefined || id === null) return;
    dispatch(deleteTransactionAction(id));
  }, [dispatch]);

  const updateCategoryBudget = useCallback((category, amount) => {
    if (!category) return;
    const numericAmount = Math.max(0, Number(amount) || 0);
    setCategoryBudgets((prev) => ({
      ...prev,
      [category]: numericAmount,
    }));
  }, []);

  // 7. Single-source-of-truth Derived Financial Metrics (Redux selectors)
  const financialSummary = useAppSelector(selectFinancialSummary);
  const categoryTotals = useAppSelector(selectCategoryTotals);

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

  const isDemoSubscriptions = useMemo(() => {
    const starterIds = new Set(starterSubscriptions.map((s) => s.id));
    return subscriptions.some((sub) => starterIds.has(sub.id));
  }, [subscriptions]);

  const isDemoJars = useMemo(() => {
    const starterIds = new Set(starterJars.map((j) => j.id));
    return jars.some((jar) => starterIds.has(jar.id));
  }, [jars]);

  const isDemoSplit = useMemo(() => {
    const starterIds = new Set(seedSplitGroups.map((g) => g.id));
    return splitGroups.some((grp) => starterIds.has(grp.id));
  }, [splitGroups]);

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
    return subToAdd;
  }, []);

  const updateSubscription = useCallback((id, updatedFields) => {
    setSubscriptionsList((prev) =>
      prev.map((sub) => (sub.id === id ? { ...sub, ...updatedFields } : sub))
    );
  }, []);

  const toggleSubscriptionPause = useCallback((id) => {
    setSubscriptionsList((prev) =>
      prev.map((sub) => {
        if (sub.id === id) {
          const nextStatus = sub.status === 'paused' ? 'active' : 'paused';
          return { ...sub, status: nextStatus };
        }
        return sub;
      })
    );
  }, []);

  const renewSubscription = useCallback((id) => {
    setSubscriptionsList((prev) =>
      prev.map((sub) => {
        if (sub.id === id) {
          const current = sub.renewalDate ? new Date(sub.renewalDate) : new Date();
          if (sub.cycle === 'yearly') {
            current.setFullYear(current.getFullYear() + 1);
          } else {
            current.setMonth(current.getMonth() + 1);
          }
          const nextDate = current.toISOString().slice(0, 10);
          return {
            ...sub,
            renewalDate: nextDate,
            note: `${sub.category} · renews ${new Date(nextDate).toLocaleDateString('en-US', { day: '2-digit', month: 'short' })}`,
            status: 'active',
          };
        }
        return sub;
      })
    );
  }, []);

  const removeSubscription = useCallback((idOrName) => {
    setSubscriptionsList((prev) => prev.filter((sub) => sub.id !== idOrName && sub.name !== idOrName));
    setDeletedSubscriptions((prev) => new Set([...prev, idOrName]));
  }, []);

  // Jars Action Handlers (Live synced with transactions & state)
  const updateJar = useCallback((id, newSaved, options = {}) => {
    setJars((prev) => {
      const jar = prev.find((j) => j.id === id);
      if (!jar) return prev;
      const prevSaved = Number(jar.saved) || 0;
      const updatedSaved = Math.max(0, Number(newSaved) || 0);
      const delta = updatedSaved - prevSaved;

      if (delta !== 0 && options.logTransaction !== false) {
        addTransaction({
          merchant: delta > 0 ? `Jar Deposit: ${jar.name}` : `Jar Withdrawal: ${jar.name}`,
          amount: -delta,
          category: 'Savings',
          date: new Date().toISOString().split('T')[0],
        });
      }

      return prev.map((j) => (j.id === id ? { ...j, saved: updatedSaved } : j));
    });
  }, [addTransaction]);

  const depositToJar = useCallback((id, amount) => {
    setJars((prev) => {
      const jar = prev.find((j) => j.id === id);
      if (!jar || !amount) return prev;
      const num = Number(amount) || 0;
      const updatedSaved = Math.max(0, (Number(jar.saved) || 0) + num);

      addTransaction({
        merchant: num > 0 ? `Jar Deposit: ${jar.name}` : `Jar Withdrawal: ${jar.name}`,
        amount: -num,
        category: 'Savings',
        date: new Date().toISOString().split('T')[0],
      });

      return prev.map((j) => (j.id === id ? { ...j, saved: updatedSaved } : j));
    });
  }, [addTransaction]);

  const addJar = useCallback((newJar) => {
    setJars((prev) => {
      const COLORS = ['#34d399', '#60a5fa', '#fbbf24', '#f472b6', '#a78bfa', '#fb923c'];
      const created = {
        id: newJar.id || `jar-${Date.now()}`,
        name: newJar.name ? String(newJar.name).trim() : 'Goal',
        emoji: newJar.emoji || '🎯',
        target: Number(newJar.target) || 0,
        saved: Number(newJar.saved) || 0,
        color: newJar.color || COLORS[prev.length % COLORS.length],
      };
      return [...prev, created];
    });
  }, []);

  const deleteJar = useCallback((id) => {
    setJars((prev) => prev.filter((j) => j.id !== id));
  }, []);

  const totalJarsSaved = useMemo(() => jars.reduce((sum, j) => sum + (Number(j.saved) || 0), 0), [jars]);
  const totalJarsTarget = useMemo(() => jars.reduce((sum, j) => sum + (Number(j.target) || 0), 0), [jars]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const navigateTo = useCallback((page, path) => {
    setIsSidebarOpenMobile(false);
    const pageToPathMap = {
      home: '/',
      dashboard: '/dashboard',
      transactions: '/transactions',
      health: '/health',
      budget: '/budget',
      aicoach: '/ai-coach',
      scanner: '/receipt-scanner',
      voice: '/voice-finance',
      nospend: '/no-spend',
      river: '/money-river',
      jars: '/jars',
      split: '/split',
      subscriptions: '/subscriptions',
      'instant-add': '/instant-add',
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

  const openAddExpense = useCallback((defaultCategory = 'Food') => {
    setAddExpenseDefaultCategory(defaultCategory);
    setIsAddExpenseOpen(true);
  }, []);

  const closeAddExpense = useCallback(() => {
    setIsAddExpenseOpen(false);
  }, []);

  const signup = useCallback((payload) => {
    const result = dispatch(registerUser(payload));
    if (!result.success) return result;

    // Ensure a newly registered account starts clean with ₹0 balance and no demo data
    setTransactions([]);
    setJars([]);
    setSplitGroups([]);
    setSubscriptionsList([]);

    navigateTo('dashboard', '/dashboard');
    return result;
  }, [dispatch, navigateTo]);

  const login = useCallback((credentials) => {
    const result = dispatch(authenticateUser(credentials));
    if (!result.success) return result;

    if (!result.isDemoLogin) {
      // Ensure a newly registered account starts clean with ₹0 balance and no demo data
      setTransactions([]);
      setJars([]);
      setSplitGroups([]);
      setSubscriptionsList([]);
    }

    navigateTo('dashboard', '/dashboard');
    return result;
  }, [dispatch, navigateTo]);

  const logout = useCallback(() => {
    dispatch(logoutAction());
    navigateTo('home', '/');
  }, [dispatch, navigateTo]);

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
    isDemoSubscriptions,
    isDemoJars,
    isDemoSplit,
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
    logout,

    // Theme state & actions
    theme,
    setTheme,
    toggleTheme,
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

    // Navigation & UI state & actions
    activePage,
    setActivePage,
    navigateTo,
    isSidebarVisible,
    setIsSidebarVisible,
    isSidebarOpenMobile,
    setIsSidebarOpenMobile,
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
    isDemoSubscriptions,
    isDemoJars,
    isDemoSplit,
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
    currentUser,
    users,
    isLoggedIn,
    isRegistering,
    signup,
    login,
    logout,
    theme,
    toggleTheme,
    language,
    setLanguage,
    activePage,
    navigateTo,
    isSidebarVisible,
    isSidebarOpenMobile,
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
