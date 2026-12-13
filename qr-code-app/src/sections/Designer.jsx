import { memo, useState, useEffect, useRef } from 'react';
import { Palette, ImagePlus, Trash2, Eraser, UserRound, Undo2, Loader2 } from 'lucide-react';
import { useTheme } from '../contexts';
import { cx } from '../utils';
import { Segmented, ColorInput, Slider, PatternGlyph } from '../ui-components';
import { PRESETS, getQuietZoneThreshold } from '../constants';
import { FRAME_STYLES, FRAME_FONTS, FRAME_TEXT_SUGGESTIONS, isRtlText } from '../frame';

const CHECKERBOARD = { backgroundImage: 'conic-gradient(#d4d4d8 25%, #fafafa 0 50%, #d4d4d8 0 75%, #fafafa 0)', backgroundSize: '12px 12px' };

/* Small drawings of each frame style for the style picker */
const FrameGlyph = ({ type }) => {
  const qr = <rect x="7" y="5" width="10" height="10" rx="1" fill="currentColor" opacity="0.35" />;
  return (
    <svg width="24" height="26" viewBox="0 0 24 26" aria-hidden="true">
      {type === 'none' && <rect x="5" y="5" width="14" height="14" rx="1.5" fill="currentColor" opacity="0.35" />}
      {type === 'label' && <>{qr}<rect x="7" y="18.5" width="10" height="2" rx="1" fill="currentColor" /></>}
      {type === 'pill' && <>{qr}<rect x="5" y="17.5" width="14" height="4.5" rx="2.25" fill="currentColor" /></>}
      {type === 'frame' && <><rect x="4.5" y="2.5" width="15" height="21" rx="2" fill="none" stroke="currentColor" strokeWidth="1.3" /><rect x="4.5" y="18" width="15" height="5.5" rx="0" fill="currentColor" />{qr}</>}
      {type === 'card' && <><rect x="3" y="1.5" width="18" height="23" rx="3.5" fill="currentColor" /><rect x="6" y="4" width="12" height="12" rx="1.5" fill="white" /><rect x="8" y="6" width="8" height="8" fill="currentColor" opacity="0.55" /></>}
    </svg>
  );
};

export const Designer = memo(function Designer({ design, onDesignChange, onApplyPreset, onLogoUpload, onRemoveLogoBackground, onRestoreLogo, logoEdited, bgBusy, qrInstance }) {
  const { glass, textMuted } = useTheme();
  const [tolerance, setTolerance] = useState(30);
  const [lastMode, setLastMode] = useState(null);
  const toleranceTimer = useRef(null);
  useEffect(() => () => clearTimeout(toleranceTimer.current), []);

  const runRemoval = (mode) => {
    setLastMode(mode);
    onRemoveLogoBackground?.(mode, tolerance);
  };

  // After a plain-background removal, moving the tolerance slider re-runs it (debounced)
  const onToleranceChange = (v) => {
    setTolerance(v);
    clearTimeout(toleranceTimer.current);
    toleranceTimer.current = setTimeout(() => onRemoveLogoBackground?.('plain', v), 350);
  };

  const smallBtn = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[13px] font-medium rounded-lg border bg-surface border-line text-ink hover:border-line-strong hover:bg-sunken transition-colors disabled:opacity-50 disabled:cursor-wait';
  const framed = design.frameStyle && design.frameStyle !== 'none';

  // Warn only when the border is thin enough to cause real scan failures (under 2 modules)
  const quietZoneThreshold = getQuietZoneThreshold(qrInstance, design.size, 2) || 20;
  const isMarginLow = design.margin < quietZoneThreshold;

  return (
    <section className={cx('rounded-[14px] border', glass)}>
      <div className="px-6 md:px-8 pt-6 flex items-center gap-3">
        <Palette size={20} className="text-muted" aria-hidden="true" />
        <div>
          <h3 className="text-lg font-semibold">Design</h3>
          <p className={cx('text-[13px]', textMuted)}>Shapes, colors, logo and the scan-me frame.</p>
        </div>
      </div>

      <div className="px-6 md:px-8 py-6 space-y-8">
        <div>
          <h4 className="text-[15px] font-semibold mb-3">Start from a style</h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {PRESETS.map((p) => (
              <button
                key={p.name}
                onClick={() => onApplyPreset(p)}
                className="p-3 rounded-lg border border-line bg-surface text-left transition-colors hover:border-line-strong hover:bg-sunken"
              >
                <div className="flex gap-1 mb-2.5">
                  <div className="w-3.5 h-3.5 rounded-full ring-1 ring-line" style={{ backgroundColor: p.dots }} />
                  <div className="w-3.5 h-3.5 rounded-full ring-1 ring-line" style={{ backgroundColor: p.dots2 }} />
                  <div className="w-3.5 h-3.5 rounded-full ring-1 ring-line" style={{ backgroundColor: p.bg }} />
                </div>
                <span className="text-[13px] font-medium">{p.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div>
              <label className="text-[13px] font-medium text-muted mb-2 block">Dot pattern</label>
              <Segmented
                value={design.dotsType}
                onChange={(v) => onDesignChange('dotsType', v)}
                columns={5}
                ariaLabel="Dot pattern style"
                options={['rounded', 'dots', 'classy', 'classy-rounded', 'square'].map(t => ({
                  value: t, render: () => <PatternGlyph type={t} />
                }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[13px] font-medium text-muted mb-2 block">Corner frame</label>
                <div className="flex flex-col gap-2">
                  <Segmented
                    value={design.cornersSquareType}
                    onChange={(v) => onDesignChange('cornersSquareType', v)}
                    columns={3}
                    ariaLabel="Corner frame style"
                    options={['extra-rounded', 'square', 'dot'].map(t => ({
                      value: t,
                      render: () => (
                        <div className={cx('w-3.5 h-3.5 border-2 border-current',
                          t === 'extra-rounded' && 'rounded-md',
                          t === 'dot' && 'rounded-full')} />
                      )
                    }))}
                  />
                  <ColorInput value={design.cornersSquareColor} onChange={(e) => onDesignChange('cornersSquareColor', e.target.value)} label="Color" />
                </div>
              </div>
              <div>
                <label className="text-[13px] font-medium text-muted mb-2 block">Corner dot</label>
                <div className="flex flex-col gap-2">
                  <Segmented
                    value={design.cornersDotType}
                    onChange={(v) => onDesignChange('cornersDotType', v)}
                    columns={2}
                    ariaLabel="Corner dot style"
                    options={['dot', 'square'].map(t => ({
                      value: t,
                      render: () => <div className={cx('w-2.5 h-2.5 bg-current', t === 'dot' && 'rounded-full')} />
                    }))}
                  />
                  <ColorInput value={design.cornersDotColor} onChange={(e) => onDesignChange('cornersDotColor', e.target.value)} label="Color" />
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-[15px] font-semibold mb-3">Logo or photo</h4>
              <div className="flex items-center gap-3">
                {design.logoUrl && (
                  <div className="w-14 h-14 shrink-0 rounded-lg overflow-hidden border border-line" style={CHECKERBOARD}>
                    <img src={design.logoUrl} alt="Current logo" className="w-full h-full object-contain" />
                  </div>
                )}
                <label className={cx(
                  'relative flex-1 border border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-accent',
                  'border-line-strong bg-sunken hover:border-accent'
                )}>
                  <input type="file" accept="image/*"
                    onChange={(e) => { setLastMode(null); onLogoUpload(e); e.target.value = ''; }}
                    className="absolute inset-0 opacity-0 cursor-pointer" aria-label="Upload logo or photo" />
                  <div className={cx('flex items-center justify-center gap-2 text-sm', textMuted)}>
                    <ImagePlus size={16} />
                    {design.logoUrl ? 'Change image' : 'Upload logo or photo'}
                  </div>
                </label>
                {design.logoUrl && (
                  <button onClick={() => { setLastMode(null); onDesignChange('logoUrl', ''); }}
                    className="p-3 rounded-lg border border-line text-muted hover:text-bad hover:border-bad/40 transition-colors"
                    aria-label="Remove image">
                    <Trash2 size={18} />
                  </button>
                )}
              </div>

              {design.logoUrl && (
                <div className="mt-4 space-y-3">
                  <p className="text-[13px] font-medium text-muted">Remove background</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" className={smallBtn} disabled={Boolean(bgBusy)} onClick={() => runRemoval('plain')}>
                      {bgBusy === 'plain' ? <Loader2 size={14} className="animate-spin" /> : <Eraser size={14} />}
                      Plain background
                    </button>
                    <button type="button" className={smallBtn} disabled={Boolean(bgBusy)} onClick={() => runRemoval('photo')}>
                      {bgBusy === 'photo' ? <Loader2 size={14} className="animate-spin" /> : <UserRound size={14} />}
                      Person photo
                    </button>
                  </div>
                  {lastMode === 'plain' && (
                    <Slider label="Tolerance" value={tolerance} min={0} max={100} onChange={onToleranceChange} />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] leading-snug text-faint">
                      Use plain for logos on one solid color. Runs on your device; person mode downloads a small model the first time.
                    </p>
                    {logoEdited && (
                      <button type="button" className={smallBtn} onClick={() => { setLastMode(null); onRestoreLogo?.(); }}>
                        <Undo2 size={14} /> Original
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-5">
            <h4 className="text-[15px] font-semibold -mb-1">Colors</h4>
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-medium text-muted">Two-color gradient</label>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" checked={design.isGradient}
                  onChange={(e) => onDesignChange('isGradient', e.target.checked)} />
                <div className={cx(
                  "w-10 h-5 rounded-full transition-all relative after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:rounded-full after:h-4 after:w-4 after:shadow peer-checked:after:translate-x-5 after:transition-all",
                  'bg-line-strong peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2'
                )} />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <ColorInput label={design.isGradient ? 'From' : 'Dots'} value={design.dotsColor} onChange={(e) => onDesignChange('dotsColor', e.target.value)} />
              {design.isGradient && (
                <div>
                  <ColorInput label="To" value={design.dotsColor2} onChange={(e) => onDesignChange('dotsColor2', e.target.value)} />
                </div>
              )}
            </div>

            {design.isGradient && (
              <div>
                <span className="text-[13px] font-medium text-muted mb-2 block">Gradient direction</span>
                <Segmented
                  value={design.gradientType}
                  onChange={(v) => onDesignChange('gradientType', v)}
                  ariaLabel="Gradient direction"
                  options={[{ value: 'linear', label: 'Linear' }, { value: 'radial', label: 'Radial' }]}
                />
              </div>
            )}

            <div className="pt-4 border-t border-line space-y-2">
              <span className="text-[13px] font-medium text-muted block">Background</span>
              <div className="flex items-center gap-2">
                <ColorInput
                  value={design.backgroundColor === 'transparent' ? '#ffffff' : design.backgroundColor}
                  onChange={(e) => onDesignChange('backgroundColor', e.target.value)}
                />
                <button onClick={() => onDesignChange('backgroundColor', '#ffffff')}
                  className="px-3 py-2 text-[13px] font-medium rounded-lg border bg-surface border-line text-ink hover:border-line-strong transition-colors">White</button>
                <button onClick={() => onDesignChange('backgroundColor', 'transparent')}
                  className="px-3 py-2 text-[13px] font-medium rounded-lg border bg-surface border-line text-ink hover:border-line-strong transition-colors">Transparent</button>
              </div>
            </div>

            <div className="pt-4 border-t border-line space-y-5">
              <div>
                <Slider label="Blank border" value={design.margin} min={0} max={40} onChange={(v) => onDesignChange('margin', v)} unit="px" />
                {isMarginLow && (
                  <p className="mt-2 text-[13px] text-warn">
                    This border is very thin. Some phones may not read the code; use at least {quietZoneThreshold}px, or print it with white space around it.
                  </p>
                )}
              </div>
              <Slider label="Code size (SVG)" value={design.size} min={200} max={1200} step={10} onChange={(v) => onDesignChange('size', v)} unit="px" />
            </div>

          </div>
        </div>

        <div className="pt-7 border-t border-line">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 mb-3">
            <h4 className="text-[15px] font-semibold">Scan-me frame</h4>
            <span className={cx('text-[13px]', textMuted)}>Included in every download</span>
          </div>
          <Segmented
            value={design.frameStyle || 'none'}
            onChange={(v) => onDesignChange('frameStyle', v)}
            ariaLabel="Frame style"
            options={FRAME_STYLES.map((f) => ({
              value: f.value,
              render: () => (
                <span className="flex flex-col items-center gap-1">
                  <FrameGlyph type={f.value} />
                  <span className="text-xs">{f.label}</span>
                </span>
              ),
            }))}
          />

          {framed && (
            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label htmlFor="frameText" className="text-[13px] font-medium text-muted block">Text</label>
                <input id="frameText" type="text" dir="auto" maxLength={40} placeholder="Scan me"
                  value={design.frameText} onChange={(e) => onDesignChange('frameText', e.target.value)}
                  className="w-full rounded-lg border bg-surface border-line text-ink placeholder:text-faint hover:border-line-strong focus:border-accent focus:ring-2 focus:ring-accent/20 px-3 py-2.5 text-[15px] transition-colors outline-none" />
                <div className="flex flex-wrap gap-1.5">
                  {FRAME_TEXT_SUGGESTIONS.map((t) => (
                    <button key={t} type="button" dir={isRtlText(t) ? 'rtl' : 'ltr'}
                      onClick={() => onDesignChange('frameText', t)}
                      className={cx('px-2.5 py-1 rounded-full text-[13px] border transition-colors',
                        design.frameText === t
                          ? 'border-accent bg-accent/10 text-accent'
                          : 'border-line bg-surface text-muted hover:text-ink hover:border-line-strong')}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <span className="text-[13px] font-medium text-muted block mb-2">Position</span>
                  <Segmented value={design.framePosition || 'bottom'} onChange={(v) => onDesignChange('framePosition', v)}
                    ariaLabel="Frame text position"
                    options={[{ value: 'bottom', label: 'Below code' }, { value: 'top', label: 'Above code' }]} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <ColorInput label={design.frameStyle === 'label' ? 'Text' : 'Frame'} value={design.frameColor}
                    onChange={(e) => onDesignChange('frameColor', e.target.value)} />
                  {design.frameStyle !== 'label' && (
                    <ColorInput label="Text" value={design.frameTextColor}
                      onChange={(e) => onDesignChange('frameTextColor', e.target.value)} />
                  )}
                </div>
                <div>
                  <span className="text-[13px] font-medium text-muted block mb-2">Font</span>
                  <Segmented value={design.frameFont || 'sans'} onChange={(v) => onDesignChange('frameFont', v)}
                    ariaLabel="Frame font"
                    options={Object.entries(FRAME_FONTS).map(([value, f]) => ({
                      value,
                      render: () => <span style={{ fontFamily: f.stack, fontWeight: f.weight }} className="text-sm">Aa</span>,
                    }))} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
});
