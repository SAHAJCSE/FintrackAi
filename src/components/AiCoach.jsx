import React, { useEffect, useState } from 'react';
import { normalizeCategory, formatCurrency } from '../utils/finance';
import { useFinance } from '../context/FinanceContext';
import { translate } from '../utils/i18n';

const SUGGESTIONS = [
  'How much did I spend on food?',
  'What is my financial health score?',
  'How is my budget pacing?',
  'Where am I overspending?',
  'How can I improve my savings?',
  'What are my subscriptions?',
];

const SUBSCRIPTION_BRANDS = ['netflix', 'hotstar', 'jiocinema', 'cult.fit', 'spotify', 'amazon prime'];

function AiCoach({ transactions: propTransactions }) {
  const { transactions: ctxTx, financialSummary, budgetUsage = {}, language } = useFinance();
  const transactions = propTransactions || ctxTx || [];
  const t = (text) => translate(text, language);

  const [messages, setMessages] = useState([{ role: 'coach', text: t('Ask questions about your finances.') }]);
  const [input, setInput] = useState('');

  useEffect(() => {
    if (messages.length === 1 && messages[0].role === 'coach') {
      setMessages([{ role: 'coach', text: t('Ask questions about your finances.') }]);
    }
  }, [language]);

  function getCoachAnswer(question) {
    const q = question.toLowerCase();

    if (!transactions.length) {
      return q.includes('tip') || q.includes('save')
        ? 'Follow the 50/30/20 rule (50% needs, 30% wants, 20% savings). Add transactions to unlock live insights!'
        : 'You have zero transactions yet. Click "+ Add Transaction" to start tracking.';
    }

    if (q.includes('health') || q.includes('score')) {
      const score = financialSummary?.healthScore ?? 0;
      const status = score >= 75 ? 'Strong' : score >= 50 ? 'Moderate' : 'Needs Attention';
      return `Your Financial Health Score is ${score}/100 (${status}).`;
    }

    if (q.includes('budget') || q.includes('limit') || q.includes('pacing')) {
      const over = Object.entries(budgetUsage).filter(([, u]) => u.isOver);
      if (over.length) {
        return `Budget alert: exceeded in ${over.map(([c, u]) => `${c} (${u.percent}%)`).join(', ')}.`;
      }
      const near = Object.entries(budgetUsage).filter(([, u]) => u.isNearLimit);
      if (near.length) {
        return `Notice: approaching budget limits in ${near.map(([c, u]) => `${c} (${u.percent}%)`).join(', ')}.`;
      }
      return `All categories are within budget. Total spent: ${formatCurrency(financialSummary?.totalExpenses || 0)}.`;
    }

    if (q.includes('save') || q.includes('saving') || q.includes('improve') || q.includes('tip')) {
      const rate = financialSummary?.savingsRate ?? 0;
      if (rate >= 20) return `Great job! You are saving ${rate}% of your income (above the 20% goal).`;
      if (rate > 0) return `Your savings rate is ${rate}%. Cut small recurring extras to reach the 20% benchmark.`;
      return 'Expenses match or exceed income. Prioritize essentials and aim for 1–2 No-Spend days a week.';
    }

    if (q.includes('food') || q.includes('groc') || q.includes('din')) {
      const foodTotal = transactions
        .filter((tx) => ['Food', 'Groceries'].includes(normalizeCategory(tx.category)))
        .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
      return t('You spent {amount} on food & groceries.').replace('{amount}', formatCurrency(foodTotal));
    }

    if (q.includes('this month') || q.includes('total spend') || q.includes('spending') || q.includes('खर्च') || q.includes('ਖਰਚ')) {
      const totalSpent = transactions.filter((tx) => tx.amount < 0).reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
      return t('You spent {amount} this month.').replace('{amount}', formatCurrency(totalSpent));
    }

    if (q.includes('subscription') || q.includes('सदस्यता') || q.includes('ਗਾਹਕੀ')) {
      const subs = transactions.filter((tx) =>
        SUBSCRIPTION_BRANDS.some((brand) => (tx.merchant || '').toLowerCase().includes(brand))
      );
      if (!subs.length) return t('No subscriptions found in your transactions.');
      const list = subs.map((s) => `${s.merchant} (${formatCurrency(Math.abs(s.amount))})`).join(', ');
      return `${t('Your subscriptions:')} ${list}.`;
    }

    if (q.includes('overspending') || q.includes('overspend') || q.includes('highest') || q.includes('ज़्यादा') || q.includes('ਵੱਧ')) {
      const totals = {};
      transactions.filter((tx) => tx.amount < 0).forEach((tx) => {
        const cat = normalizeCategory(tx.category);
        totals[cat] = (totals[cat] || 0) + Math.abs(tx.amount);
      });
      const top = Object.entries(totals).sort((a, b) => b[1] - a[1])[0];
      if (!top) return t('No spending recorded yet.');
      return t('Your highest spending category is {category} at {amount}.')
        .replace('{category}', t(top[0]))
        .replace('{amount}', formatCurrency(top[1]));
    }

    return t('I can currently answer questions about your spending, budget and subscriptions.');
  }

  function handleSubmit(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setMessages((prev) => [...prev, { role: 'user', text }, { role: 'coach', text: getCoachAnswer(text) }]);
    setInput('');
  }

  return (
    <div className="ai-coach">
      {messages.length === 1 && (
        <div className="ai-coach-suggestions">
          {SUGGESTIONS.map((item) => (
            <button key={item} type="button" className="ai-coach-suggestion" onClick={() => setInput(t(item))}>
              {t(item)}
            </button>
          ))}
        </div>
      )}

      <div className="ai-coach-messages">
        {messages.map((msg, i) => (
          <div key={i} className={`ai-coach-bubble ai-coach-bubble-${msg.role}`}>
            <span className="ai-coach-role">{t(msg.role === 'user' ? 'User' : 'Coach')}</span>
            <p>{msg.text}</p>
          </div>
        ))}
      </div>

      <form className="ai-coach-input-row" onSubmit={handleSubmit}>
        <input type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('Ask a question...')} />
        <button type="submit" className="btn-primary">{t('Send')}</button>
      </form>
    </div>
  );
}

export default AiCoach;
