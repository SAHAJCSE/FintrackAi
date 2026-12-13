import {
  STOCK_UNIVERSE,
  getYahooChartUrl,
  parseYahooChartToSuggestion,
  rankSuggestions,
} from '../utils/stockScoring';

async function fetchViaCorsProxy(market) {
  const universe = STOCK_UNIVERSE[market] || STOCK_UNIVERSE.IN;
  const settled = await Promise.allSettled(
    universe.map(async (item) => {
      const target = getYahooChartUrl(item.symbol);
      const proxyUrl = `https://corsproxy.io/?${encodeURIComponent(target)}`;
      const res = await fetch(proxyUrl, {
        signal: AbortSignal.timeout(9000),
      });
      if (!res.ok) {
        throw new Error(`Proxy HTTP ${res.status}`);
      }
      const json = await res.json();
      return parseYahooChartToSuggestion(json, item);
    })
  );

  const suggestions = rankSuggestions(
    settled
      .filter((r) => r.status === 'fulfilled' && r.value)
      .map((r) => r.value)
  );

  if (suggestions.length === 0) {
    throw new Error('Could not reach live stock market API. Check your internet connection.');
  }

  return {
    market,
    source: 'Yahoo Finance (Live via Proxy)',
    fetchedAt: new Date().toISOString(),
    suggestions,
  };
}

/**
 * Fetches live stock market suggestions for the requested market ('IN' or 'US').
 * Prefers the local Vite /api/stocks endpoint and falls back to CORS proxy for static builds.
 */
export async function fetchLiveStockSuggestions(market = 'IN') {
  const normalizedMarket = market === 'US' ? 'US' : 'IN';

  try {
    const res = await fetch(`/api/stocks?market=${normalizedMarket}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(9000),
    });

    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = await res.json();
      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        return data;
      }
    }

    // If the endpoint returned an explicit JSON error from our middleware, only try proxy if 404/non-JSON
    if (res.status !== 404 && contentType.includes('application/json')) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.error || `Live stock API returned ${res.status}`);
    }
  } catch (err) {
    // Only fall back to CORS proxy when /api/stocks endpoint is absent or unreachable in static builds
    if (err?.name === 'AbortError') {
      throw new Error('Live stock market request timed out. Please try again.');
    }
  }

  return fetchViaCorsProxy(normalizedMarket);
}
