import { createSlice } from '@reduxjs/toolkit';
import { readStorage, writeStorage } from '../storage.js';

export const STORAGE_KEY_THEME = 'fintrack_theme';
export const STORAGE_KEY_LANGUAGE = 'fintrack_language';

function getInitialTheme() {
  const saved = readStorage(STORAGE_KEY_THEME);
  return saved === 'light' ? 'light' : 'dark';
}

function getInitialLanguage() {
  const saved = readStorage(STORAGE_KEY_LANGUAGE);
  return ['en', 'hi', 'pa'].includes(saved) ? saved : 'en';
}

const toastTimers = {};

const initialState = {
  theme: getInitialTheme(),
  language: getInitialLanguage(),
  isSidebarVisible: true,
  isSidebarOpenMobile: false,
  isAddExpenseOpen: false,
  addExpenseDefaultCategory: 'Food',
  toasts: [],
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setTheme(state, action) {
      state.theme = action.payload === 'light' ? 'light' : 'dark';
      writeStorage(STORAGE_KEY_THEME, state.theme);
    },
    toggleTheme(state) {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      writeStorage(STORAGE_KEY_THEME, state.theme);
    },
    setLanguage(state, action) {
      if (['en', 'hi', 'pa'].includes(action.payload)) {
        state.language = action.payload;
        writeStorage(STORAGE_KEY_LANGUAGE, state.language);
      }
    },
    setIsSidebarVisible(state, action) {
      state.isSidebarVisible = Boolean(action.payload);
    },
    setIsSidebarOpenMobile(state, action) {
      state.isSidebarOpenMobile = Boolean(action.payload);
    },
    toggleDesktopSidebar(state) {
      state.isSidebarVisible = !state.isSidebarVisible;
      state.isSidebarOpenMobile = false;
    },
    toggleMobileSidebar(state) {
      state.isSidebarOpenMobile = !state.isSidebarOpenMobile;
    },
    closeMobileSidebar(state) {
      state.isSidebarOpenMobile = false;
    },
    openAddExpense(state, action) {
      state.addExpenseDefaultCategory = action.payload || 'Food';
      state.isAddExpenseOpen = true;
    },
    closeAddExpense(state) {
      state.isAddExpenseOpen = false;
    },
    setAddExpenseOpen(state, action) {
      state.isAddExpenseOpen = Boolean(action.payload);
    },
    setAddExpenseDefaultCategory(state, action) {
      state.addExpenseDefaultCategory = action.payload || 'Food';
    },
    enqueueToast(state, action) {
      const { id, message, type = 'error' } = action.payload;
      state.toasts = [...state.toasts.slice(-3), { id, message: String(message), type }];
    },
    removeToast(state, action) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const {
  setTheme,
  toggleTheme,
  setLanguage,
  setIsSidebarVisible,
  setIsSidebarOpenMobile,
  toggleDesktopSidebar,
  toggleMobileSidebar,
  closeMobileSidebar,
  openAddExpense,
  closeAddExpense,
  setAddExpenseOpen,
  setAddExpenseDefaultCategory,
  enqueueToast,
  removeToast,
} = uiSlice.actions;

export const dismissToast = (id) => (dispatch) => {
  if (toastTimers[id]) {
    clearTimeout(toastTimers[id]);
    delete toastTimers[id];
  }
  dispatch(removeToast(id));
};

export const showToast = (message, type = 'error', duration = 3500) => (dispatch) => {
  if (!message) return;
  const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  dispatch(enqueueToast({ id, message: String(message), type }));
  toastTimers[id] = setTimeout(() => {
    dispatch(dismissToast(id));
  }, duration);
};

export const toggleSidebar = () => (dispatch) => {
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    dispatch(toggleMobileSidebar());
  } else {
    dispatch(toggleDesktopSidebar());
  }
};

// Selectors
export const selectTheme = (state) => state.ui.theme;
export const selectLanguage = (state) => state.ui.language;
export const selectIsSidebarVisible = (state) => state.ui.isSidebarVisible;
export const selectIsSidebarOpenMobile = (state) => state.ui.isSidebarOpenMobile;
export const selectIsAddExpenseOpen = (state) => state.ui.isAddExpenseOpen;
export const selectAddExpenseDefaultCategory = (state) => state.ui.addExpenseDefaultCategory;
export const selectToasts = (state) => state.ui.toasts;

export default uiSlice.reducer;
