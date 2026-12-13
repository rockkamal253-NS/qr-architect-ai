import { memo, useState, useCallback } from 'react';
import { Printer, ChevronDown, ChevronUp, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useTheme } from '../contexts';
import { scanQRFromCanvas } from '../hooks';
import { cx } from '../utils';

export const PrintSimulator = memo(function PrintSimulator({ mainCanvasRef }) {
  const { textMuted } = useTheme();

  const [isOpen, setIsOpen] = useState(false);
  const [sizeMm, setSizeMm] = useState(20); // default 20mm (2cm)
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState(null); // null | { scannable: boolean, targetPx: number, mm: number }

  const runPrintSimulation = useCallback(async (targetMm = sizeMm) => {
    const container = mainCanvasRef.current;
    if (!container) return;
    const sourceCanvas = container.querySelector('canvas');
    if (!sourceCanvas || sourceCanvas.width === 0) return;

    setTesting(true);
    setResult(null);

    const DPI = 300;
    const mmToInch = 25.4;
    const targetPx = Math.max(20, Math.round((targetMm / mmToInch) * DPI));

    // Downsample main canvas to target print resolution at 300 DPI
    const simCanvas = document.createElement('canvas');
    simCanvas.width = targetPx;
    simCanvas.height = targetPx;
    const ctx = simCanvas.getContext('2d');

    ctx.imageSmoothingEnabled = false; // Sharp downsampling for modules
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetPx, targetPx);
    ctx.drawImage(sourceCanvas, 0, 0, targetPx, targetPx);

    const isScannable = await scanQRFromCanvas(simCanvas);

    setResult({
      scannable: isScannable,
      targetPx,
      mm: targetMm,
    });
    setTesting(false);
  }, [mainCanvasRef, sizeMm]);

  return (
    <div className="mt-2 rounded-lg border border-line">
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left rounded-lg hover:bg-sunken transition-colors"
      >
        <span className="flex items-center gap-2 text-[13px] font-medium">
          <Printer size={15} className="text-muted" /> Will it scan when printed small?
        </span>
        {isOpen ? <ChevronUp size={15} className="text-muted" /> : <ChevronDown size={15} className="text-muted" />}
      </button>

      {isOpen && (
        <div className="px-4 pb-4 space-y-3">
          <p className={cx('text-[13px]', textMuted)}>
            Shrinks the code to a printed width at 300 dpi and tries to read it.
          </p>

          <div className="flex flex-wrap items-center gap-1.5">
            {[10, 20, 30, 50].map((mm) => (
              <button
                key={mm}
                onClick={() => { setSizeMm(mm); runPrintSimulation(mm); }}
                className={cx(
                  'h-8 px-3 text-[13px] tabular font-medium rounded-full border transition-colors',
                  sizeMm === mm
                    ? 'bg-ink text-paper border-ink'
                    : 'bg-surface border-line text-ink hover:border-line-strong'
                )}
              >
                {mm / 10} cm
              </button>
            ))}
            <label className="flex items-center gap-1.5 ml-auto text-[13px] text-muted">
              <input
                type="number"
                min={5}
                max={200}
                value={sizeMm}
                onChange={(e) => setSizeMm(Math.max(5, Math.min(200, parseInt(e.target.value) || 10)))}
                className="w-16 h-8 px-2 text-[13px] tabular rounded-lg border bg-surface border-line text-ink text-center focus:border-accent outline-none"
                aria-label="Width in millimetres"
              />
              mm
            </label>
          </div>

          <button
            onClick={() => runPrintSimulation(sizeMm)}
            disabled={testing}
            className="w-full h-9 rounded-lg text-[13px] font-semibold border border-line text-ink hover:bg-sunken hover:border-line-strong disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5"
          >
            {testing ? <><Loader2 size={13} className="animate-spin" /> Testing…</> : `Test at ${sizeMm} mm`}
          </button>

          {result && (
            result.scannable ? (
              <p className="flex items-start gap-2 text-[13px] font-medium text-ok" aria-live="polite">
                <CheckCircle2 size={16} className="shrink-0 mt-px" />
                Reads at {result.mm} mm wide ({result.targetPx} px at 300 dpi).
              </p>
            ) : (
              <p className="flex items-start gap-2 text-[13px] font-medium text-warn" aria-live="polite">
                <AlertTriangle size={16} className="shrink-0 mt-px" />
                Couldn’t read it at {result.mm} mm. Print it larger or shorten the content.
              </p>
            )
          )}
        </div>
      )}
    </div>
  );
});
