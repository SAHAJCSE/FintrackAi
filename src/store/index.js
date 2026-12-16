import { configureStore } from '@reduxjs/toolkit';
import rootReducer from './rootReducer.js';

export function createAppStore(preloadedState) {
  return configureStore({
    reducer: rootReducer,
    preloadedState,
    devTools: import.meta.env?.DEV ?? true,
  });
}

export const store = createAppStore();

export default store;
