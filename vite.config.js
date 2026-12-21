import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import stocksHandler from './api/stocks.js';

function localStocksApiPlugin() {
  const attachMiddleware = (middlewares) => {
    middlewares.use('/api/stocks', (req, res, next) => {
      // Only handle exact /api/stocks or /api/stocks?market=...
      if (req.url && req.url !== '/' && !req.url.startsWith('/?')) {
        next();
        return;
      }
      stocksHandler(req, res);
    });
  };

  return {
    name: 'local-stocks-api',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

// Standard Vite config for React with @ alias and env-backed /api/stocks proxy
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const yahooTarget = process.env.YAHOO_FINANCE_HOST || env.YAHOO_FINANCE_HOST || 'https://query1.finance.yahoo.com';

  const stockProxyConfig = {
    '/api/stocks': {
      target: yahooTarget,
      changeOrigin: true,
      rewrite: (p) => p.replace(/^\/api\/stocks/, ''),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    },
  };

  return {
    plugins: [react(), localStocksApiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true,
      proxy: stockProxyConfig,
    },
    preview: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true,
      proxy: stockProxyConfig,
    },
  };
});
