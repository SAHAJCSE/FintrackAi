import React, { createContext, useCallback, useContext, useState } from 'react';

const ToastContext = createContext({
  showToast: () => {},
});

let toastCounter = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'info', duration = 3800) => {
    if (!message) return;
    const id = `toast-${Date.now()}-${++toastCounter}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);

    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      {toasts.length > 0 && (
        <div className="ft-toast-stack" aria-live="polite" aria-atomic="true">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`ft-toast ft-toast-${toast.type}`}
              role={toast.type === 'error' ? 'alert' : 'status'}
            >
              <span className="ft-toast-icon" aria-hidden="true">
                {toast.type === 'error' ? '!' : toast.type === 'success' ? '✓' : 'i'}
              </span>
              <span className="ft-toast-message">{toast.message}</span>
              <button
                type="button"
                className="ft-toast-close"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
