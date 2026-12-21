import React from 'react';
import { Link } from 'react-router-dom';
import { useFinance } from '../context/FinanceContext';
import { translate } from '../utils/i18n';
import BrandLogo from './BrandLogo';

export default function NotFound() {
  const { theme, language, isLoggedIn } = useFinance();
  const t = (text) => translate(text, language);

  return (
    <div className={`not-found-container ${theme === 'dark' ? 'theme-dark' : 'theme-light'}`}>
      <div className="not-found-card">
        <BrandLogo size="md" variant="badge" />
        <p className="not-found-code">404</p>
        <h1 className="not-found-title">{t('Page Not Found')}</h1>
        <p className="not-found-desc">{t('The page you are looking for does not exist or may have been moved.')}</p>
        <div className="not-found-actions">
          <Link to={isLoggedIn ? '/dashboard' : '/'} className="btn-primary not-found-btn">
            ← {t(isLoggedIn ? 'Back to Dashboard' : 'Back to Welcome')}
          </Link>
        </div>
      </div>
    </div>
  );
}
