import React from 'react';
import { useFinance } from '../context/FinanceContext';
import { translate } from '../utils/i18n';

function MobileBottomNav() {
  const {
    isLoggedIn,
    activePage,
    navigateTo,
    openAddExpense,
    isAddExpenseOpen,
    isShortcutsModalOpen,
    isSidebarOpenMobile,
    setIsSidebarOpenMobile,
    language,
  } = useFinance();

  const t = (text) => translate(text, language);

  const isAuthOrLanding = ['home', 'login', 'register'].includes(activePage);
  if (!isLoggedIn || isAuthOrLanding || isAddExpenseOpen || isShortcutsModalOpen) {
    return null;
  }

  return (
    <nav className="mobile-bottom-nav" aria-label={t('Mobile navigation')}>
      <button
        type="button"
        className={`mobile-nav-item ${activePage === 'dashboard' ? 'active' : ''}`}
        onClick={() => {
          setIsSidebarOpenMobile(false);
          navigateTo('dashboard', '/dashboard');
        }}
        aria-current={activePage === 'dashboard' ? 'page' : undefined}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="8" height="8" rx="1.5" />
          <rect x="13" y="3" width="8" height="8" rx="1.5" />
          <rect x="3" y="13" width="8" height="8" rx="1.5" />
          <rect x="13" y="13" width="8" height="8" rx="1.5" />
        </svg>
        <span>{t('Dashboard')}</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item ${activePage === 'transactions' ? 'active' : ''}`}
        onClick={() => {
          setIsSidebarOpenMobile(false);
          navigateTo('transactions', '/transactions');
        }}
        aria-current={activePage === 'transactions' ? 'page' : undefined}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4" />
        </svg>
        <span>{t('Transactions')}</span>
      </button>

      <button
        type="button"
        className="mobile-nav-fab"
        onClick={() => {
          setIsSidebarOpenMobile(false);
          openAddExpense('Food');
        }}
        aria-label={t('Add Transaction')}
        title={t('+ Add Transaction')}
      >
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>

      <button
        type="button"
        className={`mobile-nav-item ${activePage === 'aicoach' ? 'active' : ''}`}
        onClick={() => {
          setIsSidebarOpenMobile(false);
          navigateTo('aicoach', '/ai-coach');
        }}
        aria-current={activePage === 'aicoach' ? 'page' : undefined}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" />
          <path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z" />
        </svg>
        <span>{t('AI Coach')}</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item ${isSidebarOpenMobile ? 'active' : ''}`}
        onClick={() => setIsSidebarOpenMobile((prev) => !prev)}
        aria-expanded={isSidebarOpenMobile}
        aria-label="Open all features menu"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="4" y1="7" x2="20" y2="7" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="17" x2="20" y2="17" />
        </svg>
        <span>More</span>
      </button>
    </nav>
  );
}

export default MobileBottomNav;
