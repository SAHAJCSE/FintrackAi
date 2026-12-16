import React from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { selectTheme, toggleTheme } from '../../store/slices/uiSlice';

function ThemeToggle({ className = 'theme-toggle-btn' }) {
  const dispatch = useAppDispatch();
  const theme = useAppSelector(selectTheme);

  return (
    <button
      type="button"
      className={className}
      onClick={() => dispatch(toggleTheme())}
      title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
    >
      {theme === 'dark' ? 'Light Theme' : 'Dark Theme'}
    </button>
  );
}

export default ThemeToggle;
