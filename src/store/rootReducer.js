import { combineReducers } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice.js';
import transactionReducer from './slices/transactionSlice.js';
import dashboardReducer from './slices/dashboardSlice.js';
import uiReducer from './slices/uiSlice.js';
import stocksReducer from './slices/stocksSlice.js';

// Root reducer composition for the centralized Redux store.
const rootReducer = combineReducers({
  auth: authReducer,
  transactions: transactionReducer,
  dashboard: dashboardReducer,
  ui: uiReducer,
  stocks: stocksReducer,
});

export default rootReducer;
