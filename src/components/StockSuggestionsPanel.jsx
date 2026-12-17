import React, { useEffect, useState } from 'react';
import Panel from './Panel';
import { fetchLiveStockSuggestions } from '../utils/stockMarketApi';
import { useFinance } from '../context/FinanceContext';
import { translate } from '../utils/i18n';

export default function StockSuggestionsPanel() {
  const { language, financialSummary } = useFinance();
  const [stocks, setStocks] = useState([]);
  const [updatedAt, setUpdatedAt] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await fetchLiveStockSuggestions();
      setStocks(data.suggestions);
      setUpdatedAt(new Date(data.fetchedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  return (
    <Panel title={translate('Top stock suggestions', language)} badge="Live API" badgeTone="live" action={loading ? 'Refreshing…' : 'Refresh'} onAction={() => !loading && load()}>
      <div className="stock-panel-controls">
        <span className="stock-updated-at">India (NSE)</span>
        {updatedAt && !loading && !error && <span className="stock-updated-at">Updated {updatedAt}</span>}
      </div>

      {loading && <div className="stock-state-box"><span className="stock-loading-dot" /><span>Fetching live NSE quotes…</span></div>}

      {!loading && error && (
        <div className="stock-state-box stock-state-error">
          <p>{error}</p>
          <button type="button" className="btn-secondary stock-retry-btn" onClick={load}>Retry</button>
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="list-container">
            {stocks.map((s) => (
              <div key={s.symbol} className="list-row stock-suggestion-row">
                <div className="list-row-info">
                  <div className="stock-title-line"><p className="list-row-name">{s.symbol}</p><span className="stock-signal-tag">{s.tag}</span></div>
                  <p className="list-row-note">{s.reason}</p>
                </div>
                <div className="stock-price-col">
                  <p className="list-row-value">₹{s.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</p>
                  <span className={`stock-change-pct ${s.changePercent >= 0 ? 'text-success' : 'text-danger'}`}>
                    {s.changePercent >= 0 ? '+' : ''}{s.changePercent.toFixed(2)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
          <p className="panel-footer-note stock-disclaimer">
            {financialSummary.totalBalance > 0 ? `Surplus cash flow (${financialSummary.savingsRate}% savings). ` : ''}
            Live NSE quotes · Informational only.
          </p>
        </>
      )}
    </Panel>
  );
}
