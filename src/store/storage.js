// Safe browser localStorage helpers shared across Redux slices.

function hasStorage() {
  return (
    typeof localStorage !== 'undefined' &&
    typeof localStorage.getItem === 'function' &&
    typeof localStorage.setItem === 'function' &&
    typeof localStorage.removeItem === 'function'
  );
}

export function readStorage(key) {
  try {
    if (!hasStorage()) return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key, value) {
  try {
    if (!hasStorage()) return;
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch (err) {
    console.error(`Failed to save ${key} to localStorage:`, err);
  }
}

export const STORAGE_KEY_CLEAN_START = 'fintrack_clean_start_v1';

export function readCleanListFromStorage(storageKey, legacySeedList) {
  try {
    const saved = readStorage(storageKey);
    if (saved === null) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    // One-time cleanup if localStorage only holds untouched legacy demo data
    if (!readStorage(STORAGE_KEY_CLEAN_START) && legacySeedList) {
      const legacyJson = JSON.stringify(legacySeedList);
      if (saved === legacyJson) {
        writeStorage(storageKey, '[]');
        return [];
      }
    }
    return parsed;
  } catch {
    return [];
  }
}
