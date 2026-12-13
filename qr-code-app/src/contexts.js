/* ═══════════════════════════════════════════════════════════════════════════
   SHARED REACT CONTEXTS
   Kept apart from components so Vite fast refresh works (a file that exports
   components should export only components).
   ═══════════════════════════════════════════════════════════════════════════ */

import { createContext, useContext } from 'react';

/* ─── Theme ─── */
export const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

/* ─── Toasts (provider lives in components/ToastProvider.jsx) ─── */
export const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);
