import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { FirebaseProvider } from './context/FirebaseProvider';
import { FinanceProvider } from './context/FinanceContext';
import './styles.css';

// Register Service Worker for full offline support & automatic updates
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      // App shell and static assets are cached for offline use
    },
    onNeedRefresh() {
      // Auto-update strategy activates updated worker cleanly
    },
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <FirebaseProvider>
          <FinanceProvider>
            <App />
          </FinanceProvider>
        </FirebaseProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);
