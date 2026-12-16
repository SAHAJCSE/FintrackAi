import { createSlice, createSelector } from '@reduxjs/toolkit';
import { formatCurrency } from '../../utils/finance.js';
import { readCleanListFromStorage, readStorage, writeStorage } from '../storage.js';
import {
  addTransaction,
  selectTransactions,
  selectFinancialSummary,
  selectCategoryTotals,
} from './transactionSlice.js';

export const STORAGE_KEY_BUDGETS = 'fintrack_budgets';
export const STORAGE_KEY_JARS = 'fintrack-pro-jars';
export const STORAGE_KEY_SPLIT = 'fintrack-pro-split';
export const STORAGE_KEY_SUBSCRIPTIONS = 'fintrack_subscriptions_v2';

export const starterJars = [
  { id: 'jar-emergency', name: 'Emergency fund', emoji: '🛡️', target: 50000, saved: 12500, color: '#34d399' },
  { id: 'jar-travel', name: 'Dream trip', emoji: '✈️', target: 30000, saved: 8400, color: '#60a5fa' },
  { id: 'jar-gadget', name: 'New gadget', emoji: '💻', target: 60000, saved: 18000, color: '#fbbf24' },
];

export const seedSplitGroups = [
  {
    id: 'group-flat',
    name: 'Flatmates',
    emoji: '🏠',
    members: ['You', 'Priya', 'Arjun'],
    expenses: [
      { id: 'e1', title: 'Groceries', amount: 1800, paidBy: 'You', splitAmong: ['You', 'Priya', 'Arjun'], date: '2026-10-20' },
      { id: 'e2', title: 'Wi-Fi bill', amount: 1200, paidBy: 'Priya', splitAmong: ['You', 'Priya', 'Arjun'], date: '2026-10-21' },
    ],
  },
  { id: 'group-trip', name: 'Weekend trip', emoji: '🏖️', members: ['You', 'Kabir', 'Neha'], expenses: [] },
];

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

function getInitialBudgets() {
  try {
    const saved = readStorage(STORAGE_KEY_BUDGETS);
    if (saved === null) return initialCategoryBudgets;
    const parsed = JSON.parse(saved);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { ...initialCategoryBudgets, ...parsed };
    }
    return initialCategoryBudgets;
  } catch {
    return initialCategoryBudgets;
  }
}

const initialState = {
  categoryBudgets: getInitialBudgets(),
  jars: readCleanListFromStorage(STORAGE_KEY_JARS, starterJars),
  splitGroups: readCleanListFromStorage(STORAGE_KEY_SPLIT, seedSplitGroups),
  subscriptionsList: readCleanListFromStorage(STORAGE_KEY_SUBSCRIPTIONS, starterSubscriptions),
  deletedSubscriptions: [],
};

const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState,
  reducers: {
    setCategoryBudgets(state, action) {
      state.categoryBudgets = action.payload || initialCategoryBudgets;
      writeStorage(STORAGE_KEY_BUDGETS, JSON.stringify(state.categoryBudgets));
    },
    updateCategoryBudget(state, action) {
      const { category, amount } = action.payload || {};
      if (!category) return;
      state.categoryBudgets[category] = Math.max(0, Number(amount) || 0);
      writeStorage(STORAGE_KEY_BUDGETS, JSON.stringify(state.categoryBudgets));
    },

    // Subscriptions
    setSubscriptionsList(state, action) {
      state.subscriptionsList = Array.isArray(action.payload) ? action.payload : [];
      writeStorage(STORAGE_KEY_SUBSCRIPTIONS, JSON.stringify(state.subscriptionsList));
    },
    addSubscription(state, action) {
      const newSub = action.payload;
      if (!newSub) return;
      const subToAdd = {
        id: newSub.id || `sub-${Date.now()}`,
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
      state.subscriptionsList = [subToAdd, ...state.subscriptionsList];
      writeStorage(STORAGE_KEY_SUBSCRIPTIONS, JSON.stringify(state.subscriptionsList));
    },
    updateSubscription(state, action) {
      const { id, updatedFields } = action.payload || {};
      state.subscriptionsList = state.subscriptionsList.map((sub) =>
        sub.id === id ? { ...sub, ...updatedFields } : sub
      );
      writeStorage(STORAGE_KEY_SUBSCRIPTIONS, JSON.stringify(state.subscriptionsList));
    },
    toggleSubscriptionPause(state, action) {
      const id = action.payload;
      state.subscriptionsList = state.subscriptionsList.map((sub) => {
        if (sub.id !== id) return sub;
        return { ...sub, status: sub.status === 'paused' ? 'active' : 'paused' };
      });
      writeStorage(STORAGE_KEY_SUBSCRIPTIONS, JSON.stringify(state.subscriptionsList));
    },
    renewSubscription(state, action) {
      const id = action.payload;
      state.subscriptionsList = state.subscriptionsList.map((sub) => {
        if (sub.id !== id) return sub;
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
      });
      writeStorage(STORAGE_KEY_SUBSCRIPTIONS, JSON.stringify(state.subscriptionsList));
    },
    removeSubscription(state, action) {
      const idOrName = action.payload;
      state.subscriptionsList = state.subscriptionsList.filter(
        (sub) => sub.id !== idOrName && sub.name !== idOrName
      );
      if (!state.deletedSubscriptions.includes(idOrName)) {
        state.deletedSubscriptions.push(idOrName);
      }
      writeStorage(STORAGE_KEY_SUBSCRIPTIONS, JSON.stringify(state.subscriptionsList));
    },

    // Jars
    setJars(state, action) {
      state.jars = Array.isArray(action.payload) ? action.payload : [];
      writeStorage(STORAGE_KEY_JARS, JSON.stringify(state.jars));
    },
    setJarSaved(state, action) {
      const { id, saved } = action.payload || {};
      state.jars = state.jars.map((j) => (j.id === id ? { ...j, saved } : j));
      writeStorage(STORAGE_KEY_JARS, JSON.stringify(state.jars));
    },
    addJar(state, action) {
      const newJar = action.payload || {};
      const COLORS = ['#34d399', '#60a5fa', '#fbbf24', '#f472b6', '#a78bfa', '#fb923c'];
      const created = {
        id: newJar.id || `jar-${Date.now()}`,
        name: newJar.name ? String(newJar.name).trim() : 'Goal',
        emoji: newJar.emoji || '🎯',
        target: Number(newJar.target) || 0,
        saved: Number(newJar.saved) || 0,
        color: newJar.color || COLORS[state.jars.length % COLORS.length],
      };
      state.jars.push(created);
      writeStorage(STORAGE_KEY_JARS, JSON.stringify(state.jars));
    },
    deleteJar(state, action) {
      const id = action.payload;
      state.jars = state.jars.filter((j) => j.id !== id);
      writeStorage(STORAGE_KEY_JARS, JSON.stringify(state.jars));
    },

    // Split Groups
    setSplitGroups(state, action) {
      state.splitGroups = Array.isArray(action.payload) ? action.payload : [];
      writeStorage(STORAGE_KEY_SPLIT, JSON.stringify(state.splitGroups));
    },

    resetDashboardData(state) {
      state.jars = [];
      state.splitGroups = [];
      state.subscriptionsList = [];
      state.deletedSubscriptions = [];
      writeStorage(STORAGE_KEY_JARS, '[]');
      writeStorage(STORAGE_KEY_SPLIT, '[]');
      writeStorage(STORAGE_KEY_SUBSCRIPTIONS, '[]');
    },
  },
});

export const {
  setCategoryBudgets,
  updateCategoryBudget,
  setSubscriptionsList,
  addSubscription,
  updateSubscription,
  toggleSubscriptionPause,
  renewSubscription,
  removeSubscription,
  setJars,
  setJarSaved,
  addJar,
  deleteJar,
  setSplitGroups,
  resetDashboardData,
} = dashboardSlice.actions;

// Thunks that keep Jars and Transactions synchronized
export const updateJarWithTransaction = (id, newSaved, options = {}) => (dispatch, getState) => {
  const jar = getState().dashboard.jars.find((j) => j.id === id);
  if (!jar) return;
  const prevSaved = Number(jar.saved) || 0;
  const updatedSaved = Math.max(0, Number(newSaved) || 0);
  const delta = updatedSaved - prevSaved;

  dispatch(setJarSaved({ id, saved: updatedSaved }));
  if (delta !== 0 && options.logTransaction !== false) {
    dispatch(addTransaction({
      merchant: delta > 0 ? `Jar Deposit: ${jar.name}` : `Jar Withdrawal: ${jar.name}`,
      amount: -delta,
      category: 'Savings',
      date: new Date().toISOString().split('T')[0],
    }));
  }
};

export const depositToJarWithTransaction = (id, amount) => (dispatch, getState) => {
  const jar = getState().dashboard.jars.find((j) => j.id === id);
  if (!jar || !amount) return;
  const num = Number(amount) || 0;
  const updatedSaved = Math.max(0, (Number(jar.saved) || 0) + num);

  dispatch(setJarSaved({ id, saved: updatedSaved }));
  dispatch(addTransaction({
    merchant: num > 0 ? `Jar Deposit: ${jar.name}` : `Jar Withdrawal: ${jar.name}`,
    amount: -num,
    category: 'Savings',
    date: new Date().toISOString().split('T')[0],
  }));
};

// Selectors
export const selectCategoryBudgets = (state) => state.dashboard.categoryBudgets;
export const selectJars = (state) => state.dashboard.jars;
export const selectSplitGroups = (state) => state.dashboard.splitGroups;
export const selectSubscriptionsList = (state) => state.dashboard.subscriptionsList;
const selectDeletedSubscriptions = (state) => state.dashboard.deletedSubscriptions;

export const selectSpendingCategories = createSelector(
  [selectCategoryTotals],
  (categoryTotals) => [
    { id: 'rent', icon: 'RE', name: 'Rent', amount: formatCurrency(categoryTotals['Rent'] || 0), subtext: 'Spent this month', colorClass: 'tile-blue' },
    { id: 'transport', icon: 'TR', name: 'Transport', amount: formatCurrency(categoryTotals['Transport'] || 0), subtext: 'Spent this month', colorClass: 'tile-pink' },
    { id: 'food', icon: 'FD', name: 'Food & Groceries', amount: formatCurrency(categoryTotals['Food'] || 0), subtext: 'Spent this month', colorClass: 'tile-lime' },
    { id: 'health', icon: 'HL', name: 'Health', amount: formatCurrency(categoryTotals['Health'] || 0), subtext: 'Spent this month', colorClass: 'tile-cyan' },
    { id: 'personal', icon: 'PE', name: 'Personal', amount: formatCurrency(categoryTotals['Personal'] || 0), subtext: 'Spent this month', colorClass: 'tile-purple' },
    { id: 'entertainment', icon: 'EN', name: 'Entertainment', amount: formatCurrency(categoryTotals['Entertainment'] || 0), subtext: 'Spent this month', colorClass: 'tile-orange' },
    { id: 'utilities', icon: 'UT', name: 'Utilities', amount: formatCurrency(categoryTotals['Utilities'] || 0), subtext: 'Spent this month', colorClass: 'tile-blue-light' },
    { id: 'emergency', icon: 'EM', name: 'Emergency', amount: formatCurrency(categoryTotals['Emergency'] || 0), subtext: 'Saved this month', colorClass: 'tile-red' },
    { id: 'hospital', icon: 'HO', name: 'Hospital', amount: formatCurrency(categoryTotals['Hospital'] || 0), subtext: 'Spent this month', colorClass: 'tile-cyan' },
    { id: 'others', icon: '⋯', name: 'Others', amount: formatCurrency((categoryTotals['Others'] || 0) + (categoryTotals['Shopping'] || 0)), subtext: 'Spent this month', colorClass: 'tile-green' },
  ]
);

export const selectBudgetUsage = createSelector(
  [selectCategoryTotals, selectCategoryBudgets],
  (categoryTotals, categoryBudgets) => {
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
  }
);

export const selectInsights = createSelector(
  [selectTransactions, selectFinancialSummary, selectCategoryTotals, selectBudgetUsage],
  (transactions, financialSummary, categoryTotals, budgetUsage) => {
    if (!transactions || transactions.length === 0) {
      return [
        'No transactions recorded yet. Add your income and expenses to unlock live AI financial coaching.',
        'Set up monthly budgets for Food, Rent, and Transport to monitor overspending.',
        'Track daily expenses consistently to boost your Financial Health Score.',
      ];
    }

    const list = [];
    if (financialSummary.savingsRate >= 20) {
      list.push(`Strong savings rate of ${financialSummary.savingsRate}% this period. Your savings goal is on track.`);
    } else if (financialSummary.savingsRate > 0) {
      list.push(`Current savings rate is ${financialSummary.savingsRate}%. Increasing savings above 20% strengthens cash flow.`);
    } else if (financialSummary.totalExpenses > 0) {
      list.push(`Expenses exceed income this period (${formatCurrency(financialSummary.totalExpenses)} spent vs ${formatCurrency(financialSummary.totalIncome)} earned). Consider cutting discretionary spending.`);
    }

    const sortedCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
    if (sortedCategories.length > 0 && sortedCategories[0][1] > 0) {
      const [topCategory, topAmount] = sortedCategories[0];
      const pctOfTotal = financialSummary.totalExpenses > 0
        ? Math.round((topAmount / financialSummary.totalExpenses) * 100)
        : 0;
      list.push(`${topCategory} is your highest spending category at ${formatCurrency(topAmount)} (${pctOfTotal}% of total spend).`);
    }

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
  }
);

export const selectSubscriptions = createSelector(
  [selectSubscriptionsList, selectDeletedSubscriptions],
  (subscriptionsList, deletedSubscriptions) => {
    const deletedSet = new Set(deletedSubscriptions);
    return subscriptionsList
      .filter((sub) => !deletedSet.has(sub.name) && !deletedSet.has(sub.id))
      .map((sub) => ({
        ...sub,
        value: sub.value || `₹${Number(sub.amount || 0).toLocaleString('en-IN')}`,
        note: sub.note || `${sub.category} · renews ${sub.renewalDate || ''}`,
      }));
  }
);

export const selectIsDemoSubscriptions = createSelector([selectSubscriptions], (subscriptions) => {
  const starterIds = new Set(starterSubscriptions.map((s) => s.id));
  return subscriptions.some((sub) => starterIds.has(sub.id));
});

export const selectIsDemoJars = createSelector([selectJars], (jars) => {
  const starterIds = new Set(starterJars.map((j) => j.id));
  return jars.some((jar) => starterIds.has(jar.id));
});

export const selectIsDemoSplit = createSelector([selectSplitGroups], (splitGroups) => {
  const starterIds = new Set(seedSplitGroups.map((g) => g.id));
  return splitGroups.some((grp) => starterIds.has(grp.id));
});

export const selectTotalJarsSaved = createSelector([selectJars], (jars) =>
  jars.reduce((sum, j) => sum + (Number(j.saved) || 0), 0)
);

export const selectTotalJarsTarget = createSelector([selectJars], (jars) =>
  jars.reduce((sum, j) => sum + (Number(j.target) || 0), 0)
);

export default dashboardSlice.reducer;
