import React from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { selectLanguage, setLanguage } from '../../store/slices/uiSlice';
import { LANGUAGES, translate } from '../../utils/i18n';

function LanguageSelector({ className = '' }) {
  const dispatch = useAppDispatch();
  const language = useAppSelector(selectLanguage);
  const label = translate('Language', language);

  return (
    <label className={`language-selector ${className}`.trim()}>
      <span>{label}</span>
      <select value={language} onChange={(e) => dispatch(setLanguage(e.target.value))} aria-label={label}>
        {LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>{lang.label}</option>
        ))}
      </select>
    </label>
  );
}

export default LanguageSelector;
