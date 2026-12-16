import { combineReducers } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice.js';
import transactionReducer from './slices/transactionSlice.js';

// Root reducer composition for the centralized Redux store.
const rootReducer = combineReducers({
  auth: authReducer,
  transactions: transactionReducer,
});

export default rootReducer;
