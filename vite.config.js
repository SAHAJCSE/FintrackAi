import { defineConfig } from 'vite';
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

const stockProxyConfig = {
  '/api/stocks': {
    target: 'https://query1.finance.yahoo.com',
    changeOrigin: true,
    rewrite: (p) => p.replace(/^\/api\/stocks/, ''),
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
  },
};

// Standard Vite config for React with @ alias
export default defineConfig({
  plugins: [react(), localStocksApiPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: stockProxyConfig,
  },
  preview: {
    proxy: stockProxyConfig,
  },
});
