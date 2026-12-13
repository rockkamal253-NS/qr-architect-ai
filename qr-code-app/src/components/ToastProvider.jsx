import { useState, useCallback, useMemo } from 'react';
import { ToastContext } from '../contexts';

/* ─── Toast System ─── */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const maxToasts = 5;

  const push = useCallback((toast) => {
    const id = Math.random().toString(36).slice(2, 10);
    setToasts((t) => {
      const next = [...t, { id, ...toast }];
      return next.length > maxToasts ? next.slice(-maxToasts) : next;
    });
    setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id));
    }, toast.duration || 3000);
  }, []);

  const value = useMemo(() => ({
    success: (message) => push({ tone: 'success', message }),
    error: (message) => push({ tone: 'error', message }),
    info: (message) => push({ tone: 'info', message }),
  }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none" role="region" aria-label="Notifications">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="toast-in pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-ink text-paper text-sm font-medium shadow-[0_8px_24px_-8px_rgba(28,34,48,0.4)]"
            role="alert"
          >
            <span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 ${t.tone === 'success' ? 'bg-ok' : t.tone === 'error' ? 'bg-bad' : 'bg-faint'}`} />
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
