/* ═══════════════════════════════════════════════════════════════════════════
   CUSTOM HOOKS
   ═══════════════════════════════════════════════════════════════════════════ */

import { useState, useEffect, useRef, useMemo } from 'react';
import jsQR from 'jsqr';
import { computeSha256, buildQrOptions, getQrCapacityInfo, DEFAULT_MARGIN } from './constants';

const CDN_URL = 'https://cdn.jsdelivr.net/npm/qr-code-styling@1.5.0/lib/qr-code-styling.js';

const SCAN_RES = 400;
const SCAN_DEBOUNCE = 500;

/* ─── Standalone Canvas QR Detector (BarcodeDetector + jsQR Fallback) ─── */
export async function scanQRFromCanvas(sourceCanvas) {
  if (!sourceCanvas || !sourceCanvas.width || sourceCanvas.width === 0) return false;

  const scanCanvas = document.createElement('canvas');
  scanCanvas.width = SCAN_RES;
  scanCanvas.height = SCAN_RES;
  const ctx = scanCanvas.getContext('2d');

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, SCAN_RES, SCAN_RES);
  ctx.drawImage(sourceCanvas, 0, 0, SCAN_RES, SCAN_RES);

  let detected = false;

  // 1. Try native BarcodeDetector API (pass scanCanvas element directly)
  if ('BarcodeDetector' in window) {
    try {
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const results = await detector.detect(scanCanvas);
      if (results && results.length > 0) {
        detected = true;
      }
    } catch {
      // Fall through to jsQR fallback
    }
  }

  // 2. CPU fallback with jsQR
  if (!detected) {
    try {
      const imageData = ctx.getImageData(0, 0, SCAN_RES, SCAN_RES);
      const code = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert',
      });
      if (code) detected = true;
    } catch (e) {
      console.warn('jsQR scan failed:', e);
    }
  }

  return detected;
}

/* ─── Live Scannability Indicator Hook ───
   `scanKey` changes whenever the QR changes. The result is tied to the key it
   was measured for, so a stale result is never shown (status is null while a
   new scan is pending). */
export function useScanTest(containerRef, scanKey) {
  const [result, setResult] = useState({ key: null, status: null });

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      const container = containerRef.current;
      if (!container) return;
      const sourceCanvas = container.querySelector('canvas');
      if (!sourceCanvas || sourceCanvas.width === 0) return;

      const detected = await scanQRFromCanvas(sourceCanvas);
      if (active) setResult({ key: scanKey, status: detected ? 'success' : 'warning' });
    }, SCAN_DEBOUNCE);

    return () => { active = false; clearTimeout(timer); };
  }, [containerRef, scanKey]);

  return result.key === scanKey ? result.status : null;
}

/* ─── Content Hashing Hook (Debounced at ~280ms) ─── */
export function useContentHash(qrData, delay = 280) {
  const [hashData, setHashData] = useState({ fullHash: '', hashPrefix: '00000000' });

  useEffect(() => {
    let isCurrent = true;

    const timer = setTimeout(async () => {
      const { fullHash, prefix } = await computeSha256(qrData);
      if (isCurrent) {
        setHashData({ fullHash, hashPrefix: prefix });
      }
    }, delay);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [qrData, delay]);

  return hashData;
}

/* ─── Script Loader with retry ─── */
export function useScriptLoader(src, globalName, maxRetries = 2) {
  const [state, setState] = useState(() =>
    (typeof window !== 'undefined' && window[globalName]) ? 'ready' : 'loading'
  );
  const retryCount = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Already loaded: the initial state is 'ready'
    if (window[globalName]) return;

    const loadScript = () => {
      const selector = `script[data-src="${src}"]`;
      let script = document.querySelector(selector);

      // A script tag that failed to load never retries by itself: replace it
      if (script && retryCount.current > 0) {
        script.remove();
        script = null;
      }

      if (!script) {
        script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.dataset.src = src;
        if (src === CDN_URL) {
          script.integrity = 'sha384-CHvehSuS0IW8Qj9IlAETJXbHf/SEi62VXMgODXi9p3CC3NUIuThj1Y0uAFnl30VB';
          script.crossOrigin = 'anonymous';
        }
        document.body.appendChild(script);
      }

      const onLoad = () => { setState('ready'); retryCount.current = 0; };
      const onError = () => {
        if (retryCount.current < maxRetries) {
          retryCount.current += 1;
          setTimeout(loadScript, 1000 * retryCount.current);
        } else {
          setState('error');
        }
      };

      script.addEventListener('load', onLoad);
      script.addEventListener('error', onError);
      return () => {
        script.removeEventListener('load', onLoad);
        script.removeEventListener('error', onError);
      };
    };

    return loadScript();
  }, [src, globalName, maxRetries]);

  return state;
}

/* ─── Auto-Scaling Preview Hook (ResizeObserver + transform: scale) ─── */
export function useAutoScale(containerRef, bufferWidth, bufferHeight) {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !bufferWidth || bufferWidth === 0) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const containerW = entry.contentBoxSize?.[0]?.inlineSize ?? entry.contentRect.width;
      if (containerW > 0) {
        const newScale = Math.min(1, containerW / bufferWidth);
        setScale(newScale);
      }
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, [containerRef, bufferWidth]);

  const wrapperHeight = (bufferHeight || 800) * scale;
  return { scale, wrapperHeight };
}

/* ─── QR Code with debounced updates ─── */
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function useQR({ scriptReady, data, design }) {
  const containerRef = useRef(null);
  const instanceRef = useRef(null);
  const [ready, setReady] = useState(false);

  // Requirement: Explicit 2x Ultra HD buffer size (800px to 2400px)
  const bufferSize = useMemo(() => Math.max(800, (design.size || 300) * 2), [design.size]);
  // `??` (not `||`) so a margin of 0 is respected
  const proportionalMargin = useMemo(() => Math.round((design.margin ?? DEFAULT_MARGIN) * (bufferSize / Math.max(1, design.size || 300))), [design.margin, design.size, bufferSize]);
  const logoMargin = useMemo(() => Math.round(16 * (bufferSize / 800)), [bufferSize]);

  const options = useMemo(
    () => buildQrOptions({ data, design, width: bufferSize, margin: proportionalMargin, logoMargin }),
    [data, design, bufferSize, proportionalMargin, logoMargin]
  );

  // Debounced QR update (150ms after the last change)
  useEffect(() => {
    if (!scriptReady) return undefined;

    const render = () => {
      const container = containerRef.current;
      if (!window.QRCodeStyling || !container) return;

      // Check real UTF-8 size against the capacity of the error-correction level in use
      const cap = getQrCapacityInfo(data || ' ', Boolean(options.image));
      if (!cap.fits) {
        instanceRef.current = null;
        container.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:center;min-height:240px;flex-direction:column;color:#f87171;font-family:monospace;font-size:11px;text-align:center;padding:20px;">
            <div style="margin-bottom:8px;">⚠️</div>
            <div>Data too large for a QR code</div>
            <div style="opacity:0.7;margin-top:4px;">${escapeHtml(cap.bytes)} / ${escapeHtml(cap.max)} bytes${cap.level === 'H' ? ' (with logo)' : ''}</div>
            <div style="opacity:0.7;margin-top:4px;">${cap.level === 'H' ? 'Remove the logo or shorten the content' : 'Shorten the content'}</div>
          </div>
        `;
        setReady(false);
        return;
      }

      try {
        container.innerHTML = '';
        const instance = new window.QRCodeStyling(options);
        instance.append(container);
        instanceRef.current = instance;

        // Apply crisp-edges class and imageSmoothing settings
        const canvas = container.querySelector('canvas');
        if (canvas) {
          canvas.classList.add('qr-canvas');
          const ctx = canvas.getContext('2d');
          // Disable smoothing for sharp QR matrix blocks; enable only for logo overlays
          if (ctx) ctx.imageSmoothingEnabled = Boolean(options.image);
        }

        setReady(true);
      } catch (e) {
        console.error('QR render failed:', e);
        instanceRef.current = null;
        container.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:center;min-height:240px;color:#f87171;font-family:monospace;font-size:11px;text-align:center;padding:20px;">
            ⚠️ Could not generate this QR code
          </div>
        `;
        setReady(false);
      }
    };

    const timer = setTimeout(render, 150);
    return () => clearTimeout(timer);
  }, [options, data, scriptReady]);

  return { containerRef, instance: instanceRef, ready, bufferSize };
}

/* ─── Hotkeys ─── */
export function useHotkeys(map) {
  useEffect(() => {
    const handler = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      for (const combo in map) {
        const [m, k] = combo.split('+');
        if (m === 'mod' && mod && key === k) {
          const target = e.target;
          if (k === 'c' && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) continue;
          e.preventDefault();
          map[combo]();
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [map]);
}

/* ─── Intersection Observer for lazy loading ─── */
export function useInView(options = {}) {
  const ref = useRef(null);
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsInView(true);
        observer.disconnect();
      }
    }, { threshold: 0.1, ...options });
    observer.observe(el);
    return () => observer.disconnect();
  }, [options]);

  return { ref, isInView };
}

