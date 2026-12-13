/**
 * Centralized form validation helpers for FinTrack AI.
 * Enforces positive non-empty amounts, non-future transaction dates, and required fields.
 */

/**
 * Returns today's date in local YYYY-MM-DD format.
 */
export function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Normalizes a date string to local YYYY-MM-DD if valid, otherwise returns null.
 */
export function normalizeDateString(rawDate) {
  if (!rawDate) return null;
  const trimmed = String(rawDate).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    const parsed = new Date(y, m - 1, d);
    if (
      parsed.getFullYear() === y &&
      parsed.getMonth() === m - 1 &&
      parsed.getDate() === d
    ) {
      return trimmed;
    }
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Validates that an amount is non-empty, numeric, and strictly positive (> 0).
 */
export function validateAmount(rawAmount, label = 'Amount') {
  const str = rawAmount === null || rawAmount === undefined ? '' : String(rawAmount).trim();
  if (!str) {
    return { valid: false, error: `${label} is required and cannot be empty.` };
  }

  const parsed = Number(str);
  if (!Number.isFinite(parsed)) {
    return { valid: false, error: `Please enter a valid number for ${label.toLowerCase()}.` };
  }
  if (parsed < 0) {
    return { valid: false, error: `${label} cannot be negative.` };
  }
  if (parsed === 0) {
    return { valid: false, error: `${label} must be greater than zero.` };
  }

  return { valid: true, value: parsed };
}

/**
 * Validates a date string: checks required, valid format, and blocks future dates unless allowFuture=true.
 */
export function validateDate(rawDate, { allowFuture = false, required = true, label = 'Date' } = {}) {
  const str = rawDate === null || rawDate === undefined ? '' : String(rawDate).trim();
  if (!str) {
    if (required) {
      return { valid: false, error: `${label} is required.` };
    }
    return { valid: true, value: '' };
  }

  const normalized = normalizeDateString(str);
  if (!normalized) {
    return { valid: false, error: `Please enter a valid ${label.toLowerCase()}.` };
  }

  if (!allowFuture) {
    const today = getTodayDateString();
    if (normalized > today) {
      return { valid: false, error: `${label} cannot be in the future.` };
    }
  }

  return { valid: true, value: normalized };
}

/**
 * Validates required text fields.
 */
export function validateRequiredText(rawText, label = 'Name') {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    return { valid: false, error: `${label} is required.` };
  }
  return { valid: true, value: trimmed };
}
