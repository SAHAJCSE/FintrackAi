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

function ProtectedRoute({ children }) {
  const { isLoggedIn } = useFinance();
  const location = useLocation();
  if (!isLoggedIn) return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
}

function PublicOnlyRoute({ children }) {
  const { isLoggedIn } = useFinance();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';
  if (isLoggedIn) return <Navigate to={from} replace />;
  return children;
}

function PageShell({ pageClass, mainClass, showBar = true, showTheme = false, children }) {
  const {
    theme, toggleTheme, toggleSidebar, navigateTo,
    isSidebarOpenMobile, setIsSidebarOpenMobile,
  } = useFinance();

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
            {showTheme && (
              <button type="button" className="theme-toggle-btn" onClick={toggleTheme}>
                {theme === 'dark' ? 'Light Theme' : 'Dark Theme'}
              </button>
            )}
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

function App() {
  const {
    transactions, addTransaction, updateTransaction, deleteTransaction,
    isLoggedIn, setIsLoggedIn, setIsRegistering, logout,
    theme, toggleTheme, navigateTo, toggleSidebar,
    isAddExpenseOpen, addExpenseDefaultCategory, openAddExpense, closeAddExpense,
  } = useFinance();

  const authRedirect = (target) => () => navigateTo(isLoggedIn ? target : 'login', isLoggedIn ? `/${target}` : '/login');

  const protectedPage = (pageClass, mainClass, node, options) => (
    <ProtectedRoute>
      <PageShell pageClass={pageClass} mainClass={mainClass} {...options}>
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
              onNavigateToDashboard={authRedirect('dashboard')}
              onNavigateToLogin={() => navigateTo('login', '/login')}
              onNavigateToSignup={() => navigateTo('register', '/register')}
              onNavigateToScanner={() => navigateTo(isLoggedIn ? 'scanner' : 'login', isLoggedIn ? '/receipt-scanner' : '/login')}
              onNavigateToAiCoach={() => navigateTo(isLoggedIn ? 'aicoach' : 'login', isLoggedIn ? '/ai-coach' : '/login')}
              onLogout={logout}
              theme={theme}
              onToggleTheme={toggleTheme}
              isLoggedIn={isLoggedIn}
            />
          }
        />
        <Route path="/home" element={<Navigate to="/" replace />} />

        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <Login
                onLogin={() => { setIsLoggedIn(true); navigateTo('dashboard', '/dashboard'); }}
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
                onLogin={() => { setIsLoggedIn(true); setIsRegistering(false); navigateTo('dashboard', '/dashboard'); }}
                onBackToLogin={() => { setIsRegistering(false); navigateTo('login', '/login'); }}
                onBackToHome={() => navigateTo('home', '/')}
              />
            </PublicOnlyRoute>
          }
        />

        <Route path="/dashboard" element={protectedPage('dashboard-container', 'main-content', <Dashboard />, { showBar: false })} />
        <Route path="/receipt-scanner" element={protectedPage('receipt-scanner-page', 'receipt-scanner-main', <ReceiptScanner onBackToDashboard={() => navigateTo('dashboard', '/dashboard')} onAddExpense={addTransaction} onToggleSidebar={toggleSidebar} />, { showBar: false })} />
        <Route path="/voice-finance" element={protectedPage('voice-finance-page', 'voice-finance-main', <VoiceFinancePage onBackToDashboard={() => navigateTo('dashboard', '/dashboard')} onToggleSidebar={toggleSidebar} />, { showBar: false })} />
        <Route path="/ai-coach" element={protectedPage('ai-coach-page', 'ai-coach-main', <AiCoach transactions={transactions} />)} />
        <Route path="/health" element={protectedPage('health-page', 'health-main', <FinancialHealth transactions={transactions} />)} />
        <Route path="/budget" element={protectedPage('budget-page', 'budget-main', <BudgetPrediction transactions={transactions} />)} />
        <Route path="/no-spend" element={protectedPage('ns-page-wrapper', 'ns-main-container', <NoSpendHeatmap transactions={transactions} onAddExpense={addTransaction} />)} />
        <Route path="/money-river" element={protectedPage('money-river-page-wrapper', 'money-river-main', <MoneyRiver transactions={transactions} />)} />
        <Route path="/jars" element={protectedPage('jars-page-wrapper', 'jars-main', <Jars />)} />
        <Route path="/split" element={protectedPage('split-page-wrapper', 'split-main', <Split />)} />
        <Route path="/subscriptions" element={protectedPage('subscriptions-page-wrapper', 'subscriptions-main', <Subscriptions onBackToDashboard={() => navigateTo('dashboard', '/dashboard')} onToggleSidebar={toggleSidebar} />, { showTheme: true })} />
        <Route path="/transactions" element={protectedPage('transactions-page-wrapper', 'transactions-main', <TransactionsPage onBackToDashboard={() => navigateTo('dashboard', '/dashboard')} onToggleSidebar={toggleSidebar} />, { showTheme: true })} />
        <Route
          path="/instant-add"
          element={protectedPage(
            'instant-add-page-wrapper',
            'instant-add-main',
            <div className="instant-add-view-content">
              <div className="instant-add-hero-header">
                <div className="instant-hero-badge">⚡ Instant Natural Language Add</div>
                <h1 className="instant-hero-title">Type Like You Talk</h1>
                <p className="instant-hero-desc">
                  Add income or expense transactions in seconds with smart auto-detection of amounts, dates, and categories.
                </p>
              </div>
              <div className="instant-add-card"><InstantAddBars onAddTransaction={addTransaction} /></div>
              <div className="instant-recent-section">
                <LatestTransactions transactions={transactions} onDeleteTransaction={deleteTransaction} onEditTransaction={updateTransaction} onAddTransaction={openAddExpense} />
              </div>
            </div>,
            { showTheme: true }
          )}
        />

        <Route path="/scanner" element={<Navigate to="/receipt-scanner" replace />} />
        <Route path="/voice" element={<Navigate to="/voice-finance" replace />} />
        <Route path="/aicoach" element={<Navigate to="/ai-coach" replace />} />
        <Route path="/nospend" element={<Navigate to="/no-spend" replace />} />
        <Route path="/calendar" element={<Navigate to="/no-spend" replace />} />
        <Route path="/activity-calendar" element={<Navigate to="/no-spend" replace />} />
        <Route path="/river" element={<Navigate to="/money-river" replace />} />
        <Route path="/money-jars" element={<Navigate to="/jars" replace />} />
        <Route path="/split-bill" element={<Navigate to="/split" replace />} />
        <Route path="/split-bills" element={<Navigate to="/split" replace />} />
        <Route path="/instant" element={<Navigate to="/instant-add" replace />} />
        <Route path="/instant-bar" element={<Navigate to="/instant-add" replace />} />
        <Route path="/subscription" element={<Navigate to="/subscriptions" replace />} />
        <Route path="/recurring" element={<Navigate to="/subscriptions" replace />} />
        <Route path="/transaction" element={<Navigate to="/transactions" replace />} />
        <Route path="/all-transactions" element={<Navigate to="/transactions" replace />} />

        <Route path="*" element={<NotFound />} />
      </Routes>
      <MobileBottomNav />
    </>
  );
}

export default App;
