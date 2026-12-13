import { memo } from 'react';
import { History, Share2, RotateCcw, Sun, Moon, Undo2, Redo2, AlertCircle } from 'lucide-react';
import { IconButton } from '../ui-components';

/* The mark: one QR finder pattern */
const Mark = () => (
  <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" className="text-ink">
    <rect x="4" y="4" width="20" height="20" rx="3" fill="none" stroke="currentColor" strokeWidth="3" />
    <rect x="10" y="10" width="8" height="8" rx="1.5" fill="var(--accent)" />
  </svg>
);

export const HeaderBar = memo(function HeaderBar({
  scriptState, isDark, toggleDark, onShare, onReset,
  onHistoryToggle, historyCount, onUndo, onRedo, canUndo, canRedo
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 supports-[backdrop-filter]:backdrop-blur">
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Mark />
          <h1 className="text-[17px] font-semibold tracking-[-0.01em] whitespace-nowrap">QR Architect</h1>
          {scriptState === 'error' && (
            <span className="ml-2 hidden md:inline-flex items-center gap-1 text-[13px] text-bad">
              <AlertCircle size={14} aria-hidden="true" /> QR engine didn’t load. Check your connection and reload.
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <div className="hidden sm:flex items-center gap-1">
            <IconButton icon={Undo2} onClick={onUndo} title="Undo" ariaLabel="Undo last change" disabled={!canUndo} />
            <IconButton icon={Redo2} onClick={onRedo} title="Redo" ariaLabel="Redo last change" disabled={!canRedo} />
            <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
          </div>
          <IconButton icon={History} onClick={onHistoryToggle} title={historyCount ? `History (${historyCount})` : 'History'} ariaLabel="History" active={historyCount > 0} />
          <IconButton icon={Share2} onClick={onShare} title="Copy a link to this design" ariaLabel="Copy shareable link" />
          <IconButton icon={RotateCcw} onClick={onReset} title="Start over" ariaLabel="Reset all" />
          <IconButton icon={isDark ? Sun : Moon} onClick={toggleDark} title={isDark ? 'Light theme' : 'Dark theme'} ariaLabel="Toggle theme" />
        </div>
      </div>
    </header>
  );
});
