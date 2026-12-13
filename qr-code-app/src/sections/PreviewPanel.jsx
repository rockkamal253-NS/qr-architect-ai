import { memo, useState, useRef, useEffect, useMemo } from 'react';
import { Download, Copy, Check, AlertCircle, Loader2, ChevronDown, FileImage, ShieldCheck } from 'lucide-react';
import { useAutoScale, useScanTest } from '../hooks';
import { getContrastRatio } from '../constants';
import { PrintSimulator } from './PrintSimulator';
import { cx } from '../utils';
import { getFrameLayout, frameOnlySvgInner } from '../frame';

const PREVIEW_SIZE = 280;

/* Draws the "scan me" frame with the same layout the exports use, and places the
   live QR canvas (children) in the QR slot. */
const PreviewFrame = memo(function PreviewFrame({ children, design }) {
  const layout = useMemo(() => getFrameLayout(design, 1000), [design]);
  const k = PREVIEW_SIZE / layout.width;
  const framed = layout.shapes.length > 0 || layout.text;
  const svgMarkup = useMemo(() => frameOnlySvgInner(layout), [layout]);

  return (
    <div className="relative mx-auto" style={{ width: PREVIEW_SIZE, height: layout.height * k }}>
      {framed && (
        <svg className="absolute inset-0" width={PREVIEW_SIZE} height={layout.height * k}
          viewBox={`0 0 ${layout.width} ${layout.height}`} aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: svgMarkup }} />
      )}
      <div className="absolute" style={{
        left: layout.qr.x * k, top: layout.qr.y * k,
        width: layout.qr.size * k, height: layout.qr.size * k,
      }}>
        {children}
      </div>
    </div>
  );
});

export const PreviewPanel = memo(function PreviewPanel({ design, qrData, validation, scriptState, qrRef, onDownload, onCopy, copyState, bufferSize = 800, hashPrefix = '00000000', onVerifyOpen }) {
  const [exportMenu, setExportMenu] = useState(false);
  const menuRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setExportMenu(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const showInvalid = scriptState === 'ready' && validation.state === 'invalid';

  const currentBuffer = bufferSize || Math.max(800, (design.size || 300) * 2);
  const { scale: autoScale } = useAutoScale(containerRef, currentBuffer, currentBuffer);
  const scale = autoScale || (PREVIEW_SIZE / currentBuffer);

  // Requirement: Live Scan-Test Badge with BarcodeDetector & jsQR fallback
  // Re-scan whenever anything that changes the drawn code changes
  const scanKey = useMemo(() => JSON.stringify([design, qrData]), [design, qrData]);
  const scanStatus = useScanTest(qrRef, scanKey);

  // WCAG contrast between dots and background
  const bg = design.backgroundColor === 'transparent' ? '#FFFFFF' : design.backgroundColor;
  const contrastRatio = getContrastRatio(design.dotsColor, bg);
  const contrastTone = contrastRatio >= 7 ? 'text-ok' : contrastRatio >= 4.5 ? 'text-warn' : 'text-bad';
  const contrastWord = contrastRatio >= 7 ? 'strong' : contrastRatio >= 4.5 ? 'fair' : 'too low';

  // Raster exports use the live canvas buffer; 300 dpi is the usual print resolution
  const printCm = ((currentBuffer / 300) * 2.54).toFixed(1);
  const cropTone = scanStatus === 'success' ? 'border-ok' : 'border-[var(--crop)]';

  const exportOptions = [
    { ext: 'png', label: 'PNG', hint: `${currentBuffer} px, transparent background` },
    { ext: 'svg', label: 'SVG', hint: 'Vector, sharp at any size' },
    { ext: 'jpeg', label: 'JPEG', hint: `${currentBuffer} px, smaller file` },
    { ext: 'webp', label: 'WebP', hint: `${currentBuffer} px, for websites` },
  ];

  return (
    <div className="rounded-[14px] border border-line bg-surface">
      <div className="px-3 sm:px-5 pt-4 pb-3 flex items-baseline justify-between">
        <h3 className="text-[15px] font-semibold">Proof</h3>
        <span className="text-xs tabular text-faint" title="File name and fingerprint of this content">qr-{hashPrefix}</span>
      </div>

      {/* Proof sheet: the code with printer crop marks; they turn green once the scan check passes */}
      <div className="mx-3 sm:mx-5 rounded-lg bg-sunken border border-line py-6 sm:py-8 flex justify-center">
        <div className="relative p-[10px] sm:p-[14px]">
          {['top-0 left-0 border-t border-l', 'top-0 right-0 border-t border-r', 'bottom-0 left-0 border-b border-l', 'bottom-0 right-0 border-b border-r'].map((pos) => (
            <span key={pos} aria-hidden="true" className={cx('absolute w-3 h-3 transition-colors', pos, cropTone)} />
          ))}
          <PreviewFrame design={design}>
            <div ref={containerRef} className="relative overflow-hidden w-full h-full">
              <div
                ref={qrRef}
                id="preview-qr-container"
                className="absolute top-0 left-0"
                style={{
                  width: currentBuffer,
                  height: currentBuffer,
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left',
                  backgroundColor: design.backgroundColor,
                }}
              />
            </div>
            {scriptState !== 'ready' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface/95 text-center px-6">
                {scriptState === 'loading' ? (
                  <>
                    <Loader2 size={22} className="animate-spin mb-2 text-muted" />
                    <span className="text-[13px] text-muted">Loading the QR engine…</span>
                  </>
                ) : (
                  <>
                    <AlertCircle size={22} className="mb-2 text-bad" />
                    <span className="text-[13px] text-bad">The QR engine couldn’t load. Check your connection.</span>
                    <button onClick={() => window.location.reload()} className="mt-2 text-[13px] font-medium text-accent underline underline-offset-2">Reload</button>
                  </>
                )}
              </div>
            )}
            {showInvalid && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface/95 text-center px-6">
                <AlertCircle size={22} className="text-bad mb-2" />
                <span className="text-[13px] text-bad">{validation.message}</span>
              </div>
            )}
          </PreviewFrame>
        </div>
      </div>

      <dl className="mx-3 sm:mx-5 mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
        <dt className="text-muted">Scan check</dt>
        <dd aria-live="polite" className="flex items-center gap-1.5">
          {scanStatus === 'success' && <><Check size={14} className="text-ok" /><span className="text-ok font-medium">Reads correctly</span></>}
          {scanStatus === 'warning' && <><AlertCircle size={14} className="text-warn" /><span className="text-warn font-medium">Couldn’t confirm. Test it with your phone camera.</span></>}
          {scanStatus === null && <><Loader2 size={14} className="animate-spin text-faint" /><span className="text-muted">Checking…</span></>}
        </dd>
        <dt className="text-muted">Contrast</dt>
        <dd className={cx('tabular', contrastTone)}>{contrastRatio.toFixed(1)} : 1, {contrastWord}</dd>
        <dt className="text-muted">Print size</dt>
        <dd className="tabular">{printCm} cm wide at 300 dpi</dd>
        <dt className="text-muted">Error correction</dt>
        <dd>{design.logoUrl ? 'High, to make room for the logo' : 'Medium'}</dd>
      </dl>

      <div className="p-3 sm:p-5 pt-5 space-y-2">
        <div className="relative" ref={menuRef}>
          <div className="flex">
            <button
              onClick={() => onDownload('png')}
              disabled={scriptState !== 'ready'}
              className="flex-1 h-11 rounded-l-lg bg-accent text-on-accent font-semibold text-[15px] hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              <Download size={17} /> Download PNG
            </button>
            <button
              onClick={() => setExportMenu(v => !v)}
              disabled={scriptState !== 'ready'}
              aria-label="Other formats"
              aria-expanded={exportMenu}
              className="h-11 w-11 rounded-r-lg bg-accent text-on-accent border-l border-on-accent/25 hover:bg-accent-hover disabled:opacity-50 transition-colors flex items-center justify-center"
            >
              <ChevronDown size={16} className={cx('transition-transform', exportMenu && 'rotate-180')} />
            </button>
          </div>
          {exportMenu && (
            <div role="menu" className="absolute left-0 right-0 top-full mt-1.5 rounded-lg border border-line bg-surface overflow-hidden z-10 shadow-[0_8px_24px_-8px_rgba(28,34,48,0.25)]">
              {exportOptions.map(opt => (
                <button
                  key={opt.ext}
                  role="menuitem"
                  onClick={() => { onDownload(opt.ext); setExportMenu(false); }}
                  className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-sunken transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-sm font-medium">
                    <FileImage size={15} className="text-muted" /> {opt.label}
                  </span>
                  <span className="text-xs text-faint">{opt.hint}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onCopy}
            disabled={scriptState !== 'ready' || copyState === 'copying'}
            className={cx('h-10 rounded-lg border text-[13px] font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50',
              copyState === 'copied' ? 'border-ok/40 text-ok'
                : copyState === 'error' ? 'border-bad/40 text-bad'
                  : 'border-line text-ink hover:border-line-strong hover:bg-sunken')}
          >
            {copyState === 'copying' && <><Loader2 size={14} className="animate-spin" /> Copying</>}
            {copyState === 'copied' && <><Check size={14} /> Copied</>}
            {copyState === 'error' && <><AlertCircle size={14} /> Copy failed</>}
            {copyState === 'idle' && <><Copy size={14} /> Copy image</>}
          </button>
          <button
            onClick={onVerifyOpen}
            className="h-10 rounded-lg border border-line text-[13px] font-medium text-ink hover:border-line-strong hover:bg-sunken transition-colors flex items-center justify-center gap-1.5"
          >
            <ShieldCheck size={14} /> Verify a scan
          </button>
        </div>

        <PrintSimulator mainCanvasRef={qrRef} />
      </div>
    </div>
  );
});
