import React, { useState } from 'react';
import { useToast } from './ToastProvider';
import {
  getTodayDateString,
  validatePastOrTodayDate,
  validatePositiveAmount,
} from '../utils/validation';

function AddExpense({ transactions, setTransactions, onClose, defaultCategory }) {
  const { showToast } = useToast();
  const todayStr = getTodayDateString();
  const [transactionType, setTransactionType] = useState('debit'); // 'debit' = Expense, 'credit' = Income
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(defaultCategory || 'Food');
  const [date, setDate] = useState(() => getTodayDateString());

  const handleSubmit = (event) => {
    event.preventDefault();

    const cleanMerchant = merchant.trim();

    if (!cleanMerchant) {
      showToast(
        `${transactionType === 'credit' ? 'Source / Payer' : 'Merchant'} name cannot be empty.`,
        'error'
      );
      return;
    }

    const amountCheck = validatePositiveAmount(amount, 'Amount');
    if (!amountCheck.valid) {
      showToast(amountCheck.error, 'error');
      return;
    }

    const dateCheck = validatePastOrTodayDate(date, 'Date');
    if (!dateCheck.valid) {
      showToast(dateCheck.error, 'error');
      return;
    }

    // Debit = negative amount (Expense), Credit = positive amount (Income)
    const finalAmount =
      transactionType === 'credit' ? amountCheck.value : -amountCheck.value;
    const finalCategory = transactionType === 'credit' ? 'Income' : category;

    const newTransaction = {
      id: Date.now(),
      merchant: cleanMerchant,
      amount: finalAmount,
      category: finalCategory,
      date: dateCheck.isoDate,
    };

    // Prepend to top of transactions state so it appears immediately in Latest Transactions
    setTransactions([newTransaction, ...transactions]);
    showToast(
      `Added ${cleanMerchant} (₹${amountCheck.value.toLocaleString('en-IN')}).`,
      'success'
    );

    setMerchant('');
    setAmount('');
    setCategory('Food');
    setDate(getTodayDateString());
    onClose();
  };

  return (
    <div className="expense-modal-backdrop" onClick={onClose}>
      <div className="expense-modal" onClick={(event) => event.stopPropagation()}>
        <h3 className="expense-modal-title">
          {transactionType === 'credit' ? 'Add Credit (Income)' : 'Add Debit (Expense)'}
        </h3>

        <form className="expense-form" onSubmit={handleSubmit} noValidate>
          {/* Transaction Type Selector */}
          <label className="expense-field">
            <span>Transaction Type</span>
            <select
              value={transactionType}
              onChange={(e) => setTransactionType(e.target.value)}
              style={{ fontWeight: '600' }}
            >
              <option value="debit">🔴 Money Debited (Expense)</option>
              <option value="credit">🟢 Money Credited (Income)</option>
            </select>
          </label>

          <label className="expense-field">
            <span>{transactionType === 'credit' ? 'Source / Payer' : 'Merchant'}</span>
            <input
              type="text"
              value={merchant}
              onChange={(event) => setMerchant(event.target.value)}
              placeholder={transactionType === 'credit' ? 'e.g. Salary, Freelance' : 'e.g. Swiggy, Uber'}
            />
          </label>

          <label className="expense-field">
            <span>Amount (₹)</span>
            <input
              type="number"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="e.g. 850"
              min="0.01"
              step="0.01"
            />
          </label>

          {transactionType === 'debit' && (
            <label className="expense-field">
              <span>Category</span>
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="Food">Food</option>
                <option value="Rent">Rent</option>
                <option value="Transport">Transport</option>
                <option value="Shopping">Shopping</option>
                <option value="Entertainment">Entertainment</option>
                <option value="Bills">Bills</option>
                <option value="Health">Health</option>
                <option value="Groceries">Groceries</option>
                <option value="Personal">Personal</option>
                <option value="Emergency">Emergency</option>
              </select>
            </label>
          )}

          <label className="expense-field">
            <span>Date</span>
            <input
              type="date"
              value={date}
              max={todayStr}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>

          <div className="expense-form-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {transactionType === 'credit' ? 'Add Income' : 'Add Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddExpense;
