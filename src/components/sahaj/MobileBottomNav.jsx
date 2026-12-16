import React from 'react';
import { useFinance } from '../../context/FinanceContext';
import { translate } from '../../utils/i18n';

const TABS = [
  ['dashboard', '/dashboard', 'Dashboard', <><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="8" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /><rect x="13" y="13" width="8" height="8" rx="1.5" /></>],
  ['transactions', '/transactions', 'Transactions', <path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4" />],
  null,
  ['aicoach', '/ai-coach', 'AI Coach', <><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" /><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z" /></>],
  ['more', null, 'More', <><line x1="4" y1="7" x2="20" y2="7" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="17" x2="20" y2="17" /></>],
];

function MobileBottomNav() {
  const {
    isLoggedIn, activePage, navigateTo, openAddExpense,
    isAddExpenseOpen, isSidebarOpenMobile, setIsSidebarOpenMobile, language,
  } = useFinance();

  if (!isLoggedIn || ['home', 'login', 'register'].includes(activePage) || isAddExpenseOpen) return null;
  const t = (text) => translate(text, language);

  return (
    <nav className="mobile-bottom-nav" aria-label={t('Mobile navigation')}>
      {TABS.map((tab) => {
        if (!tab) {
          return (
            <button
              key="add"
              type="button"
              className="mobile-nav-fab"
              onClick={() => { setIsSidebarOpenMobile(false); openAddExpense('Food'); }}
              aria-label={t('Add Transaction')}
            >
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          );
        }

        const [id, path, label, icon] = tab;
        const isActive = id === 'more' ? isSidebarOpenMobile : activePage === id;
        const onClick = () => {
          if (id === 'more') setIsSidebarOpenMobile((v) => !v);
          else { setIsSidebarOpenMobile(false); navigateTo(id, path); }
        };

        return (
          <button key={id} type="button" className={`mobile-nav-item ${isActive ? 'active' : ''}`} onClick={onClick}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              {icon}
            </svg>
            <span>{id === 'more' ? label : t(label)}</span>
          </button>
        );
      })}
    </nav>
  );
}

export default MobileBottomNav;
