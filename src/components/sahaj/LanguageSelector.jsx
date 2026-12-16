import React from 'react';
import { useFinance } from '../../context/FinanceContext';
import { LANGUAGES, translate } from '../../utils/i18n';

function LanguageSelector({ className = '' }) {
  const { language, setLanguage } = useFinance();
  const label = translate('Language', language);

  return (
    <label className={`language-selector ${className}`.trim()}>
      <span>{label}</span>
      <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label={label}>
        {LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>{lang.label}</option>
        ))}
      </select>
    </label>
  );
}

export default LanguageSelector;
