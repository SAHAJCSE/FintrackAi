import React, { useEffect, useState } from 'react';
import { normalizeCategory, formatCurrency } from '../../utils/finance';
import { useAppSelector } from '../../store/hooks';
import { selectTransactions, selectFinancialSummary } from '../../store/slices/transactionSlice';
import { selectBudgetUsage } from '../../store/slices/dashboardSlice';
import { selectLanguage } from '../../store/slices/uiSlice';
import { translate } from '../../utils/i18n';

const SUGGESTIONS = [
  'How much did I spend on food?',
  'What is my financial health score?',
  'How is my budget pacing?',
  'Where am I overspending?',
  'How can I improve my savings?',
  'What are my subscriptions?',
];

export default function AiCoach({ transactions: propTx }) {
  const ctxTx = useAppSelector(selectTransactions);
  const financialSummary = useAppSelector(selectFinancialSummary);
  const budgetUsage = useAppSelector(selectBudgetUsage);
  const language = useAppSelector(selectLanguage);
  const transactions = propTx || ctxTx || [];
  const t = (text) => translate(text, language);

  const [messages, setMessages] = useState([{ role: 'coach', text: t('Ask questions about your finances.') }]);
  const [input, setInput] = useState('');

  useEffect(() => {
    if (messages.length === 1) setMessages([{ role: 'coach', text: t('Ask questions about your finances.') }]);
  }, [language]);

  function getReply(question) {
    const q = question.toLowerCase();
    const expenses = transactions.filter((tx) => tx.amount < 0);

    if (!transactions.length) return 'No transactions yet. Click "+ Add Transaction" to start tracking.';

    if (q.includes('health') || q.includes('score')) {
      const s = financialSummary?.healthScore ?? 0;
      return `Your Financial Health Score is ${s}/100 (${s >= 75 ? 'Strong' : s >= 50 ? 'Moderate' : 'Needs Attention'}).`;
    }

    if (q.includes('budget') || q.includes('pacing')) {
      const over = Object.entries(budgetUsage).filter(([, u]) => u.isOver);
      if (over.length) return `Budget exceeded in: ${over.map(([c, u]) => `${c} (${u.percent}%)`).join(', ')}.`;
      return `All categories are within budget. Total spent: ${formatCurrency(financialSummary?.totalExpenses || 0)}.`;
    }

    if (q.includes('save') || q.includes('tip')) {
      const r = financialSummary?.savingsRate ?? 0;
      return r >= 20 ? `Great! You save ${r}% of your income.` : `Your savings rate is ${r}%. Aim for 20% by cutting extras.`;
    }

    if (q.includes('food') || q.includes('groc')) {
      const food = expenses.filter((tx) => ['Food', 'Groceries'].includes(normalizeCategory(tx.category)))
        .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
      return t('You spent {amount} on food & groceries.').replace('{amount}', formatCurrency(food));
    }

    if (q.includes('spend') || q.includes('month') || q.includes('खर्च') || q.includes('ਖਰਚ')) {
      const total = expenses.reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
      return t('You spent {amount} this month.').replace('{amount}', formatCurrency(total));
    }

    if (q.includes('subscription') || q.includes('सदस्यता') || q.includes('ਗਾਹਕੀ')) {
      const subs = transactions.filter((tx) => /netflix|hotstar|jiocinema|cult|spotify|prime/i.test(tx.merchant || ''));
      return subs.length
        ? `${t('Your subscriptions:')} ${subs.map((s) => `${s.merchant} (${formatCurrency(Math.abs(s.amount))})`).join(', ')}.`
        : t('No subscriptions found in your transactions.');
    }

    if (q.includes('overspend') || q.includes('highest') || q.includes('ज़्यादा') || q.includes('ਵੱਧ')) {
      const map = {};
      expenses.forEach((tx) => { const c = normalizeCategory(tx.category); map[c] = (map[c] || 0) + Math.abs(tx.amount); });
      const top = Object.entries(map).sort((a, b) => b[1] - a[1])[0];
      return top ? t('Your highest spending category is {category} at {amount}.').replace('{category}', t(top[0])).replace('{amount}', formatCurrency(top[1])) : t('No spending recorded yet.');
    }

    return t('I can currently answer questions about your spending, budget and subscriptions.');
  }

  function onSend(e) {
    e.preventDefault();
    if (!input.trim()) return;
    setMessages((m) => [...m, { role: 'user', text: input.trim() }, { role: 'coach', text: getReply(input) }]);
    setInput('');
  }

  return (
    <div className="ai-coach">
      {messages.length === 1 && (
        <div className="ai-coach-suggestions">
          {SUGGESTIONS.map((s) => <button key={s} type="button" className="ai-coach-suggestion" onClick={() => setInput(t(s))}>{t(s)}</button>)}
        </div>
      )}
      <div className="ai-coach-messages">
        {messages.map((m, i) => (
          <div key={i} className={`ai-coach-bubble ai-coach-bubble-${m.role}`}>
            <span className="ai-coach-role">{t(m.role === 'user' ? 'User' : 'Coach')}</span>
            <p>{m.text}</p>
          </div>
        ))}
      </div>
      <form className="ai-coach-input-row" onSubmit={onSend}>
        <input type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('Ask a question...')} />
        <button type="submit" className="btn-primary">{t('Send')}</button>
      </form>
    </div>
  );
}
