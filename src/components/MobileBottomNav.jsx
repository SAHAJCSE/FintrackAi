import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutGrid,
  ArrowLeftRight,
  Plus,
  ScanLine,
  Menu,
  X,
  Sparkles,
  HeartPulse,
  TrendingUp,
  Zap,
  Mic,
  Calendar,
  Waves,
  PiggyBank,
  Users,
  Repeat,
  SlidersHorizontal,
  LogOut,
  Sun,
  Moon,
  Camera,
  PieChart,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import LanguageSelector from './LanguageSelector';
import { translate } from '../utils/i18n';

const MORE_FEATURES = [
  { label: 'Categories', desc: 'Category-wise spending ring', page: 'statistics', path: '/statistics', icon: PieChart },
  { label: 'AI Coach', desc: 'Smart tips & savings plan', page: 'aicoach', path: '/ai-coach', icon: Sparkles },
  { label: 'Health Score', desc: 'Financial wellness breakdown', page: 'health', path: '/health', icon: HeartPulse },
  { label: 'Budget Forecast', desc: 'Monthly limit predictions', page: 'budget', path: '/budget', icon: TrendingUp },
  { label: 'Receipt Scanner', desc: 'Capture & log receipts', page: 'scanner', path: '/receipt-scanner', icon: ScanLine },
  { label: 'Instant Add', desc: 'Type expenses naturally', page: 'instant-add', path: '/instant-add', icon: Zap },
  { label: 'Voice Finance', desc: 'Log with your voice', page: 'voice', path: '/voice-finance', icon: Mic },
  { label: 'Activity Calendar', desc: 'No-spend streaks & heatmap', page: 'nospend', path: '/no-spend', icon: Calendar },
  { label: 'Money River', desc: 'Visualize income to spend', page: 'river', path: '/money-river', icon: Waves },
  { label: 'Money Jars', desc: 'Savings goals & targets', page: 'jars', path: '/jars', icon: PiggyBank },
  { label: 'Split Bills', desc: 'Share expenses with friends', page: 'split', path: '/split', icon: Users },
  { label: 'Subscriptions', desc: 'Recurring bills tracker', page: 'subscriptions', path: '/subscriptions', icon: Repeat },
  { label: 'Preferences', desc: 'Goals, income & currency', page: 'onboarding', path: '/onboarding', icon: SlidersHorizontal },
];

export default function MobileBottomNav() {
  const {
    isLoggedIn,
    activePage,
    navigateTo,
    openAddExpense,
    isAddExpenseOpen,
    isMoreDrawerOpen,
    setIsMoreDrawerOpen,
    setIsSidebarOpenMobile,
    currentUser,
    profilePhoto,
    updateProfilePhoto,
    theme,
    toggleTheme,
    logout,
    language,
    showToast,
  } = useFinance();

  const fileInputRef = useRef(null);

  if (!isLoggedIn || ['home', 'login', 'register', 'onboarding', 'scanner', 'statistics'].includes(activePage) || isAddExpenseOpen) {
    return null;
  }

  const t = (text) => translate(text, language);

  const go = (page, path) => {
    setIsMoreDrawerOpen(false);
    setIsSidebarOpenMobile(false);
    navigateTo(page, path);
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('Please choose an image smaller than 2MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateProfilePhoto(reader.result);
        showToast('Profile photo updated!', 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  const initials = currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'U';

  const tabs = [
    { id: 'dashboard', label: 'Home', icon: LayoutGrid, active: activePage === 'dashboard', onClick: () => go('dashboard', '/dashboard') },
    { id: 'transactions', label: 'Activity', icon: ArrowLeftRight, active: activePage === 'transactions', onClick: () => go('transactions', '/transactions') },
    { id: 'add', label: 'Add', icon: Plus, fab: true, onClick: () => { setIsMoreDrawerOpen(false); openAddExpense('Food'); } },
    { id: 'scanner', label: 'Scan', icon: ScanLine, active: activePage === 'scanner', onClick: () => go('scanner', '/receipt-scanner') },
    { id: 'more', label: 'More', icon: Menu, active: isMoreDrawerOpen, onClick: () => { setIsSidebarOpenMobile(false); setIsMoreDrawerOpen((v) => !v); } },
  ];

  return (
    <>
      {/* Liquid Glass Floating Rounded 5-Tab Bottom Bar */}
      <nav className="lg-bottom-nav" aria-label="Main navigation">
        {tabs.map((tab) => {
          const IconComp = tab.icon;
          if (tab.fab) {
            return (
              <button
                key={tab.id}
                type="button"
                className="lg-nav-fab"
                onClick={tab.onClick}
                aria-label="Add Expense"
              >
                <IconComp size={22} strokeWidth={2.6} />
              </button>
            );
          }

          return (
            <button
              key={tab.id}
              type="button"
              className={`lg-nav-tab ${tab.active ? 'is-active' : ''}`}
              onClick={tab.onClick}
              aria-label={t(tab.label)}
              title={t(tab.label)}
              aria-current={tab.active ? 'page' : undefined}
            >
              {tab.active && (
                <motion.span
                  layoutId="lgNavPill"
                  className="lg-nav-active-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                />
              )}
              <span className="lg-nav-tab-inner">
                <IconComp size={21} strokeWidth={tab.active ? 2.35 : 1.95} />
              </span>
            </button>
          );
        })}
      </nav>

      {/* Right-to-Left Liquid Glass "More" Drawer */}
      <AnimatePresence>
        {isMoreDrawerOpen && (
          <>
            <motion.div
              className="rtl-drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsMoreDrawerOpen(false)}
            />
            <motion.aside
              className="rtl-drawer"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              role="dialog"
              aria-label="More features menu"
            >
              <div className="rtl-drawer-header">
                <div className="rtl-profile-block">
                  <button
                    type="button"
                    className="rtl-avatar-btn"
                    onClick={() => fileInputRef.current?.click()}
                    title="Change profile photo"
                  >
                    {profilePhoto ? (
                      <img src={profilePhoto} alt="Profile" className="rtl-avatar-img" />
                    ) : (
                      <span>{initials}</span>
                    )}
                    <span className="rtl-avatar-cam" aria-hidden="true">
                      <Camera size={11} />
                    </span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    style={{ display: 'none' }}
                  />
                  <div className="rtl-profile-info">
                    <span className="rtl-profile-name">{currentUser?.name || 'Account'}</span>
                    <span className="rtl-profile-email">{currentUser?.email || ''}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="rtl-close-btn"
                  onClick={() => setIsMoreDrawerOpen(false)}
                  aria-label="Close menu"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="rtl-drawer-scroll">
                <p className="rtl-section-label">All Features</p>
                <div className="rtl-feature-grid">
                  {MORE_FEATURES.map((feat) => {
                    const IconComp = feat.icon;
                    const active = activePage === feat.page;
                    return (
                      <button
                        key={feat.page}
                        type="button"
                        className={`rtl-feature-item ${active ? 'is-active' : ''}`}
                        onClick={() => go(feat.page, feat.path)}
                      >
                        <span className="rtl-feature-icon">
                          <IconComp size={18} strokeWidth={2} />
                        </span>
                        <span className="rtl-feature-text">
                          <span className="rtl-feature-title">{t(feat.label)}</span>
                          <span className="rtl-feature-desc">{feat.desc}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="rtl-settings-row">
                  <button type="button" className="rtl-theme-btn" onClick={toggleTheme}>
                    {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                    <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
                  </button>
                  <LanguageSelector className="rtl-lang-select" />
                </div>

                <button
                  type="button"
                  className="rtl-logout-btn"
                  onClick={() => {
                    setIsMoreDrawerOpen(false);
                    logout();
                  }}
                >
                  <LogOut size={16} />
                  <span>{t('Logout')}</span>
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
