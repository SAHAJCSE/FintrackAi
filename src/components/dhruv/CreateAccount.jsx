import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { signupUserAsync, setIsRegistering, selectAuthStatus } from '../../store/slices/authSlice';
import { clearTransactions } from '../../store/slices/transactionSlice';
import { resetDashboardData } from '../../store/slices/dashboardSlice';
import { selectTheme, selectLanguage, toggleTheme, setIsSidebarOpenMobile } from '../../store/slices/uiSlice';
import { getPathForPage } from '../../utils/navigation';
import '../../login.css';
import LanguageSelector from '../sahaj/LanguageSelector';
import { translate } from '../../utils/i18n';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BACK_BTN_STYLE = {
  background: 'none', border: 'none', color: 'var(--text-muted)',
  fontSize: '13px', cursor: 'pointer', display: 'flex',
  alignItems: 'center', gap: '6px', marginBottom: '16px', padding: '4px 0',
};

function CreateAccount({ onLogin, onBackToLogin, onBackToHome }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const theme = useAppSelector(selectTheme);
  const language = useAppSelector(selectLanguage);
  const authStatus = useAppSelector(selectAuthStatus);
  const loading = authStatus === 'loading';
  const t = (text) => translate(text, language);
  const navigateTo = (page, path) => {
    dispatch(setIsSidebarOpenMobile(false));
    navigate(getPathForPage(page, path));
  };
  const goToLogin = onBackToLogin || (() => {
    dispatch(setIsRegistering(false));
    navigateTo('login', '/login');
  });
  const goHome = onBackToHome || (() => navigateTo('home', '/'));

  // Keep all input fields in one simple state object
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const update = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));
  const isDark = theme === 'dark';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const name = form.name.trim();
    const email = form.email.trim();
    const password = form.password.trim();

    if (!name) return setError(t('Please enter your full name.'));
    if (!email) return setError(t('Please enter your email address.'));
    if (!EMAIL_RE.test(email.toLowerCase())) {
      return setError(t('Please enter a valid email address (e.g. name@domain.com).'));
    }
    if (password.length < 6) return setError(t('Password must be at least 6 characters.'));

    try {
      const result = await dispatch(signupUserAsync({ name, email, password, delay: 300 })).unwrap();
      dispatch(clearTransactions());
      dispatch(resetDashboardData());
      navigateTo('dashboard', '/dashboard');
      if (onLogin) onLogin(result.user);
    } catch (errMsg) {
      setError(t(typeof errMsg === 'string' ? errMsg : 'Registration failed.'));
    }
  };

  return (
    <div className="login-root">
      <div className="login-bg">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      <div className="login-wrapper">
        {/* Left branding panel */}
        <aside className="login-brand-panel">
          <div className="brand-content">
            <div className="brand-logo"><span>FT</span></div>
            <h1 className="brand-title">FinTrack AI</h1>
            <p className="brand-tagline">
              Create your free account to track, predict, and grow your wealth with AI.
            </p>
            <div className="brand-testimonial">
              <p className="testimonial-quote">
                "FinTrack AI gave me complete visibility over my personal finances from day one."
              </p>
              <div className="testimonial-author">
                <div className="testimonial-avatar">A</div>
                <div>
                  <p className="testimonial-name">Ananya Sen</p>
                  <p className="testimonial-role">Software Engineer</p>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Right form panel */}
        <main className="login-form-panel">
          <div className="login-card">
            <div className="auth-controls">
              <button
                type="button"
                className="auth-theme-toggle"
                onClick={() => dispatch(toggleTheme())}
                aria-label={t(isDark ? 'Switch to light mode' : 'Switch to dark mode')}
                title={t(isDark ? 'Switch to light mode' : 'Switch to dark mode')}
              >
                {t(isDark ? 'Light mode' : 'Dark mode')}
              </button>
              <LanguageSelector className="auth-language-selector" />
            </div>

            <button type="button" className="btn-back-home" onClick={goHome} style={BACK_BTN_STYLE}>
              ← Back to Home
            </button>

            <div className="mobile-logo">
              <div className="brand-logo brand-logo-sm"><span>FT</span></div>
              <span className="mobile-brand-name">FinTrack AI</span>
            </div>

            <div className="login-card-header">
              <h2 className="login-title">{t('Create an account')}</h2>
              <p className="login-subtitle">Start tracking your finances in seconds</p>
            </div>

            <form className="login-form" onSubmit={handleSubmit} noValidate>
              {error && (
                <div className="form-error">
                  <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              <div className="form-group">
                <label htmlFor="create-name" className="form-label">{t('Full name')}</label>
                <div className="input-wrapper">
                  <input
                    id="create-name"
                    type="text"
                    className="form-input clean-input"
                    placeholder="Rohan Sharma"
                    value={form.name}
                    onChange={update('name')}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="create-email" className="form-label">{t('Email address')}</label>
                <div className="input-wrapper">
                  <input
                    id="create-email"
                    type="email"
                    className="form-input clean-input"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={update('email')}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="create-password" className="form-label">{t('Password')}</label>
                <div className="input-wrapper">
                  <input
                    id="create-password"
                    type={showPassword ? 'text' : 'password'}
                    className="form-input clean-input"
                    placeholder="••••••••"
                    value={form.password}
                    onChange={update('password')}
                  />
                  <button
                    type="button"
                    className="toggle-password"
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <button type="submit" className={`btn-login ${loading ? 'loading' : ''}`} disabled={loading}>
                {loading ? <><span className="spinner" />{t('Creating account…')}</> : t('Create account')}
              </button>
            </form>

            <p className="signup-prompt">
              {t('Already have an account?')}{' '}
              <button type="button" className="signup-link" onClick={goToLogin}>
                {t('Sign in')}
              </button>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}

export default CreateAccount;
