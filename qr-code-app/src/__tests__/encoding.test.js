import { describe, it, expect } from 'vitest';
import {
  FORMATTERS, sanitize, sanitizeUrl, safeHttpUrl, toQrByteString, utf8ByteLength,
  getQrCapacityInfo, pickErrorCorrection, buildQrOptions, encodeB64Json, decodeB64Json,
  mergeKnown, getQuietZoneThreshold,
} from '../constants.js';
import { DEFAULT_DESIGN, DEFAULT_INPUTS } from '../store.js';

// Decode a one-byte-per-character string back to text, the way a phone scanner reads UTF-8.
const fromByteString = (s) => new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0)));

describe('UTF-8 QR payload encoding (Arabic support)', () => {
  it('turns Arabic text into UTF-8 bytes that decode back to the original', () => {
    const text = 'قائمة الطعام';
    const bytes = toQrByteString(text);
    for (const ch of bytes) expect(ch.charCodeAt(0)).toBeLessThan(256);
    expect(fromByteString(bytes)).toBe(text);
  });

  it('round-trips mixed Arabic / English / emoji text', () => {
    const text = 'Menu - المنيو 🍔 & 5<10';
    expect(fromByteString(toQrByteString(text))).toBe(text);
  });

  it('leaves plain ASCII unchanged', () => {
    expect(toQrByteString('https://example.com/menu?a=1&b=2')).toBe('https://example.com/menu?a=1&b=2');
  });

  it('counts bytes, not characters', () => {
    expect(utf8ByteLength('abc')).toBe(3);
    expect(utf8ByteLength('منيو')).toBe(8);
  });

  it('buildQrOptions passes UTF-8 bytes to the QR library', () => {
    const opts = buildQrOptions({ data: 'منيو', design: DEFAULT_DESIGN, width: 300, margin: 0, logoMargin: 6 });
    expect(fromByteString(opts.data)).toBe('منيو');
    expect(opts.margin).toBe(0);
  });
});

describe('sanitize keeps text exactly as typed', () => {
  it('does not HTML-escape < > & or quotes', () => {
    expect(sanitize('5<10 & "ok" > 3')).toBe('5<10 & "ok" > 3');
    expect(sanitize('<b>bold</b>')).toBe('<b>bold</b>');
  });

  it('keeps newlines and Arabic, strips control characters', () => {
    expect(sanitize('سطر\nline\u0000\u0007')).toBe('سطر\nline');
  });

  it('Wi-Fi passwords with < and & are encoded correctly', () => {
    expect(FORMATTERS.wifi({ ssid: 'شبكة', password: 'a<b&c', encryption: 'WPA' }))
      .toBe('WIFI:T:WPA;S:شبكة;P:a<b&c;H:false;;');
  });

  it('still blocks dangerous URL schemes, including obfuscated ones', () => {
    expect(sanitizeUrl('java\tscript:alert(1)')).toBe('');
    expect(sanitizeUrl(' javascript:alert(1)')).toBe('');
    expect(safeHttpUrl('mailto:a@b.co')).toBe('');
    expect(safeHttpUrl('https://example.com/a b')).toBe('https://example.com/a%20b');
  });
});

describe('Error correction and capacity', () => {
  it('uses H only when a logo is present', () => {
    expect(pickErrorCorrection(true)).toBe('H');
    expect(pickErrorCorrection(false)).toBe('M');
  });

  it('reports content that is too large for the chosen level', () => {
    expect(getQrCapacityInfo('a'.repeat(1400), false).fits).toBe(true);
    expect(getQrCapacityInfo('a'.repeat(1400), true).fits).toBe(false);
    // 700 Arabic letters = 1400 bytes
    const arabic = getQrCapacityInfo('م'.repeat(700), true);
    expect(arabic.bytes).toBe(1400);
    expect(arabic.fits).toBe(false);
  });
});

describe('Bio and app redirect links', () => {
  it('Unicode-safe base64 JSON round-trip', () => {
    const obj = { n: 'مطعم الشيف', b: 'Best food 🍕' };
    expect(decodeB64Json(encodeB64Json(obj))).toEqual(obj);
    expect(decodeB64Json('%%%not-base64')).toBeNull();
  });

  it('social payload carries the photo link and drops unsafe links', () => {
    const url = FORMATTERS.social({
      socialName: 'مطعم', socialAvatarUrl: 'https://example.com/me.jpg',
      socialFacebook: 'javascript:alert(1)',
    });
    const data = decodeB64Json(url.split('#bio:')[1]);
    expect(data).toEqual({ n: 'مطعم', av: 'https://example.com/me.jpg' });
  });

  it('app store QR with both links uses an https page, not a data: URL', () => {
    const url = FORMATTERS.appstore({
      iosUrl: 'https://apps.apple.com/app/id1', androidUrl: 'https://play.google.com/store/apps/details?id=x',
    });
    expect(url.startsWith('data:')).toBe(false);
    expect(url).toContain('#app:');
    expect(decodeB64Json(url.split('#app:')[1])).toEqual({
      i: 'https://apps.apple.com/app/id1', a: 'https://play.google.com/store/apps/details?id=x',
    });
  });
});

describe('Restoring shared / saved state', () => {
  it('keeps known keys with the right types and fills in defaults', () => {
    const merged = mergeKnown(DEFAULT_DESIGN, { margin: 0, size: '999', evil: 'x' });
    expect(merged.margin).toBe(0);
    expect(merged.size).toBe(DEFAULT_DESIGN.size);
    expect(merged).not.toHaveProperty('evil');
  });

  it('drops the removed socialAvatar field from old saves', () => {
    const merged = mergeKnown(DEFAULT_INPUTS, { socialAvatar: 'data:image/jpeg;base64,AAAA' });
    expect(merged).not.toHaveProperty('socialAvatar');
    expect(merged.socialAvatarUrl).toBe('');
  });
});

describe('Quiet zone threshold', () => {
  it('reads the module count from qr-code-styling\'s _qr object', () => {
    expect(getQuietZoneThreshold({ _qr: { getModuleCount: () => 29 } }, 600)).toBe(83);
  });
});
