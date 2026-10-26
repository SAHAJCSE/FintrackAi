import React, { useState, useEffect } from 'react';
import HomePage from './components/HomePage';
import Login from './components/Login';
import CreateAccount from './components/CreateAccount';
import Sidebar from './components/Sidebar';
import Panel from './components/Panel';
import ListRow from './components/ListRow';
import LatestTransactions from './components/LatestTransactions';
import AddExpense from './components/AddExpense';
import AiCoach from './components/AiCoach';
import FinancialHealth from './components/FinancialHealth';
import BudgetPrediction from './components/BudgetPrediction';
import ReceiptScanner from './components/ReceiptScanner';
import SpendingCard from './components/SpendingCard';
import Jars from './components/Jars';
import Split from './components/Split';
import MoneyRiver from './components/MoneyRiver';
import { calculateFinancialSummary, getCategoryTotals, formatCurrency } from './utils/finance';

// AI insights
const initialInsights = [
  'You spent 61% of your monthly budget. Nice pace — keep dining under ₹4,000.',
  'Dining out is 38% above your 3-month average this week.',
  'Moving ₹5,000 on payday keeps your savings goal on track.',
];

// Subscriptions
const initialSubscriptions = [
  { name: 'JioCinema Premium', note: 'Entertainment · renews 14 Oct', value: '₹149' },
  { name: 'Cult.fit Gym', note: 'Fitness · renews 02 Oct', value: '₹1,499' },
  { name: 'Hotstar Super', note: 'Not opened in 40 days', value: '₹299' },
];

// Bills
const initialBills = [
  { name: 'House Rent', note: 'Due 03 Oct', value: '₹14,539' },
  { name: 'Electricity (BSES)', note: 'Due 09 Oct', value: '₹1,850' },
  { name: 'Airtel Broadband', note: 'Due 17 Oct', value: '₹999' },
];

// Investments
const initialInvestments = [
  { name: 'Nifty 50 Index Fund', note: 'Balanced · moderate risk', value: '12.4% / yr', isPositive: true },
  { name: 'Tata Digital India Fund', note: 'Growth · higher risk', value: '18.2% / yr', isPositive: true },
  { name: 'HDFC Corporate Bond', note: 'Income · low risk', value: '7.1% / yr', isPositive: true },
];

// Initial Transactions Dataset - calibrated to October 2026 reference figures
const initialTransactions = [
  { id: 1, merchant: 'Monthly Salary', amount: 45000, category: 'Income', date: '2026-10-01' },
  { id: 2, merchant: 'House Rent', amount: -14539, category: 'Home', date: '2026-10-03' },
  { id: 3, merchant: 'Swiggy & Dining', amount: -3890, category: 'Food', date: '2026-10-12' },
  { id: 4, merchant: 'BigBasket Groceries', amount: -2300, category: 'Groceries', date: '2026-10-15' },
  { id: 5, merchant: 'Apollo Pharmacy & Gym', amount: -1819, category: 'Health', date: '2026-10-18' },
  { id: 6, merchant: 'Zara & Shopping', amount: -1630, category: 'Shopping', date: '2026-10-20' },
  { id: 7, merchant: 'Netflix & Movie Night', amount: -1627, category: 'Fun', date: '2026-10-21' },
  { id: 8, merchant: 'Uber & Transport', amount: -1310, category: 'Transport', date: '2026-10-22' },
  { id: 9, merchant: 'Udemy Course', amount: -390, category: 'Learning', date: '2026-10-24' },
  { id: 10, merchant: 'Swiggy Delivery', amount: -850, category: 'Food', date: '2026-09-10' },
  { id: 11, merchant: 'Salary', amount: 45000, category: 'Income', date: '2026-09-01' },
  { id: 12, merchant: 'Flipkart', amount: -1299, category: 'Shopping', date: '2026-09-28' },
  { id: 13, merchant: 'Electricity (BSES)', amount: -1850, category: 'Bills', date: '2026-09-09' },
  { id: 14, merchant: 'Airtel Broadband', amount: -999, category: 'Bills', date: '2026-09-17' },
];

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [userEmail, setUserEmail] = useState('helloworld@gmail.com');
  const [transactions, setTransactions] = useState(initialTransactions);
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [addExpenseDefaultCategory, setAddExpenseDefaultCategory] = useState('Food');
  const [theme, setTheme] = useState('dark');
  const [activePage, setActivePage] = useState('home');
  const [isSidebarVisible, setIsSidebarVisible] = useState(true);
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);

  // Extract username dynamically from login email prefix (e.g. helloworld@gmail.com -> helloworld)
  const userName = userEmail && userEmail.includes('@')
    ? userEmail.trim().split('@')[0]
    : (userEmail || 'helloworld');

  // Track which bills are paid or deleted
  const [paidBills, setPaidBills] = useState(new Set());
  const [deletedBills, setDeletedBills] = useState(new Set());
  // Track which subscriptions are deleted
  const [deletedSubscriptions, setDeletedSubscriptions] = useState(new Set());

  // Derive single-source-of-truth financial metrics
  const financialSummary = calculateFinancialSummary(transactions);
  const categoryTotals = getCategoryTotals(transactions);

  // Derive bill reminders from transactions (Bills/Home category).
  // Hide deleted bills and mark paid bills.
  const billReminders = transactions
    .filter((t) => (t.category === 'Bills' || t.category === 'Home' || t.merchant.toLowerCase().includes('rent')) && !deletedBills.has(t.id))
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .map((t) => ({
      id: t.id,
      name: t.merchant,
      note: `Due ${new Date(t.date).toLocaleDateString('en-US', { day: '2-digit', month: 'short' })}`,
      value: formatCurrency(t.amount),
      paid: paidBills.has(t.id),
    }));

  // Bill actions
  const markBillPaid = (id) => setPaidBills((prev) => new Set([...prev, id]));
  const removeBill = (id) => setDeletedBills((prev) => new Set([...prev, id]));

  // Subscription actions
  const removeSubscription = (name) =>
    setDeletedSubscriptions((prev) => new Set([...prev, name]));

  // Safe handler to append a new transaction object to transactions state array
  const handleAddTransaction = (newTx) => {
    setTransactions((prev) => {
      const currentArr = Array.isArray(prev) ? prev : [];
      const formattedTx = {
        id: Date.now(),
        merchant: newTx.merchant || 'Expense',
        amount: typeof newTx.amount === 'number' ? newTx.amount : -Math.abs(Number(newTx.amount) || 0),
        category: newTx.category || 'Food',
        date: newTx.date || new Date().toISOString().split('T')[0],
      };
      return [formattedTx, ...currentArr];
    });
  };

  // Delete transaction handler
  const handleDeleteTransaction = (id) => {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  // Centralized login success handler setting the authenticated user's email
  const handleLoginSuccess = (email) => {
    if (email && typeof email === 'string') {
      setUserEmail(email);
    }
    setIsLoggedIn(true);
    setIsRegistering(false);
    navigateTo('dashboard', '/dashboard');
  };

  // Dynamic spending categories array reconciled with actual transaction totals without arbitrary fallbacks
  const spendingCategories = [
    {
      id: 'rent',
      icon: '🏠',
      name: 'Rent & Housing',
      amount: formatCurrency((categoryTotals['Home'] || 0) + (categoryTotals['Rent'] || 0)),
      subtext: 'Spent this month',
      colorClass: 'tile-blue',
    },
    {
      id: 'transport',
      icon: '🚌',
      name: 'Transport',
      amount: formatCurrency(categoryTotals['Transport'] || 0),
      subtext: 'Spent this month',
      colorClass: 'tile-pink',
    },
    {
      id: 'food',
      icon: '🍴',
      name: 'Food & Dining',
      amount: formatCurrency(categoryTotals['Food'] || 0),
      subtext: 'Spent this month',
      colorClass: 'tile-lime',
    },
    {
      id: 'groceries',
      icon: '🥬',
      name: 'Groceries',
      amount: formatCurrency(categoryTotals['Groceries'] || 0),
      subtext: 'Spent this month',
      colorClass: 'tile-green',
    },
    {
      id: 'health',
      icon: '❤️',
      name: 'Health & Pharmacy',
      amount: formatCurrency(categoryTotals['Health'] || 0),
      subtext: 'Spent this month',
      colorClass: 'tile-cyan',
    },
    {
      id: 'shopping',
      icon: '🛍️',
      name: 'Shopping & Retail',
      amount: formatCurrency(categoryTotals['Shopping'] || 0),
      subtext: 'Spent this month',
      colorClass: 'tile-purple',
    },
    {
      id: 'entertainment',
      icon: '🎮',
      name: 'Entertainment & Fun',
      amount: formatCurrency((categoryTotals['Fun'] || 0) + (categoryTotals['Entertainment'] || 0)),
      subtext: 'Spent this month',
      colorClass: 'tile-orange',
    },
    {
      id: 'utilities',
      icon: '⚡',
      name: 'Bills & Utilities',
      amount: formatCurrency((categoryTotals['Bills'] || 0) + (categoryTotals['Utilities'] || 0)),
      subtext: 'Spent this month',
      colorClass: 'tile-blue-light',
    },
    {
      id: 'learning',
      icon: '📚',
      name: 'Learning & Courses',
      amount: formatCurrency(categoryTotals['Learning'] || 0),
      subtext: 'Spent this month',
      colorClass: 'tile-cyan',
    },
    {
      id: 'others',
      icon: '⋯',
      name: 'Other & Personal',
      amount: formatCurrency((categoryTotals['Other'] || 0) + (categoryTotals['Personal'] || 0) + (categoryTotals['Others'] || 0)),
      subtext: 'Spent this month',
      colorClass: 'tile-green',
    },
  ];

  // Quick-add expense shortcut: press N or Ctrl/Cmd + Shift + E while signed in.
  useEffect(() => {
    const onKeyDown = (event) => {
      const target = event.target;
      const typing = target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
      if (!isLoggedIn || activePage !== 'dashboard' || typing || isAddExpenseOpen || event.altKey) return;
      if ((event.key.toLowerCase() === 'n' && !event.ctrlKey && !event.metaKey) ||
          ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'e')) {
        event.preventDefault();
        setAddExpenseDefaultCategory('Food');
        setIsAddExpenseOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLoggedIn, isAddExpenseOpen, activePage]);

  // Sync theme with body class
  useEffect(() => {
    document.body.className = theme === 'light' ? 'theme-light' : 'theme-dark';
  }, [theme]);

  // Check URL path on mount & popstate
  useEffect(() => {
    const syncRouteFromPath = () => {
      const path = window.location.pathname;
      if (path === '/receipt-scanner') {
        setActivePage('scanner');
      } else if (path === '/ai-coach') {
        setActivePage('aicoach');
      } else if (path === '/health') {
        setActivePage('health');
      } else if (path === '/river' || path === '/money-river') {
        setActivePage('river');
      } else if (path === '/budget') {
        setActivePage('river');
      } else if (path === '/jars') {
        setActivePage('jars');
      } else if (path === '/split') {
        setActivePage('split');
      } else if (path === '/dashboard') {
        setActivePage('dashboard');
      } else if (path === '/login') {
        setActivePage('login');
      } else if (path === '/register') {
        setActivePage('register');
      } else {
        setActivePage('home');
      }
    };

    syncRouteFromPath();
    window.addEventListener('popstate', syncRouteFromPath);
    return () => window.removeEventListener('popstate', syncRouteFromPath);
  }, []);

  const navigateTo = (page, path) => {
    setActivePage(page);
    setIsSidebarOpenMobile(false);
    if (window.history && window.history.pushState) {
      window.history.pushState({}, '', path);
    }
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const toggleSidebar = () => {
    setIsSidebarVisible((prev) => !prev);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsSidebarOpenMobile((prev) => !prev);
    } else {
      setIsSidebarOpenMobile(false);
    }
  };

  // 1. Dedicated Minimal Animated Home Page (Public Landing - Shown before login)
  if (activePage === 'home') {
    return (
      <HomePage
        onNavigateToDashboard={() => {
          if (!isLoggedIn) {
            navigateTo('login', '/login');
          } else {
            navigateTo('dashboard', '/dashboard');
          }
        }}
        onNavigateToLogin={() => navigateTo('login', '/login')}
        onNavigateToScanner={() => {
          if (!isLoggedIn) {
            navigateTo('login', '/login');
          } else {
            navigateTo('scanner', '/receipt-scanner');
          }
        }}
        onNavigateToAiCoach={() => {
          if (!isLoggedIn) {
            navigateTo('login', '/login');
          } else {
            navigateTo('aicoach', '/ai-coach');
          }
        }}
        onLogout={() => {
          setIsLoggedIn(false);
          navigateTo('home', '/');
        }}
        theme={theme}
        onToggleTheme={toggleTheme}
        isLoggedIn={isLoggedIn}
        transactions={transactions}
        onAddTransaction={handleAddTransaction}
        onDeleteTransaction={handleDeleteTransaction}
        financialSummary={financialSummary}
        categoryTotals={categoryTotals}
        userName={userName}
      />
    );
  }

  // 2. Authentication Gate: If not logged in, user MUST sign in before seeing Dashboard & features
  if (!isLoggedIn) {
    if (activePage === 'register' || isRegistering) {
      return (
        <CreateAccount
          onLogin={handleLoginSuccess}
          onBackToLogin={() => {
            setIsRegistering(false);
            navigateTo('login', '/login');
          }}
          onBackToHome={() => navigateTo('home', '/')}
        />
      );
    }
    return (
      <Login
        onLogin={handleLoginSuccess}
        onNavigateToCreateAccount={() => {
          setIsRegistering(true);
          navigateTo('register', '/register');
        }}
        onBackToHome={() => navigateTo('home', '/')}
      />
    );
  }

  // Common navigation handlers for Sidebar (Authenticated session)
  const sidebarProps = {
    activePage: activePage === 'home' ? 'home' : (activePage === 'dashboard' ? 'dashboard' : activePage),
    theme,
    isVisible: isSidebarVisible,
    isOpenMobile: isSidebarOpenMobile,
    onCloseMobile: () => setIsSidebarOpenMobile(false),
    onToggleTheme: toggleTheme,
    onHomeClick: () => navigateTo('home', '/'),
    onDashboardClick: () => navigateTo('dashboard', '/dashboard'),
    onRiverClick: () => navigateTo('river', '/river'),
    onBudgetClick: () => navigateTo('river', '/river'),
    onHealthClick: () => navigateTo('health', '/health'),
    onJarsClick: () => navigateTo('jars', '/jars'),
    onSplitClick: () => navigateTo('split', '/split'),
    onAiCoachClick: () => navigateTo('aicoach', '/ai-coach'),
    onReceiptScannerClick: () => navigateTo('scanner', '/receipt-scanner'),
    onLogout: () => {
      setIsLoggedIn(false);
      navigateTo('home', '/');
    },
  };

  // Dedicated Receipt Scanner page
  if (activePage === 'scanner') {
    return (
      <div className="dashboard-container receipt-scanner-page">
        {isSidebarOpenMobile && (
          <div className="sidebar-backdrop" onClick={() => setIsSidebarOpenMobile(false)} />
        )}
        <Sidebar {...sidebarProps} />
        <main className="receipt-scanner-main">
          <ReceiptScanner
            onBackToDashboard={() => navigateTo('dashboard', '/dashboard')}
            onAddExpense={handleAddTransaction}
            onToggleSidebar={toggleSidebar}
          />
        </main>
      </div>
    );
  }

  // Full-screen AI Coach page
  if (activePage === 'aicoach') {
    return (
      <div className="dashboard-container ai-coach-page">
        {isSidebarOpenMobile && (
          <div className="sidebar-backdrop" onClick={() => setIsSidebarOpenMobile(false)} />
        )}
        <Sidebar {...sidebarProps} />
        <main className="ai-coach-main">
          <div className="view-header-bar">
            <button
              type="button"
              className="sidebar-toggle-btn"
              onClick={toggleSidebar}
              title="Toggle Sidebar Menu"
            >
              ☰
            </button>
            <button
              type="button"
              className="btn-primary ai-coach-back"
              onClick={() => navigateTo('dashboard', '/dashboard')}
            >
              ← Back to Dashboard
            </button>
          </div>
          <AiCoach transactions={transactions} />
        </main>
      </div>
    );
  }

  // Full-screen Financial Health page
  if (activePage === 'health') {
    return (
      <div className="dashboard-container health-page">
        {isSidebarOpenMobile && (
          <div className="sidebar-backdrop" onClick={() => setIsSidebarOpenMobile(false)} />
        )}
        <Sidebar {...sidebarProps} />
        <main className="health-main">
          <div className="view-header-bar">
            <button
              type="button"
              className="sidebar-toggle-btn"
              onClick={toggleSidebar}
              title="Toggle Sidebar Menu"
            >
              ☰
            </button>
            <button
              type="button"
              className="btn-primary health-back"
              onClick={() => navigateTo('dashboard', '/dashboard')}
            >
              ← Back to Dashboard
            </button>
          </div>
          <FinancialHealth transactions={transactions} />
        </main>
      </div>
    );
  }

  // Full-screen Money River Page (Screenshot 2)
  if (activePage === 'river' || activePage === 'budget') {
    return (
      <div className="dashboard-container budget-page">
        {isSidebarOpenMobile && (
          <div className="sidebar-backdrop" onClick={() => setIsSidebarOpenMobile(false)} />
        )}
        <Sidebar {...sidebarProps} />
        <main className="budget-main">
          <div className="view-header-bar">
            <button
              type="button"
              className="sidebar-toggle-btn"
              onClick={toggleSidebar}
              title="Toggle Sidebar Menu"
            >
              ☰
            </button>
            <button
              type="button"
              className="btn-primary budget-back"
              onClick={() => navigateTo('dashboard', '/dashboard')}
            >
              ← Back to Dashboard
            </button>
          </div>
          <MoneyRiver transactions={transactions} />
        </main>
      </div>
    );
  }

  if (activePage === 'jars') {
    return (
      <div className="dashboard-container pf-app-shell">
        {isSidebarOpenMobile && <div className="sidebar-backdrop" onClick={() => setIsSidebarOpenMobile(false)} />}
        <Sidebar {...sidebarProps} />
        <div className="pf-content">
          <div className="pf-top-actions">
            <button type="button" className="sidebar-toggle-btn" onClick={toggleSidebar}>☰</button>
            <button type="button" className="btn-secondary" onClick={() => navigateTo('dashboard', '/dashboard')}>← Back to Dashboard</button>
          </div>
          <Jars />
        </div>
      </div>
    );
  }

  if (activePage === 'split') {
    return (
      <div className="dashboard-container pf-app-shell">
        {isSidebarOpenMobile && <div className="sidebar-backdrop" onClick={() => setIsSidebarOpenMobile(false)} />}
        <Sidebar {...sidebarProps} />
        <div className="pf-content">
          <div className="pf-top-actions">
            <button type="button" className="sidebar-toggle-btn" onClick={toggleSidebar}>☰</button>
            <button type="button" className="btn-secondary" onClick={() => navigateTo('dashboard', '/dashboard')}>← Back to Dashboard</button>
          </div>
          <Split />
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      {isSidebarOpenMobile && (
        <div className="sidebar-backdrop" onClick={() => setIsSidebarOpenMobile(false)} />
      )}
      {isAddExpenseOpen && (
        <AddExpense
          transactions={transactions}
          setTransactions={setTransactions}
          onClose={() => setIsAddExpenseOpen(false)}
          defaultCategory={addExpenseDefaultCategory}
        />
      )}
      <Sidebar {...sidebarProps} />

      <main className="main-content">
        {/* Top Header */}
        <header className="dashboard-header">
          <div className="header-left">
            {/* Universal Sidebar Toggle Icon Button */}
            <button
              type="button"
              className="sidebar-toggle-btn"
              onClick={toggleSidebar}
              title="Toggle Sidebar Menu"
            >
              ☰
            </button>

            {/* Top-Left Theme Changes Button */}
            <button
              type="button"
              className="theme-toggle-btn"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
            >
              {theme === 'dark' ? '☀️ Light Theme' : '🌙 Dark Theme'}
            </button>
            <div>
              <h1 className="header-title">Welcome {userName}!</h1>
              <p className="header-subtitle">Your AI financial coach — October overview</p>
            </div>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => navigateTo('home', '/')}
              title="Return to Home Landing Page"
            >
              🏠 Home
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => navigateTo('scanner', '/receipt-scanner')}
            >
              🧾 Scan Receipt
            </button>
            <button type="button" className="btn-primary" onClick={() => { setAddExpenseDefaultCategory('Food'); setIsAddExpenseOpen(true); }}>
              + Quick add <span className="pf-shortcut-hint">N</span>
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setIsLoggedIn(false);
                navigateTo('home', '/');
              }}
              title="Log out of FinTrack AI"
              style={{ color: '#f87171', borderColor: 'rgba(248, 113, 113, 0.3)' }}
            >
              Logout
            </button>
          </div>
        </header>

        {/* Dashboard Grid */}
        <div className="dashboard-grid">
          {/* Left / Middle Columns */}
          <div className="grid-left-col">
            {/* Top 2 Cards: Score & Balance */}
            <div className="two-cards-row">
              <Panel title="Financial health score" action="Read all" onAction={() => navigateTo('health', '/health')}>
                <div className="score-row">
                  <span className="score-number">{financialSummary.healthScore}</span>
                  <span className="score-badge text-success">+8 this month</span>
                </div>
                <div className="progress-bar-container">
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${Math.min(Math.max(financialSummary.healthScore, 5), 100)}%` }}
                  ></div>
                </div>
                <p className="score-note">
                  {financialSummary.healthScore >= 75
                    ? 'Strong — savings and cash flow look healthy.'
                    : 'Moderate — monitor discretionary spending.'}
                </p>
              </Panel>

              <Panel title="Total balance">
                <p className={`balance-number ${financialSummary.totalBalance < 0 ? 'text-danger' : ''}`}>
                  {formatCurrency(financialSummary.totalBalance)}
                </p>
                <div className="balance-details">
                  <div>
                    <p className="detail-label">Money in</p>
                    <p className="detail-value text-success">
                      {formatCurrency(financialSummary.totalIncome, true)}
                    </p>
                  </div>
                  <div>
                    <p className="detail-label">Money out</p>
                    <p className="detail-value text-danger">
                      {formatCurrency(-financialSummary.totalExpenses, true)}
                    </p>
                  </div>
                </div>
              </Panel>
            </div>

            {/* Comprehensive 10 Spending Overview Category Cards */}
            <Panel title="Spending Overview" action="Last 3 Months">
              <div className="spending-overview-grid">
                {spendingCategories.map((cat) => (
                  <SpendingCard key={cat.id} {...cat} />
                ))}
              </div>
            </Panel>

            {/* AI Spending Insights */}
            <Panel title="AI spending insights">
              <ul className="insights-list">
                {initialInsights.map((text) => (
                  <li key={text} className="insight-item">
                    <span className="insight-bullet"></span>
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </Panel>

            {/* Budget Prediction & Detected Subscriptions */}
            <div className="two-cards-row">
              <Panel title="Budget prediction">
                <BudgetPrediction transactions={transactions} />
              </Panel>

              <Panel title="Detected subscriptions" action="Show more">
              <div className="list-container">
                {initialSubscriptions
                  .filter((item) => !deletedSubscriptions.has(item.name))
                  .map((item) => (
                    <ListRow
                      key={item.name}
                      {...item}
                      onDelete={() => removeSubscription(item.name)}
                    />
                  ))}
              </div>
                <p className="panel-footer-note">
                  Cancel 1 unused subscription to save ₹299 a month.
                </p>
              </Panel>
            </div>
          </div>

          {/* Right Column */}
          <div className="grid-right-col">
            <Panel
              title="Bill reminders"
              action="Add bill"
              onAction={() => {
                setAddExpenseDefaultCategory('Bills');
                setIsAddExpenseOpen(true);
              }}
            >
              <div className="list-container">
                {billReminders.map((item) => (
                  <ListRow
                    key={item.id}
                    {...item}
                    onPaid={() => markBillPaid(item.id)}
                    onDelete={() => removeBill(item.id)}
                  />
                ))}
              </div>
            </Panel>

            <Panel title="Investment suggestions">
              <div className="list-container">
                {initialInvestments.map((item) => (
                  <ListRow key={item.name} {...item} />
                ))}
              </div>
            </Panel>

            <LatestTransactions transactions={transactions} />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
