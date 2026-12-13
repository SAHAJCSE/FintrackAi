/**
 * Vercel Serverless Function: /api/stocks
 * Fetches live stock market quotes server-side (avoiding browser CORS restrictions)
 * and ranks top investment suggestions for India (NSE) and Global (US) markets.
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

const UPSTREAM_HOSTS = [
  'https://query1.finance.yahoo.com',
  'https://query2.finance.yahoo.com',
];

const UPSTREAM_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'application/json',
};

async function fetchYahooChart(symbol) {
  const path = `/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
  let lastError = null;

  for (const host of UPSTREAM_HOSTS) {
    try {
      const response = await fetch(`${host}${path}`, { headers: UPSTREAM_HEADERS });
      if (!response.ok) {
        lastError = new Error(`HTTP ${response.status} from ${host} for ${symbol}`);
        continue;
      }
      const json = await response.json();
      const meta = json?.chart?.result?.[0]?.meta;
      if (meta && typeof meta.regularMarketPrice === 'number') {
        return meta;
      }
      lastError = new Error(`Missing quote metadata for ${symbol}`);
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error(`Failed to fetch quote for ${symbol}`);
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

export async function getMarketSuggestions(market = 'IN') {
  const normalizedMarket = String(market).toUpperCase() === 'US' ? 'US' : 'IN';
  const watchlist = MARKET_WATCHLISTS[normalizedMarket];

  const settled = await Promise.allSettled(
    watchlist.map(async (item) => {
      const meta = await fetchYahooChart(item.symbol);
      return buildSuggestion(meta, item.sector);
    })
  );

  const quotes = settled
    .filter((r) => r.status === 'fulfilled')
    .map((r) => r.value)
    .sort((a, b) => b.score - a.score);

  if (!quotes.length) {
    throw new Error('Could not load live stock market quotes from upstream providers.');
  }

  return {
    market: normalizedMarket,
    suggestions: quotes.slice(0, 4),
    fetchedAt: new Date().toISOString(),
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  try {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    const market = req.query?.market || parsedUrl.searchParams.get('market') || 'IN';
    const payload = await getMarketSuggestions(market);

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');
    res.end(JSON.stringify(payload));
  } catch (err) {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: err?.message || 'Could not load live stock market quotes right now.',
      })
    );
  }
}
