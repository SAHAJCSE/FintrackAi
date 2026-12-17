import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useFinance } from './context/FinanceContext';
import HomePage from './components/HomePage';
import Login from './components/Login';
import CreateAccount from './components/CreateAccount';
import NotFound from './components/NotFound';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import AddExpense from './components/AddExpense';
import AiCoach from './components/AiCoach';
import FinancialHealth from './components/FinancialHealth';
import BudgetPrediction from './components/BudgetPrediction';
import ReceiptScanner from './components/comingSoon/ReceiptScanner';
import NoSpendHeatmap from './components/NoSpendHeatmap';
import VoiceFinancePage from './components/comingSoon/VoiceFinancePage';
import MoneyRiver from './components/MoneyRiver';
import Jars from './components/Jars';
import Split from './components/Split';
import InstantAddBars from './components/InstantAddBars';
import Subscriptions from './components/Subscriptions';
import TransactionsPage from './components/TransactionsPage';
import LatestTransactions from './components/LatestTransactions';
import ToastContainer from './components/ToastContainer';
import MobileBottomNav from './components/MobileBottomNav';

// Short alias URLs redirected to their main pages
const REDIRECTS = [
  ['/home', '/'],
  ['/scanner', '/receipt-scanner'],
  ['/voice', '/voice-finance'],
  ['/aicoach', '/ai-coach'],
  ['/nospend', '/no-spend'],
  ['/calendar', '/no-spend'],
  ['/activity-calendar', '/no-spend'],
  ['/river', '/money-river'],
  ['/money-jars', '/jars'],
  ['/split-bill', '/split'],
  ['/split-bills', '/split'],
  ['/instant', '/instant-add'],
  ['/instant-bar', '/instant-add'],
  ['/subscription', '/subscriptions'],
  ['/recurring', '/subscriptions'],
  ['/transaction', '/transactions'],
  ['/all-transactions', '/transactions'],
];

// Blocks unauthenticated users and sends them to /login
function ProtectedRoute({ children }) {
  const { isLoggedIn } = useFinance();
  const location = useLocation();
  if (!isLoggedIn) return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
}

// Redirects already logged-in users away from /login or /register
function PublicOnlyRoute({ children }) {
  const { isLoggedIn } = useFinance();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';
  if (isLoggedIn) return <Navigate to={from} replace />;
  return children;
}

// Common page layout: Sidebar + mobile backdrop + optional top bar + page content
function PageShell({ pageClass, mainClass, showBar = true, children }) {
  const { toggleSidebar, navigateTo, isSidebarOpenMobile, setIsSidebarOpenMobile } = useFinance();

  return (
    <div className={pageClass}>
      {isSidebarOpenMobile && (
        <div className="sidebar-backdrop" onClick={() => setIsSidebarOpenMobile(false)} />
      )}
      <Sidebar />
      <main className={mainClass}>
        {showBar && (
          <div className="view-header-bar">
            <button type="button" className="sidebar-toggle-btn" onClick={toggleSidebar} title="Toggle Sidebar Menu">
              ☰
            </button>
            <button type="button" className="btn-primary" onClick={() => navigateTo('dashboard', '/dashboard')}>
              ← Back to Dashboard
            </button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}

// Instant natural-language entry page
function InstantAddPage({ transactions, addTransaction, deleteTransaction, updateTransaction, openAddExpense }) {
  return (
    <div className="instant-add-view-content">
      <div className="instant-add-hero-header">
        <div className="instant-hero-badge">⚡ Instant Natural Language Add</div>
        <h1 className="instant-hero-title">Type Like You Talk</h1>
        <p className="instant-hero-desc">
          Add income or expense transactions in seconds with smart auto-detection of amounts, dates, and categories.
        </p>
      </div>
      <div className="instant-add-card">
        <InstantAddBars onAddTransaction={addTransaction} />
      </div>
      <div className="instant-recent-section">
        <LatestTransactions
          transactions={transactions}
          onDeleteTransaction={deleteTransaction}
          onEditTransaction={updateTransaction}
          onAddTransaction={openAddExpense}
        />
      </div>
    </div>
  );
}

function App() {
  const {
    transactions, addTransaction, updateTransaction, deleteTransaction,
    isLoggedIn, setIsLoggedIn, setIsRegistering, logout,
    theme, toggleTheme, navigateTo, toggleSidebar,
    isAddExpenseOpen, addExpenseDefaultCategory, openAddExpense, closeAddExpense,
  } = useFinance();

  const goDashboard = () => navigateTo('dashboard', '/dashboard');
  const goProtected = (page, path) => () => navigateTo(isLoggedIn ? page : 'login', isLoggedIn ? path : '/login');

  // Helper to wrap any protected page with ProtectedRoute + PageShell
  const renderPage = (pageClass, mainClass, node, showBar = true) => (
    <ProtectedRoute>
      <PageShell pageClass={pageClass} mainClass={mainClass} showBar={showBar}>
        {node}
      </PageShell>
    </ProtectedRoute>
  );

  return (
    <>
      <ToastContainer />
      {isAddExpenseOpen && <AddExpense onClose={closeAddExpense} defaultCategory={addExpenseDefaultCategory} />}

      <Routes>
        <Route
          path="/"
          element={
            <HomePage
              onNavigateToDashboard={goProtected('dashboard', '/dashboard')}
              onNavigateToLogin={() => navigateTo('login', '/login')}
              onNavigateToSignup={() => navigateTo('register', '/register')}
              onNavigateToScanner={goProtected('scanner', '/receipt-scanner')}
              onNavigateToAiCoach={goProtected('aicoach', '/ai-coach')}
              onLogout={logout}
              theme={theme}
              onToggleTheme={toggleTheme}
              isLoggedIn={isLoggedIn}
            />
          }
        />

        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <Login
                onLogin={() => { setIsLoggedIn(true); goDashboard(); }}
                onNavigateToCreateAccount={() => { setIsRegistering(true); navigateTo('register', '/register'); }}
                onBackToHome={() => navigateTo('home', '/')}
              />
            </PublicOnlyRoute>
          }
        />

        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <CreateAccount
                onLogin={() => { setIsLoggedIn(true); setIsRegistering(false); goDashboard(); }}
                onBackToLogin={() => { setIsRegistering(false); navigateTo('login', '/login'); }}
                onBackToHome={() => navigateTo('home', '/')}
              />
            </PublicOnlyRoute>
          }
        />

        <Route path="/dashboard" element={renderPage('dashboard-container', 'main-content', <Dashboard />, false)} />
        <Route path="/receipt-scanner" element={renderPage('receipt-scanner-page', 'receipt-scanner-main', <ReceiptScanner onBackToDashboard={goDashboard} onAddExpense={addTransaction} onToggleSidebar={toggleSidebar} />, false)} />
        <Route path="/voice-finance" element={renderPage('voice-finance-page', 'voice-finance-main', <VoiceFinancePage onBackToDashboard={goDashboard} onToggleSidebar={toggleSidebar} />, false)} />
        <Route path="/ai-coach" element={renderPage('ai-coach-page', 'ai-coach-main', <AiCoach transactions={transactions} />)} />
        <Route path="/health" element={renderPage('health-page', 'health-main', <FinancialHealth transactions={transactions} />)} />
        <Route path="/budget" element={renderPage('budget-page', 'budget-main', <BudgetPrediction transactions={transactions} />)} />
        <Route path="/no-spend" element={renderPage('ns-page-wrapper', 'ns-main-container', <NoSpendHeatmap transactions={transactions} onAddExpense={addTransaction} />)} />
        <Route path="/money-river" element={renderPage('money-river-page-wrapper', 'money-river-main', <MoneyRiver transactions={transactions} />)} />
        <Route path="/jars" element={renderPage('jars-page-wrapper', 'jars-main', <Jars />)} />
        <Route path="/split" element={renderPage('split-page-wrapper', 'split-main', <Split />)} />
        <Route path="/subscriptions" element={renderPage('subscriptions-page-wrapper', 'subscriptions-main', <Subscriptions onBackToDashboard={goDashboard} onToggleSidebar={toggleSidebar} />)} />
        <Route path="/transactions" element={renderPage('transactions-page-wrapper', 'transactions-main', <TransactionsPage onBackToDashboard={goDashboard} onToggleSidebar={toggleSidebar} />)} />
        <Route
          path="/instant-add"
          element={renderPage(
            'instant-add-page-wrapper',
            'instant-add-main',
            <InstantAddPage
              transactions={transactions}
              addTransaction={addTransaction}
              deleteTransaction={deleteTransaction}
              updateTransaction={updateTransaction}
              openAddExpense={openAddExpense}
            />
          )}
        />

        {REDIRECTS.map(([from, to]) => (
          <Route key={from} path={from} element={<Navigate to={to} replace />} />
        ))}

        <Route path="*" element={<NotFound />} />
      </Routes>

      <MobileBottomNav />
    </>
  );
}

export default App;
