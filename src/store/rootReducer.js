import { combineReducers } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice.js';

// Root reducer composition for the centralized Redux store.
const rootReducer = combineReducers({
  auth: authReducer,
});

export default rootReducer;
