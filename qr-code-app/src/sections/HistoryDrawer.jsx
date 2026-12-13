import { memo } from 'react';
import { Clock, X, Trash2 } from 'lucide-react';
import { useTheme } from '../contexts';
import { cx } from '../utils';
import { TABS } from '../store';


export const HistoryDrawer = memo(function HistoryDrawer({ open, onClose, history, onRestore, onClear }) {
  const { textMuted } = useTheme();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="History">
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <div className="relative w-full max-w-sm h-full border-l border-line bg-surface overflow-y-auto">
        <div className="sticky top-0 flex items-center justify-between px-5 py-4 border-b border-line bg-surface">
          <h3 className="text-[17px] font-semibold">History <span className="text-faint font-normal tabular">{history.length}</span></h3>
          <div className="flex items-center gap-1">
            {history.length > 0 && (
              <button onClick={onClear} className="px-2.5 py-1.5 rounded-lg text-[13px] text-muted hover:text-bad hover:bg-sunken transition-colors flex items-center gap-1.5" aria-label="Clear history">
                <Trash2 size={14} /> Clear
              </button>
            )}
            <button onClick={onClose} className="p-2 rounded-lg text-muted hover:text-ink hover:bg-sunken transition-colors" aria-label="Close history">
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="p-3">
          {history.length === 0 ? (
            <div className={cx('text-center py-16 px-6 text-sm', textMuted)}>
              <Clock size={28} className="mx-auto mb-3 text-faint" />
              <p className="font-medium text-ink">Nothing here yet</p>
              <p className="mt-1">Codes you download or copy are saved here, on this device only.</p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {history.map((item) => (
                <li key={item.id}>
                  <button
                    onClick={() => { onRestore(item); onClose(); }}
                    className="w-full px-2 py-3 rounded-lg text-left hover:bg-sunken transition-colors flex items-start gap-3"
                  >
                    <span className="w-10 h-10 rounded-md shrink-0 border border-line" aria-hidden="true"
                      style={{ background: item.design.isGradient ? `linear-gradient(135deg, ${item.design.dotsColor}, ${item.design.dotsColor2})` : item.design.dotsColor }} />
                    <span className="flex-1 min-w-0">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-medium">{TABS.find(t => t.id === item.tab)?.label || item.tab}</span>
                        <span className="text-xs tabular text-faint">
                          {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </span>
                      <span dir="auto" className="block text-[13px] truncate text-muted">{item.data}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
});
