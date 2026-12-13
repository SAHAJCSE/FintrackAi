import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Panel from './Panel';
import { fetchLiveStockSuggestions } from '../services/stockApi';
import { useToast } from './ToastProvider';
import { formatCurrency } from '../utils/finance';

function formatStockPrice(price, currency) {
  const num = Number(price) || 0;
  if (currency === 'USD') {
    return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatPct(value) {
  const num = Number(value) || 0;
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(2)}%`;
}

export default function InvestmentSuggestions({ monthlySurplus = 0 }) {
  const { showToast } = useToast();
  const [market, setMarket] = useState('IN');
  const [riskFilter, setRiskFilter] = useState('All');
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState({ suggestions: [], fetchedAt: null, source: '' });

  const loadSuggestions = useCallback(
    async (targetMarket, isManualRefresh = false) => {
      setLoading(true);
      setError('');
      try {
        const result = await fetchLiveStockSuggestions(targetMarket);
        setData(result);
        if (isManualRefresh) {
          showToast(`Refreshed live ${targetMarket === 'US' ? 'US' : 'NSE'} stock suggestions.`, 'success');
        }
      } catch (err) {
        const message = err?.message || 'Failed to load live stock market suggestions.';
        setError(message);
        if (isManualRefresh) {
          showToast(message, 'error');
        }
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadSuggestions(market, false);
  }, [market, loadSuggestions]);

  const filteredSuggestions = useMemo(() => {
    const list = data.suggestions || [];
    if (riskFilter === 'All') return list;
    return list.filter((item) => item.risk === riskFilter);
  }, [data.suggestions, riskFilter]);

  const visibleSuggestions = showAll
    ? filteredSuggestions
    : filteredSuggestions.slice(0, 4);

  const suggestedSip = monthlySurplus > 0 ? Math.round((monthlySurplus * 0.2) / 100) * 100 : 0;

  return (
    <Panel
      title="Top stock market suggestions"
      badge="Live API"
      badgeTone="live"
      action={loading ? 'Updating…' : '↻ Refresh'}
      onAction={() => {
        if (!loading) loadSuggestions(market, true);
      }}
    >
      <div className="stock-panel-controls">
        <div className="stock-toggle-group" role="group" aria-label="Stock market region">
          <button
            type="button"
            className={`stock-pill-btn ${market === 'IN' ? 'active' : ''}`}
            onClick={() => setMarket('IN')}
          >
            🇮🇳 NSE (India)
          </button>
          <button
            type="button"
            className={`stock-pill-btn ${market === 'US' ? 'active' : ''}`}
            onClick={() => setMarket('US')}
          >
            🇺🇸 US Stocks
          </button>
        </div>

        <div className="stock-risk-filters" role="group" aria-label="Risk filter">
          {['All', 'Low', 'Moderate', 'Growth'].map((risk) => (
            <button
              key={risk}
              type="button"
              className={`stock-risk-btn ${riskFilter === risk ? 'active' : ''}`}
              onClick={() => setRiskFilter(risk)}
            >
              {risk}
            </button>
          ))}
        </div>
      </div>

      {suggestedSip >= 500 && (
        <div className="stock-surplus-tip">
          <span>💡 Based on your {formatCurrency(monthlySurplus)} balance, allocating ~20% ({formatCurrency(suggestedSip)}/mo) into diversified picks keeps risk balanced.</span>
        </div>
      )}

      {loading && data.suggestions.length === 0 ? (
        <div className="stock-loading-state" role="status">
          <span className="instant-format-spinner" />
          <span>Fetching live stock quotes &amp; ranking top picks...</span>
        </div>
      ) : error && data.suggestions.length === 0 ? (
        <div className="stock-error-state" role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => loadSuggestions(market, true)}
          >
            Retry live fetch
          </button>
        </div>
      ) : (
        <>
          <div className="stock-list-container">
            {visibleSuggestions.map((stock, index) => {
              const isDayUp = stock.dayChangePct >= 0;
              const isMonthUp = stock.monthReturnPct >= 0;

              return (
                <article key={stock.symbol} className="stock-suggestion-card">
                  <div className="stock-card-top">
                    <div className="stock-identity">
                      <div className="stock-title-line">
                        <span className="stock-rank">#{index + 1}</span>
                        <strong className="stock-ticker">{stock.displaySymbol}</strong>
                        <span className={`stock-signal-pill risk-${stock.risk.toLowerCase()}`}>
                          {stock.signal}
                        </span>
                      </div>
                      <p className="stock-company-name" title={stock.name}>
                        {stock.name} · {stock.sector}
                      </p>
                    </div>

                    <div className="stock-price-col">
                      <strong className="stock-price">
                        {formatStockPrice(stock.price, stock.currency)}
                      </strong>
                      <span className={`stock-day-change ${isDayUp ? 'text-success' : 'text-danger'}`}>
                        {formatPct(stock.dayChangePct)} today
                      </span>
                    </div>
                  </div>

                  <p className="stock-reason">{stock.reason}</p>

                  <div className="stock-meta-row">
                    <span>
                      1M:{' '}
                      <strong className={isMonthUp ? 'text-success' : 'text-danger'}>
                        {formatPct(stock.monthReturnPct)}
                      </strong>
                    </span>
                    <span>
                      Risk: <strong>{stock.risk}</strong>
                    </span>
                    <span>
                      52W: {formatStockPrice(stock.fiftyTwoWeekLow, stock.currency)} –{' '}
                      {formatStockPrice(stock.fiftyTwoWeekHigh, stock.currency)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          {filteredSuggestions.length > 4 && (
            <button
              type="button"
              className="stock-show-more-btn"
              onClick={() => setShowAll((prev) => !prev)}
            >
              {showAll
                ? 'Show top 4 picks'
                : `Show all ${filteredSuggestions.length} live quotes`}
            </button>
          )}

          {error && (
            <p className="stock-inline-warning" role="alert">
              Last refresh failed ({error}). Showing previously fetched live quotes.
            </p>
          )}
        </>
      )}

      <p className="panel-footer-note stock-disclaimer">
        {data.source || 'Yahoo Finance'}
        {data.fetchedAt
          ? ` · Updated ${new Date(data.fetchedAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}`
          : ''}
        {' · '}Educational insights, not financial advice.
      </p>
    </Panel>
  );
}
