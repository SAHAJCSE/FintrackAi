import React, { useCallback, useEffect, useState } from 'react';
import Panel from './Panel';
import { fetchLiveStockSuggestions } from '../utils/stockMarketApi';
import { useFinance } from '../context/FinanceContext';
import { translate } from '../utils/i18n';

function StockSuggestionsPanel() {
  const { language, financialSummary } = useFinance();
  const t = (text) => translate(text, language);

  const [market, setMarket] = useState('IN');
  const [suggestions, setSuggestions] = useState([]);
  const [fetchedAt, setFetchedAt] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSuggestions = useCallback(async (targetMarket, signal) => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchLiveStockSuggestions(targetMarket, { signal });
      setSuggestions(result.suggestions);
      setFetchedAt(result.fetchedAt);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setError(err?.message || 'Unable to load live stock market suggestions.');
      setSuggestions([]);
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadSuggestions(market, controller.signal);
    return () => controller.abort();
  }, [market, loadSuggestions]);

  const handleRefresh = () => {
    loadSuggestions(market);
  };

  const formattedTime = fetchedAt
    ? new Date(fetchedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    : '';

  return (
    <Panel
      title={t('Top stock suggestions')}
      badge="Live API"
      badgeTone="live"
      action={loading ? 'Refreshing…' : 'Refresh'}
      onAction={loading ? undefined : handleRefresh}
    >
      <div className="stock-panel-controls">
        <div className="stock-market-tabs" role="tablist" aria-label="Stock market region">
          <button
            type="button"
            role="tab"
            aria-selected={market === 'IN'}
            className={`stock-market-tab ${market === 'IN' ? 'active' : ''}`}
            onClick={() => setMarket('IN')}
          >
            India (NSE)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={market === 'US'}
            className={`stock-market-tab ${market === 'US' ? 'active' : ''}`}
            onClick={() => setMarket('US')}
          >
            Global (US)
          </button>
        </div>
        {formattedTime && !loading && !error && (
          <span className="stock-updated-at">Updated {formattedTime}</span>
        )}
      </div>

      {loading ? (
        <div className="stock-state-box">
          <span className="stock-loading-dot" aria-hidden="true" />
          <span>Fetching live {market === 'IN' ? 'NSE' : 'US'} stock quotes…</span>
        </div>
      ) : error ? (
        <div className="stock-state-box stock-state-error">
          <p>{error}</p>
          <button type="button" className="btn-secondary stock-retry-btn" onClick={handleRefresh}>
            Retry live fetch
          </button>
        </div>
      ) : (
        <>
          <div className="list-container">
            {suggestions.map((stock) => {
              const isPos = stock.changePercent >= 0;
              const sign = isPos ? '+' : '';
              const formattedPrice = stock.currencySymbol === '₹'
                ? `₹${stock.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
                : `$${stock.price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

              return (
                <div key={stock.rawSymbol} className="list-row stock-suggestion-row">
                  <div className="list-row-info">
                    <div className="stock-title-line">
                      <p className="list-row-name">{stock.symbol}</p>
                      <span className="stock-signal-tag">{stock.tag}</span>
                    </div>
                    <p className="list-row-note" title={stock.name}>
                      {stock.reason}
                    </p>
                  </div>
                  <div className="stock-price-col">
                    <p className="list-row-value">{formattedPrice}</p>
                    <span className={`stock-change-pct ${isPos ? 'text-success' : 'text-danger'}`}>
                      {sign}{stock.changePercent.toFixed(2)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="panel-footer-note stock-disclaimer">
            {financialSummary.totalBalance > 0
              ? `Surplus cash flow detected (${financialSummary.savingsRate}% savings rate). `
              : ''}
            Live market quotes · Informational only, not financial advice.
          </p>
        </>
      )}
    </Panel>
  );
}

export default StockSuggestionsPanel;
