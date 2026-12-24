import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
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

function disableHmrSocketPlugin() {
  let hmrDisabled = false;
  return {
    name: 'disable-hmr-socket',
    enforce: 'post',
    configResolved(config) {
      hmrDisabled = config.server?.hmr === false || config.server?.ws === false;
    },
    transform(code, id) {
      if (!hmrDisabled) return null;
      if (id.replace(/\\/g, '/').endsWith('/vite/dist/client/client.mjs')) {
        const transportPattern =
          /const transport = normalizeModuleRunnerTransport\(\s*\(\(\) => \{[\s\S]*?\}\)\(\)\s*\);/;
        if (!transportPattern.test(code)) {
          this.warn('disable-hmr-socket: Could not find Vite client transport block to patch.');
          return null;
        }
        const replacement = `const transport = normalizeModuleRunnerTransport({
  connect() {},
  disconnect() {},
  send() {},
});`;
        return {
          code: code.replace(transportPattern, replacement),
          map: null,
        };
      }
      return null;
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
    plugins: [
      react(),
      localStocksApiPlugin(),
      disableHmrSocketPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'assets/aistudio/Gemini_Generated_Image__1__aad9d41a.png',
          'assets/fintrack-app-icon.webp',
          'assets/fintrack-app-icon.png',
        ],
        manifest: {
          id: '/',
          name: 'Fintrack AI',
          short_name: 'Fintrack',
          description: 'Track expenses, manage budgets, set savings goals, and optimize your finances offline or online.',
          theme_color: '#000000',
          background_color: '#000000',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          orientation: 'portrait-primary',
          icons: [
            {
              src: '/assets/aistudio/Gemini_Generated_Image__1__aad9d41a.png',
              sizes: '656x689',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,webp,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/api\/stocks(\?.*)?$/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'stocks-api-cache',
                networkTimeoutSeconds: 5,
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
          navigateFallback: 'index.html',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true,
      hmr: false,
      ws: false,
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
