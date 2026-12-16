import React, { useEffect } from 'react';
import Panel from '../chirag/Panel';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { selectFinancialSummary } from '../../store/slices/transactionSlice';
import { selectLanguage } from '../../store/slices/uiSlice';
import {
  fetchStockSuggestions,
  setActiveMarket,
  selectActiveMarket,
  selectStockMarketEntry,
} from '../../store/slices/stocksSlice';
import { translate } from '../../utils/i18n';

export default function StockSuggestionsPanel() {
  const dispatch = useAppDispatch();
  const language = useAppSelector(selectLanguage);
  const financialSummary = useAppSelector(selectFinancialSummary);
  const market = useAppSelector(selectActiveMarket);
  const { items: stocks, updatedAt, status, error } = useAppSelector((state) =>
    selectStockMarketEntry(state, market)
  );
  const loading = status === 'loading';

  useEffect(() => {
    dispatch(fetchStockSuggestions({ market }));
  }, [dispatch, market]);

  const handleRefresh = () => {
    if (!loading) dispatch(fetchStockSuggestions({ market, force: true }));
  };

  return (
    <Panel
      title={translate('Top stock suggestions', language)}
      badge="Live API"
      badgeTone="live"
      action={loading ? 'Refreshing…' : 'Refresh'}
      onAction={handleRefresh}
    >
      <div className="stock-panel-controls">
        <div className="stock-market-tabs">
          {[['IN', 'India (NSE)'], ['US', 'Global (US)']].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`stock-market-tab ${market === key ? 'active' : ''}`}
              onClick={() => dispatch(setActiveMarket(key))}
            >
              {label}
            </button>
          ))}
        </div>
        {updatedAt && !loading && !error && <span className="stock-updated-at">Updated {updatedAt}</span>}
      </div>

      {loading && <div className="stock-state-box"><span className="stock-loading-dot" /><span>Fetching live {market} quotes…</span></div>}

      {!loading && error && (
        <div className="stock-state-box stock-state-error">
          <p>{error}</p>
          <button type="button" className="btn-secondary stock-retry-btn" onClick={handleRefresh}>Retry</button>
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="list-container">
            {stocks.map((s) => (
              <div key={s.rawSymbol} className="list-row stock-suggestion-row">
                <div className="list-row-info">
                  <div className="stock-title-line"><p className="list-row-name">{s.symbol}</p><span className="stock-signal-tag">{s.tag}</span></div>
                  <p className="list-row-note">{s.reason}</p>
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
            Live market quotes · Informational only.
          </p>
        </>
      )}
    </Panel>
  );
}
