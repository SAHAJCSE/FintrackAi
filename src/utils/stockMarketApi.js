// Calls our /api/stocks endpoint and returns live top stock suggestions.
export async function fetchLiveStockSuggestions(market = 'IN', { signal } = {}) {
  const res = await fetch(`/api/stocks?market=${encodeURIComponent(market)}`, { signal });
  const data = await res.json().catch(() => null);

  if (!res.ok || !data?.suggestions?.length) {
    throw new Error(data?.error || 'Could not load live stock market quotes right now.');
  }
  return data;
}
