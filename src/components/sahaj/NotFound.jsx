import React from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../store/hooks';
import { selectIsLoggedIn } from '../../store/slices/authSlice';
import { selectTheme, selectLanguage } from '../../store/slices/uiSlice';
import { translate } from '../../utils/i18n';

export default function NotFound() {
  const theme = useAppSelector(selectTheme);
  const language = useAppSelector(selectLanguage);
  const isLoggedIn = useAppSelector(selectIsLoggedIn);
  const t = (text) => translate(text, language);

  return (
    <div className={`not-found-container ${theme === 'dark' ? 'theme-dark' : 'theme-light'}`}>
      <div className="not-found-card">
        <div className="not-found-badge">404 Error</div>
        <div className="not-found-icon">🧭</div>
        <h1 className="not-found-title">{t('Page Not Found')}</h1>
        <p className="not-found-desc">{t('The page you are looking for does not exist or may have been moved.')}</p>
        <div className="not-found-actions">
          <Link to={isLoggedIn ? '/dashboard' : '/'} className="btn-primary not-found-btn">
            ← {t(isLoggedIn ? 'Back to Dashboard' : 'Back to Home')}
          </Link>
          <Link to="/" className="btn-secondary not-found-btn">{t('Home Page')}</Link>
        </div>
      </div>
    </div>
  );
}
