/* ═══════════════════════════════════════════════════════════════════════════
   CONSTANTS, VALIDATORS & FORMATTERS
   ═══════════════════════════════════════════════════════════════════════════ */

/* ─── URL Helpers ─── */
export const appendUTM = (baseStr, d) => {
  if (!baseStr || (!d.utmSource && !d.utmMedium && !d.utmCampaign)) return baseStr;
  try {
    const u = new URL(baseStr);
    if (d.utmSource) u.searchParams.set('utm_source', d.utmSource);
    if (d.utmMedium) u.searchParams.set('utm_medium', d.utmMedium);
    if (d.utmCampaign) u.searchParams.set('utm_campaign', d.utmCampaign);
    return u.toString();
  } catch { return baseStr; }
};

/* ─── Sanitization ───
   QR payloads are plain text that is never rendered as HTML, so the text must
   reach the QR code exactly as typed (including <, >, & and quotes). We only
   strip invisible control characters (keeping tab and newlines) and trim. */
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export const sanitize = (input) => {
  if (typeof input !== 'string') return '';
  return input.replace(CONTROL_CHARS, '').trim();
};

export const sanitizeUrl = (url) => {
  if (!url) return '';
  const clean = sanitize(url);
  // Browsers ignore tabs/newlines inside a URL scheme ("java\tscript:"), so check without them.
  // eslint-disable-next-line no-control-regex
  const schemeCheck = clean.replace(/[\s\u0000-\u001F]/g, '');
  // Block javascript:, data: and vbscript: URLs for security
  if (/^(javascript|data|vbscript):/i.test(schemeCheck)) return '';
  return clean;
};

/* Only allow absolute http(s) links. Used for anything rendered as a clickable
   link or image on our own pages (bio page, app redirect page). */
export const safeHttpUrl = (url) => {
  const clean = sanitizeUrl(typeof url === 'string' ? url : '');
  if (!clean) return '';
  try {
    const u = new URL(clean);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : '';
  } catch {
    return '';
  }
};

/* ─── QR Byte Encoding & Capacity ───
   qr-code-styling (via qrcode-generator) keeps only the low 8 bits of each
   JavaScript character, which corrupts Arabic and any other non-Latin text.
   We convert the payload to UTF-8 ourselves and hand the library a string
   where every character is exactly one byte. */
export const utf8Bytes = (str) => new TextEncoder().encode(typeof str === 'string' ? str : '');

export const utf8ByteLength = (str) => utf8Bytes(str).length;

export const toQrByteString = (str) => {
  const bytes = utf8Bytes(str);
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) out += String.fromCharCode(bytes[i]);
  return out;
};

// Maximum bytes a QR code (version 40, byte mode) can hold at each error-correction level.
export const QR_BYTE_CAPACITY = { L: 2953, M: 2331, Q: 1663, H: 1273 };

// A logo covers part of the code, so it needs the strongest error correction (H).
// Without a logo, M gives a less dense, easier-to-scan code that holds far more data.
export const pickErrorCorrection = (hasLogo) => (hasLogo ? 'H' : 'M');

export const getQrCapacityInfo = (data, hasLogo) => {
  const level = pickErrorCorrection(hasLogo);
  const bytes = utf8ByteLength(data);
  const max = QR_BYTE_CAPACITY[level];
  return { level, bytes, max, fits: bytes <= max };
};

/* ─── Shared qr-code-styling options ───
   Used by both the live preview and the SVG export so they always match.
   `data` is the original (Unicode) payload; it is converted to UTF-8 here. */
// About 2 modules of blank border for typical codes at 300px
export const DEFAULT_MARGIN = 24;

export const buildQrOptions = ({ data, design, width, margin, logoMargin }) => {
  const hasLogo = Boolean(design.logoUrl);
  return {
    width,
    height: width,
    data: toQrByteString(data || ' '),
    margin,
    image: design.logoUrl || undefined,
    qrOptions: { typeNumber: 0, mode: 'Byte', errorCorrectionLevel: pickErrorCorrection(hasLogo) },
    imageOptions: { hideBackgroundDots: true, imageSize: 0.38, margin: logoMargin },
    dotsOptions: {
      type: design.dotsType,
      ...(design.isGradient
        ? {
          gradient: {
            type: design.gradientType,
            colorStops: [
              { offset: 0, color: design.dotsColor },
              { offset: 1, color: design.dotsColor2 },
            ],
          },
        }
        : { color: design.dotsColor }),
    },
    backgroundOptions: { color: design.backgroundColor },
    cornersSquareOptions: { type: design.cornersSquareType, color: design.cornersSquareColor },
    cornersDotOptions: { type: design.cornersDotType, color: design.cornersDotColor },
  };
};

/* ─── Base64 JSON helpers (Unicode-safe), used for #bio: and #app: links ─── */
export const encodeB64Json = (obj) => {
  const bytes = utf8Bytes(JSON.stringify(obj));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
};

export const decodeB64Json = (b64) => {
  try {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
};

const appBaseUrl = () => (typeof window !== 'undefined'
  ? `${window.location.origin}${window.location.pathname.replace(/\/$/, '')}`
  : '');

/* ─── vCard / iCalendar text escaping ───
   In both formats \\ , ; and line breaks are special inside text values, so a
   company like "Smith, Jones & Co" must be written as "Smith\\, Jones & Co". */
export const escapeCardText = (s) => sanitize(s)
  .replace(/\\/g, '\\\\')
  .replace(/([,;])/g, '\\$1')
  .replace(/\r\n|\r|\n/g, '\\n');

// URIs, phone numbers and e-mail addresses are not escaped, but must stay on one line
const oneLine = (s) => sanitize(s).replace(/[\r\n]+/g, ' ');

/* ─── Event date helpers ───
   Inputs come from <input type="datetime-local"> ("2026-12-24T19:30") or
   <input type="date"> ("2026-12-24"). Times are written without a time zone
   ("floating"), so the phone shows them in its own local time. */
const pad2 = (n) => String(n).padStart(2, '0');

export const parseLocalDateTime = (v) => {
  const m = typeof v === 'string' && v.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (!m) return null;
  const [, y, mo, d, h = '00', mi = '00'] = m;
  const date = new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi));
  return Number.isNaN(date.getTime()) ? null : date;
};

const icsDateTime = (date) => `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}T${pad2(date.getHours())}${pad2(date.getMinutes())}00`;
const icsDate = (date) => `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`;

export const getEventTimes = (d) => {
  const start = parseLocalDateTime(d.eventStart);
  if (!start) return null;
  if (d.eventAllDay) {
    const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const endInput = parseLocalDateTime(d.eventEnd);
    const lastDay = endInput && endInput >= startDay
      ? new Date(endInput.getFullYear(), endInput.getMonth(), endInput.getDate())
      : startDay;
    // All-day DTEND is exclusive: the day after the last day
    const endExclusive = new Date(lastDay.getFullYear(), lastDay.getMonth(), lastDay.getDate() + 1);
    return { allDay: true, start: startDay, end: endExclusive };
  }
  const endInput = parseLocalDateTime(d.eventEnd);
  const end = endInput && endInput > start ? endInput : new Date(start.getTime() + 60 * 60 * 1000);
  return { allDay: false, start, end, endDefaulted: !endInput };
};

/* ─── Crypto amount helpers ─── */
const CRYPTO_DECIMALS = { bitcoin: 8, litecoin: 8, ethereum: 18 };

// "0.0015" → "1500000000000000" (wei) without floating-point rounding
export const decimalToUnits = (amount, decimals) => {
  const m = String(amount).trim().match(/^(\d*)(?:\.(\d*))?$/);
  if (!m || (!m[1] && !m[2])) return null;
  const frac = (m[2] || '');
  if (frac.length > decimals) return null;
  const units = BigInt((m[1] || '0') + frac.padEnd(decimals, '0'));
  return units.toString();
};

export const checkCryptoAmount = (coin, amount) => {
  const a = String(amount || '').trim();
  if (!a) return { ok: true, value: '' };
  const decimals = CRYPTO_DECIMALS[coin] ?? 8;
  const units = decimalToUnits(a, decimals);
  if (units === null) return { ok: false, message: `Amount must be a number with at most ${decimals} decimals` };
  if (units === '0') return { ok: false, message: 'Amount must be more than 0' };
  return { ok: true, value: a, units };
};

/* ─── Formatters ─── */
export const FORMATTERS = {
  url: (d) => {
    let urlStr = sanitizeUrl(d.url) || 'https://example.com';
    if (!urlStr.startsWith('http://') && !urlStr.startsWith('https://')) {
      urlStr = 'https://' + urlStr;
    }
    return appendUTM(urlStr, d);
  },

  text: (d) => sanitize(d.text) || 'Enter text to generate a QR code.',

  email: (d) => {
    const email = sanitize(d.email);
    const subject = encodeURIComponent(sanitize(d.subject));
    const body = encodeURIComponent(sanitize(d.body));
    return `mailto:${email}?subject=${subject}&body=${body}`;
  },

  wifi: (d) => {
    // Escape characters reserved by the WIFI: QR spec (\, ;, ,, ") so values
    // containing them don't truncate or corrupt the payload.
    const escapeWifi = (s) => (s || '').replace(/([\\;,"])/g, '\\$1');
    const ssid = escapeWifi(sanitize(d.ssid));
    const password = escapeWifi(sanitize(d.password));
    const encryption = sanitize(d.encryption) || 'WPA';
    const hidden = d.hidden ? 'true' : 'false';
    return `WIFI:T:${encryption};S:${ssid};P:${password};H:${hidden};;`;
  },

  vcard: (d) => {
    const e = escapeCardText;
    const fullName = [sanitize(d.firstName), sanitize(d.lastName)].filter(Boolean).join(' ');
    const lines = [
      'BEGIN:VCARD', 'VERSION:3.0',
      `N:${e(d.lastName)};${e(d.firstName)};;;`,
      `FN:${e(fullName)}`,
    ];
    if (sanitize(d.company)) lines.push(`ORG:${e(d.company)}`);
    if (sanitize(d.jobTitle)) lines.push(`TITLE:${e(d.jobTitle)}`);
    if (sanitize(d.workPhone)) lines.push(`TEL;TYPE=work,voice:${oneLine(d.workPhone)}`);
    if (sanitize(d.cellPhone)) lines.push(`TEL;TYPE=cell,voice:${oneLine(d.cellPhone)}`);
    if (sanitize(d.email)) lines.push(`EMAIL;TYPE=work,internet:${oneLine(d.email)}`);
    if (sanitizeUrl(d.website)) lines.push(`URL:${oneLine(sanitizeUrl(d.website))}`);
    if (d.street || d.city || d.state || d.zip || d.country) {
      lines.push(`ADR;TYPE=work:;;${e(d.street)};${e(d.city)};${e(d.state)};${e(d.zip)};${e(d.country)}`);
    }
    lines.push('END:VCARD');
    // vCard lines end with CRLF
    return lines.join('\r\n');
  },

  appstore: (d) => {
    const ios = safeHttpUrl(d.iosUrl);
    const android = safeHttpUrl(d.androidUrl);
    if (ios && android) {
      // Phone cameras and browsers refuse to open data: URLs, so the smart
      // redirect lives on this site instead (#app: route, see AppRedirect).
      try {
        return `${appBaseUrl()}/#app:${encodeB64Json({ i: ios, a: android })}`;
      } catch (e) {
        console.error('App link encoding failed:', e);
        return ios;
      }
    }
    return ios || android || 'https://apps.apple.com';
  },

  crypto: (d) => {
    const addr = sanitize(d.address).trim();
    const amt = sanitize(d.amount).trim();
    if (!addr) return '';
    const amount = checkCryptoAmount(d.coin, amt);
    if (d.coin === 'ethereum') {
      // EIP-681: value is in wei (1 ETH = 10^18 wei)
      return `ethereum:${addr}${amount.ok && amount.units ? `?value=${amount.units}` : ''}`;
    }
    // BIP-21 (Bitcoin / Litecoin): amount is in whole coins
    return `${d.coin}:${addr}${amount.ok && amount.value ? `?amount=${amount.value}` : ''}`;
  },

  // Compact VEVENT, the format phone cameras and QR scanners recognise as an event
  event: (d) => {
    const lines = ['BEGIN:VEVENT', `SUMMARY:${escapeCardText(d.summary) || 'New Event'}`];
    const t = getEventTimes(d);
    if (t?.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${icsDate(t.start)}`, `DTEND;VALUE=DATE:${icsDate(t.end)}`);
    } else if (t) {
      lines.push(`DTSTART:${icsDateTime(t.start)}`, `DTEND:${icsDateTime(t.end)}`);
    }
    if (sanitize(d.location)) lines.push(`LOCATION:${escapeCardText(d.location)}`);
    if (sanitize(d.description)) lines.push(`DESCRIPTION:${escapeCardText(d.description)}`);
    lines.push('END:VEVENT');
    return lines.join('\r\n');
  },

  // Social profile page. Everything the bio page shows travels inside the QR link
  // itself, so it works on any phone. The photo is a public image link (an
  // uploaded photo would only exist in the creator's own browser).
  social: (d) => {
    const payload = {
      n: sanitize(d.socialName),
      b: sanitize(d.socialBio),
      fb: safeHttpUrl(d.socialFacebook),
      wa: sanitize(d.socialWhatsapp),
      ig: sanitize(d.socialInstagram),
      x: sanitize(d.socialTwitter),
      in: safeHttpUrl(d.socialLinkedin),
      yt: safeHttpUrl(d.socialYoutube),
      av: safeHttpUrl(d.socialAvatarUrl),
    };
    // Drop empty fields to keep the QR code small
    Object.keys(payload).forEach((k) => { if (!payload[k]) delete payload[k]; });

    try {
      return `${appBaseUrl()}/#bio:${encodeB64Json(payload)}`;
    } catch (e) {
      console.error('Social encoding failed:', e);
      return '';
    }
  },
};

/* ─── Regex Patterns ─── */
export const RE = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
  btc: /^(bc1[a-z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/,
  eth: /^0x[a-fA-F0-9]{40}$/,
  ltc: /^(ltc1[a-z0-9]{25,62}|[LM3][a-km-zA-HJ-NP-Z1-9]{25,34})$/,
  url: /^https?:\/\/.+/i,
  phone: /^[+]?[\d\s\-()]{7,20}$/,
};

/* ─── Validators ─── */
export const validate = {
  url: (d) => {
    if (!d.url) return { state: 'idle', message: 'Enter a URL' };
    try {
      let urlStr = d.url;
      if (!urlStr.startsWith('http://') && !urlStr.startsWith('https://')) {
        urlStr = 'https://' + urlStr;
      }
      const u = new URL(urlStr);
      if (!['http:', 'https:'].includes(u.protocol))
        return { state: 'invalid', message: 'URL must use http:// or https://' };
      return { state: 'valid', message: 'Valid URL' };
    } catch { return { state: 'invalid', message: 'Invalid URL format' }; }
  },

  email: (d) => !d.email
    ? { state: 'idle', message: 'Enter an email' }
    : RE.email.test(d.email)
      ? { state: 'valid', message: 'Valid email address' }
      : { state: 'invalid', message: 'Malformed email address' },

  wifi: (d) => !d.ssid
    ? { state: 'idle', message: 'Enter a network name' }
    : { state: 'valid', message: 'Network ready' },

  vcard: (d) => {
    if (!d.firstName && !d.lastName) return { state: 'idle', message: 'Add a name' };
    if (d.email && !RE.email.test(d.email))
      return { state: 'invalid', message: 'Email address is malformed' };
    return { state: 'valid', message: 'Contact card ready' };
  },

  crypto: (d) => {
    if (!d.address) return { state: 'idle', message: 'Enter a wallet address' };
    const re = d.coin === 'ethereum' ? RE.eth : d.coin === 'litecoin' ? RE.ltc : RE.btc;
    if (!re.test(d.address.trim())) return { state: 'invalid', message: `Not a recognised ${d.coin} address` };
    const amount = checkCryptoAmount(d.coin, d.amount);
    if (!amount.ok) return { state: 'invalid', message: amount.message };
    return { state: 'valid', message: `Valid ${d.coin} address` };
  },

  appstore: (d) => {
    const ios = d.iosUrl?.trim(), android = d.androidUrl?.trim();
    if (!ios && !android) return { state: 'idle', message: 'Add at least one store link' };
    for (const link of [ios, android].filter(Boolean)) {
      if (!safeHttpUrl(link)) return { state: 'invalid', message: 'Store links must start with https://' };
    }
    return {
      state: 'valid',
      message: ios && android ? 'Smart redirect enabled (iOS + Android)' : 'Single-platform link'
    };
  },

  event: (d) => {
    if (!d.summary) return { state: 'idle', message: 'Add an event title' };
    if (!d.eventStart) return { state: 'idle', message: 'Add a start date' };
    const start = parseLocalDateTime(d.eventStart);
    if (!start) return { state: 'invalid', message: 'Start date is not valid' };
    const end = parseLocalDateTime(d.eventEnd);
    if (d.eventEnd && !end) return { state: 'invalid', message: 'End date is not valid' };
    if (end && (d.eventAllDay ? end < new Date(start.getFullYear(), start.getMonth(), start.getDate()) : end <= start)) {
      return { state: 'invalid', message: 'End must be after the start' };
    }
    return { state: 'valid', message: d.eventEnd ? 'Event ready' : 'Event ready (1 hour long)' };
  },

  text: (d) => d.text
    ? { state: 'valid', message: `${d.text.length} characters` }
    : { state: 'idle', message: 'Enter a message' },

  social: (d) => {
    if (!d.socialName) return { state: 'idle', message: 'Enter a name' };
    const hasLinks = d.socialFacebook || d.socialWhatsapp || d.socialInstagram || 
                     d.socialTwitter || d.socialLinkedin || d.socialYoutube;
    if (!hasLinks) return { state: 'idle', message: 'Add at least one link' };
    return { state: 'valid', message: 'Social page ready' };
  },
};

/* ─── Presets ─── */
export const PRESETS = [
  { name: 'Midnight', dots: '#818cf8', dots2: '#f472b6', corners: '#818cf8', bg: '#0b0f1e', type: 'dots' },
  { name: 'Corporate', dots: '#1e3a8a', dots2: '#1e3a8a', corners: '#1e3a8a', bg: '#ffffff', type: 'square' },
  { name: 'Botanical', dots: '#065f46', dots2: '#84cc16', corners: '#065f46', bg: '#f0fdf4', type: 'classy-rounded' },
  { name: 'Solaris', dots: '#c2410c', dots2: '#f59e0b', corners: '#c2410c', bg: '#fff7ed', type: 'extra-rounded' },
  { name: 'Obsidian', dots: '#0a0a0a', dots2: '#0a0a0a', corners: '#0a0a0a', bg: '#ffffff', type: 'square' },
  { name: 'Bubblegum', dots: '#f472b6', dots2: '#a78bfa', corners: '#f472b6', bg: '#fdf4ff', type: 'rounded' },
];

/* ─── AI Themes ─── */
export const AI_THEMES = {
  neon: {
    keywords: ['neon', 'cyberpunk', 'cyber', 'synthwave', 'retrowave', 'electric', 'vaporwave', 'miami', 'arcade', 'matrix'],
    patch: {
      dotsColor: '#22d3ee', dotsColor2: '#ec4899', isGradient: true, gradientType: 'linear', dotsType: 'dots',
      cornersSquareColor: '#a855f7', cornersSquareType: 'extra-rounded', cornersDotColor: '#22d3ee', cornersDotType: 'dot',
      backgroundColor: '#0b0f1e'
    }
  },
  corporate: {
    keywords: ['corporate', 'business', 'professional', 'enterprise', 'finance', 'banking', 'executive', 'law', 'office'],
    patch: {
      dotsColor: '#1e3a8a', dotsColor2: '#1e3a8a', isGradient: false, gradientType: 'linear', dotsType: 'square',
      cornersSquareColor: '#1e3a8a', cornersSquareType: 'square', cornersDotColor: '#1e3a8a', cornersDotType: 'square',
      backgroundColor: '#ffffff'
    }
  },
  nature: {
    keywords: ['nature', 'forest', 'organic', 'botanical', 'eco', 'leaf', 'green', 'plant', 'earth', 'woodland', 'moss'],
    patch: {
      dotsColor: '#065f46', dotsColor2: '#84cc16', isGradient: true, gradientType: 'linear', dotsType: 'rounded',
      cornersSquareColor: '#065f46', cornersSquareType: 'extra-rounded', cornersDotColor: '#065f46', cornersDotType: 'dot',
      backgroundColor: '#f7fee7'
    }
  },
  ocean: {
    keywords: ['ocean', 'sea', 'water', 'aqua', 'marine', 'wave', 'nautical', 'coast', 'deep', 'blue'],
    patch: {
      dotsColor: '#0369a1', dotsColor2: '#06b6d4', isGradient: true, gradientType: 'radial', dotsType: 'classy-rounded',
      cornersSquareColor: '#0369a1', cornersSquareType: 'extra-rounded', cornersDotColor: '#0ea5e9', cornersDotType: 'dot',
      backgroundColor: '#ecfeff'
    }
  },
  sunset: {
    keywords: ['sunset', 'sunrise', 'warm', 'golden', 'dawn', 'dusk', 'fire', 'amber', 'coral', 'orange'],
    patch: {
      dotsColor: '#c2410c', dotsColor2: '#db2777', isGradient: true, gradientType: 'linear', dotsType: 'classy',
      cornersSquareColor: '#c2410c', cornersSquareType: 'extra-rounded', cornersDotColor: '#be185d', cornersDotType: 'dot',
      backgroundColor: '#fff7ed'
    }
  },
  luxury: {
    keywords: ['luxury', 'gold', 'premium', 'royal', 'refined', 'elegant', 'boutique', 'couture', 'marble'],
    patch: {
      dotsColor: '#713f12', dotsColor2: '#eab308', isGradient: true, gradientType: 'linear', dotsType: 'classy-rounded',
      cornersSquareColor: '#713f12', cornersSquareType: 'extra-rounded', cornersDotColor: '#713f12', cornersDotType: 'dot',
      backgroundColor: '#fefce8'
    }
  },
  mono: {
    keywords: ['mono', 'monochrome', 'minimal', 'minimalism', 'brutal', 'brutalist', 'print', 'newspaper', 'swiss'],
    patch: {
      dotsColor: '#0a0a0a', dotsColor2: '#0a0a0a', isGradient: false, gradientType: 'linear', dotsType: 'square',
      cornersSquareColor: '#0a0a0a', cornersSquareType: 'square', cornersDotColor: '#0a0a0a', cornersDotType: 'square',
      backgroundColor: '#ffffff'
    }
  },
  pastel: {
    keywords: ['pastel', 'soft', 'candy', 'cute', 'dreamy', 'kawaii', 'bubblegum', 'cotton', 'baby'],
    patch: {
      dotsColor: '#f472b6', dotsColor2: '#a78bfa', isGradient: true, gradientType: 'linear', dotsType: 'rounded',
      cornersSquareColor: '#f472b6', cornersSquareType: 'extra-rounded', cornersDotColor: '#a78bfa', cornersDotType: 'dot',
      backgroundColor: '#fdf4ff'
    }
  },
};

/* ─── AI Scoring ─── */
export const scoreAITheme = (prompt) => {
  const p = prompt.toLowerCase();

  // Define synonym mappings for broader understanding
  const synonymMap = {
    neon: ['cyberpunk', 'cyber', 'synthwave', 'retrowave', 'electric', 'vaporwave', 'miami', 'arcade', 'matrix', 'glow', 'violet', 'purple', 'party', 'laser', 'futuristic', 'bright'],
    corporate: ['business', 'professional', 'enterprise', 'finance', 'banking', 'executive', 'law', 'office', 'admin', 'tech', 'software', 'serious', 'formal', 'minimal', 'clean', 'simple'],
    nature: ['forest', 'organic', 'botanical', 'eco', 'leaf', 'green', 'plant', 'earth', 'woodland', 'moss', 'garden', 'meadow', 'tree', 'clean', 'fresh'],
    ocean: ['sea', 'water', 'aqua', 'marine', 'wave', 'nautical', 'coast', 'deep', 'blue', 'river', 'lake', 'pool', 'sky', 'chill', 'cool'],
    sunset: ['sunrise', 'warm', 'golden', 'dawn', 'dusk', 'fire', 'amber', 'coral', 'orange', 'red', 'yellow', 'gold', 'summer', 'desert', 'autumn'],
    luxury: ['gold', 'premium', 'royal', 'refined', 'elegant', 'boutique', 'couture', 'marble', 'expensive', 'classy', 'fancy', 'chic', 'rich', 'vip', 'diamond', 'silver'],
    mono: ['monochrome', 'minimalism', 'brutal', 'brutalist', 'print', 'newspaper', 'swiss', 'grayscale', 'stark', 'ink', 'charcoal', 'dark', 'light', 'classic', 'retro', 'black', 'white'],
    pastel: ['soft', 'candy', 'cute', 'dreamy', 'kawaii', 'bubblegum', 'cotton', 'baby', 'pink', 'lavender', 'cream', 'peach']
  };

  const ranked = Object.entries(AI_THEMES)
    .map(([key, theme]) => {
      // Direct keywords score
      let score = theme.keywords.reduce((a, kw) => a + (p.includes(kw) ? 2 : 0), 0);
      
      // Synonym keywords score
      const synonyms = synonymMap[key] || [];
      score += synonyms.reduce((a, syn) => a + (p.includes(syn) ? 1 : 0), 0);
      
      return { key, score, patch: theme.patch };
    })
    .sort((a, b) => b.score - a.score);

  const top = ranked[0];

  // If there's no match at all, fallback to a sensible default or closest fallback (corporate/mono) instead of failing
  if (top.score === 0) {
    const defaultTheme = AI_THEMES.mono;
    return { key: 'mono', patch: defaultTheme.patch, confidence: 0.15 };
  }

  const total = ranked.reduce((a, r) => a + r.score, 0);
  return { key: top.key, patch: top.patch, confidence: Math.min(1, Math.max(0.35, top.score / Math.max(total, 1) + 0.1)) };
};

/* ─── URL State Encoding ─── */
export const encodeState = (state) => {
  try { return btoa(encodeURIComponent(JSON.stringify(state))); } catch { return ''; }
};

export const decodeState = (hash) => {
  try { return JSON.parse(decodeURIComponent(atob(hash))); } catch { return null; }
};

/* Merge a saved/shared snapshot onto the defaults, keeping only known keys with
   the expected primitive types. Stops a shared link or old history entry from
   injecting unexpected fields (or dropping required ones). */
export const mergeKnown = (defaults, incoming) => {
  const out = { ...defaults };
  if (!incoming || typeof incoming !== 'object') return out;
  for (const key of Object.keys(defaults)) {
    const v = incoming[key];
    if (v === undefined || v === null) continue;
    if (typeof v === typeof defaults[key]) out[key] = v;
  }
  return out;
};

/* ─── SHA-256 Hashing & NFC Normalization ─── */
export const computeSha256 = async (rawInput) => {
  if (!rawInput) return { fullHash: '', prefix: '00000000' };
  try {
    const normalized = String(rawInput).normalize('NFC');
    const encoder = new TextEncoder();
    const data = encoder.encode(normalized);
    const cryptoSubtle = (typeof window !== 'undefined' && window.crypto?.subtle) || globalThis.crypto?.subtle;
    const hashBuffer = await cryptoSubtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const fullHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    const prefix = fullHash.slice(0, 8).replace(/[^a-z0-9]/gi, '0');
    return { fullHash, prefix };
  } catch (e) {
    console.error('SHA-256 computation failed:', e);
    return { fullHash: '', prefix: '00000000' };
  }
};

export const injectSvgHashComment = (svgText, fullHash) => {
  if (!svgText || !fullHash) return svgText;
  const comment = `<!-- hash: ${fullHash} -->\n`;
  return svgText.replace(/(<svg[^>]*>)/i, `$1\n${comment}`);
};

/* ─── Utility ─── */
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const clamp = (val, min, max) => Math.min(Math.max(val, min), max);

export const debounce = (fn, ms) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
};

export const getInitialsSvg = (firstName, lastName) => {
  const f = (firstName || '').trim().charAt(0).toUpperCase();
  const l = (lastName || '').trim().charAt(0).toUpperCase();
  const initials = f + l || '✨';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><circle cx="100" cy="100" r="100" fill="#1e293b"/><text x="100" y="100" font-family="sans-serif" font-size="80" font-weight="bold" fill="#ffffff" text-anchor="middle" dominant-baseline="central">${initials}</text></svg>`;
  try {
    return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
  } catch { return ''; }
};

export const compressImage = (file, maxWidth = 96, quality = 0.6) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = maxWidth;
        canvas.height = maxWidth;
        const ctx = canvas.getContext('2d');
        const size = Math.min(img.width, img.height);
        const x = (img.width - size) / 2;
        const y = (img.height - size) / 2;
        ctx.drawImage(img, x, y, size, size, 0, 0, maxWidth, maxWidth);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

/* ─── Smart Alpha-Aware Logo Compression (Remove 2MB Limit) ─── */
const LOGO_MAX_DIM = 1024;
const LOGO_MAX_BLOB_SIZE = 500 * 1024; // 500KB limit
const JPEG_QUALITY_STEPS = [0.92, 0.80, 0.70];

async function hasTransparency(canvas) {
  const ctx = canvas.getContext('2d');
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 255) return true;
  }
  return false;
}

export async function compressLogo(file) {
  const img = new Image();
  const objectUrl = URL.createObjectURL(file);
  img.src = objectUrl;

  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
  });

  let width = img.width;
  let height = img.height;

  // Downscale if larger than LOGO_MAX_DIM (1024px)
  if (width > LOGO_MAX_DIM || height > LOGO_MAX_DIM) {
    const ratio = Math.min(LOGO_MAX_DIM / width, LOGO_MAX_DIM / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  // Transparency detection: preserve PNG alpha for transparent logos
  const isPng = file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/svg+xml';
  const hasAlpha = isPng && (await hasTransparency(canvas));

  let dataUrl;

  if (hasAlpha) {
    dataUrl = canvas.toDataURL('image/png');
    // If PNG dataUrl exceeds threshold, downscale to 800px max
    if (dataUrl.length > LOGO_MAX_BLOB_SIZE * 1.37 && width > 800) {
      const scale = 800 / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
      canvas.width = width;
      canvas.height = height;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);
      dataUrl = canvas.toDataURL('image/png');
    }
  } else {
    // Stepped JPEG quality reduction (0.92 -> 0.80 -> 0.70)
    for (const quality of JPEG_QUALITY_STEPS) {
      dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= LOGO_MAX_BLOB_SIZE * 1.37) break;
    }
    // Final fallback: 800px max + quality 0.70 if still oversized
    if (dataUrl.length > LOGO_MAX_BLOB_SIZE * 1.37 && (width > 800 || height > 800)) {
      const scale = 800 / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
      canvas.width = width;
      canvas.height = height;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);
      dataUrl = canvas.toDataURL('image/jpeg', 0.70);
    }
  }

  URL.revokeObjectURL(objectUrl);
  return { dataUrl, width, height };
}

/* ─── Legacy avatar cleanup ───
   Older versions saved uploaded avatars in localStorage under qr:avatar:*
   (a new copy on every edit). Remove them so they stop filling the quota. */
export const clearLegacyAvatars = () => {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('qr:avatar:'))
      .forEach((k) => localStorage.removeItem(k));
  } catch { /* storage unavailable */ }
};

/* ─── WCAG Contrast Ratio Calculation ─── */
export function getContrastRatio(hex1, hex2) {
  if (!hex1 || !hex2) return 21;
  const parseHex = (h) => {
    let hex = String(h).replace('#', '').trim();
    if (hex === 'transparent' || !hex) return [255, 255, 255];
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    if (hex.length !== 6) return [255, 255, 255];
    const num = parseInt(hex, 16);
    if (isNaN(num)) return [255, 255, 255];
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  };

  const getLuminance = (rgb) => {
    const [r, g, b] = rgb.map(c => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const rgb1 = parseHex(hex1);
  const rgb2 = parseHex(hex2);

  const l1 = getLuminance(rgb1);
  const l2 = getLuminance(rgb2);

  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);

  return (lighter + 0.05) / (darker + 0.05);
}

/* ─── Quiet-Zone Safe Threshold Calculation (Minimum 4 modules) ─── */
// modules: 4 is the ISO recommendation; phone cameras read reliably from 2
export function getQuietZoneThreshold(qrInstance, designSize, modules = 4) {
  if (!qrInstance || !designSize) return 0;
  // qr-code-styling keeps its qrcode-generator matrix on `_qr`
  const moduleCount = qrInstance._qr?.getModuleCount?.()
    ?? qrInstance._qrCode?.getModuleCount?.()
    ?? 0;
  if (!moduleCount || moduleCount === 0) return 0;
  const moduleSize = designSize / moduleCount;
  return Math.ceil(modules * moduleSize);
}

/**
 * Escape special regex characters in a string so it can be safely used
 * as a literal pattern in new RegExp() or String.prototype.replace().
 */
export function escapeRegExp(string) {
  if (!string) return '';
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * @deprecated Prefer placeholder-based reconstruction via FORMATTERS.wifi({ ...inputs, password: '********' }).
 * String-search redaction on already-escaped Wi-Fi strings can desync when passwords contain reserved characters.
 */
export function redactWifiPassword(wifiString, password) {
  if (!wifiString) return '';
  let result = wifiString;

  if (typeof password === 'string' && password.length > 0) {
    if (result.includes(password)) {
      result = result.split(password).join('********');
    }
  } else {
    // Fallback pattern matching for Wi-Fi spec format: P:<password>;
    result = result.replace(/P:[^;]*;/g, 'P:********;');
  }

  return result;
}
