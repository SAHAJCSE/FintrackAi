import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import BrandLogo from './BrandLogo';
import GoogleSignInButton from './GoogleSignInButton';
import { translate } from '../utils/i18n';
import '../login.css';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Login({ onLogin, onNavigateToCreateAccount, onBackToHome }) {
  const finance = useFinance();
  const t = (text) => translate(text, finance.language);
  const goToSignup = onNavigateToCreateAccount || (() => {
    finance.setIsRegistering(true);
    finance.navigateTo('register', '/register');
  });
  const goHome = onBackToHome || (() => finance.navigateTo('home', '/'));

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const update = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const email = form.email.trim();
    const password = form.password.trim();

    if (!email) return setError(t('Please enter your email address.'));
    if (!EMAIL_RE.test(email.toLowerCase())) {
      return setError(t('Please enter a valid email address (e.g. name@domain.com).'));
    }
    if (!password) return setError(t('Please enter your password.'));

    setError('');
    setLoading(true);
    setTimeout(() => {
      const result = finance.login({ email, password });
      setLoading(false);
      if (!result.success) return setError(t(result.error));
      if (onLogin) onLogin(result.user);
    }, 220);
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
            <h1 className="brand-title">{t('Your finances, tracked & optimized with AI')}</h1>
            <p className="brand-tagline">
              {t('Clear spending breakdowns, savings jars, shared bills, and budget pacing in one calm dashboard.')}
            </p>
            <div className="auth-coins-showcase">
              <img
                src="/assets/hero-coins.webp"
                alt="Floating emerald, bronze, and blue coins"
                width="480"
                height="340"
                loading="eager"
                fetchPriority="high"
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
              <h2 className="login-title">{t('Welcome back')}</h2>
              <p className="login-subtitle">{t('Sign in to your financial dashboard')}</p>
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
                <label htmlFor="login-email" className="form-label">{t('Email address')}</label>
                <div className="input-wrapper">
                  <input
                    id="login-email"
                    type="email"
                    name="email"
                    className="form-input clean-input"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={update('email')}
                    autoComplete="email"
                  />
                </div>
              </div>

              <div className="form-group">
                <div className="label-row">
                  <label htmlFor="login-password" className="form-label">{t('Password')}</label>
                </div>
                <div className="input-wrapper">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    className="form-input clean-input"
                    placeholder="••••••••"
                    value={form.password}
                    onChange={update('password')}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="toggle-password"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <button id="login-submit-btn" type="submit" className={`btn-login ${loading ? 'loading' : ''}`} disabled={loading || googleLoading}>
                {loading ? <><span className="spinner" />{t('Signing in…')}</> : t('Log In')}
              </button>
            </form>

            <div className="auth-or-divider" role="separator">
              <span>{t('or')}</span>
            </div>

            <GoogleSignInButton
              onClick={handleGoogleSignIn}
              loading={googleLoading}
              disabled={loading}
              label={t('Sign in with Google')}
            />

            <p className="signup-prompt">
              {t('Don’t have an account?')}{' '}
              <button type="button" className="signup-link" id="signup-link-btn" onClick={goToSignup}>
                {t('Register')}
              </button>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}

export default Login;
