import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { QrCode, X, Check, AlertCircle } from 'lucide-react';
import { useStore, DEFAULT_INPUTS, DEFAULT_DESIGN } from './store';
import { useScriptLoader, useQR, useHotkeys, useContentHash } from './hooks.js';
import { useToast, ThemeContext } from './contexts.js';
import { ToastProvider } from './components/ToastProvider.jsx';
import { FORMATTERS, validate, encodeState, decodeState, uid, getInitialsSvg, computeSha256, injectSvgHashComment, compressLogo, decodeB64Json, safeHttpUrl, buildQrOptions, mergeKnown, getQrCapacityInfo, DEFAULT_MARGIN } from './constants.js';
import { cx } from './utils.js';
import { getFrameLayout, composeFramedSvg, drawFramedCanvas } from './frame.js';
import { HeaderBar } from './sections/HeaderBar';
import { AIEngine } from './sections/AIEngine';
import { TabBar } from './sections/TabBar';
import { ContentEditor } from './sections/ContentEditor';
import { Designer } from './sections/Designer';
import { PreviewPanel } from './sections/PreviewPanel';
import { HistoryDrawer } from './sections/HistoryDrawer';

const CDN_URL = 'https://cdn.jsdelivr.net/npm/qr-code-styling@1.5.0/lib/qr-code-styling.js';

/* ─── Verification Modal (Full 64-character SHA-256 Hash Comparison) ─── */
function VerificationModal({ open, onClose, currentHash, currentPrefix }) {
  const [scannedInput, setScannedInput] = useState('');
  const [scannedResult, setScannedResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const onVerify = useCallback(async () => {
    if (!scannedInput.trim()) return;
    setLoading(true);
    const { fullHash, prefix } = await computeSha256(scannedInput.trim());
    const isMatch = fullHash.length > 0 && fullHash === currentHash;
    setScannedResult({ fullHash, prefix, isMatch });
    setLoading(false);
  }, [scannedInput, currentHash]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50" role="dialog" aria-modal="true" aria-labelledby="verify-title">
      <div className="w-full max-w-lg rounded-[14px] border border-line bg-surface text-ink p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="verify-title" className="text-lg font-semibold">Verify a scan</h2>
            <p className="mt-1 text-sm text-muted">Scan the printed code with your phone, paste what it read, and check that it matches what you made here.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg hover:bg-sunken text-muted">
            <X size={18} />
          </button>
        </div>

        <div>
          <label htmlFor="verify-input" className="text-[13px] font-medium text-muted block mb-1.5">Scanned text or link</label>
          <textarea
            id="verify-input"
            rows={3}
            dir="auto"
            value={scannedInput}
            onChange={(e) => setScannedInput(e.target.value)}
            placeholder="Paste exactly what your phone showed"
            className="w-full rounded-lg border bg-surface border-line text-ink placeholder:text-faint focus:border-accent focus:ring-2 focus:ring-accent/20 p-3 text-sm outline-none transition-colors"
          />
        </div>

        <button
          onClick={onVerify}
          disabled={loading || !scannedInput.trim()}
          className="w-full h-10 rounded-lg font-semibold text-sm bg-accent hover:bg-accent-hover text-on-accent disabled:opacity-50 transition-colors"
        >
          {loading ? 'Checking…' : 'Check match'}
        </button>

        {scannedResult && (
          <p className={cx('flex items-center gap-2 text-sm font-medium', scannedResult.isMatch ? 'text-ok' : 'text-bad')}>
            {scannedResult.isMatch ? <Check size={16} /> : <AlertCircle size={16} />}
            {scannedResult.isMatch ? 'Match. The printed code holds exactly this content.' : 'No match. The scanned content is different from this code.'}
          </p>
        )}

        <details className="text-[13px] text-muted">
          <summary className="cursor-pointer hover:text-ink">Fingerprint details</summary>
          <p className="mt-2">This code’s SHA-256 fingerprint (file names start with qr-{currentPrefix}):</p>
          <p className="mt-1 p-2.5 rounded-lg bg-sunken border border-line tabular text-xs break-all text-ink">{currentHash || 'Computing…'}</p>
          {scannedResult && !scannedResult.isMatch && (
            <p className="mt-2 tabular text-xs break-all">Scanned: {scannedResult.fullHash}</p>
          )}
        </details>
      </div>
    </div>
  );
}

/* ─── Bio Viewer (for social profile QR scans) ─── */
const handle = (v) => encodeURIComponent(String(v).trim().replace(/^@/, ''));

function BioViewer({ hash }) {
  // The page content comes from the link itself, so treat every field as untrusted
  const data = useMemo(() => {
    const parsed = decodeB64Json(hash.slice(5));
    return parsed && typeof parsed === 'object' ? parsed : null;
  }, [hash]);

  if (!data) return <div className="flex items-center justify-center min-h-screen text-muted font-sans">Invalid or missing bio link</div>;

  const str = (v) => (typeof v === 'string' ? v : '');
  const avatar = safeHttpUrl(str(data.av));
  const name = str(data.n);
  const bio = str(data.b);

  const links = [
    safeHttpUrl(str(data.fb)) && { name: 'Facebook', url: safeHttpUrl(str(data.fb)), c: '#1877F2' },
    str(data.wa).replace(/\D/g, '') && { name: 'WhatsApp', url: `https://wa.me/${str(data.wa).replace(/\D/g, '')}`, c: '#25D366' },
    str(data.ig).trim() && { name: 'Instagram', url: `https://instagram.com/${handle(data.ig)}`, c: '#E4405F' },
    str(data.x).trim() && { name: 'X', url: `https://x.com/${handle(data.x)}`, c: '#000000' },
    safeHttpUrl(str(data.in)) && { name: 'LinkedIn', url: safeHttpUrl(str(data.in)), c: '#0077b5' },
    safeHttpUrl(str(data.yt)) && { name: 'YouTube', url: safeHttpUrl(str(data.yt)), c: '#FF0000' },
  ].filter(Boolean);

  return (
    <div className="min-h-screen flex flex-col items-center py-12 px-4 bg-sunken font-sans text-ink">
      <div className="w-full max-w-md bg-surface rounded-[14px] p-8 flex flex-col items-center">
        {avatar ? (
          <img
            src={avatar}
            referrerPolicy="no-referrer"
            alt="Avatar"
            className="w-28 h-28 md:w-32 md:h-32 rounded-full mb-4 border-4 border-surface object-cover ring-1 ring-line"
            style={{ imageRendering: 'auto' }}
            onError={(e) => { e.target.style.display = 'none'; }}
          />
        ) : (
          <div className="w-28 h-28 md:w-32 md:h-32 rounded-full bg-accent flex items-center justify-center text-on-accent text-4xl font-bold mb-4 uppercase ring-4 ring-accent/20">
            {Array.from(name || '?')[0]}
          </div>
        )}
        <h1 dir="auto" className="text-2xl font-bold mb-2 text-center">{name || 'My Links'}</h1>
        {bio && <p dir="auto" className="text-muted text-center mb-8 whitespace-pre-wrap">{bio}</p>}

        <div className="w-full flex flex-col gap-3">
          {links.map((l, idx) => (
            <a key={idx} href={l.url} rel="noopener noreferrer" style={{ background: l.c }}
              className="flex items-center p-4 rounded-lg text-on-accent font-semibold transition-transform hover:-translate-y-1 hover:brightness-110">
              <div className="flex-grow text-center">{l.name}</div>
            </a>
          ))}
        </div>
      </div>
      <div className="mt-auto pt-8 text-xs font-medium text-muted">Powered by QR Architect AI</div>
    </div>
  );
}

/* ─── App Store Smart Redirect (for App QR codes with both iOS and Android links) ─── */
const APP_STORE_HOSTS = /(^|\.)(apple\.com|play\.google\.com|google\.com|onelink\.me|app\.link|page\.link|apps\.samsung\.com|appgallery\.huawei\.com)$/i;

function AppRedirect({ hash }) {
  const target = useMemo(() => {
    const parsed = decodeB64Json(hash.slice(5));
    const ios = safeHttpUrl(typeof parsed?.i === 'string' ? parsed.i : '');
    const android = safeHttpUrl(typeof parsed?.a === 'string' ? parsed.a : '');
    return { ios, android };
  }, [hash]);

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isAndroid = /android/i.test(ua);
  // iPadOS reports itself as Mac; touch support tells them apart
  const isIOS = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const autoTarget = isAndroid ? target.android : isIOS ? target.ios : '';
  // Only auto-redirect to known store hosts; anything else needs a tap
  const canAuto = (() => {
    try { return Boolean(autoTarget) && APP_STORE_HOSTS.test(new URL(autoTarget).hostname); } catch { return false; }
  })();

  useEffect(() => {
    if (canAuto) window.location.replace(autoTarget);
  }, [canAuto, autoTarget]);

  if (!target.ios && !target.android) {
    return <div className="flex items-center justify-center min-h-screen text-muted font-sans">Invalid or missing app link</div>;
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center py-12 px-4 bg-sunken font-sans text-ink">
      <div className="w-full max-w-sm bg-surface rounded-[14px] p-8 flex flex-col items-center gap-3">
        <h1 className="text-xl font-bold mb-2 text-center">{canAuto ? 'Opening the app store…' : 'Get the app'}</h1>
        {target.ios && (
          <a href={target.ios} rel="noopener noreferrer" className="w-full text-center p-4 rounded-lg bg-black text-on-accent font-semibold">App Store (iPhone / iPad)</a>
        )}
        {target.android && (
          <a href={target.android} rel="noopener noreferrer" className="w-full text-center p-4 rounded-lg bg-ok text-on-accent font-semibold">Google Play (Android)</a>
        )}
      </div>
      <div className="mt-auto pt-8 text-xs font-medium text-muted">Powered by QR Architect AI</div>
    </div>
  );
}

/* ─── Main App ─── */
function AppInner() {
  const store = useStore();
  const toast = useToast();
  const aiInputRef = useRef(null);
  const [workspaceMode, setWorkspaceMode] = useState('content'); // 'content' | 'design' | 'ai'
  const [copyState, setCopyState] = useState('idle');
  const [historyOpen, setHistoryOpen] = useState(false);

  const [verifyOpen, setVerifyOpen] = useState(false);
  // Uploaded logo before background removal (kept in memory only)
  const [logoOriginal, setLogoOriginal] = useState(null);
  const [bgBusy, setBgBusy] = useState(null);
  const scriptState = useScriptLoader(CDN_URL, 'QRCodeStyling');

  const qrData = useMemo(() => FORMATTERS[store.activeTab](store.inputs), [store.activeTab, store.inputs]);
  const validation = useMemo(() => validate[store.activeTab](store.inputs), [store.activeTab, store.inputs]);

  // Requirement: Debounced SHA-256 Content Hash over NFC-normalized string payload
  const { fullHash, hashPrefix } = useContentHash(qrData, 280);

  const effectiveDesign = useMemo(() => {
    if (store.activeTab === 'vcard' && !store.design.logoUrl) {
      return { ...store.design, logoUrl: getInitialsSvg(store.inputs.firstName, store.inputs.lastName) };
    }
    return store.design;
  }, [store.design, store.activeTab, store.inputs.firstName, store.inputs.lastName]);

  const capacity = useMemo(
    () => getQrCapacityInfo(qrData, Boolean(effectiveDesign.logoUrl)),
    [qrData, effectiveDesign.logoUrl]
  );

  const { containerRef: desktopContainerRef, instance: desktopInstance, bufferSize: desktopBufferSize } = useQR({ 
    scriptReady: scriptState === 'ready', 
    data: qrData, 
    design: effectiveDesign 
  });

  const { containerRef: mobileContainerRef, instance: mobileInstance } = useQR({ 
    scriptReady: scriptState === 'ready', 
    data: qrData, 
    design: effectiveDesign 
  });

  // Load from URL hash on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.hash.length > 1 && !window.location.hash.startsWith('#bio:') && !window.location.hash.startsWith('#app:')) {
      const decoded = decodeState(window.location.hash.slice(1));
      if (decoded?.inputs && decoded?.design) {
        store.setInputs(mergeKnown(DEFAULT_INPUTS, decoded.inputs));
        store.setDesignObj(mergeKnown(DEFAULT_DESIGN, decoded.design));
        if (FORMATTERS[decoded.tab]) store.setTab(decoded.tab);
        toast.info('Restored from shared link');
        window.history.replaceState(null, '', window.location.pathname);
      }
    }
    // Runs once on first load only; re-running it when store/toast change would re-apply the link
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onInputChange = useCallback((e) => {
    const { name, value, type, checked } = e.target;
    store.pushUndo();
    store.setInput(name, type === 'checkbox' ? checked : value);
  }, [store]);

  const onDesignChange = useCallback((name, value) => {
    store.pushUndo();
    store.setDesign(name, value);
  }, [store]);

  const onApplyPreset = useCallback((p) => {
    store.pushUndo();
    store.applyPreset(p);
    toast.info(`Applied "${p.name}" preset`);
  }, [store, toast]);

  const onLogoUpload = useCallback(async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      toast.info('Optimizing image…');
      const { dataUrl } = await compressLogo(file);
      store.pushUndo();
      store.setDesign('logoUrl', dataUrl);
      setLogoOriginal(dataUrl);
      toast.success('Image added to the QR code');
    } catch (err) {
      console.error('Logo processing failed:', err);
      toast.error('Failed to process logo image');
    }
  }, [store, toast]);

  // Background removal always starts from the uploaded image, so trying a
  // different tolerance never compounds earlier cuts.
  const onRemoveLogoBackground = useCallback(async (mode, tolerance) => {
    if (!store.design.logoUrl) return;
    const source = logoOriginal || store.design.logoUrl;
    setBgBusy(mode);
    try {
      if (mode === 'photo') toast.info('Finding the person in the photo…');
      const { removePlainBackground, removePhotoBackground } = await import('./bgremove.js');
      const result = mode === 'photo'
        ? await removePhotoBackground(source)
        : await removePlainBackground(source, tolerance);
      if (!logoOriginal) setLogoOriginal(source);
      store.pushUndo();
      store.setDesign('logoUrl', result);
      toast.success('Background removed');
    } catch (err) {
      console.error('Background removal failed:', err);
      toast.error(err?.message && err.message.length < 80 ? err.message : 'Could not remove the background');
    } finally {
      setBgBusy(null);
    }
  }, [logoOriginal, store, toast]);

  const onRestoreLogo = useCallback(() => {
    if (!logoOriginal) return;
    store.pushUndo();
    store.setDesign('logoUrl', logoOriginal);
  }, [logoOriginal, store]);

  // Requirement: Redact Wi-Fi passwords in history for privacy & shoulder-surfing prevention
  const addToHistory = useCallback(() => {
    const isWifi = store.activeTab === 'wifi';
    const redactedInputs = isWifi ? { ...store.inputs, password: '' } : store.inputs;
    const redactedData = isWifi
      ? FORMATTERS.wifi({ ...store.inputs, password: '********' })
      : qrData;

    const item = {
      id: uid(),
      timestamp: Date.now(),
      tab: store.activeTab,
      data: redactedData,
      inputs: redactedInputs,
      // Uploaded logos are large data URLs; keeping them in every history entry
      // quickly fills browser storage. Short logo links are kept.
      design: store.design.logoUrl?.startsWith('data:') && store.design.logoUrl.length > 2000
        ? { ...store.design, logoUrl: '' }
        : store.design,
    };
    store.addHistory(item);
  }, [store, qrData]);

  const onRestoreHistory = useCallback((item) => {
    store.restoreFromHistory(item);
    if (item.tab === 'wifi') {
      toast.info('Restored Wi-Fi settings (password excluded for privacy)');
    } else {
      toast.success('Restored from history');
    }
  }, [store, toast]);

  // Requirement: Dedicated SVG QRCodeStyling instance to guarantee all 3 corner patterns are unclipped & fully visible
  // Plain function (not useCallback): it reads the QR instance refs at click time.
  // The live QR canvas (2× buffer) used for raster exports and copying
  const getQrCanvas = () => {
    const activeInstance = desktopInstance.current || mobileInstance.current;
    if (activeInstance?._canvas?.nodeName === 'CANVAS') return activeInstance._canvas;
    return desktopContainerRef.current?.querySelector('canvas') || mobileContainerRef.current?.querySelector('canvas') || null;
  };

  const saveBlob = (blob, name) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  };

  const canvasToBlob = (canvas, type, quality) => new Promise((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error('toBlob failed'))), type, quality));

  // Plain function (not useCallback): it reads the QR instance refs at click time.
  const onDownload = async (ext) => {
    if (!capacity.fits) {
      toast.error('Content is too large for a QR code');
      return;
    }
    if (scriptState !== 'ready') return;
    try {
      const fileName = `qr-${hashPrefix || '00000000'}`;
      if (ext === 'svg') {
        const targetSize = effectiveDesign.size || 300;
        const targetMargin = effectiveDesign.margin ?? DEFAULT_MARGIN;

        // Same options as the preview (incl. vCard initials logo and UTF-8 data), at the chosen size
        const svgOptions = buildQrOptions({
          data: qrData,
          design: effectiveDesign,
          width: targetSize,
          margin: targetMargin,
          logoMargin: Math.round(16 * (targetSize / 800)),
        });

        const svgInstance = new window.QRCodeStyling(svgOptions);
        const rawBlob = await svgInstance.getRawData('svg');
        const qrSvgText = await rawBlob.text();

        // Wrap in the "scan me" frame (if any) at the same layout as the preview
        const framed = composeFramedSvg(getFrameLayout(effectiveDesign, targetSize), qrSvgText);
        const commentInjected = injectSvgHashComment(framed, fullHash);
        saveBlob(new Blob([commentInjected], { type: 'image/svg+xml' }), `${fileName}.svg`);
      } else {
        const qrCanvas = getQrCanvas();
        if (!qrCanvas) throw new Error('QR canvas not found');
        const layout = getFrameLayout(effectiveDesign, qrCanvas.width);
        // JPEG has no transparency: put white behind anything transparent
        const out = drawFramedCanvas(layout, qrCanvas, { opaqueBackground: ext === 'jpeg' ? '#ffffff' : null });
        const blob = await canvasToBlob(out, `image/${ext}`, ext === 'png' ? undefined : 0.92);
        saveBlob(blob, `${fileName}.${ext === 'jpeg' ? 'jpg' : ext}`);
      }
      addToHistory();
      store.incrementStats();
      toast.success(`Exported as ${ext.toUpperCase()} (${fileName})`);
    } catch (err) {
      toast.error('Export failed');
      console.error(err);
    }
  };

  // Plain function (not useCallback): it reads the QR instance refs at click time.
  const onCopy = async () => {
    if (scriptState !== 'ready') return;
    setCopyState('copying');
    try {
      const qrCanvas = getQrCanvas();
      if (!qrCanvas) throw new Error('Canvas not found');
      if (!navigator.clipboard || !window.ClipboardItem) throw new Error('Clipboard API unavailable');
      const out = drawFramedCanvas(getFrameLayout(effectiveDesign, qrCanvas.width), qrCanvas);
      const blob = await canvasToBlob(out, 'image/png');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopyState('copied');
      addToHistory();
      toast.success('QR copied to clipboard');
      setTimeout(() => setCopyState('idle'), 1800);
    } catch (err) {
      console.error(err);
      setCopyState('error');
      toast.error('Clipboard unavailable');
      setTimeout(() => setCopyState('idle'), 2000);
    }
  };

  const onShare = useCallback(async () => {
    let safeInputs = { ...store.inputs };
    if (store.activeTab === 'wifi') safeInputs.password = '';
    let safeDesign = { ...store.design };
    if (safeDesign.logoUrl && safeDesign.logoUrl.length > 2000) safeDesign.logoUrl = '';
    const snapshot = { inputs: safeInputs, design: safeDesign, tab: store.activeTab };
    const hash = encodeState(snapshot);
    const url = `${window.location.origin}${window.location.pathname}#${hash}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Shareable link copied');
    } catch {
      toast.error('Could not copy link');
    }
  }, [store, toast]);

  const hotkeys = useMemo(() => ({
    'mod+k': () => aiInputRef.current?.focus(),
    'mod+/': () => store.toggleDark(),
  }), [store]);
  useHotkeys(hotkeys);

  // Keyboard shortcuts call the latest handlers without re-subscribing every render
  const shortcutHandlers = useRef({ onCopy, onDownload });
  useEffect(() => {
    shortcutHandlers.current = { onCopy, onDownload };
  });
  useEffect(() => {
    const handler = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || !e.shiftKey) return;
      if (e.key.toLowerCase() === 'c') { e.preventDefault(); shortcutHandlers.current.onCopy(); }
      if (e.key.toLowerCase() === 'd') { e.preventDefault(); shortcutHandlers.current.onDownload('png'); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Semantic tokens (see index.css): light and dark differ only in CSS variables
  const theme = useMemo(() => ({
    isDark: store.isDark,
    glass: 'bg-surface border-line',
    glassSoft: 'bg-sunken border-line',
    textMuted: 'text-muted',
    textDim: 'text-faint',
    borderSoft: 'border-line',
  }), [store.isDark]);

  // Put the theme class on <html> so the page background and portals follow it
  useEffect(() => {
    document.documentElement.classList.toggle('dark', store.isDark);
  }, [store.isDark]);

  // On phones, hide the "jump to preview" button while the preview is on screen
  const mobilePreviewRef = useRef(null);
  const [mobilePreviewVisible, setMobilePreviewVisible] = useState(false);
  useEffect(() => {
    const el = mobilePreviewRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => setMobilePreviewVisible(entry.isIntersecting), { threshold: 0.05 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const workspaceModes = [
    { id: 'content', label: 'Content' },
    { id: 'design', label: 'Design' },
    { id: 'ai', label: 'Theme ideas' },
  ];

  return (
    <ThemeContext.Provider value={theme}>
      <div className="min-h-screen font-sans text-ink bg-paper">
        <HeaderBar
          scriptState={scriptState}
          isDark={store.isDark}
          toggleDark={store.toggleDark}
          onShare={onShare}
          onReset={store.resetAll}
          onHistoryToggle={() => setHistoryOpen(v => !v)}
          historyCount={store.history.length}
          onUndo={store.undo}
          onRedo={store.redo}
          canUndo={store.undoStack.length > 0}
          canRedo={store.redoStack.length > 0}
        />

        <main className="max-w-screen-2xl mx-auto px-4 sm:px-6 pb-10">
          {/* Bilingual title: the same promise in both languages the tool is built for */}
          <div className="py-8 md:py-10 grid gap-3 md:grid-cols-2 md:items-end border-b border-line mb-6">
            <div>
              <h2 className="text-[34px] md:text-[44px] font-semibold leading-[1.05] tracking-[-0.02em]">
                QR codes, ready to print.
              </h2>
              <p className="mt-3 max-w-[56ch] text-[15px] leading-relaxed text-muted">
                Menus, links, contact cards, Wi-Fi and events. Style the code, check that it scans, and download it as PNG or SVG.
              </p>
            </div>
            <p lang="ar" dir="rtl" className="text-[30px] md:text-[40px] font-semibold leading-[1.2] text-faint md:text-right">
              رموز QR جاهزة للطباعة
            </p>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8 space-y-5">
              {/* Workspace switcher: plain underline tabs */}
              <div role="tablist" aria-label="Workspace" className="flex gap-6 border-b border-line">
                {workspaceModes.map((m) => (
                  <button
                    key={m.id}
                    role="tab"
                    aria-selected={workspaceMode === m.id}
                    onClick={() => setWorkspaceMode(m.id)}
                    className={cx(
                      '-mb-px pb-3 pt-1 text-[15px] font-medium border-b-2 transition-colors',
                      workspaceMode === m.id
                        ? 'border-accent text-ink'
                        : 'border-transparent text-muted hover:text-ink'
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {workspaceMode === 'content' && (
                <>
                  <TabBar activeTab={store.activeTab} onChange={store.setTab} />
                  <ContentEditor
                    activeTab={store.activeTab}
                    inputs={store.inputs}
                    onInputChange={onInputChange}
                    validation={validation}
                    capacity={capacity}
                  />
                </>
              )}

              {workspaceMode === 'design' && (
                <Designer
                  design={store.design}
                  onDesignChange={onDesignChange}
                  onApplyPreset={onApplyPreset}
                  onLogoUpload={onLogoUpload}
                  onRemoveLogoBackground={onRemoveLogoBackground}
                  onRestoreLogo={onRestoreLogo}
                  logoEdited={Boolean(logoOriginal) && logoOriginal !== store.design.logoUrl}
                  bgBusy={bgBusy}
                  qrInstance={desktopInstance.current || mobileInstance.current}
                />
              )}

              {workspaceMode === 'ai' && (
                <AIEngine
                  design={store.design}
                  onPromptChange={(v) => store.setDesign('aiPrompt', v)}
                  onApplyPatch={store.applyAIPatch}
                  aiState={store.aiState}
                  setAIState={store.setAIState}
                  inputRef={aiInputRef}
                />
              )}
            </div>

            <aside className="hidden xl:block xl:col-span-4 xl:sticky xl:top-20 xl:self-start">
              <PreviewPanel
                design={store.design}
                qrData={qrData}
                validation={validation}
                scriptState={scriptState}
                qrRef={desktopContainerRef}
                bufferSize={desktopBufferSize}
                hashPrefix={hashPrefix}
                onDownload={onDownload}
                onCopy={onCopy}
                copyState={copyState}
                onVerifyOpen={() => setVerifyOpen(true)}
              />
            </aside>
          </div>

          <footer className="mt-12 pt-6 border-t border-line text-[13px] text-faint">
            QR Architect. Codes are made in your browser; nothing you type is uploaded.
          </footer>
        </main>

        <HistoryDrawer
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          history={store.history}
          onRestore={onRestoreHistory}
          onClear={() => { store.clearHistory(); toast.info('History cleared'); }}
        />

        <VerificationModal
          open={verifyOpen}
          onClose={() => setVerifyOpen(false)}
          currentHash={fullHash}
          currentPrefix={hashPrefix}
        />
      </div>

      <div className={cx('xl:hidden fixed bottom-6 right-6 z-50 transition-opacity', mobilePreviewVisible && 'opacity-0 pointer-events-none')}
        aria-hidden={mobilePreviewVisible}>
        <button
          onClick={() => {
            const el = document.getElementById('preview-panel-mobile');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }}
          className="w-14 h-14 bg-accent text-on-accent rounded-full flex items-center justify-center shadow-[0_6px_20px_-6px_rgba(28,34,48,0.45)] active:scale-95 transition-transform"
          aria-label="Scroll to preview"
          tabIndex={mobilePreviewVisible ? -1 : 0}
        >
          <QrCode size={24} />
        </button>
      </div>
      <div id="preview-panel-mobile" ref={mobilePreviewRef} className="xl:hidden px-4 sm:px-6 pb-24 bg-paper">
        <PreviewPanel
          design={store.design}
          qrData={qrData}
          validation={validation}
          scriptState={scriptState}
          qrRef={mobileContainerRef}
          bufferSize={desktopBufferSize}
          hashPrefix={hashPrefix}
          onDownload={onDownload}
          onCopy={onCopy}
          copyState={copyState}
          onVerifyOpen={() => setVerifyOpen(true)}
        />
      </div>
    </ThemeContext.Provider>
  );
}

export default function App() {
  const [hash, setHash] = useState(() => window.location.hash);

  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  if (hash.startsWith('#bio:')) {
    return <BioViewer hash={hash} />;
  }
  if (hash.startsWith('#app:')) {
    return <AppRedirect hash={hash} />;
  }

  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  );
}
