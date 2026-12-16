import React from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from './store/hooks';
import { selectIsLoggedIn, setIsLoggedIn, setIsRegistering, logout } from './store/slices/authSlice';
import {
  selectTransactions,
  addTransaction,
  updateTransaction,
  deleteTransaction,
} from './store/slices/transactionSlice';
import {
  selectTheme,
  selectIsSidebarOpenMobile,
  selectIsAddExpenseOpen,
  selectAddExpenseDefaultCategory,
  toggleTheme,
  toggleSidebar,
  setIsSidebarOpenMobile,
  openAddExpense,
  closeAddExpense,
} from './store/slices/uiSlice';
import StoreEffects from './store/StoreEffects';
import { getPathForPage } from './utils/navigation';
import HomePage from './components/dhruv/HomePage';
import Login from './components/dhruv/Login';
import CreateAccount from './components/dhruv/CreateAccount';
import NotFound from './components/sahaj/NotFound';
import Sidebar from './components/chirag/Sidebar';
import Dashboard from './components/sahaj/Dashboard';
import AddExpense from './components/dhruv/AddExpense';
import AiCoach from './components/sahaj/AiCoach';
import FinancialHealth from './components/keshav/FinancialHealth';
import BudgetPrediction from './components/keshav/BudgetPrediction';
import ReceiptScanner from './components/comingSoon/ReceiptScanner';
import NoSpendHeatmap from './components/keshav/NoSpendHeatmap';
import VoiceFinancePage from './components/comingSoon/VoiceFinancePage';
import MoneyRiver from './components/chirag/MoneyRiver';
import Jars from './components/chirag/Jars';
import Split from './components/chirag/Split';
import InstantAddBars from './components/chirag/InstantAddBars';
import Subscriptions from './components/dhruv/Subscriptions';
import TransactionsPage from './components/dhruv/TransactionsPage';
import LatestTransactions from './components/dhruv/LatestTransactions';
import ToastContainer from './components/chirag/ToastContainer';
import MobileBottomNav from './components/sahaj/MobileBottomNav';

function ProtectedRoute({ children }) {
  const isLoggedIn = useAppSelector(selectIsLoggedIn);
  const location = useLocation();
  if (!isLoggedIn) return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
}

function PublicOnlyRoute({ children }) {
  const isLoggedIn = useAppSelector(selectIsLoggedIn);
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';
  if (isLoggedIn) return <Navigate to={from} replace />;
  return children;
}

function PageShell({ pageClass, mainClass, showBar = true, children }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const isSidebarOpenMobile = useAppSelector(selectIsSidebarOpenMobile);

  return (
    <div className={pageClass}>
      {isSidebarOpenMobile && (
        <div className="sidebar-backdrop" onClick={() => dispatch(setIsSidebarOpenMobile(false))} />
      )}
      <Sidebar />
      <main className={mainClass}>
        {showBar && (
          <div className="view-header-bar">
            <button type="button" className="sidebar-toggle-btn" onClick={() => dispatch(toggleSidebar())} title="Toggle Sidebar Menu">
              ☰
            </button>
            <button type="button" className="btn-primary" onClick={() => { dispatch(setIsSidebarOpenMobile(false)); navigate('/dashboard'); }}>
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
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const transactions = useAppSelector(selectTransactions);
  const isLoggedIn = useAppSelector(selectIsLoggedIn);
  const theme = useAppSelector(selectTheme);
  const isAddExpenseOpen = useAppSelector(selectIsAddExpenseOpen);
  const addExpenseDefaultCategory = useAppSelector(selectAddExpenseDefaultCategory);

  const navigateTo = (page, path) => {
    dispatch(setIsSidebarOpenMobile(false));
    navigate(getPathForPage(page, path));
  };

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
      <StoreEffects />
      <ToastContainer />
      {isAddExpenseOpen && <AddExpense onClose={() => dispatch(closeAddExpense())} defaultCategory={addExpenseDefaultCategory} />}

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
              onLogout={() => { dispatch(logout()); navigateTo('home', '/'); }}
              theme={theme}
              onToggleTheme={() => dispatch(toggleTheme())}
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
                onLogin={() => { dispatch(setIsLoggedIn(true)); navigateTo('dashboard', '/dashboard'); }}
                onNavigateToCreateAccount={() => { dispatch(setIsRegistering(true)); navigateTo('register', '/register'); }}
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
                onLogin={() => { dispatch(setIsLoggedIn(true)); dispatch(setIsRegistering(false)); navigateTo('dashboard', '/dashboard'); }}
                onBackToLogin={() => { dispatch(setIsRegistering(false)); navigateTo('login', '/login'); }}
                onBackToHome={() => navigateTo('home', '/')}
              />
            </PublicOnlyRoute>
          }
        />

        <Route path="/dashboard" element={protectedPage('dashboard-container', 'main-content', <Dashboard />, { showBar: false })} />
        <Route path="/receipt-scanner" element={protectedPage('receipt-scanner-page', 'receipt-scanner-main', <ReceiptScanner onBackToDashboard={() => navigateTo('dashboard', '/dashboard')} onAddExpense={(tx) => dispatch(addTransaction(tx))} onToggleSidebar={() => dispatch(toggleSidebar())} />, { showBar: false })} />
        <Route path="/voice-finance" element={protectedPage('voice-finance-page', 'voice-finance-main', <VoiceFinancePage onBackToDashboard={() => navigateTo('dashboard', '/dashboard')} onToggleSidebar={() => dispatch(toggleSidebar())} />, { showBar: false })} />
        <Route path="/ai-coach" element={protectedPage('ai-coach-page', 'ai-coach-main', <AiCoach transactions={transactions} />)} />
        <Route path="/health" element={protectedPage('health-page', 'health-main', <FinancialHealth transactions={transactions} />)} />
        <Route path="/budget" element={protectedPage('budget-page', 'budget-main', <BudgetPrediction transactions={transactions} />)} />
        <Route path="/no-spend" element={protectedPage('ns-page-wrapper', 'ns-main-container', <NoSpendHeatmap transactions={transactions} onAddExpense={(tx) => dispatch(addTransaction(tx))} />)} />
        <Route path="/money-river" element={protectedPage('money-river-page-wrapper', 'money-river-main', <MoneyRiver transactions={transactions} />)} />
        <Route path="/jars" element={protectedPage('jars-page-wrapper', 'jars-main', <Jars />)} />
        <Route path="/split" element={protectedPage('split-page-wrapper', 'split-main', <Split />)} />
        <Route path="/subscriptions" element={protectedPage('subscriptions-page-wrapper', 'subscriptions-main', <Subscriptions onBackToDashboard={() => navigateTo('dashboard', '/dashboard')} onToggleSidebar={() => dispatch(toggleSidebar())} />)} />
        <Route path="/transactions" element={protectedPage('transactions-page-wrapper', 'transactions-main', <TransactionsPage onBackToDashboard={() => navigateTo('dashboard', '/dashboard')} onToggleSidebar={() => dispatch(toggleSidebar())} />)} />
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
              <div className="instant-add-card"><InstantAddBars onAddTransaction={(tx) => dispatch(addTransaction(tx))} /></div>
              <div className="instant-recent-section">
                <LatestTransactions transactions={transactions} onDeleteTransaction={(id) => dispatch(deleteTransaction(id))} onEditTransaction={(id, data) => dispatch(updateTransaction({ id, updatedData: data }))} onAddTransaction={(cat) => dispatch(openAddExpense(cat))} />
              </div>
            </div>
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
