import React, { useState } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { translate } from '../../utils/i18n';
import { getTodayDateString, validateAmount, validateDate, validateRequiredText } from '../../utils/validation';

function AddExpense({ onClose: propOnClose, defaultCategory: propDefaultCategory }) {
  const finance = useFinance();
  const t = (text) => translate(text, finance.language);
  const handleClose = propOnClose || finance.closeAddExpense;
  const initialCategory = propDefaultCategory || finance.addExpenseDefaultCategory || 'Food';
  const todayStr = getTodayDateString();

  const [transactionType, setTransactionType] = useState('debit'); // 'debit' = Expense, 'credit' = Income
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(initialCategory);
  const [date, setDate] = useState(todayStr);

  const handleSubmit = (event) => {
    event.preventDefault();

    const merchantCheck = validateRequiredText(
      merchant,
      transactionType === 'credit' ? 'Source / Payer' : 'Merchant'
    );
    if (!merchantCheck.valid) {
      finance.showToast(merchantCheck.error, 'error');
      return;
    }

    const amountCheck = validateAmount(amount, 'Amount');
    if (!amountCheck.valid) {
      finance.showToast(amountCheck.error, 'error');
      return;
    }

    const dateCheck = validateDate(date, { allowFuture: false, required: true, label: 'Transaction date' });
    if (!dateCheck.valid) {
      finance.showToast(dateCheck.error, 'error');
      return;
    }

    // Debit = negative amount (Expense), Credit = positive amount (Income)
    const finalAmount = transactionType === 'credit'
      ? Math.abs(amountCheck.value)
      : -Math.abs(amountCheck.value);
    const finalCategory = transactionType === 'credit' ? 'Income' : category;

    // Single source of truth update
    finance.addTransaction({
      merchant: merchantCheck.value,
      amount: finalAmount,
      category: finalCategory,
      date: dateCheck.value,
    });

    finance.showToast(
      `Added ${merchantCheck.value} (₹${amountCheck.value.toLocaleString('en-IN')})`,
      'success'
    );
    handleClose();
  };

  return (
    <div className="expense-modal-backdrop" onClick={handleClose}>
      <div className="expense-modal" onClick={(event) => event.stopPropagation()}>
        <h3 className="expense-modal-title">
          {transactionType === 'credit' ? t('Add Credit (Income)') : t('Add Debit (Expense)')}
        </h3>

        <form className="expense-form" onSubmit={handleSubmit} noValidate>
          {/* Transaction Type Selector */}
          <label className="expense-field">
            <span>{t('Transaction Type')}</span>
            <select
              value={transactionType}
              onChange={(e) => setTransactionType(e.target.value)}
              style={{ fontWeight: '600' }}
            >
              <option value="debit">{t('Money debited (Expense)')}</option>
              <option value="credit">{t('Money credited (Income)')}</option>
            </select>
          </label>

          <label className="expense-field">
            <span>{transactionType === 'credit' ? t('Source / Payer') : t('Merchant')}</span>
            <input
              type="text"
              value={merchant}
              onChange={(event) => setMerchant(event.target.value)}
              placeholder={transactionType === 'credit' ? 'e.g. Salary, Freelance' : 'e.g. Swiggy, Uber'}
              required
            />
          </label>

          <label className="expense-field">
            <span>{t('Amount (₹)')}</span>
            <input
              type="number"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="e.g. 850"
              min="0.01"
              step="0.01"
              required
            />
          </label>

          {transactionType === 'debit' && (
            <label className="expense-field">
              <span>{t('Category')}</span>
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                {['Food', 'Rent', 'Transport', 'Shopping', 'Entertainment', 'Bills', 'Health', 'Groceries', 'Personal', 'Emergency']
                  .map((item) => <option key={item} value={item}>{t(item)}</option>)}
              </select>
            </label>
          )}

          <label className="expense-field">
            <span>{t('Date')}</span>
            <input
              type="date"
              value={date}
              max={todayStr}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </label>

          <div className="expense-form-actions">
            <button type="button" className="btn-secondary" onClick={handleClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {transactionType === 'credit' ? t('Add Income') : t('Add Expense')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddExpense;
