import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import BrandLogo from './BrandLogo';
import GoogleSignInButton from './GoogleSignInButton';
import { translate } from '../utils/i18n';
import '../login.css';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function CreateAccount({ onLogin, onBackToLogin, onBackToHome }) {
  const finance = useFinance();
  const t = (text) => translate(text, finance.language);
  const goToLogin = onBackToLogin || (() => {
    finance.setIsRegistering(false);
    finance.navigateTo('login', '/login');
  });
  const goHome = onBackToHome || (() => finance.navigateTo('home', '/'));

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const update = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = (e) => {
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

    setLoading(true);
    setTimeout(() => {
      const result = finance.signup({ name, email, password });
      setLoading(false);
      if (!result.success) return setError(t(result.error));
      if (onLogin) onLogin(result.user);
    }, 240);
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    const result = await finance.loginWithGoogle();
    setGoogleLoading(false);
    if (!result?.success) {
      return setError(result?.error || t('Google sign-in failed.'));
    }
    if (onLogin) onLogin(result.user);
  };

  return (
    <div className="login-root">
      <div className="login-wrapper">
        {/* Left mint branding panel */}
        <aside className="login-brand-panel">
          <div className="brand-content">
            <button type="button" className="auth-brand-home" onClick={goHome}>
              <BrandLogo size="lg" variant="badge" />
            </button>
            <h1 className="brand-title">{t("Let's get to know you better!")}</h1>
            <p className="brand-tagline">
              {t('Create your free account, then answer a few quick questions to personalize your dashboard.')}
            </p>
            <div className="auth-coins-showcase auth-checklist-showcase">
              <img
                src="/assets/onboarding-checklist.webp"
                alt="Green clipboard with checklist and gold coins"
                width="360"
                height="280"
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </aside>

        {/* Right form panel */}
        <main className="login-form-panel">
          <div className="login-card">
            <div className="auth-controls">
              <button type="button" className="btn-back-home" onClick={goHome}>
                ← {t('Back')}
              </button>
            </div>

            <div className="mobile-logo">
              <BrandLogo size="md" variant="badge" />
            </div>

            <div className="login-card-header">
              <h2 className="login-title">{t('Create account')}</h2>
              <p className="login-subtitle">{t('Start tracking your finances in seconds')}</p>
            </div>

            <form className="login-form" onSubmit={handleSubmit} noValidate>
              {error && (
                <div className="form-error" role="alert">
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
                    autoComplete="name"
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
                    autoComplete="email"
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
                    autoComplete="new-password"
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

              <button type="submit" className={`btn-login ${loading ? 'loading' : ''}`} disabled={loading || googleLoading}>
                {loading ? <><span className="spinner" />{t('Creating account…')}</> : t('Register & Personalize')}
              </button>
            </form>

            <div className="auth-or-divider" role="separator">
              <span>{t('or')}</span>
            </div>

            <GoogleSignInButton
              onClick={handleGoogleSignIn}
              loading={googleLoading}
              disabled={loading}
              label={t('Continue with Google')}
            />

            <p className="signup-prompt">
              {t('Already have an account?')}{' '}
              <button type="button" className="signup-link" onClick={goToLogin}>
                {t('Log In')}
              </button>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}

export default CreateAccount;
