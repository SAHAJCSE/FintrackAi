// Serverless API (/api/stocks): fetches live NSE stock quotes and returns top 4 suggestions.
const IN_STOCKS = [
  ['RELIANCE.NS', 'Energy & Digital'],
  ['TCS.NS', 'IT Services'],
  ['HDFCBANK.NS', 'Private Banking'],
  ['ICICIBANK.NS', 'Banking & Finance'],
  ['INFY.NS', 'IT & Cloud'],
  ['BHARTIARTL.NS', 'Telecom'],
  ['ITC.NS', 'FMCG'],
  ['SBIN.NS', 'Public Banking'],
];

const YAHOO_HOSTS = [
  process.env.YAHOO_FINANCE_HOST || 'https://query1.finance.yahoo.com',
  process.env.YAHOO_FINANCE_FALLBACK_HOST || 'https://query2.finance.yahoo.com',
];

async function fetchStock(symbol, sector) {
  const path = `/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;

  for (const host of YAHOO_HOSTS) {
    const res = await fetch(`${host}${path}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) continue;

    const meta = (await res.json())?.chart?.result?.[0]?.meta;
    if (typeof meta?.regularMarketPrice !== 'number') continue;

    const price = meta.regularMarketPrice;
    const prev = meta.chartPreviousClose || price;
    const changePercent = Number(
      (meta.regularMarketChangePercent ?? ((price - prev) / prev) * 100).toFixed(2)
    );

    const tag = changePercent >= 1 ? 'Momentum Pick' : changePercent > 0 ? 'Positive Trend' : 'Core Blue-Chip';
    const reason = changePercent > 0 ? `${sector} · Up +${changePercent}%` : `${sector} · Steady large-cap pick`;

    return {
      symbol: symbol.replace(/\.NS$/i, ''),
      name: meta.shortName || symbol,
      price,
      changePercent,
      tag,
      reason,
    };
  }
  throw new Error(`Quote unavailable for ${symbol}`);
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const results = await Promise.allSettled(IN_STOCKS.map(([sym, sec]) => fetchStock(sym, sec)));
    const suggestions = results
      .filter((r) => r.status === 'fulfilled')
      .map((r) => r.value)
      .sort((a, b) => b.changePercent - a.changePercent)
      .slice(0, 4);

    if (!suggestions.length) throw new Error('Could not load live stock market quotes right now.');
    res.statusCode = 200;
    res.end(JSON.stringify({ suggestions, fetchedAt: new Date().toISOString() }));
  } catch (err) {
    res.statusCode = 502;
    res.end(JSON.stringify({ error: err.message || 'Failed to fetch live stock quotes.' }));
  }
}
