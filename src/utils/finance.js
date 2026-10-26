/**
 * Centralized financial utility functions for FinTrack AI
 */

/**
 * Format amount into clean Indian Rupee format (e.g., ₹15,000 or -₹450)
 */
export function formatCurrency(amount, showSign = false) {
  const numericAmount = Number(amount) || 0;
  const absFormatted = Math.abs(numericAmount).toLocaleString('en-IN');

  if (showSign) {
    if (numericAmount > 0) return `+₹${absFormatted}`;
    if (numericAmount < 0) return `-₹${absFormatted}`;
    return `₹${absFormatted}`;
  }

  return numericAmount < 0 ? `-₹${absFormatted}` : `₹${absFormatted}`;
}

/**
 * Standardize category names across the application
 */
export function normalizeCategory(category = '') {
  const lower = String(category).trim().toLowerCase();

  if (lower.includes('groc')) {
    return 'Groceries';
  }
  if (lower.includes('food') || lower.includes('dining') || lower.includes('chai') || lower.includes('swiggy') || lower.includes('zomato')) {
    return 'Food';
  }
  if (lower.includes('trans') || lower.includes('cab') || lower.includes('uber') || lower.includes('ola') || lower.includes('metro')) {
    return 'Transport';
  }
  if (lower.includes('rent') || lower.includes('house') || lower.includes('home')) {
    return 'Home';
  }
  if (lower.includes('health') || lower.includes('gym') || lower.includes('fit') || lower.includes('hosp') || lower.includes('medic') || lower.includes('doctor')) {
    return 'Health';
  }
  if (lower.includes('emerg') || lower.includes('save')) {
    return 'Emergency';
  }
  if (lower.includes('util') || lower.includes('bill') || lower.includes('electr') || lower.includes('water') || lower.includes('broadband')) {
    return 'Bills';
  }
  if (lower.includes('shop') || lower.includes('amazon') || lower.includes('flipkart') || lower.includes('zara')) {
    return 'Shopping';
  }
  if (lower.includes('fun') || lower.includes('enter') || lower.includes('movi') || lower.includes('netfl') || lower.includes('hotstar') || lower.includes('spot')) {
    return 'Fun';
  }
  if (lower.includes('learn') || lower.includes('course') || lower.includes('book') || lower.includes('udemy')) {
    return 'Learning';
  }
  if (lower.includes('person')) {
    return 'Personal';
  }

  return category || 'Others';
}

/**
 * Calculate dynamic financial metrics from a single source of truth transactions list
 */
export function calculateFinancialSummary(transactions = []) {
  let totalIncome = 0;
  let totalExpenses = 0;

  transactions.forEach((t) => {
    const amt = Number(t.amount) || 0;
    if (amt > 0) {
      totalIncome += amt;
    } else if (amt < 0) {
      totalExpenses += Math.abs(amt);
    }
  });

  const totalBalance = totalIncome - totalExpenses;
  
// Safe percentage calculation guarding against division by zero
  const savingsRate = totalIncome > 0 ? Math.max(-100, ((totalIncome - totalExpenses) / totalIncome) * 100) : 0;

  // Dynamic continuous health score calculation (Formula-driven, no rigid steps)
  let healthScore = 50; // Neutral baseline

  if (totalIncome > 0) {
    const savingsRatio = (totalIncome - totalExpenses) / totalIncome;
    // Proportional scaling: anchors to 50 and moves smoothly based on savings
    healthScore = 50 + (savingsRatio * 50);
  } else if (totalExpenses > 0) {
    // Emergency edge case: Expenses with zero income
    healthScore = 10;
  } else {
    healthScore = 50;
  }

  // Round and strictly clamp between 5 and 100 to protect UI components
  healthScore = Math.min(Math.max(Math.round(healthScore), 5), 100);

  return {
    totalIncome,
    totalExpenses,
    totalBalance,
    savingsRate: parseFloat(savingsRate.toFixed(1)),
    healthScore,
  };
}

/**
 * Aggregate spending by normalized category
 */
export function getCategoryTotals(transactions = []) {
  const totals = {};

  transactions.forEach((t) => {
    const amt = Number(t.amount) || 0;
    if (amt < 0) {
      const cat = normalizeCategory(t.category);
      totals[cat] = (totals[cat] || 0) + Math.abs(amt);
    }
  });

  return totals;
}
