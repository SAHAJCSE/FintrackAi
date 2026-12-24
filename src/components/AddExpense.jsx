import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingCart,
  Utensils,
  Smartphone,
  Gamepad2,
  GraduationCap,
  Scissors,
  Dumbbell,
  Users,
  Bus,
  Shirt,
  Car,
  Wine,
  Cigarette,
  Monitor,
  Plane,
  HeartPulse,
  PawPrint,
  Wrench,
  Home,
  Armchair,
  Gift,
  HandHeart,
  Dices,
  Popcorn,
  Baby,
  Carrot,
  Cherry,
  Plus,
  Briefcase,
  TrendingUp,
  Clock,
  Award,
  Shapes,
  ArrowLeft,
  CalendarCheck,
  Check,
  ChevronRight,
  Trash2,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { translate } from '../utils/i18n';
import {
  getTodayDateString,
  validateAmount,
  validateDate,
  validateRequiredText,
} from '../utils/validation';
import { getCategoryColor } from './CategoryIcon';

const CUSTOM_CATS_KEY = 'fintrack_custom_categories_v1';

const EXPENSE_CATEGORIES = [
  { id: 'Shopping', label: 'Shopping', Icon: ShoppingCart },
  { id: 'Food', label: 'Food', Icon: Utensils },
  { id: 'Phone', label: 'Phone', Icon: Smartphone },
  { id: 'Entertainment', label: 'Entertainment', Icon: Gamepad2 },
  { id: 'Education', label: 'Education', Icon: GraduationCap },
  { id: 'Beauty', label: 'Beauty', Icon: Scissors },
  { id: 'Sports', label: 'Sports', Icon: Dumbbell },
  { id: 'Social', label: 'Social', Icon: Users },
  { id: 'Transportation', label: 'Transportation', Icon: Bus },
  { id: 'Clothing', label: 'Clothing', Icon: Shirt },
  { id: 'Car', label: 'Car', Icon: Car },
  { id: 'Alcohol', label: 'Alcohol', Icon: Wine },
  { id: 'Cigarettes', label: 'Cigarettes', Icon: Cigarette },
  { id: 'Electronics', label: 'Electronics', Icon: Monitor },
  { id: 'Travel', label: 'Travel', Icon: Plane },
  { id: 'Health', label: 'Health', Icon: HeartPulse },
  { id: 'Pets', label: 'Pets', Icon: PawPrint },
  { id: 'Repairs', label: 'Repairs', Icon: Wrench },
  { id: 'Housing', label: 'Housing', Icon: Home },
  { id: 'Home', label: 'Home', Icon: Armchair },
  { id: 'Gifts', label: 'Gifts', Icon: Gift },
  { id: 'Donations', label: 'Donations', Icon: HandHeart },
  { id: 'Lottery', label: 'Lottery', Icon: Dices },
  { id: 'Snacks', label: 'Snacks', Icon: Popcorn },
  { id: 'Kids', label: 'Kids', Icon: Baby },
  { id: 'Vegetables', label: 'Vegetables', Icon: Carrot },
  { id: 'Fruits', label: 'Fruits', Icon: Cherry },
];

const INCOME_CATEGORIES = [
  { id: 'Salary', label: 'Salary', Icon: Briefcase },
  { id: 'Investments', label: 'Investments', Icon: TrendingUp },
  { id: 'Part-Time', label: 'Part-Time', Icon: Clock },
  { id: 'Bonus', label: 'Bonus', Icon: Award },
  { id: 'Others', label: 'Others', Icon: Shapes },
];

const ICON_MAP = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].reduce((acc, item) => {
  acc[item.id] = item.Icon;
  return acc;
}, {});

function getCurrencySymbol(currency = 'INR') {
  try {
    const parts = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
    }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value || '₹';
  } catch {
    return currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '₹';
  }
}

function loadCustomCategories() {
  try {
    const raw = localStorage.getItem(CUSTOM_CATS_KEY);
    if (!raw) return { expense: [], income: [] };
    const parsed = JSON.parse(raw);
    return {
      expense: Array.isArray(parsed?.expense) ? parsed.expense : [],
      income: Array.isArray(parsed?.income) ? parsed.income : [],
    };
  } catch {
    return { expense: [], income: [] };
  }
}

function saveCustomCategories(data) {
  try {
    localStorage.setItem(CUSTOM_CATS_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

function AddExpense({ onClose, defaultCategory }) {
  const finance = useFinance();
  const t = (text) => translate(text, finance.language);
  const close = onClose || finance.closeAddExpense;
  const today = getTodayDateString();
  const currency = finance.onboarding?.currency || 'INR';
  const currencySymbol = getCurrencySymbol(currency);

  const rawDefault = defaultCategory || finance.addExpenseDefaultCategory || 'Food';
  const initialTab = rawDefault === 'Income' ? 'income' : 'expense';

  const [activeTab, setActiveTab] = useState(initialTab); // 'expense' | 'income'
  const [step, setStep] = useState('category'); // 'category' | 'merchant' | 'amount'
  const [selectedCategory, setSelectedCategory] = useState('');
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const bankAccounts = finance.bankAccounts || [];
  const primaryBank = useMemo(
    () => bankAccounts.find((acc) => acc.isPrimary) || bankAccounts[0] || null,
    [bankAccounts]
  );
  const [selectedBankId, setSelectedBankId] = useState(() => primaryBank?.id || '');

  useEffect(() => {
    if (!selectedBankId && primaryBank?.id) {
      setSelectedBankId(primaryBank.id);
    }
  }, [selectedBankId, primaryBank?.id]);

  // Custom categories + Settings modal
  const [customCats, setCustomCats] = useState(loadCustomCategories);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  const merchantRef = useRef(null);
  const amountRef = useRef(null);
  const newCatRef = useRef(null);

  const isIncome = activeTab === 'income';

  const categories = useMemo(() => {
    const base = isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    const customList = (isIncome ? customCats.income : customCats.expense).map((name) => ({
      id: name,
      label: name,
      Icon: Shapes,
      custom: true,
    }));
    return [...base, ...customList];
  }, [isIncome, customCats]);

  useEffect(() => {
    if (step === 'merchant') {
      const id = setTimeout(() => merchantRef.current?.focus(), 140);
      return () => clearTimeout(id);
    }
    if (step === 'amount') {
      const id = setTimeout(() => amountRef.current?.focus(), 140);
      return () => clearTimeout(id);
    }
  }, [step]);

  useEffect(() => {
    if (settingsOpen) {
      const id = setTimeout(() => newCatRef.current?.focus(), 80);
      return () => clearTimeout(id);
    }
  }, [settingsOpen]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else close();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [close, settingsOpen]);

  const handleTabSwitch = (nextTab) => {
    if (nextTab === 'split') {
      close();
      finance.navigateTo?.('split', '/split');
      return;
    }
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    setStep('category');
    setSelectedCategory('');
    setMerchant('');
    setAmount('');
  };

  const handleSelectCategory = (catId) => {
    setSelectedCategory(catId);
    setStep('merchant');
  };

  const handleMerchantNext = (e) => {
    e?.preventDefault();
    const check = validateRequiredText(merchant, isIncome ? 'Source / Payer' : 'Merchant name');
    if (!check.valid) return finance.showToast(check.error, 'error');
    setMerchant(check.value);
    setStep('amount');
  };

  const handleSave = (e) => {
    e?.preventDefault();
    const cat = selectedCategory || (isIncome ? 'Others' : 'Shopping');
    const nameCheck = validateRequiredText(merchant, isIncome ? 'Source / Payer' : 'Merchant name');
    const amountCheck = validateAmount(amount, 'Amount');
    const dateCheck = validateDate(date, {
      allowFuture: false,
      required: true,
      label: 'Transaction date',
    });

    for (const check of [nameCheck, amountCheck, dateCheck]) {
      if (!check.valid) return finance.showToast(check.error, 'error');
    }

    finance.addTransaction({
      merchant: nameCheck.value,
      amount: isIncome ? amountCheck.value : -amountCheck.value,
      category: cat,
      date: dateCheck.value,
      ...(selectedBankId === '__none__'
        ? { skipBankSync: true }
        : selectedBankId
          ? { bankAccountId: selectedBankId }
          : {}),
    });

    const formatted = amountCheck.value.toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US');
    finance.showToast(
      `${isIncome ? 'Income' : 'Expense'} added: ${nameCheck.value} (${currencySymbol}${formatted})`,
      'success'
    );
    close();
  };

  const handleAddCustomCategory = (e) => {
    e?.preventDefault();
    const cleaned = newCatName.trim();
    if (!cleaned) return finance.showToast('Enter a category name', 'error');
    if (cleaned.length > 20) return finance.showToast('Keep category name under 20 characters', 'error');

    const bucket = isIncome ? 'income' : 'expense';
    const existing = categories.some((c) => c.id.toLowerCase() === cleaned.toLowerCase());
    if (existing) return finance.showToast('Category already exists', 'error');

    const updated = {
      ...customCats,
      [bucket]: [...customCats[bucket], cleaned],
    };
    setCustomCats(updated);
    saveCustomCategories(updated);
    setNewCatName('');
    finance.showToast(`Added "${cleaned}" category`, 'success');
  };

  const handleRemoveCustomCategory = (catName) => {
    const bucket = isIncome ? 'income' : 'expense';
    const updated = {
      ...customCats,
      [bucket]: customCats[bucket].filter((c) => c !== catName),
    };
    setCustomCats(updated);
    saveCustomCategories(updated);
    if (selectedCategory === catName) setSelectedCategory('');
  };

  const SelectedIcon = ICON_MAP[selectedCategory] || Shapes;
  const activeCustomList = isIncome ? customCats.income : customCats.expense;

  return (
    <motion.div
      className="ae-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t('Add transaction')}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="ae-shell">
        {/* Top bar matching reference screenshot */}
        <header className="ae-header">
          <button type="button" className="ae-cancel-btn" onClick={close}>
            {t('Cancel')}
          </button>
          <h2 className="ae-title">{t('Add')}</h2>
          <button
            type="button"
            className="ae-history-btn"
            onClick={() => {
              close();
              finance.navigateTo?.('transactions');
            }}
            aria-label={t('View transactions')}
            title={t('View transactions')}
          >
            <CalendarCheck size={20} strokeWidth={1.85} />
          </button>
        </header>

        {/* Segmented pill tab bar: Expense | Income | Split Bill */}
        <div className="ae-tabs-wrap">
          <div className="ae-tabs" role="tablist" aria-label="Transaction type">
            {[
              { id: 'expense', label: t('Expense') },
              { id: 'income', label: t('Income') },
              { id: 'split', label: t('Split Bill') },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`ae-tab ${active ? 'is-active' : ''}`}
                  onClick={() => handleTabSwitch(tab.id)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Step progress strip for Expense & Income */}
        <div className="ae-steps" aria-label="Add transaction steps">
            <button
              type="button"
              className={`ae-step ${step === 'category' ? 'is-current' : 'is-done'}`}
              onClick={() => setStep('category')}
            >
              <span className="ae-step-num">
                {step !== 'category' ? <Check size={12} strokeWidth={2.8} /> : '1'}
              </span>
              <span>{t('Category')}</span>
            </button>
            <span className="ae-step-sep" aria-hidden="true" />
            <button
              type="button"
              className={`ae-step ${
                step === 'merchant' ? 'is-current' : step === 'amount' ? 'is-done' : ''
              }`}
              disabled={!selectedCategory}
              onClick={() => selectedCategory && setStep('merchant')}
            >
              <span className="ae-step-num">
                {step === 'amount' ? <Check size={12} strokeWidth={2.8} /> : '2'}
              </span>
              <span>{t(isIncome ? 'Source' : 'Merchant')}</span>
            </button>
            <span className="ae-step-sep" aria-hidden="true" />
            <button
              type="button"
              className={`ae-step ${step === 'amount' ? 'is-current' : ''}`}
              disabled={!selectedCategory || !merchant.trim()}
              onClick={() => selectedCategory && merchant.trim() && setStep('amount')}
            >
              <span className="ae-step-num">3</span>
              <span>{t('Amount')}</span>
            </button>
          </div>

        {/* Body */}
        <div className="ae-body">
          <AnimatePresence mode="wait">
            {step === 'category' ? (
              <motion.div
                key={`cat-${activeTab}`}
                className="ae-cat-grid"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
              >
                {categories.map(({ id, label, Icon }) => {
                  const isSelected = selectedCategory === id;
                  const catColor = getCategoryColor(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`ae-cat-item ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => handleSelectCategory(id)}
                    >
                      <span
                        className="ae-cat-circle"
                        style={
                          isSelected
                            ? { background: catColor, borderColor: catColor, color: '#ffffff' }
                            : {
                                background: `${catColor}1f`,
                                borderColor: `${catColor}40`,
                                color: catColor,
                              }
                        }
                      >
                        <Icon size={24} strokeWidth={1.85} />
                      </span>
                      <span className="ae-cat-label">{t(label)}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  className="ae-cat-item ae-cat-settings"
                  onClick={() => setSettingsOpen(true)}
                >
                  <span className="ae-cat-circle">
                    <Plus size={24} strokeWidth={1.9} />
                  </span>
                  <span className="ae-cat-label">{t('Settings')}</span>
                </button>
              </motion.div>
            ) : step === 'merchant' ? (
              <motion.form
                key={`merchant-${activeTab}-${selectedCategory}`}
                className="ae-step-panel"
                onSubmit={handleMerchantNext}
                noValidate
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.18 }}
              >
                <div className="ae-panel-head">
                  <button
                    type="button"
                    className="ae-back-circle"
                    onClick={() => setStep('category')}
                    aria-label={t('Change category')}
                  >
                    <ArrowLeft size={18} strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    className="ae-selected-pill"
                    onClick={() => setStep('category')}
                  >
                    <span className="ae-pill-icon">
                      <SelectedIcon size={17} strokeWidth={1.9} />
                    </span>
                    <span>{t(selectedCategory)}</span>
                  </button>
                </div>

                <label className="ae-field">
                  <span className="ae-field-label">
                    {t(isIncome ? 'Source / Payer name' : 'Merchant name')}
                  </span>
                  <input
                    ref={merchantRef}
                    type="text"
                    className="ae-input ae-input-lg"
                    value={merchant}
                    onChange={(e) => setMerchant(e.target.value)}
                    placeholder={
                      isIncome
                        ? t('e.g. Acme Corp, Freelance Client')
                        : t('e.g. Swiggy, Uber, Amazon')
                    }
                    enterKeyHint="next"
                  />
                </label>

                <button type="submit" className="ae-primary-btn">
                  {t('Next')}
                  <ChevronRight size={18} strokeWidth={2.4} />
                </button>
              </motion.form>
            ) : (
              <motion.form
                key={`amount-${activeTab}-${selectedCategory}`}
                className="ae-step-panel"
                onSubmit={handleSave}
                noValidate
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.18 }}
              >
                <div className="ae-panel-head">
                  <button
                    type="button"
                    className="ae-back-circle"
                    onClick={() => setStep('merchant')}
                    aria-label={t('Edit merchant')}
                  >
                    <ArrowLeft size={18} strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    className="ae-selected-pill"
                    onClick={() => setStep('merchant')}
                  >
                    <span className="ae-pill-icon">
                      <SelectedIcon size={17} strokeWidth={1.9} />
                    </span>
                    <span className="ae-pill-text">
                      <strong>{merchant}</strong>
                      <small>{t(selectedCategory)}</small>
                    </span>
                  </button>
                </div>

                <label className="ae-field">
                  <span className="ae-field-label">
                    {t(isIncome ? 'Income amount' : 'Expense amount')}
                  </span>
                  <div className="ae-amount-box ae-amount-hero">
                    <span className="ae-currency">{currencySymbol}</span>
                    <input
                      ref={amountRef}
                      type="number"
                      inputMode="decimal"
                      className="ae-amount-input"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0"
                      min="1"
                      step="1"
                      enterKeyHint="done"
                    />
                  </div>
                </label>

                <label className="ae-field">
                  <span className="ae-field-label">{t('Date')}</span>
                  <input
                    type="date"
                    className="ae-input"
                    value={date}
                    max={today}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>

                {bankAccounts.length > 0 && (
                  <label className="ae-field">
                    <span className="ae-field-label">
                      {t('Linked Indian Bank (Auto-syncs balance)')}
                    </span>
                    <select
                      className="ae-input"
                      value={selectedBankId}
                      onChange={(e) => setSelectedBankId(e.target.value)}
                    >
                      {bankAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.bankName} ••{acc.last4} ({currencySymbol}
                          {Number(acc.balance || 0).toLocaleString('en-IN')})
                        </option>
                      ))}
                      <option value="__none__">{t('Cash / Do not update bank balance')}</option>
                    </select>
                  </label>
                )}

                <button type="submit" className="ae-primary-btn">
                  <Check size={18} strokeWidth={2.5} />
                  {t(isIncome ? 'Save Income' : 'Save Expense')}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Custom category manager sheet */}
      <AnimatePresence>
        {settingsOpen && (
          <motion.div
            className="ae-settings-backdrop"
            onClick={() => setSettingsOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="ae-settings-sheet"
              onClick={(e) => e.stopPropagation()}
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className="ae-settings-head">
                <h3>
                  {t(isIncome ? 'Custom Income Categories' : 'Custom Expense Categories')}
                </h3>
                <button
                  type="button"
                  className="ae-back-circle"
                  onClick={() => setSettingsOpen(false)}
                  aria-label={t('Close')}
                >
                  <X size={18} />
                </button>
              </div>

              <form className="ae-settings-form" onSubmit={handleAddCustomCategory}>
                <input
                  ref={newCatRef}
                  type="text"
                  className="ae-input"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder={t('New category name')}
                  maxLength={20}
                />
                <button type="submit" className="ae-settings-add">
                  <Plus size={18} />
                  {t('Add')}
                </button>
              </form>

              {activeCustomList.length > 0 ? (
                <ul className="ae-custom-list">
                  {activeCustomList.map((catName) => (
                    <li key={catName}>
                      <span>{catName}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${catName}`}
                        onClick={() => handleRemoveCustomCategory(catName)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="ae-custom-empty">
                  {t('No custom categories yet. Add one above.')}
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default AddExpense;
