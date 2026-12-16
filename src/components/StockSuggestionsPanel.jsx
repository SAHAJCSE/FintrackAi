import React, { useCallback, useEffect, useState } from 'react';
import Panel from './Panel';
import { fetchLiveStockSuggestions } from '../utils/stockMarketApi';
import { useFinance } from '../context/FinanceContext';
import { translate } from '../utils/i18n';

function StockSuggestionsPanel() {
  const { language, financialSummary } = useFinance();
  const t = (text) => translate(text, language);

  const [market, setMarket] = useState('IN');
  const [stocks, setStocks] = useState([]);
  const [updatedAt, setUpdatedAt] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStocks = useCallback(async (selectedMarket, signal) => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchLiveStockSuggestions(selectedMarket, { signal });
      setStocks(data.suggestions);
      setUpdatedAt(new Date(data.fetchedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadStocks(market, controller.signal);
    return () => controller.abort();
  }, [market, loadStocks]);

  return (
    <Panel
      title={t('Top stock suggestions')}
      badge="Live API"
      badgeTone="live"
      action={loading ? 'Refreshing…' : 'Refresh'}
      onAction={loading ? undefined : () => loadStocks(market)}
    >
      <div className="stock-panel-controls">
        <div className="stock-market-tabs" role="tablist">
          {[['IN', 'India (NSE)'], ['US', 'Global (US)']].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={market === key}
              className={`stock-market-tab ${market === key ? 'active' : ''}`}
              onClick={() => setMarket(key)}
            >
              {label}
            </button>
          ))}
        </div>
        {updatedAt && !loading && !error && <span className="stock-updated-at">Updated {updatedAt}</span>}
      </div>

      {loading ? (
        <div className="stock-state-box">
          <span className="stock-loading-dot" aria-hidden="true" />
          <span>Fetching live {market} stock quotes…</span>
        </div>
      ) : error ? (
        <div className="stock-state-box stock-state-error">
          <p>{error}</p>
          <button type="button" className="btn-secondary stock-retry-btn" onClick={() => loadStocks(market)}>
            Retry
          </button>
        </div>
      ) : (
        <>
          <div className="list-container">
            {stocks.map((s) => (
              <div key={s.rawSymbol} className="list-row stock-suggestion-row">
                <div className="list-row-info">
                  <div className="stock-title-line">
                    <p className="list-row-name">{s.symbol}</p>
                    <span className="stock-signal-tag">{s.tag}</span>
                  </div>
                  <p className="list-row-note" title={s.name}>{s.reason}</p>
                </div>
                <div className="stock-price-col">
                  <p className="list-row-value">{s.currencySymbol}{s.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</p>
                  <span className={`stock-change-pct ${s.changePercent >= 0 ? 'text-success' : 'text-danger'}`}>
                    {s.changePercent >= 0 ? '+' : ''}{s.changePercent.toFixed(2)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
          <p className="panel-footer-note stock-disclaimer">
            {financialSummary.totalBalance > 0 ? `Surplus cash flow (${financialSummary.savingsRate}% savings). ` : ''}
            Live market quotes · Informational only, not financial advice.
          </p>
        </>
      )}
    </Panel>
  );
}

export default StockSuggestionsPanel;
