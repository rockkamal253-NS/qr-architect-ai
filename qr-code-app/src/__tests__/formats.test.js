import { describe, it, expect } from 'vitest';
import { FORMATTERS, validate, escapeCardText, decimalToUnits, checkCryptoAmount } from '../constants.js';
import { getFrameLayout, composeFramedSvg, isRtlText } from '../frame.js';
import { DEFAULT_DESIGN } from '../store.js';

describe('Event QR codes include dates', () => {
  it('writes start and end times (floating local time)', () => {
    const data = FORMATTERS.event({ summary: 'Launch', eventStart: '2026-12-24T19:30', eventEnd: '2026-12-24T22:00' });
    expect(data).toContain('DTSTART:20261224T193000');
    expect(data).toContain('DTEND:20261224T220000');
    expect(data.startsWith('BEGIN:VEVENT')).toBe(true);
  });

  it('defaults to a 1-hour event when there is no end', () => {
    expect(FORMATTERS.event({ summary: 'X', eventStart: '2026-12-31T23:30' })).toContain('DTEND:20270101T003000');
  });

  it('writes all-day events with an exclusive end date', () => {
    const data = FORMATTERS.event({ summary: 'Eid', eventStart: '2026-12-24', eventEnd: '2026-12-26', eventAllDay: true });
    expect(data).toContain('DTSTART;VALUE=DATE:20261224');
    expect(data).toContain('DTEND;VALUE=DATE:20261227');
  });

  it('requires a start date and an end after the start', () => {
    expect(validate.event({ summary: 'X' }).state).toBe('idle');
    expect(validate.event({ summary: 'X', eventStart: '2026-12-24T10:00', eventEnd: '2026-12-24T09:00' }).state).toBe('invalid');
    expect(validate.event({ summary: 'X', eventStart: '2026-12-24T10:00' }).state).toBe('valid');
  });
});

describe('vCard and event text escaping', () => {
  it('escapes commas, semicolons, backslashes and line breaks', () => {
    expect(escapeCardText('Smith, Jones; Co\\X\nLine 2')).toBe('Smith\\, Jones\\; Co\\\\X\\nLine 2');
  });

  it('keeps a company with commas in one field', () => {
    const card = FORMATTERS.vcard({ firstName: 'Ali', lastName: 'Hassan', company: 'Smith, Jones & Co' });
    expect(card).toContain('ORG:Smith\\, Jones & Co');
    expect(card.split('\r\n')).toContain('END:VCARD');
  });

  it('escapes event text too', () => {
    expect(FORMATTERS.event({ summary: 'Dinner; drinks', eventStart: '2026-01-01T20:00' })).toContain('SUMMARY:Dinner\\; drinks');
  });
});

describe('Crypto amounts', () => {
  it('converts ETH to wei exactly', () => {
    expect(decimalToUnits('0.0015', 18)).toBe('1500000000000000');
    expect(decimalToUnits('1', 18)).toBe('1000000000000000000');
    expect(FORMATTERS.crypto({ coin: 'ethereum', address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb2', amount: '0.5' }))
      .toBe('ethereum:0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb2?value=500000000000000000');
  });

  it('keeps BTC amounts in BTC and rejects bad amounts', () => {
    expect(FORMATTERS.crypto({ coin: 'bitcoin', address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', amount: '0.1' }))
      .toBe('bitcoin:bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh?amount=0.1');
    expect(checkCryptoAmount('bitcoin', '0.123456789').ok).toBe(false);
    expect(checkCryptoAmount('bitcoin', 'abc').ok).toBe(false);
    expect(checkCryptoAmount('ethereum', '0').ok).toBe(false);
  });
});

describe('Scan-me frame layout', () => {
  const design = { ...DEFAULT_DESIGN, frameText: 'Scan for menu' };

  it('is just the QR when the frame is off', () => {
    const l = getFrameLayout({ ...design, frameStyle: 'none' }, 300);
    expect(l).toMatchObject({ width: 300, height: 300, qr: { x: 0, y: 0, size: 300 } });
  });

  it('adds room for the text below or above the code', () => {
    for (const style of ['label', 'pill', 'frame', 'card']) {
      const below = getFrameLayout({ ...design, frameStyle: style, framePosition: 'bottom' }, 300);
      const above = getFrameLayout({ ...design, frameStyle: style, framePosition: 'top' }, 300);
      expect(below.height).toBeGreaterThan(below.width);
      expect(below.text.y).toBeGreaterThan(below.qr.y + below.qr.size);
      expect(above.text.y).toBeLessThan(above.qr.y);
      expect(below.qr.size).toBe(300);
    }
  });

  it('marks Arabic text as right-to-left and escapes text in SVG', () => {
    expect(isRtlText('امسح لعرض المنيو')).toBe(true);
    const l = getFrameLayout({ ...design, frameStyle: 'pill', frameText: 'A <b> & "c"' }, 300);
    const svg = composeFramedSvg(l, '<?xml version="1.0"?><svg width="300" height="300"></svg>');
    expect(svg).toContain('A &lt;b&gt; &amp; &quot;c&quot;');
    expect(svg).not.toContain('<?xml');
    expect(svg.startsWith('<svg')).toBe(true);
  });
});
