import React from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { selectToasts, dismissToast } from '../../store/slices/uiSlice';

function ToastContainer() {
  const dispatch = useAppDispatch();
  const toasts = useAppSelector(selectToasts);

  if (!toasts.length) return null;

  return (
    <div className="ft-toast-stack" role="region" aria-label="Notifications" aria-live="polite">
      {toasts.map((toast) => {
        const type = toast.type || 'info';
        const icon = type === 'error' ? '!' : type === 'success' ? '✓' : 'i';
        return (
          <div
            key={toast.id}
            className={`ft-toast ft-toast-${type}`}
            role={type === 'error' ? 'alert' : 'status'}
          >
            <span className="ft-toast-icon" aria-hidden="true">{icon}</span>
            <span className="ft-toast-text">{toast.message}</span>
            <button
              type="button"
              className="ft-toast-close"
              onClick={() => dispatch(dismissToast(toast.id))}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default ToastContainer;
