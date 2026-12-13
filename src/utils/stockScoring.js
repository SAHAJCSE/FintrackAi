/**
 * Shared stock universe, Yahoo Finance chart parser, and transparent suggestion ranking.
 */

export const STOCK_UNIVERSE = {
  IN: [
    { symbol: 'NIFTYBEES.NS', sector: 'Index ETF', risk: 'Low' },
    { symbol: 'RELIANCE.NS', sector: 'Energy & Retail', risk: 'Moderate' },
    { symbol: 'TCS.NS', sector: 'IT Services', risk: 'Moderate' },
    { symbol: 'HDFCBANK.NS', sector: 'Banking', risk: 'Moderate' },
    { symbol: 'ICICIBANK.NS', sector: 'Banking', risk: 'Moderate' },
    { symbol: 'INFY.NS', sector: 'IT Services', risk: 'Moderate' },
    { symbol: 'BHARTIARTL.NS', sector: 'Telecom', risk: 'Growth' },
    { symbol: 'ITC.NS', sector: 'FMCG', risk: 'Low' },
  ],
  US: [
    { symbol: 'VOO', sector: 'S&P 500 ETF', risk: 'Low' },
    { symbol: 'AAPL', sector: 'Consumer Tech', risk: 'Moderate' },
    { symbol: 'MSFT', sector: 'Cloud & AI', risk: 'Moderate' },
    { symbol: 'NVDA', sector: 'Semiconductors', risk: 'Growth' },
    { symbol: 'GOOGL', sector: 'Search & AI', risk: 'Moderate' },
    { symbol: 'AMZN', sector: 'E-Commerce & Cloud', risk: 'Growth' },
    { symbol: 'META', sector: 'Digital Platforms', risk: 'Growth' },
    { symbol: 'JPM', sector: 'Banking', risk: 'Moderate' },
  ],
};

export function getYahooChartUrl(symbol) {
  return `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1mo`;
}

/**
 * Parses a Yahoo Finance /v8/finance/chart response into a scored stock suggestion.
 */
export function parseYahooChartToSuggestion(payload, metaConfig) {
  const result = payload?.chart?.result?.[0];
  const meta = result?.meta;
  if (!meta || !Number.isFinite(Number(meta.regularMarketPrice))) {
    return null;
  }

  const price = Number(meta.regularMarketPrice);
  const closes = (result?.indicators?.quote?.[0]?.close || []).filter((n) =>
    Number.isFinite(Number(n))
  );

  // Daily change %
  let dayChangePct = Number(meta.regularMarketChangePercent);
  if (!Number.isFinite(dayChangePct)) {
    if (closes.length >= 2) {
      const prevDay = Number(closes[closes.length - 2]);
      dayChangePct = prevDay > 0 ? ((price - prevDay) / prevDay) * 100 : 0;
    } else {
      dayChangePct = 0;
    }
  }

  // 1-month return %
  const monthStart = Number(meta.chartPreviousClose) || (closes.length ? Number(closes[0]) : price);
  const monthReturnPct = monthStart > 0 ? ((price - monthStart) / monthStart) * 100 : 0;

  const fiftyTwoWeekHigh = Number(meta.fiftyTwoWeekHigh) || price;
  const fiftyTwoWeekLow = Number(meta.fiftyTwoWeekLow) || price;
  const drawdownFromHighPct =
    fiftyTwoWeekHigh > 0 ? ((price - fiftyTwoWeekHigh) / fiftyTwoWeekHigh) * 100 : 0;

  // Transparent ranking score combining momentum, 52W pullback value, and ETF/low-risk stability
  const isEtf = metaConfig.sector.includes('ETF');
  const momentumScore = Math.max(-10, Math.min(20, monthReturnPct * 1.4));
  const pullbackAbs = Math.abs(Math.min(0, drawdownFromHighPct));
  const valuePullbackScore =
    pullbackAbs >= 5 && pullbackAbs <= 25 ? 12 : pullbackAbs > 25 ? 6 : 3;
  const stabilityBonus = isEtf ? 12 : metaConfig.risk === 'Low' ? 6 : 2;
  const dayBonus = dayChangePct > 0 ? 3 : 0;
  const score = Math.round((momentumScore + valuePullbackScore + stabilityBonus + dayBonus) * 10) / 10;

  let signal = 'Watchlist Pick';
  let reason = '';

  if (isEtf) {
    signal = 'Core Holding';
    reason = `Diversified index exposure (${monthReturnPct >= 0 ? '+' : ''}${monthReturnPct.toFixed(1)}% 1M) for steady compounding.`;
  } else if (monthReturnPct >= 3) {
    signal = 'Momentum Pick';
    reason = `Strong 1-month uptrend (+${monthReturnPct.toFixed(1)}%) in ${metaConfig.sector}.`;
  } else if (pullbackAbs >= 8) {
    signal = 'Value Entry';
    reason = `Trading ${pullbackAbs.toFixed(1)}% below 52W high in ${metaConfig.sector} — potential dip buy.`;
  } else {
    signal = 'Steady Large Cap';
    reason = `${metaConfig.sector} leader trading within ${pullbackAbs.toFixed(1)}% of 52W high.`;
  }

  return {
    symbol: meta.symbol || metaConfig.symbol,
    displaySymbol: (meta.symbol || metaConfig.symbol).replace(/\.(NS|BO)$/i, ''),
    name: meta.longName || meta.shortName || metaConfig.symbol,
    sector: metaConfig.sector,
    risk: metaConfig.risk,
    currency: meta.currency || 'INR',
    price: Number(price.toFixed(2)),
    dayChangePct: Number(dayChangePct.toFixed(2)),
    monthReturnPct: Number(monthReturnPct.toFixed(2)),
    fiftyTwoWeekHigh: Number(fiftyTwoWeekHigh.toFixed(2)),
    fiftyTwoWeekLow: Number(fiftyTwoWeekLow.toFixed(2)),
    drawdownFromHighPct: Number(drawdownFromHighPct.toFixed(2)),
    marketTime: meta.regularMarketTime ? meta.regularMarketTime * 1000 : null,
    signal,
    reason,
    score,
  };
}

export function rankSuggestions(items) {
  return [...items]
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
}
