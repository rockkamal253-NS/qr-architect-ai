/* ═══════════════════════════════════════════════════════════════════════════
   UI COMPONENTS
   ═══════════════════════════════════════════════════════════════════════════ */

import { useState, useRef, memo } from 'react';
import { Eye, EyeOff, Info } from 'lucide-react';
import { cx } from './utils';

/* ─── Pill ─── */
export const Pill = memo(function Pill({ tone = 'idle', icon: Icon, children, className }) {
  const tones = {
    idle: 'text-muted',
    valid: 'text-ok',
    invalid: 'text-bad',
    info: 'text-accent',
  };
  return (
    <div className={cx('inline-flex items-center gap-1.5 text-[13px] font-medium', tones[tone], className)}>
      {Icon && <Icon size={14} aria-hidden="true" />}
      {children}
    </div>
  );
});

/* ─── Field ─── */
export const Field = memo(function Field({ label, name, type = 'text', placeholder, icon: Icon, multiline, options, colSpan, value, onChange, helpText, maxLength }) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;

  const base = 'w-full rounded-lg border bg-surface border-line text-ink placeholder:text-faint hover:border-line-strong focus:border-accent focus:ring-2 focus:ring-accent/20 outline-none text-[15px] transition-colors';

  return (
    <div className={cx('flex flex-col gap-1.5 mb-5', colSpan === 2 && 'md:col-span-2')}>
      <div className="flex items-center justify-between">
        <label htmlFor={name} className="text-[13px] font-medium text-muted">
          {label}
        </label>
        {maxLength && (
          <span className="text-xs text-faint tabular">
            {value?.length || 0}/{maxLength}
          </span>
        )}
      </div>
      <div className="relative">
        {Icon && (
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-faint">
            <Icon size={15} aria-hidden="true" />
          </div>
        )}
        {options ? (
          <select id={name} name={name} value={value} onChange={onChange} className={cx(base, 'pl-3 pr-8 py-2.5')}>
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ) : multiline ? (
          <textarea id={name} dir="auto" name={name} value={value} onChange={onChange} placeholder={placeholder} rows={3} maxLength={maxLength}
            className={cx(base, Icon ? 'pl-10' : 'pl-3', 'pr-3 py-2.5 resize-none')} />
        ) : (
          <input id={name} dir="auto" type={inputType} name={name} value={value} onChange={onChange} placeholder={placeholder} maxLength={maxLength}
            className={cx(base, Icon ? 'pl-10' : 'pl-3', isPassword ? 'pr-10' : 'pr-3', 'py-2.5')} />
        )}
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword(v => !v)}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-faint hover:text-ink"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        )}
      </div>
      {helpText && (
        <p className="text-[13px] flex items-start gap-1.5 text-faint">
          <Info size={13} aria-hidden="true" className="mt-[3px] shrink-0" />
          {helpText}
        </p>
      )}
    </div>
  );
});

/* ─── Segmented ─── */
export const Segmented = memo(function Segmented({ value, onChange, options, columns, ariaLabel }) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cx('grid gap-2')}
      style={{ gridTemplateColumns: `repeat(${columns || options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cx(
              'min-h-10 py-1.5 rounded-lg border text-[13px] font-medium transition-colors flex items-center justify-center gap-1.5',
              active
                ? 'border-accent bg-accent/10 text-accent ring-1 ring-accent'
                : 'bg-surface border-line text-muted hover:text-ink hover:border-line-strong'
            )}
          >
            {o.render ? o.render(active) : o.label}
          </button>
        );
      })}
    </div>
  );
});

/* ─── ColorInput ─── */
export const ColorInput = memo(function ColorInput({ value, onChange, label }) {
  const inputRef = useRef(null);

  return (
    <div className="space-y-1.5">
      {label && <span className="block text-[13px] font-medium text-muted">{label}</span>}
      <label className="flex items-center gap-2 rounded-lg border bg-surface border-line hover:border-line-strong px-1.5 py-1.5 cursor-pointer">
        <input
          ref={inputRef}
          type="color"
          value={value}
          onChange={onChange}
          aria-label={`Choose ${label || 'color'}`}
          className="w-7 h-7 p-0 border border-line bg-transparent rounded cursor-pointer"
        />
        <span className="text-[13px] tabular text-ink">{value.toUpperCase()}</span>
      </label>
    </div>
  );
});

/* ─── Slider ─── */
export const Slider = memo(function Slider({ label, value, min, max, step = 1, onChange, unit = '' }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-muted">{label}</span>
        <span className="text-[13px] tabular text-ink">{value}{unit}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        className="w-full appearance-none cursor-pointer bg-transparent"
        style={{ '--range-pct': `${pct}%` }}
      />
    </div>
  );
});

/* ─── PatternGlyph ─── */
export const PatternGlyph = memo(function PatternGlyph({ type }) {
  return (
    <div className={cx(
      'w-3.5 h-3.5 bg-current',
      type === 'rounded' && 'rounded-sm',
      type === 'dots' && 'rounded-full',
      type === 'classy-rounded' && 'rounded-tl-full rounded-br-full',
      type === 'classy' && 'rounded-tl-md',
    )} aria-hidden="true" />
  );
});

/* ─── Skeleton Loader ─── */
export const Skeleton = memo(function Skeleton({ width, height, className }) {
  return (
    <div 
      className={cx('skeleton', className)} 
      style={{ width, height }}
      aria-hidden="true"
    />
  );
});

/* ─── Tooltip ─── */
export const Tooltip = memo(function Tooltip({ children, text }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative inline-flex" onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>
      {children}
      {show && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded-md bg-ink text-paper text-xs whitespace-nowrap z-50">
          {text}
        </div>
      )}
    </div>
  );
});

/* ─── IconButton ─── */
export const IconButton = memo(function IconButton({ icon: Icon, onClick, title, ariaLabel, active, disabled, className }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel || title}
      className={cx(
        'relative w-9 h-9 inline-flex items-center justify-center rounded-lg transition-colors',
        'text-muted hover:text-ink hover:bg-surface',
        active && 'text-ink',
        disabled && 'opacity-40 cursor-not-allowed hover:bg-transparent',
        className
      )}
    >
      <Icon size={17} />
      {active && <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />}
    </button>
  );
});
