import React from 'react';
import { useFinance } from '../../context/FinanceContext';

function ThemeToggle({ className = 'theme-toggle-btn' }) {
  const { theme, toggleTheme } = useFinance();

  return (
    <button
      type="button"
      className={className}
      onClick={toggleTheme}
      title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
    >
      {theme === 'dark' ? 'Light Theme' : 'Dark Theme'}
    </button>
  );
}

export default ThemeToggle;
