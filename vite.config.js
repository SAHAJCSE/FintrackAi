import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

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
  plugins: [react()],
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
