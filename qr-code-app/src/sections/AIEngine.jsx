import { memo, useCallback } from 'react';
import { Sparkles, Check, AlertCircle, Loader2 } from 'lucide-react';
import { useTheme, useToast } from '../contexts';
import { cx } from '../utils';
import { scoreAITheme, AI_THEMES } from '../constants';

export const AIEngine = memo(function AIEngine({ design, onPromptChange, onApplyPatch, aiState, setAIState, inputRef }) {
  const { textDim, textMuted, glass } = useTheme();
  const toast = useToast();

  const run = useCallback(() => {
    const prompt = design.aiPrompt.trim();
    if (!prompt) {
      setAIState({ status: 'error', message: 'Describe a mood first, for example "ocean".', confidence: 0, key: null });
      return;
    }
    setAIState({ status: 'thinking', message: '', confidence: 0, key: null });
    setTimeout(() => {
      const hit = scoreAITheme(prompt);
      if (!hit) {
        setAIState({ status: 'error', message: 'No matching theme. Try one of the suggestions above.', confidence: 0, key: null });
        return;
      }
      onApplyPatch(hit.patch);
      setAIState({ status: 'success', message: `Applied "${hit.key}" theme.`, confidence: hit.confidence, key: hit.key });
      toast.success(`Theme "${hit.key}" applied`);
    }, 380);
  }, [design.aiPrompt, onApplyPatch, setAIState, toast]);

  const inputCls = 'flex-1 rounded-lg border bg-surface border-line text-ink placeholder:text-faint hover:border-line-strong focus:border-accent focus:ring-2 focus:ring-accent/20 outline-none text-sm transition-colors px-4 py-3';

  return (
    <section className={cx('rounded-[14px] border p-6', glass)}>
      <div>
        <div className="flex items-baseline justify-between mb-1">
          <h3 className="text-lg font-semibold">Theme ideas</h3>
          <kbd className={cx('text-xs', textDim)}>Ctrl K</kbd>
        </div>
        <p className={cx('text-sm mb-4', textMuted)}>
          Describe a mood and get matching colors and shapes, or start from one of these:
        </p>
        <div className="flex flex-wrap gap-1.5 mb-4">
          {Object.keys(AI_THEMES).map((k) => (
            <button
              key={k}
              onClick={() => onPromptChange(k)}
              className="text-[13px] px-2.5 py-1 rounded-full border border-line bg-surface text-ink hover:border-accent hover:text-accent transition-colors capitalize"
            >{k}</button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            ref={inputRef}
            type="text"
            placeholder="For example: calm seaside café"
            value={design.aiPrompt}
            onChange={(e) => onPromptChange(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && run()}
            className={inputCls}
            aria-label="Describe a theme"
          />
          <button
            onClick={run}
            disabled={aiState.status === 'thinking'}
            className="px-5 py-3 rounded-lg font-semibold text-sm bg-accent text-on-accent hover:bg-accent-hover disabled:opacity-60 transition-colors"
          >
            <span className="flex items-center gap-2">
              {aiState.status === 'thinking' ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              {aiState.status === 'thinking' ? 'Matching…' : 'Apply theme'}
            </span>
          </button>
        </div>

        {aiState.status === 'success' && (
          <div className="mt-4 flex items-center gap-3">
            <Check size={14} className="text-ok" />
            <span className="text-xs font-medium text-ok">{aiState.message}</span>
            <div className="flex-1 max-w-[200px]">
              <div className="h-1 rounded-full overflow-hidden bg-line">
                <div className="h-full bg-accent transition-all duration-700" style={{ width: `${Math.round(aiState.confidence * 100)}%` }} />
              </div>
            </div>
            <span className={cx('text-[13px] font-medium', textDim)}>{Math.round(aiState.confidence * 100)}% match</span>
          </div>
        )}
        {aiState.status === 'error' && (
          <div className="mt-3 flex items-center gap-2 text-warn">
            <AlertCircle size={14} />
            <span className="text-xs font-medium">{aiState.message}</span>
          </div>
        )}
      </div>
    </section>
  );
});