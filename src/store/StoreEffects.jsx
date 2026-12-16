import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from './hooks';
import { selectTheme, selectLanguage } from './slices/uiSlice';
import {
  STORAGE_KEY_JARS,
  STORAGE_KEY_SPLIT,
  STORAGE_KEY_SUBSCRIPTIONS,
  setJars,
  setSplitGroups,
  setSubscriptionsList,
} from './slices/dashboardSlice';
import { STORAGE_KEY_CLEAN_START, writeStorage } from './storage';

// Side-effect bridge that synchronizes Redux UI/dashboard state with DOM attributes and cross-tab storage events.
export default function StoreEffects() {
  const dispatch = useAppDispatch();
  const theme = useAppSelector(selectTheme);
  const language = useAppSelector(selectLanguage);

  useEffect(() => {
    writeStorage(STORAGE_KEY_CLEAN_START, '1');
  }, []);

  useEffect(() => {
    document.body.classList.toggle('theme-light', theme === 'light');
    document.body.classList.toggle('theme-dark', theme === 'dark');
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const handleStorageChange = (e) => {
      if (!e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue);
        if (!Array.isArray(parsed)) return;
        if (e.key === STORAGE_KEY_JARS) dispatch(setJars(parsed));
        else if (e.key === STORAGE_KEY_SPLIT) dispatch(setSplitGroups(parsed));
        else if (e.key === STORAGE_KEY_SUBSCRIPTIONS) dispatch(setSubscriptionsList(parsed));
      } catch {
        // ignore malformed external storage payload
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [dispatch]);

  return null;
}
