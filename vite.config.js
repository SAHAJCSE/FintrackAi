import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {
  STOCK_UNIVERSE,
  getYahooChartUrl,
  parseYahooChartToSuggestion,
  rankSuggestions,
} from './src/utils/stockScoring.js';

function createStockApiMiddleware() {
  return async (req, res, next) => {
    if (!req.url || !req.url.startsWith('/api/stocks')) {
      return next();
    }

    try {
      const urlObj = new URL(req.url, 'http://localhost');
      const marketParam = (urlObj.searchParams.get('market') || 'IN').toUpperCase();
      const market = marketParam === 'US' ? 'US' : 'IN';
      const universe = STOCK_UNIVERSE[market];

      const settled = await Promise.allSettled(
        universe.map(async (item) => {
          const response = await fetch(getYahooChartUrl(item.symbol), {
            headers: {
              'User-Agent': 'Mozilla/5.0 (FinTrack-AI/2.0)',
              Accept: 'application/json',
            },
            signal: AbortSignal.timeout(8000),
          });
          if (!response.ok) {
            throw new Error(`HTTP ${response.status} for ${item.symbol}`);
          }
          const json = await response.json();
          return parseYahooChartToSuggestion(json, item);
        })
      );

      const suggestions = rankSuggestions(
        settled
          .filter((r) => r.status === 'fulfilled' && r.value)
          .map((r) => r.value)
      );

      if (suggestions.length === 0) {
        res.statusCode = 502;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            error: 'Unable to fetch live market quotes from Yahoo Finance right now.',
          })
        );
        return;
      }

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(
        JSON.stringify({
          market,
          source: 'Yahoo Finance (Live)',
          fetchedAt: new Date().toISOString(),
          suggestions,
        })
      );
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error: err?.message || 'Live stock API error.',
        })
      );
    }
  };
}

function stockApiPlugin() {
  const middleware = createStockApiMiddleware();
  return {
    name: 'fintrack-live-stock-api',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

// Standard Vite config for React + live stock API middleware
export default defineConfig({
  plugins: [react(), stockApiPlugin()],
});
