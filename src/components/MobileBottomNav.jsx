import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home,
  ArrowLeftRight,
  Mic,
  Sparkles,
  Menu,
  X,
  HeartPulse,
  ScanLine,
  Calendar,
  PiggyBank,
  Users,
  Repeat,
  SlidersHorizontal,
  LogOut,
  Sun,
  Moon,
  Camera,
  PieChart,
  User,
  Landmark,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import LanguageSelector from './LanguageSelector';
import VoiceTransactionModal from './VoiceTransactionModal';
import { translate } from '../utils/i18n';

const MORE_FEATURES = [
  { label: 'Categories', desc: 'Category-wise spending ring', page: 'statistics', path: '/statistics', icon: PieChart },
  { label: 'Receipt Scanner', desc: 'Scan QR or OCR receipts', page: 'scanner', path: '/receipt-scanner', icon: ScanLine },
  { label: 'Subscriptions', desc: 'Recurring bills tracker', page: 'subscriptions', path: '/subscriptions', icon: Repeat },
  { label: 'Indian Banks', desc: 'Linked banks, CSV & Gmail sync', page: 'accounts', path: '/accounts', icon: Landmark },
  { label: 'Health Score', desc: 'Financial wellness breakdown', page: 'health', path: '/health', icon: HeartPulse },
  { label: 'Voice Finance', desc: 'Speak to add transactions', page: 'voice', path: '/voice-finance', icon: Mic },
  { label: 'Activity Calendar', desc: 'No-spend streaks & heatmap', page: 'nospend', path: '/no-spend', icon: Calendar },
  { label: 'Money Jars', desc: 'Savings goals & targets', page: 'jars', path: '/jars', icon: PiggyBank },
  { label: 'Split Bills', desc: 'Share expenses with friends', page: 'split', path: '/split', icon: Users },
  { label: 'Profile', desc: 'Username, photo & PIN lock', page: 'profile', path: '/profile', icon: User },
  { label: 'Preferences', desc: 'Goals, income & currency', page: 'onboarding', path: '/onboarding', icon: SlidersHorizontal },
];

export default function MobileBottomNav() {
  const {
    isLoggedIn,
    activePage,
    navigateTo,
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
  const [voiceOpen, setVoiceOpen] = useState(false);

  if (
    !isLoggedIn ||
    ['home', 'login', 'register', 'onboarding', 'scanner', 'statistics', 'aicoach'].includes(activePage) ||
    isAddExpenseOpen
  ) {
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

  // Exact 5 icon-only items requested: Home, Transactions, Voice (middle), AI Coach, More
  const tabs = [
    { id: 'dashboard', label: 'Home', icon: Home, active: activePage === 'dashboard', onClick: () => go('dashboard', '/dashboard') },
    { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight, active: activePage === 'transactions', onClick: () => go('transactions', '/transactions') },
    { id: 'voice', label: 'Voice Add', icon: Mic, fab: true, onClick: () => { setIsMoreDrawerOpen(false); setVoiceOpen(true); } },
    { id: 'aicoach', label: 'AI Coach', icon: Sparkles, active: activePage === 'aicoach', onClick: () => go('aicoach', '/ai-coach') },
    { id: 'more', label: 'More', icon: Menu, active: isMoreDrawerOpen, onClick: () => { setIsSidebarOpenMobile(false); setIsMoreDrawerOpen((v) => !v); } },
  ];

  return (
    <>
      <VoiceTransactionModal open={voiceOpen} onClose={() => setVoiceOpen(false)} />

      {/* Liquid Glass Floating Rounded Icon-Only Bottom Bar */}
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
                aria-label="Voice add transaction"
                title="Voice add transaction"
              >
                <IconComp size={22} strokeWidth={2.35} />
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
                  <button
                    type="button"
                    className="rtl-profile-info"
                    onClick={() => go('profile', '/profile')}
                    style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer' }}
                    aria-label="Open profile page"
                  >
                    <span className="rtl-profile-name">{currentUser?.name || 'Account'}</span>
                    <span className="rtl-profile-email">{currentUser?.email || ''}</span>
                  </button>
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
