import React from 'react';
import { useFinance } from '../context/FinanceContext';
import { translate } from '../utils/i18n';
import BrandLogo from './BrandLogo';
import '../home.css';

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.83Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.3a7.17 7.17 0 0 1 0-4.6V6.6H1.29a12 12 0 0 0 0 10.8l3.99-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.29 6.6l3.99 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}

function WelcomeScreen(props) {
  const finance = useFinance();
  const t = (text) => translate(text, finance.language);
  const theme = props.theme || finance.theme;
  const isLoggedIn = props.isLoggedIn ?? finance.isLoggedIn;

  const goDashboard = props.onNavigateToDashboard || (() => finance.navigateTo('dashboard', '/dashboard'));
  const goLogin = props.onNavigateToLogin || (() => finance.navigateTo('login', '/login'));
  const goSignup = props.onNavigateToSignup || (() => finance.navigateTo('register', '/register'));
  const goOnboarding = () => finance.navigateTo('onboarding', '/onboarding');

  const handleGoogleSignIn = () => {
    finance.showToast(
      'Google Sign-In is not connected in local mode. Please use Log In or Register.',
      'info',
      4500
    );
  };

  return (
    <div className={`welcome-root ${theme === 'dark' ? 'theme-dark' : 'theme-light'}`} data-theme={theme}>
      {/* Soft organic curved mint shapes filling full viewport */}
      <svg
        className="welcome-organic-bg"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <path
          className="welcome-wave-1"
          d="M980,-40 C1180,60 1320,180 1480,260 L1480,-40 Z"
        />
        <path
          className="welcome-wave-2"
          d="M-60,540 C160,460 320,620 420,940 L-60,940 Z"
        />
        <path
          className="welcome-wave-3"
          d="M920,940 C1080,760 1240,680 1480,620 L1480,940 Z"
        />
      </svg>

      <main className="welcome-main">
        <div className="welcome-stage">
          <div className="welcome-brand-row">
            <BrandLogo size="lg" variant="badge" />
          </div>

          <div className="welcome-illustration-wrap">
            <img
              src="/assets/hero-coins.webp"
              alt="Floating green, copper, and blue coins representing smart financial tracking"
              width="480"
              height="340"
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="welcome-coins-img"
              referrerPolicy="no-referrer"
            />
          </div>

          <h1 className="welcome-headline">
            {t('Your finances, tracked & optimized with AI')}
          </h1>

          {isLoggedIn ? (
            <div className="welcome-actions">
              <div className="welcome-btn-row">
                <button type="button" className="welcome-btn welcome-btn-primary" onClick={goDashboard}>
                  {t('Go to Dashboard')}
                </button>
                <button type="button" className="welcome-btn welcome-btn-outline" onClick={goOnboarding}>
                  {t('Personalize')}
                </button>
              </div>
              <button type="button" className="welcome-text-link" onClick={finance.logout}>
                {t('Sign out')}
              </button>
            </div>
          ) : (
            <div className="welcome-actions">
              <div className="welcome-btn-row">
                <button type="button" className="welcome-btn welcome-btn-primary" onClick={goLogin}>
                  {t('Log In')}
                </button>
                <button type="button" className="welcome-btn welcome-btn-primary" onClick={goSignup}>
                  {t('Register')}
                </button>
              </div>
              <button type="button" className="welcome-btn welcome-btn-google" onClick={handleGoogleSignIn}>
                <GoogleIcon />
                <span>{t('Sign in with Google')}</span>
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default WelcomeScreen;
