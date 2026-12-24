import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useFinance } from './context/FinanceContext';
import HomePage from './components/HomePage';
import Onboarding from './components/Onboarding';
import Login from './components/Login';
import CreateAccount from './components/CreateAccount';
import NotFound from './components/NotFound';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import AddExpense from './components/AddExpense';
import AiCoach from './components/AiCoach';
import FinancialHealth from './components/FinancialHealth';
import ReceiptScanner from './components/comingSoon/ReceiptScanner';
import NoSpendHeatmap from './components/NoSpendHeatmap';
import VoiceFinancePage from './components/comingSoon/VoiceFinancePage';
import Jars from './components/Jars';
import Split from './components/Split';
import Subscriptions from './components/Subscriptions';
import BankAccountsPage from './components/BankAccountsPage';
import TransactionsPage from './components/TransactionsPage';
import ToastContainer from './components/ToastContainer';
import MobileBottomNav from './components/MobileBottomNav';
import StatisticsPage from './components/StatisticsPage';
import ProfilePage from './components/ProfilePage';
import PinLockGate from './components/PinLockGate';
import FinancialAlertMonitor from './components/FinancialAlertMonitor';
import { OfflineIndicator } from './components/PWAControls';
import SwipeTabPager, { SWIPE_TAB_ORDER } from './components/SwipeTabPager';

const REDIRECTS = [
  ['/home', '/'],
  ['/scanner', '/receipt-scanner'],
  ['/voice', '/voice-finance'],
  ['/aicoach', '/ai-coach'],
  ['/nospend', '/no-spend'],
  ['/calendar', '/no-spend'],
  ['/activity-calendar', '/no-spend'],
  ['/money-jars', '/jars'],
  ['/split-bill', '/split'],
  ['/split-bills', '/split'],
  ['/subscription', '/subscriptions'],
  ['/recurring', '/subscriptions'],
  ['/bank-accounts', '/accounts'],
  ['/banks', '/accounts'],
  ['/transaction', '/transactions'],
  ['/all-transactions', '/transactions'],
  ['/stats', '/statistics'],
  ['/categories', '/statistics'],
];

function ProtectedRoute({ children }) {
  const { isLoggedIn } = useFinance();
  const location = useLocation();
  if (!isLoggedIn) return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
}

function PublicOnlyRoute({ children }) {
  const { isLoggedIn, needsOnboarding } = useFinance();
  const location = useLocation();
  if (isLoggedIn) {
    if (needsOnboarding) return <Navigate to="/onboarding" replace />;
    const rawFrom = location.state?.from?.pathname;
    const from = rawFrom && rawFrom !== '/' && rawFrom !== '/home' ? rawFrom : '/dashboard';
    return <Navigate to={from} replace />;
  }
  return children;
}

function PageShell({ pageClass, mainClass, children }) {
  const { isSidebarOpenMobile, setIsSidebarOpenMobile } = useFinance();

  return (
    <div className={pageClass}>
      {isSidebarOpenMobile && (
        <div className="sidebar-backdrop" onClick={() => setIsSidebarOpenMobile(false)} />
      )}
      <Sidebar />
      <main className={mainClass}>
        {children}
      </main>
    </div>
  );
}

function App() {
  const {
    transactions, addTransaction,
    isLoggedIn, needsOnboarding, setIsLoggedIn, setIsRegistering, logout,
    theme, toggleTheme, navigateTo, toggleSidebar,
    isAddExpenseOpen, addExpenseDefaultCategory, closeAddExpense,
  } = useFinance();

  const goDashboard = () => navigateTo('dashboard', '/dashboard');
  const goProtected = (page, path) => () => navigateTo(isLoggedIn ? page : 'login', isLoggedIn ? path : '/login');
  const renderPage = (pageClass, mainClass, node, showBar = true) => (
    <ProtectedRoute>
      <PageShell pageClass={pageClass} mainClass={mainClass} showBar={showBar}>
        {node}
      </PageShell>
    </ProtectedRoute>
  );

  const location = useLocation();
  const normalizedPath = (location.pathname || '').replace(/\/+$/, '') || '/';
  const isSwipeTabRoute = SWIPE_TAB_ORDER.includes(normalizedPath);

  const renderTabContent = (tabPath) => {
    if (tabPath === '/transactions') {
      return (
        <PageShell pageClass="transactions-page-wrapper" mainClass="transactions-main">
          <TransactionsPage onBackToDashboard={goDashboard} onToggleSidebar={toggleSidebar} />
        </PageShell>
      );
    }
    if (tabPath === '/ai-coach') {
      return (
        <PageShell pageClass="ai-coach-page" mainClass="ai-coach-main">
          <AiCoach transactions={transactions} />
        </PageShell>
      );
    }
    return (
      <PageShell pageClass="dashboard-container" mainClass="main-content" showBar={false}>
        <Dashboard />
      </PageShell>
    );
  };

  return (
    <>
      <ToastContainer />
      <PinLockGate />
      <FinancialAlertMonitor />
      <OfflineIndicator />
      {isAddExpenseOpen && <AddExpense onClose={closeAddExpense} defaultCategory={addExpenseDefaultCategory} />}

      {isSwipeTabRoute && isLoggedIn ? (
        <SwipeTabPager renderTabContent={renderTabContent} />
      ) : (
        <Routes>
        <Route
          path="/"
          element={
            isLoggedIn ? (
              <Navigate to={needsOnboarding ? '/onboarding' : '/dashboard'} replace />
            ) : (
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
            )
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
                onBackToLogin={() => { setIsRegistering(false); navigateTo('login', '/login'); }}
                onBackToHome={() => navigateTo('home', '/')}
              />
            </PublicOnlyRoute>
          }
        />

        <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
        <Route path="/dashboard" element={renderPage('dashboard-container', 'main-content', <Dashboard />, false)} />
        <Route path="/receipt-scanner" element={<ProtectedRoute><ReceiptScanner onBackToDashboard={goDashboard} onAddExpense={addTransaction} /></ProtectedRoute>} />
        <Route path="/voice-finance" element={renderPage('voice-finance-page', 'voice-finance-main', <VoiceFinancePage onBackToDashboard={goDashboard} onToggleSidebar={toggleSidebar} />, false)} />
        <Route path="/ai-coach" element={renderPage('ai-coach-page', 'ai-coach-main', <AiCoach transactions={transactions} />)} />
        <Route path="/health" element={renderPage('health-page', 'health-main', <FinancialHealth transactions={transactions} />)} />
        <Route path="/no-spend" element={renderPage('ns-page-wrapper', 'ns-main-container', <NoSpendHeatmap transactions={transactions} onAddExpense={addTransaction} />)} />
        <Route path="/jars" element={renderPage('jars-page-wrapper', 'jars-main', <Jars />)} />
        <Route path="/split" element={renderPage('split-page-wrapper', 'split-main', <Split />)} />
        <Route path="/subscriptions" element={renderPage('subscriptions-page-wrapper', 'subscriptions-main', <Subscriptions onBackToDashboard={goDashboard} onToggleSidebar={toggleSidebar} />)} />
        <Route path="/accounts" element={renderPage('bank-page-wrapper', 'bank-main', <BankAccountsPage onBackToDashboard={goDashboard} onToggleSidebar={toggleSidebar} />)} />
        <Route path="/transactions" element={renderPage('transactions-page-wrapper', 'transactions-main', <TransactionsPage onBackToDashboard={goDashboard} onToggleSidebar={toggleSidebar} />)} />
        <Route path="/profile" element={renderPage('profile-page-wrapper', 'profile-main', <ProfilePage />)} />
        <Route path="/statistics" element={<ProtectedRoute><StatisticsPage /></ProtectedRoute>} />

        {REDIRECTS.map(([from, to]) => (
          <Route key={from} path={from} element={<Navigate to={to} replace />} />
        ))}

        <Route path="*" element={<NotFound />} />
        </Routes>
      )}

      <MobileBottomNav />
    </>
  );
}

export default App;
