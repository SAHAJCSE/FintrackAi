import React, { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { addTransaction } from '../../store/slices/transactionSlice';
import {
  selectLanguage,
  selectAddExpenseDefaultCategory,
  closeAddExpense,
  showToast,
} from '../../store/slices/uiSlice';
import { translate } from '../../utils/i18n';
import { getTodayDateString, validateAmount, validateDate, validateRequiredText } from '../../utils/validation';

const CATEGORIES = [
  'Food', 'Rent', 'Transport', 'Shopping', 'Entertainment',
  'Bills', 'Health', 'Groceries', 'Personal', 'Emergency',
];

function AddExpense({ onClose, defaultCategory }) {
  const dispatch = useAppDispatch();
  const language = useAppSelector(selectLanguage);
  const storeDefaultCategory = useAppSelector(selectAddExpenseDefaultCategory);
  const t = (text) => translate(text, language);
  const close = onClose || (() => dispatch(closeAddExpense()));
  const today = getTodayDateString();

  // Keep all form fields in one simple state object
  const [form, setForm] = useState({
    type: 'debit', // 'debit' = Expense, 'credit' = Income
    merchant: '',
    amount: '',
    category: defaultCategory || storeDefaultCategory || 'Food',
    date: today,
  });

  const isIncome = form.type === 'credit';
  const update = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();

    const nameCheck = validateRequiredText(form.merchant, isIncome ? 'Source / Payer' : 'Merchant');
    const amountCheck = validateAmount(form.amount, 'Amount');
    const dateCheck = validateDate(form.date, { allowFuture: false, required: true, label: 'Transaction date' });

    for (const check of [nameCheck, amountCheck, dateCheck]) {
      if (!check.valid) return dispatch(showToast(check.error, 'error'));
    }

    // Store expenses as negative amounts and income as positive amounts
    dispatch(addTransaction({
      merchant: nameCheck.value,
      amount: isIncome ? amountCheck.value : -amountCheck.value,
      category: isIncome ? 'Income' : form.category,
      date: dateCheck.value,
    }));

    dispatch(showToast(`Added ${nameCheck.value} (₹${amountCheck.value.toLocaleString('en-IN')})`, 'success'));
    close();
  };

  return (
    <div className="expense-modal-backdrop" onClick={close}>
      <div className="expense-modal" onClick={(e) => e.stopPropagation()}>
        <h3 className="expense-modal-title">
          {t(isIncome ? 'Add Credit (Income)' : 'Add Debit (Expense)')}
        </h3>

        <form className="expense-form" onSubmit={handleSubmit} noValidate>
          <label className="expense-field">
            <span>{t('Transaction Type')}</span>
            <select value={form.type} onChange={update('type')} style={{ fontWeight: 600 }}>
              <option value="debit">{t('Money debited (Expense)')}</option>
              <option value="credit">{t('Money credited (Income)')}</option>
            </select>
          </label>

          <label className="expense-field">
            <span>{t(isIncome ? 'Source / Payer' : 'Merchant')}</span>
            <input
              type="text"
              value={form.merchant}
              onChange={update('merchant')}
              placeholder={isIncome ? 'e.g. Salary, Freelance' : 'e.g. Swiggy, Uber'}
              required
            />
          </label>

          <label className="expense-field">
            <span>{t('Amount (₹)')}</span>
            <input
              type="number"
              value={form.amount}
              onChange={update('amount')}
              placeholder="e.g. 850"
              min="0.01"
              step="0.01"
              required
            />
          </label>

          {!isIncome && (
            <label className="expense-field">
              <span>{t('Category')}</span>
              <select value={form.category} onChange={update('category')}>
                {CATEGORIES.map((item) => (
                  <option key={item} value={item}>{t(item)}</option>
                ))}
              </select>
            </label>
          )}

          <label className="expense-field">
            <span>{t('Date')}</span>
            <input type="date" value={form.date} max={today} onChange={update('date')} required />
          </label>

          <div className="expense-form-actions">
            <button type="button" className="btn-secondary" onClick={close}>Cancel</button>
            <button type="submit" className="btn-primary">
              {t(isIncome ? 'Add Income' : 'Add Expense')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddExpense;
