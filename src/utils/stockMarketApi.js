// Calls /api/stocks and returns live top NSE stock suggestions.
const STOCK_API_URL = import.meta.env?.VITE_STOCK_API_URL || '/api/stocks';

export async function fetchLiveStockSuggestions() {
  const res = await fetch(STOCK_API_URL);
  const data = await res.json().catch(() => null);

  if (!res.ok || !data?.suggestions?.length) {
    throw new Error(data?.error || 'Could not load live stock market quotes right now.');
  }
  return data;
}
