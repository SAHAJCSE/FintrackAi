import { normalizeCategory } from './finance';

/**
 * Builds a compact, accurate JSON snapshot of the user's real FinTrack state
 * to ground both Gemini chat and Gemini Live voice conversations.
 */
export function buildAiFinancialContext({
  transactions = [],
  financialSummary = {},
  budgetUsage = {},
  subscriptions = [],
  splitGroups = [],
  jars = [],
  onboarding = {},
} = {}) {
  const safeTx = Array.isArray(transactions) ? transactions : [];
  const expenses = safeTx.filter((t) => Number(t.amount) < 0);
  const incomes = safeTx.filter((t) => Number(t.amount) > 0);

  const totalSpent = expenses.reduce((sum, t) => sum + Math.abs(Number(t.amount) || 0), 0);
  const totalIncome = incomes.reduce((sum, t) => sum + Math.abs(Number(t.amount) || 0), 0);

  const categoryTotals = {};
  for (const tx of expenses) {
    const cat = normalizeCategory(tx.category || 'Other');
    categoryTotals[cat] = (categoryTotals[cat] || 0) + Math.abs(Number(tx.amount) || 0);
  }

  const topCategories = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([category, amount]) => ({
      category,
      amount: Math.round(amount),
      percent: totalSpent > 0 ? Math.round((amount / totalSpent) * 100) : 0,
    }));

  const budgets = Object.entries(budgetUsage || {})
    .slice(0, 12)
    .map(([category, u]) => ({
      category,
      spent: Math.round(Number(u?.spent) || 0),
      limit: Math.round(Number(u?.limit) || 0),
      percent: Math.round(Number(u?.percent) || 0),
      isOver: Boolean(u?.isOver),
    }));

  const activeSubs = (Array.isArray(subscriptions) ? subscriptions : [])
    .filter((s) => s && s.status !== 'Paused' && s.status !== 'Cancelled')
    .slice(0, 12)
    .map((s) => ({
      name: String(s.name || '').slice(0, 40),
      amount: Math.round(Number(s.amount) || 0),
      cycle: String(s.cycle || 'Monthly').slice(0, 20),
      nextBilling: String(s.nextBilling || '').slice(0, 20),
    }));

  const monthlySubTotal = activeSubs.reduce((sum, s) => {
    const amt = Number(s.amount) || 0;
    const cycle = s.cycle.toLowerCase();
    if (cycle.includes('year')) return sum + amt / 12;
    if (cycle.includes('week')) return sum + amt * 4;
    return sum + amt;
  }, 0);

  const safeSplits = Array.isArray(splitGroups) ? splitGroups : [];
  const splitExpenseCount = safeSplits.reduce(
    (sum, g) => sum + (Array.isArray(g?.expenses) ? g.expenses.length : 0),
    0
  );

  const savingsJars = (Array.isArray(jars) ? jars : [])
    .slice(0, 8)
    .map((j) => ({
      name: String(j.name || j.title || '').slice(0, 40),
      saved: Math.round(Number(j.currentAmount ?? j.saved ?? 0)),
      target: Math.round(Number(j.targetAmount ?? j.target ?? 0)),
    }));

  const recentTransactions = safeTx.slice(0, 15).map((t) => ({
    merchant: String(t.merchant || 'Entry').slice(0, 40),
    amount: Math.round(Number(t.amount) || 0),
    category: normalizeCategory(t.category || 'Other'),
    date: String(t.date || '').slice(0, 16),
  }));

  return {
    currency: onboarding?.currency || 'INR',
    monthlyIncomeGoal: Math.round(Number(onboarding?.monthlyIncome) || 0),
    totals: {
      income: Math.round(totalIncome),
      spent: Math.round(totalSpent),
      netBalance: Math.round(totalIncome - totalSpent),
      transactionCount: safeTx.length,
      expenseCount: expenses.length,
      incomeCount: incomes.length,
      savingsRatePercent:
        financialSummary?.savingsRate ??
        (totalIncome > 0 ? Math.round(((totalIncome - totalSpent) / totalIncome) * 100) : 0),
      healthScore: financialSummary?.healthScore ?? 0,
    },
    topCategories,
    budgets,
    subscriptions: {
      count: activeSubs.length,
      estimatedMonthlyTotal: Math.round(monthlySubTotal),
      items: activeSubs,
    },
    splitBills: {
      groupCount: safeSplits.length,
      expenseCount: splitExpenseCount,
    },
    savingsJars,
    recentTransactions,
  };
}
