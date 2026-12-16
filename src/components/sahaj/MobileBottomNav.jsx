import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { selectIsLoggedIn } from '../../store/slices/authSlice';
import {
  selectIsAddExpenseOpen,
  selectIsSidebarOpenMobile,
  selectLanguage,
  setIsSidebarOpenMobile,
  toggleMobileSidebar,
  openAddExpense,
} from '../../store/slices/uiSlice';
import { getPageFromPath, getPathForPage } from '../../utils/navigation';
import { translate } from '../../utils/i18n';

const Icon = ({ path }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9"><path d={path} /></svg>
);

export default function MobileBottomNav() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const isLoggedIn = useAppSelector(selectIsLoggedIn);
  const isAddExpenseOpen = useAppSelector(selectIsAddExpenseOpen);
  const isSidebarOpenMobile = useAppSelector(selectIsSidebarOpenMobile);
  const language = useAppSelector(selectLanguage);
  const activePage = getPageFromPath(location.pathname);

  if (!isLoggedIn || ['home', 'login', 'register'].includes(activePage) || isAddExpenseOpen) return null;

  const t = (text) => translate(text, language);
  const go = (page, path) => {
    dispatch(setIsSidebarOpenMobile(false));
    navigate(getPathForPage(page, path));
  };

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      <button type="button" className={`mobile-nav-item ${activePage === 'dashboard' ? 'active' : ''}`} onClick={() => go('dashboard', '/dashboard')}>
        <Icon path="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z" />
        <span>{t('Dashboard')}</span>
      </button>
      <button type="button" className={`mobile-nav-item ${activePage === 'transactions' ? 'active' : ''}`} onClick={() => go('transactions', '/transactions')}>
        <Icon path="M7 16V4M7 4L3 8M7 4l4 4M17 8v12m0 0l4-4m-4 4l-4-4" />
        <span>{t('Transactions')}</span>
      </button>
      <button type="button" className="mobile-nav-fab" onClick={() => { dispatch(setIsSidebarOpenMobile(false)); dispatch(openAddExpense('Food')); }} aria-label="Add Transaction">
        <Icon path="M12 5v14M5 12h14" />
      </button>
      <button type="button" className={`mobile-nav-item ${activePage === 'aicoach' ? 'active' : ''}`} onClick={() => go('aicoach', '/ai-coach')}>
        <Icon path="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7Z" />
        <span>{t('AI Coach')}</span>
      </button>
      <button type="button" className={`mobile-nav-item ${isSidebarOpenMobile ? 'active' : ''}`} onClick={() => dispatch(toggleMobileSidebar())}>
        <Icon path="M4 7h16M4 12h16M4 17h16" />
        <span>More</span>
      </button>
    </nav>
  );
}
