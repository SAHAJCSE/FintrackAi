/**
 * Shared form validation utilities for FinTrack AI.
 * Ensures no empty/negative amounts and no future dates across all forms.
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
 * Parses a YYYY-MM-DD or human-readable date string into local YYYY-MM-DD.
 * Returns null if the input is empty or invalid.
 */
export function parseToIsoDate(rawDate) {
  if (!rawDate) return null;
  const trimmed = String(rawDate).trim();
  if (!trimmed) return null;

  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const check = new Date(year, month - 1, day);
    if (
      check.getFullYear() === year &&
      check.getMonth() === month - 1 &&
      check.getDate() === day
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
 * Validates that an amount is non-empty, numeric, and strictly greater than 0.
 */
export function validatePositiveAmount(rawAmount, label = 'Amount') {
  if (rawAmount === null || rawAmount === undefined) {
    return { valid: false, value: null, error: `${label} cannot be empty.` };
  }

  const cleaned = String(rawAmount)
    .replace(/[₹$,\s]/g, '')
    .replace(/^inr/i, '')
    .trim();

  if (!cleaned) {
    return { valid: false, value: null, error: `${label} cannot be empty.` };
  }

  const numericValue = Number(cleaned);
  if (!Number.isFinite(numericValue)) {
    return { valid: false, value: null, error: `Please enter a valid ${label.toLowerCase()}.` };
  }

  if (numericValue < 0) {
    return { valid: false, value: null, error: `${label} cannot be negative.` };
  }

  if (numericValue === 0) {
    return { valid: false, value: null, error: `${label} must be greater than zero.` };
  }

  return {
    valid: true,
    value: Math.round(numericValue * 100) / 100,
    error: null,
  };
}

/**
 * Validates that a date is present, valid, and not in the future (local timezone).
 */
export function validatePastOrTodayDate(rawDate, label = 'Date') {
  if (!rawDate || !String(rawDate).trim()) {
    return { valid: false, isoDate: null, error: `${label} cannot be empty.` };
  }

  const isoDate = parseToIsoDate(rawDate);
  if (!isoDate) {
    return { valid: false, isoDate: null, error: `Please enter a valid ${label.toLowerCase()}.` };
  }

  const today = getTodayDateString();
  if (isoDate > today) {
    return {
      valid: false,
      isoDate: null,
      error: `${label} cannot be in the future (max ${today}).`,
    };
  }

  return { valid: true, isoDate, error: null };
}
