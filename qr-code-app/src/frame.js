/* ═══════════════════════════════════════════════════════════════════════════
   "SCAN ME" FRAME
   One layout drives the live preview (SVG + live canvas), the SVG export and the
   raster exports (Canvas 2D), so what you see is exactly what you download.
   All sizes are derived from S, the size of the QR square itself.
   ═══════════════════════════════════════════════════════════════════════════ */

export const FRAME_STYLES = [
  { value: 'none', label: 'None' },
  { value: 'label', label: 'Text' },
  { value: 'pill', label: 'Pill' },
  { value: 'frame', label: 'Frame' },
  { value: 'card', label: 'Card' },
];

// System font stacks only: exported SVGs and canvases can't load web fonts.
// Tahoma / Segoe UI / Geeza Pro cover Arabic on Windows and Apple devices.
export const FRAME_FONTS = {
  sans: { label: 'Sans', stack: '"Segoe UI", system-ui, -apple-system, Roboto, Tahoma, "Geeza Pro", Arial, sans-serif', weight: 700 },
  serif: { label: 'Serif', stack: 'Georgia, "Times New Roman", "Traditional Arabic", Tahoma, serif', weight: 700 },
  rounded: { label: 'Rounded', stack: '"Arial Rounded MT Bold", "Trebuchet MS", "Segoe UI", Tahoma, "Geeza Pro", sans-serif', weight: 700 },
  mono: { label: 'Mono', stack: 'Consolas, "SF Mono", Menlo, "Courier New", Tahoma, monospace', weight: 700 },
};

export const FRAME_TEXT_SUGGESTIONS = ['Scan me', 'Scan for menu', 'امسح لعرض المنيو', 'امسحني'];

const ARABIC = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
export const isRtlText = (text) => ARABIC.test(text || '');

/* Measure text width at 100px; falls back to an estimate outside the browser */
let measureCtx = null;
const measureAt100 = (text, font) => {
  try {
    if (typeof document !== 'undefined') {
      measureCtx = measureCtx || document.createElement('canvas').getContext('2d');
      measureCtx.font = `${font.weight} 100px ${font.stack}`;
      return measureCtx.measureText(text).width;
    }
  } catch { /* fall through */ }
  return text.length * 58;
};

/**
 * @param {object} design  frameStyle, frameText, framePosition, frameColor, frameTextColor, frameFont, backgroundColor
 * @param {number} S       QR square size in output units
 * @returns layout { width, height, qr: {x, y, size, radius}, shapes: [...], text: {...}|null }
 */
export const getFrameLayout = (design, S) => {
  const style = design.frameStyle || 'none';
  const text = (design.frameText || '').trim();
  const bg = design.backgroundColor === 'transparent' ? null : design.backgroundColor;
  const u = S / 100;
  const font = FRAME_FONTS[design.frameFont] || FRAME_FONTS.sans;
  const top = design.framePosition === 'top';

  if (style === 'none') {
    return { width: S, height: S, qr: { x: 0, y: 0, size: S, radius: 0 }, shapes: [], text: null };
  }

  const fitText = (maxWidth, maxSize) => {
    if (!text) return 0;
    const w = measureAt100(text, font) / 100;
    return Math.max(4 * u, Math.min(maxSize, (maxWidth / Math.max(w, 0.01))));
  };

  if (style === 'label' || style === 'pill') {
    const pad = 5 * u;
    const textH = text ? 17 * u : 0;
    const width = S + pad * 2;
    const height = S + pad * 2 + textH;
    const qrY = top ? pad + textH : pad;
    const cy = top ? pad + textH / 2 + u : pad + S + textH / 2 - u;
    const shapes = [];
    if (bg) shapes.push({ x: 0, y: 0, w: width, h: height, r: 4 * u, fill: bg });

    let fontSize;
    if (style === 'pill' && text) {
      fontSize = fitText(width - 22 * u, 6.2 * u);
      const pillW = Math.min(width - 2 * pad, measureAt100(text, font) / 100 * fontSize + 11 * u);
      const pillH = 12 * u;
      shapes.push({ x: (width - pillW) / 2, y: cy - pillH / 2, w: pillW, h: pillH, r: pillH / 2, fill: design.frameColor });
    } else {
      fontSize = fitText(width - 2 * pad, 8 * u);
    }

    return {
      width, height,
      qr: { x: pad, y: qrY, size: S, radius: 0 },
      shapes,
      text: text ? {
        value: text, x: width / 2, y: cy, size: fontSize, font, rtl: isRtlText(text),
        color: style === 'pill' ? design.frameTextColor : design.frameColor,
      } : null,
    };
  }

  // 'frame' (thin border) and 'card' (thick, rounder): an outer shape in the
  // frame color with the QR on its own background, and a text bar on one side.
  const b = style === 'card' ? 6 * u : 2.6 * u;
  const p = style === 'card' ? 3 * u : 3.5 * u;
  const R = style === 'card' ? 9 * u : 5 * u;
  const textH = text ? 18 * u : b;
  const innerW = S + 2 * p;
  const width = innerW + 2 * b;
  const height = innerW + b + textH;
  const innerY = top ? textH : b;
  const cy = top ? textH / 2 : innerY + innerW + textH / 2;

  const shapes = [
    { x: 0, y: 0, w: width, h: height, r: R, fill: design.frameColor },
    { x: b, y: innerY, w: innerW, h: innerW, r: Math.max(R - b, u), fill: bg || '#ffffff' },
  ];

  return {
    width, height,
    qr: { x: b + p, y: innerY + p, size: S, radius: 0 },
    shapes,
    text: text ? {
      value: text, x: width / 2, y: cy, size: fitText(width - 10 * u, 8.5 * u), font, rtl: isRtlText(text),
      color: design.frameTextColor,
    } : null,
  };
};

/* ─── SVG output ─── */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (v) => Math.round(v * 100) / 100;

const shapesSvg = (layout) => layout.shapes
  .map((s) => `<rect x="${n(s.x)}" y="${n(s.y)}" width="${n(s.w)}" height="${n(s.h)}" rx="${n(s.r)}" fill="${esc(s.fill)}"/>`)
  .join('');

const textSvg = (layout) => {
  const t = layout.text;
  if (!t) return '';
  return `<text x="${n(t.x)}" y="${n(t.y)}" font-family="${esc(t.font.stack)}" font-size="${n(t.size)}" font-weight="${t.font.weight}" fill="${esc(t.color)}" text-anchor="middle" dominant-baseline="central"${t.rtl ? ' direction="rtl" unicode-bidi="plaintext"' : ''}>${esc(t.value)}</text>`;
};

/** Frame only (no QR): used behind the live preview canvas */
export const frameOnlySvgInner = (layout) => shapesSvg(layout) + textSvg(layout);

/** Full SVG document: frame + the QR code's own SVG markup nested at its position */
export const composeFramedSvg = (layout, qrSvgText) => {
  const inner = String(qrSvgText).replace(/<\?xml[^>]*\?>/i, '').trim();
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${n(layout.width)}" height="${n(layout.height)}" viewBox="0 0 ${n(layout.width)} ${n(layout.height)}">`
    + shapesSvg(layout)
    + `<g transform="translate(${n(layout.qr.x)} ${n(layout.qr.y)})">${inner}</g>`
    + textSvg(layout)
    + '</svg>';
};

/* ─── Canvas output (PNG / JPEG / WebP / clipboard) ─── */
export const drawFramedCanvas = (layout, qrCanvas, { opaqueBackground } = {}) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(layout.width);
  canvas.height = Math.round(layout.height);
  const ctx = canvas.getContext('2d');

  if (opaqueBackground) {
    ctx.fillStyle = opaqueBackground;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  for (const s of layout.shapes) {
    ctx.fillStyle = s.fill;
    ctx.beginPath();
    ctx.roundRect(s.x, s.y, s.w, s.h, s.r);
    ctx.fill();
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qrCanvas, layout.qr.x, layout.qr.y, layout.qr.size, layout.qr.size);

  const t = layout.text;
  if (t) {
    ctx.fillStyle = t.color;
    ctx.font = `${t.font.weight} ${t.size}px ${t.font.stack}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = t.rtl ? 'rtl' : 'ltr';
    ctx.fillText(t.value, t.x, t.y);
  }
  return canvas;
};
