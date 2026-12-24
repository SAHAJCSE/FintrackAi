import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { Sun, Moon } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import BrandLogo from './BrandLogo';
import LanguageSelector from './LanguageSelector';
import { PWAInstallButton } from './PWAControls';
import { translate } from '../utils/i18n';

const navItems = [
  { label: 'Dashboard', title: 'View your financial dashboard', page: 'dashboard', path: '/dashboard', icon: 'grid', action: 'onDashboardClick' },
  { label: 'Transactions', title: 'View and manage all transactions', page: 'transactions', path: '/transactions', icon: 'transactions', action: 'onTransactionsClick' },
  { label: 'Health', title: 'View financial health', page: 'health', path: '/health', icon: 'heart', action: 'onHealthClick' },
  { label: 'AI Coach', title: 'Open AI Coach', page: 'aicoach', path: '/ai-coach', icon: 'spark', action: 'onAiCoachClick' },
  { label: 'Scanner', title: 'Open receipt scanner', page: 'scanner', path: '/receipt-scanner', icon: 'receipt', action: 'onReceiptScannerClick' },
  { label: 'Voice Finance', title: 'Log expenses and income by voice', page: 'voice', path: '/voice-finance', icon: 'microphone', action: 'onVoiceFinanceClick' },
  { label: 'Activity Calendar', title: 'View activity calendar', page: 'nospend', path: '/no-spend', icon: 'calendar', action: 'onNoSpendClick' },
  { label: 'Money Jars', title: 'Manage savings goals and jars', page: 'jars', path: '/jars', icon: 'jar', action: 'onJarsClick' },
  { label: 'Split Bills', title: 'Track and split shared group expenses', page: 'split', path: '/split', icon: 'split', action: 'onSplitClick' },
  { label: 'Subscriptions', title: 'Manage all subscriptions & recurring payments', page: 'subscriptions', path: '/subscriptions', icon: 'subscription', action: 'onSubscriptionsClick' },
  { label: 'Indian Banks', title: 'Link Indian bank accounts, CSV import & Gmail sync', page: 'accounts', path: '/accounts', icon: 'bank', action: 'onAccountsClick' },
  { label: 'Profile', title: 'Manage your profile and PIN lock', page: 'profile', path: '/profile', icon: 'user', action: 'onProfileClick' },
  { label: 'Preferences', title: 'Update your onboarding goals and income range', page: 'onboarding', path: '/onboarding', icon: 'sliders', action: 'onOnboardingClick' },
];

function NavIcon({ name }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    grid: <><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="8" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /><rect x="13" y="13" width="8" height="8" rx="1.5" /></>,
    transactions: <><path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4" /></>,
    heart: <path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 8.8 2.6Z" />,
    chart: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 5-6" /></>,
    spark: <><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" /><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z" /></>,
    receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
    microphone: <><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /><path d="m8 15 2 2 5-5" /></>,
    jar: <><path d="M8 3h8v2H8z" /><path d="M6 7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v12a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V7z" /><path d="M9 11h6M9 15h4" /></>,
    split: <><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></>,
    subscription: <><rect x="2" y="5" width="20" height="14" rx="2.5" /><line x1="2" y1="10" x2="22" y2="10" /><path d="M6 15h4" /><circle cx="17" cy="15" r="1.5" /></>,
    bank: <><path d="M3 10h18M4 10l8-6 8 6M6 10v8M10 10v8M14 10v8M18 10v8M3 18h18M2 21h20" /></>,
    zap: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />,
    sliders: <><line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="18" x2="20" y2="18" /><circle cx="9" cy="6" r="2" fill="currentColor" /><circle cx="15" cy="12" r="2" fill="currentColor" /><circle cx="11" cy="18" r="2" fill="currentColor" /></>,
    user: <><circle cx="12" cy="7" r="4" /><path d="M5.5 21a8.5 8.5 0 0 1 13 0" /></>,
  };

  return (
    <svg
      className="nav-icon"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

function Sidebar(props) {
  const finance = useFinance();
  const activePage = props.activePage || finance.activePage;
  const theme = props.theme || finance.theme;
  const isVisible = props.isVisible !== undefined ? props.isVisible : finance.isSidebarVisible;
  const isOpenMobile = props.isOpenMobile !== undefined ? props.isOpenMobile : finance.isSidebarOpenMobile;
  const onCloseMobile = props.onCloseMobile || finance.closeMobileSidebar;
  const onToggleTheme = props.onToggleTheme || finance.toggleTheme;
  const onHomeClick = props.onHomeClick || (() => finance.navigateTo('home', '/'));
  const onDashboardClick = props.onDashboardClick || (() => finance.navigateTo('dashboard', '/dashboard'));
  const onTransactionsClick = props.onTransactionsClick || (() => finance.navigateTo('transactions', '/transactions'));
  const onHealthClick = props.onHealthClick || (() => finance.navigateTo('health', '/health'));
  const onAiCoachClick = props.onAiCoachClick || (() => finance.navigateTo('aicoach', '/ai-coach'));
  const onReceiptScannerClick = props.onReceiptScannerClick || (() => finance.navigateTo('scanner', '/receipt-scanner'));
  const onNoSpendClick = props.onNoSpendClick || (() => finance.navigateTo('nospend', '/no-spend'));
  const onJarsClick = props.onJarsClick || (() => finance.navigateTo('jars', '/jars'));
  const onSplitClick = props.onSplitClick || (() => finance.navigateTo('split', '/split'));
  const onSubscriptionsClick = props.onSubscriptionsClick || (() => finance.navigateTo('subscriptions', '/subscriptions'));
  const onLogout = props.onLogout || finance.logout;
  const t = (text) => translate(text, finance.language);

  const handleNavClick = (callback) => {
    if (callback) callback();
    if (onCloseMobile) onCloseMobile();
  };

  const actions = {
    onHomeClick,
    onDashboardClick,
    onTransactionsClick,
    onHealthClick,
    onAiCoachClick,
    onReceiptScannerClick,
    onVoiceFinanceClick: props.onVoiceFinanceClick || (() => finance.navigateTo('voice', '/voice-finance')),
    onNoSpendClick,
    onJarsClick,
    onSplitClick,
    onSubscriptionsClick,
    onAccountsClick: () => finance.navigateTo('accounts', '/accounts'),
    onProfileClick: () => finance.navigateTo('profile', '/profile'),
    onOnboardingClick: () => finance.navigateTo('onboarding', '/onboarding'),
  };

  return (
    <aside className={`sidebar ${!isVisible ? 'sidebar-hidden' : ''} ${isOpenMobile ? 'mobile-open' : ''}`}>
      <div className="sidebar-top">
        <Link to="/dashboard" className="sidebar-brand" style={{ textDecoration: 'none', color: 'inherit' }} onClick={() => onCloseMobile?.()}>
          <BrandLogo size="sm" variant="badge" />
        </Link>
        <div className="sidebar-top-actions">
          <button
            type="button"
            className="sidebar-theme-toggle"
            onClick={onToggleTheme}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? (
              <Sun size={18} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Moon size={18} strokeWidth={2} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className="sidebar-mobile-close"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            ×
          </button>
        </div>
      </div>

      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const isActive = item.page === 'transactions'
            ? ['transactions', 'transaction', 'all-transactions'].includes(activePage)
            : item.page === 'nospend'
            ? ['nospend', 'no-spend', 'calendar'].includes(activePage)
            : item.page === 'jars'
            ? ['jars', 'money-jars'].includes(activePage)
            : item.page === 'split'
            ? ['split', 'split-bill', 'split-bills'].includes(activePage)
            : item.page === 'subscriptions'
            ? ['subscriptions', 'subscription', 'recurring'].includes(activePage)
            : item.page === 'accounts'
            ? ['accounts', 'bank-accounts', 'banks'].includes(activePage)
            : activePage === item.page;

          return (
            <NavLink
              key={item.page}
              to={item.path}
              end={item.path === '/'}
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => handleNavClick(actions[item.action])}
              title={t(item.title)}
              aria-label={t(item.title)}
              aria-current={isActive ? 'page' : undefined}
            >
              <NavIcon name={item.icon} />
              <span>{t(item.label)}</span>
            </NavLink>
          );
        })}

        <LanguageSelector className="sidebar-language-selector" />

        <PWAInstallButton className="is-sidebar" />

        {finance.currentUser && (
          <button
            type="button"
            className="sidebar-user-badge"
            title={`Open profile (${finance.currentUser.email})`}
            onClick={() => handleNavClick(() => finance.navigateTo('profile', '/profile'))}
          >
            <div className="sidebar-user-avatar">
              {finance.profilePhoto ? (
                <img src={finance.profilePhoto} alt={finance.currentUser.name || 'User'} />
              ) : (
                finance.currentUser.name ? finance.currentUser.name.charAt(0).toUpperCase() : 'U'
              )}
            </div>
            <div className="sidebar-user-details">
              <span className="sidebar-user-name">{finance.currentUser.name}</span>
              <span className="sidebar-user-email">{finance.currentUser.email}</span>
            </div>
          </button>
        )}

        {onLogout && (
          <button
            type="button"
            className="nav-item nav-logout"
            onClick={() => handleNavClick(onLogout)}
            title={t('Logout')}
            aria-label={t('Logout')}
          >
            <svg className="nav-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 17l5-5-5-5m5 5H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
            </svg>
            <span className="nav-label">{t('Logout')}</span>
          </button>
        )}
      </nav>
    </aside>
  );
}

export default Sidebar;