/**
 * Live Stock Market Suggestions API client.
 * Calls the serverless /api/stocks endpoint (works natively on Vercel and Vite dev/preview),
 * with a fallback per-symbol fetch if hosted on a static server without serverless functions.
 */

const MARKET_WATCHLISTS = {
  IN: [
    { symbol: 'RELIANCE.NS', sector: 'Energy & Digital' },
    { symbol: 'TCS.NS', sector: 'IT Services' },
    { symbol: 'HDFCBANK.NS', sector: 'Private Banking' },
    { symbol: 'ICICIBANK.NS', sector: 'Banking & Finance' },
    { symbol: 'INFY.NS', sector: 'IT & Cloud' },
    { symbol: 'BHARTIARTL.NS', sector: 'Telecom' },
    { symbol: 'ITC.NS', sector: 'FMCG' },
    { symbol: 'SBIN.NS', sector: 'Public Banking' },
  ],
  US: [
    { symbol: 'AAPL', sector: 'Consumer Tech' },
    { symbol: 'MSFT', sector: 'Cloud & AI' },
    { symbol: 'NVDA', sector: 'Semiconductors' },
    { symbol: 'GOOGL', sector: 'Search & AI' },
    { symbol: 'AMZN', sector: 'E-Commerce & AWS' },
    { symbol: 'META', sector: 'Digital Platforms' },
  ],
};

async function fetchSymbolChartFallback(symbol, signal) {
  const path = `/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
  const endpoints = [
    `/api/stocks${path}`,
    `https://corsproxy.io/?${encodeURIComponent(`https://query1.finance.yahoo.com${path}`)}`,
  ];

  let lastError = null;
  for (const url of endpoints) {
    try {
      const response = await fetch(url, { signal });
      if (!response.ok) {
        lastError = new Error(`HTTP ${response.status} for ${symbol}`);
        continue;
      }
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json') && !contentType.includes('text/plain')) {
        lastError = new Error(`Unexpected response type for ${symbol}`);
        continue;
      }
      const json = await response.json();
      const meta = json?.chart?.result?.[0]?.meta;
      if (meta && typeof meta.regularMarketPrice === 'number') {
        return meta;
      }
      lastError = new Error(`Missing quote metadata for ${symbol}`);
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      lastError = err;
    }
  }

  throw lastError || new Error(`Unable to fetch live quote for ${symbol}`);
}

function buildSuggestion(meta, sector) {
  const price = Number(meta.regularMarketPrice) || 0;
  const prevClose = Number(meta.chartPreviousClose) || price;
  const rawChangePct = typeof meta.regularMarketChangePercent === 'number'
    ? meta.regularMarketChangePercent
    : (prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0);
  const changePercent = Number(rawChangePct.toFixed(2));

  const high52 = Number(meta.fiftyTwoWeekHigh) || price;
  const low52 = Number(meta.fiftyTwoWeekLow) || price;
  const discountFromHigh = high52 > 0 ? Math.max(0, ((high52 - price) / high52) * 100) : 0;
  const span52 = Math.max(high52 - low52, 0.01);
  const rangePosition = Math.min(1, Math.max(0, (price - low52) / span52));

  let tag = 'Core Blue-Chip';
  let reason = `${sector} · Steady large-cap compounder`;

  if (changePercent >= 1.0) {
    tag = 'Momentum Pick';
    reason = `${sector} · Up +${changePercent.toFixed(2)}% in live session`;
  } else if (discountFromHigh >= 10 && discountFromHigh <= 30) {
    tag = 'Value Zone';
    reason = `${sector} · ${discountFromHigh.toFixed(1)}% below 52W high`;
  } else if (changePercent > 0) {
    tag = 'Positive Trend';
    reason = `${sector} · Holding gains (+${changePercent.toFixed(2)}%)`;
  } else if (rangePosition >= 0.7) {
    tag = 'Trend Leader';
    reason = `${sector} · Near upper 52W strength`;
  }

  const momentumScore = Math.max(-5, Math.min(5, changePercent)) * 2.5;
  const valueScore = discountFromHigh >= 5 && discountFromHigh <= 28 ? 6 : 2;
  const strengthScore = rangePosition * 4;
  const score = momentumScore + valueScore + strengthScore;

  const cleanTicker = String(meta.symbol || '').replace(/\.NS$/i, '');
  const currencySymbol = meta.currency === 'INR' ? '₹' : '$';

  return {
    symbol: cleanTicker,
    rawSymbol: meta.symbol,
    name: meta.shortName || meta.longName || cleanTicker,
    sector,
    exchange: meta.fullExchangeName || meta.exchangeName || (meta.currency === 'INR' ? 'NSE' : 'US'),
    currencySymbol,
    price,
    changePercent,
    high52,
    low52,
    tag,
    reason,
    score,
  };
}

/**
 * Fetches live stock quotes for the selected market ('IN' or 'US') and returns ranked suggestions.
 */
export async function fetchLiveStockSuggestions(market = 'IN', { signal } = {}) {
  const normalizedMarket = String(market).toUpperCase() === 'US' ? 'US' : 'IN';

  // 1. Primary: Call our serverless /api/stocks endpoint (Vercel + Vite dev/preview)
  try {
    const res = await fetch(`/api/stocks?market=${encodeURIComponent(normalizedMarket)}`, { signal });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = await res.json();
      if (Array.isArray(data?.suggestions) && data.suggestions.length > 0) {
        return data;
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
  }

  // 2. Fallback: Direct per-symbol fetch for static environments without serverless functions
  const watchlist = MARKET_WATCHLISTS[normalizedMarket] || MARKET_WATCHLISTS.IN;
  const settled = await Promise.allSettled(
    watchlist.map(async (item) => {
      const meta = await fetchSymbolChartFallback(item.symbol, signal);
      return buildSuggestion(meta, item.sector);
    })
  );

  const aborted = settled.find((r) => r.status === 'rejected' && r.reason?.name === 'AbortError');
  if (aborted) {
    throw aborted.reason;
  }

  const quotes = settled
    .filter((r) => r.status === 'fulfilled')
    .map((r) => r.value)
    .sort((a, b) => b.score - a.score);

  if (!quotes.length) {
    throw new Error('Could not load live stock market quotes right now.');
  }

  return {
    market: normalizedMarket,
    suggestions: quotes.slice(0, 4),
    fetchedAt: new Date().toISOString(),
  };
}
