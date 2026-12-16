// Vercel Serverless API (/api/stocks): fetches live stock quotes and returns top 4 suggestions.
const WATCHLIST = {
  IN: [
    ['RELIANCE.NS', 'Energy & Digital'],
    ['TCS.NS', 'IT Services'],
    ['HDFCBANK.NS', 'Private Banking'],
    ['ICICIBANK.NS', 'Banking & Finance'],
    ['INFY.NS', 'IT & Cloud'],
    ['BHARTIARTL.NS', 'Telecom'],
    ['ITC.NS', 'FMCG'],
    ['SBIN.NS', 'Public Banking'],
  ],
  US: [
    ['AAPL', 'Consumer Tech'],
    ['MSFT', 'Cloud & AI'],
    ['NVDA', 'Semiconductors'],
    ['GOOGL', 'Search & AI'],
    ['AMZN', 'E-Commerce & AWS'],
    ['META', 'Digital Platforms'],
  ],
};

const YAHOO_HOSTS = [
  process.env.YAHOO_FINANCE_HOST || 'https://query1.finance.yahoo.com',
  process.env.YAHOO_FINANCE_FALLBACK_HOST || 'https://query2.finance.yahoo.com',
];

async function fetchStock(symbol, sector) {
  const path = `/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
  const headers = { 'User-Agent': 'Mozilla/5.0' };

  for (const host of YAHOO_HOSTS) {
    const res = await fetch(`${host}${path}`, { headers });
    if (!res.ok) continue;

    const meta = (await res.json())?.chart?.result?.[0]?.meta;
    if (typeof meta?.regularMarketPrice !== 'number') continue;

    const price = meta.regularMarketPrice;
    const prev = meta.chartPreviousClose || price;
    const changePercent = Number(
      (meta.regularMarketChangePercent ?? ((price - prev) / prev) * 100).toFixed(2)
    );
    const discount = meta.fiftyTwoWeekHigh ? ((meta.fiftyTwoWeekHigh - price) / meta.fiftyTwoWeekHigh) * 100 : 0;

    let tag = 'Core Blue-Chip';
    let reason = `${sector} · Steady large-cap pick`;
    if (changePercent >= 1) {
      tag = 'Momentum Pick';
      reason = `${sector} · Up +${changePercent}% today`;
    } else if (discount >= 10) {
      tag = 'Value Zone';
      reason = `${sector} · ${discount.toFixed(1)}% below 52W high`;
    } else if (changePercent > 0) {
      tag = 'Positive Trend';
      reason = `${sector} · Up +${changePercent}%`;
    }

    return {
      symbol: symbol.replace(/\.NS$/i, ''),
      rawSymbol: symbol,
      name: meta.shortName || symbol,
      currencySymbol: meta.currency === 'INR' ? '₹' : '$',
      price,
      changePercent,
      tag,
      reason,
      score: changePercent + (discount >= 10 ? 1 : 0),
    };
  }
  throw new Error(`Quote unavailable for ${symbol}`);
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const market = (req.query?.market || new URL(req.url || '/', 'http://localhost').searchParams.get('market') || 'IN').toUpperCase() === 'US' ? 'US' : 'IN';
    const results = await Promise.allSettled(WATCHLIST[market].map(([sym, sec]) => fetchStock(sym, sec)));
    const suggestions = results
      .filter((r) => r.status === 'fulfilled')
      .map((r) => r.value)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    if (!suggestions.length) throw new Error('Could not load live stock market quotes right now.');
    res.statusCode = 200;
    res.end(JSON.stringify({ market, suggestions, fetchedAt: new Date().toISOString() }));
  } catch (err) {
    res.statusCode = 502;
    res.end(JSON.stringify({ error: err.message || 'Failed to fetch live stock quotes.' }));
  }
}
