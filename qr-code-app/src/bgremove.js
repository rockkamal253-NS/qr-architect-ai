/* ═══════════════════════════════════════════════════════════════════════════
   BACKGROUND REMOVAL (runs entirely in the browser; the image is never uploaded)
   - removePlainBackground: for logos on a flat color. Flood-fills from the image
     edges, so a white letter inside a logo on a white background stays.
   - removePhotoBackground: for photos of a person. Uses Google's MediaPipe
     selfie segmentation model, downloaded on first use (~250 KB model + runtime).
   ═══════════════════════════════════════════════════════════════════════════ */

const MAX_DIM = 768;

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('Could not read the image'));
  img.src = src;
});

const toCanvas = (img) => {
  const scale = Math.min(1, MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { canvas, ctx };
};

/* Crop away fully transparent edges so the logo fills its space in the QR */
const cropToContent = (canvas, ctx) => {
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null; // everything was removed
  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.04);
  const x0 = Math.max(0, minX - pad), y0 = Math.max(0, minY - pad);
  const w = Math.min(width, maxX + pad + 1) - x0, h = Math.min(height, maxY + pad + 1) - y0;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  out.getContext('2d').drawImage(canvas, x0, y0, w, h, 0, 0, w, h);
  return out;
};

/* Most common color along the image border (quantized), i.e. the background */
const borderColor = (data, width, height) => {
  const counts = new Map();
  const add = (x, y) => {
    const i = (y * width + x) * 4;
    if (data[i + 3] < 16) return;
    const key = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
    const c = counts.get(key) || { n: 0, r: 0, g: 0, b: 0 };
    c.n += 1; c.r += data[i]; c.g += data[i + 1]; c.b += data[i + 2];
    counts.set(key, c);
  };
  for (let x = 0; x < width; x += 1) { add(x, 0); add(x, height - 1); }
  for (let y = 0; y < height; y += 1) { add(0, y); add(width - 1, y); }
  let best = null;
  for (const c of counts.values()) if (!best || c.n > best.n) best = c;
  return best ? [best.r / best.n, best.g / best.n, best.b / best.n] : null;
};

/**
 * @param {string} src       image data URL
 * @param {number} tolerance 0–100: how different a pixel may be from the background color
 * @returns {Promise<string>} PNG data URL with a transparent background
 */
export async function removePlainBackground(src, tolerance = 30) {
  const img = await loadImage(src);
  const { canvas, ctx } = toCanvas(img);
  const { width, height } = canvas;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  const bg = borderColor(data, width, height);
  if (!bg) return src; // already transparent around the edges

  // Distance in RGB space, 0–441; map tolerance 0–100 to a threshold
  const hard = 8 + tolerance * 1.6;
  const soft = hard * 1.6; // pixels between hard and soft become semi-transparent (smooth edges)
  const dist = (i) => Math.hypot(data[i] - bg[0], data[i + 1] - bg[1], data[i + 2] - bg[2]);

  const visited = new Uint8Array(width * height);
  const stack = [];
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const p = y * width + x;
    if (visited[p]) return;
    visited[p] = 1;
    stack.push(p);
  };
  for (let x = 0; x < width; x += 1) { push(x, 0); push(x, height - 1); }
  for (let y = 0; y < height; y += 1) { push(0, y); push(width - 1, y); }

  while (stack.length) {
    const p = stack.pop();
    const i = p * 4;
    if (data[i + 3] === 0) {
      // already transparent: keep spreading
    } else {
      const d = dist(i);
      if (d > soft) continue; // part of the logo: stop here
      if (d > hard) {
        // edge pixel: fade instead of cutting hard, and don't spread further
        data[i + 3] = Math.round(data[i + 3] * ((d - hard) / (soft - hard)));
        continue;
      }
      data[i + 3] = 0;
    }
    const x = p % width, y = (p / width) | 0;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }

  ctx.putImageData(imageData, 0, 0);
  const cropped = cropToContent(canvas, ctx);
  if (!cropped) throw new Error('Everything matched the background. Lower the tolerance.');
  return cropped.toDataURL('image/png');
}

/* ─── Person photo (MediaPipe selfie segmentation) ─── */
const MEDIAPIPE_VERSION = '0.10.18';
const MEDIAPIPE_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}`;
const SELFIE_MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite';

let segmenterPromise = null;
const getSegmenter = () => {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const vision = await import(/* @vite-ignore */ `${MEDIAPIPE_BASE}/vision_bundle.mjs`);
      const fileset = await vision.FilesetResolver.forVisionTasks(`${MEDIAPIPE_BASE}/wasm`);
      return vision.ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: SELFIE_MODEL, delegate: 'CPU' },
        runningMode: 'IMAGE',
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      });
    })().catch((e) => { segmenterPromise = null; throw e; });
  }
  return segmenterPromise;
};

/**
 * Cut a person out of a photo.
 * @returns {Promise<string>} PNG data URL with a transparent background
 */
export async function removePhotoBackground(src) {
  const img = await loadImage(src);
  const { canvas, ctx } = toCanvas(img);
  const segmenter = await getSegmenter();

  const result = segmenter.segment(canvas);
  try {
    const mask = result.confidenceMasks?.[0];
    if (!mask) throw new Error('No person found in the photo');
    const probs = mask.getAsFloat32Array();
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    let kept = 0;
    for (let p = 0; p < probs.length; p += 1) {
      // Smooth ramp between 0.3 and 0.7 confidence for soft hair / shoulder edges
      const a = Math.min(1, Math.max(0, (probs[p] - 0.3) / 0.4));
      data[p * 4 + 3] = Math.round(data[p * 4 + 3] * a);
      if (a > 0.5) kept += 1;
    }
    if (kept < probs.length * 0.01) throw new Error('No person found in the photo');
    ctx.putImageData(imageData, 0, 0);
  } finally {
    result.close?.();
  }

  const cropped = cropToContent(canvas, ctx);
  if (!cropped) throw new Error('No person found in the photo');
  return cropped.toDataURL('image/png');
}
