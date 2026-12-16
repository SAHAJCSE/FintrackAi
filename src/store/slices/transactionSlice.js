import { createSlice, createSelector } from '@reduxjs/toolkit';
import { calculateFinancialSummary, getCategoryTotals } from '../../utils/finance.js';
import { readCleanListFromStorage, writeStorage } from '../storage.js';

export const STORAGE_KEY_TRANSACTIONS = 'fintrack_transactions';

export const initialTransactions = [
  { id: 1, merchant: 'Swiggy', amount: -850, category: 'Food', date: '2026-09-10' },
  { id: 2, merchant: 'Salary', amount: 45000, category: 'Income', date: '2026-09-01' },
  { id: 3, merchant: 'Flipkart', amount: -1299, category: 'Shopping', date: '2026-08-28' },
  { id: 4, merchant: 'Hotstar', amount: -499, category: 'Entertainment', date: '2026-08-25' },
  { id: 5, merchant: 'Ola Cabs', amount: -350, category: 'Transport', date: '2026-08-22' },
  { id: 6, merchant: 'Freelance Work', amount: 12000, category: 'Income', date: '2026-08-18' },
  { id: 7, merchant: 'Zomato', amount: -620, category: 'Food', date: '2026-09-15' },
  { id: 8, merchant: 'Netflix', amount: -649, category: 'Entertainment', date: '2026-09-14' },
  { id: 9, merchant: 'Electricity (BSES)', amount: -1850, category: 'Bills', date: '2026-09-09' },
  { id: 10, merchant: 'Airtel Broadband', amount: -999, category: 'Bills', date: '2026-09-17' },
  { id: 11, merchant: 'Spotify', amount: -199, category: 'Entertainment', date: '2026-09-12' },
  { id: 12, merchant: 'BigBasket', amount: -1420, category: 'Groceries', date: '2026-09-11' },
  { id: 13, merchant: 'House Rent', amount: -15000, category: 'Bills', date: '2026-09-03' },
  { id: 14, merchant: 'Cult.fit Gym', amount: -1499, category: 'Health', date: '2026-09-02' },
  { id: 15, merchant: 'Dunzo', amount: -380, category: 'Transport', date: '2026-09-09' },
  { id: 16, merchant: 'Domino\'s', amount: -540, category: 'Food', date: '2026-09-08' },
  { id: 17, merchant: 'Amazon Prime', amount: -149, category: 'Entertainment', date: '2026-09-01' },
  { id: 18, merchant: 'Water Bill', amount: -320, category: 'Bills', date: '2026-09-05' },
];

function persistTransactions(items) {
  writeStorage(STORAGE_KEY_TRANSACTIONS, JSON.stringify(items));
}

const initialState = {
  items: readCleanListFromStorage(STORAGE_KEY_TRANSACTIONS, initialTransactions),
  status: 'idle',
  error: null,
};

const transactionSlice = createSlice({
  name: 'transactions',
  initialState,
  reducers: {
    setTransactions(state, action) {
      const next = Array.isArray(action.payload) ? action.payload : [];
      state.items = next;
      state.status = 'succeeded';
      state.error = null;
      persistTransactions(state.items);
    },
    clearTransactions(state) {
      state.items = [];
      state.status = 'idle';
      state.error = null;
      persistTransactions(state.items);
    },
    setTransactionError(state, action) {
      state.status = 'failed';
      state.error = action.payload || 'Transaction error occurred.';
    },
  },
});

export const {
  setTransactions,
  clearTransactions,
  setTransactionError,
} = transactionSlice.actions;

// Selectors
export const selectTransactionsState = (state) => state.transactions;
export const selectTransactions = (state) => state.transactions.items;
export const selectTransactionStatus = (state) => state.transactions.status;
export const selectTransactionError = (state) => state.transactions.error;

export const selectFinancialSummary = createSelector(
  [selectTransactions],
  (transactions) => calculateFinancialSummary(transactions)
);

export const selectCategoryTotals = createSelector(
  [selectTransactions],
  (transactions) => getCategoryTotals(transactions)
);

export default transactionSlice.reducer;
