import { describe, expect, it } from 'vitest';
import { escapeIcsText, foldIcsLine, generateIcs } from './ics';
import type { ResolvedMemorial } from './types';

describe('ICS Generator (RFC 5545)', () => {
  const fixedStamp = new Date(Date.UTC(2026, 11, 17, 12, 0, 0));

  it('generates valid CRLF all-day events with -P7D alarm and stable UID', () => {
    const resolved: ResolvedMemorial[] = [
      {
        memorial: { id: 'ong-noi', name: 'Giỗ Ông Nội', lunarDay: 15, lunarMonth: 11 },
        solar: { day: 23, month: 12, year: 2026 },
        actualLunarDay: 15,
        lunarYear: 2026,
        adjustedFromDay30: false,
        occurrenceIndex: 0
      }
    ];

    const ics = generateIcs(resolved, 2026, fixedStamp);
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics).not.toMatch(/[^\r]\n/);
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('END:VCALENDAR\r\n');
    expect(ics).toContain('UID:ong-noi-2026@alhomnay.local\r\n');
    expect(ics).toContain('DTSTAMP:20261217T120000Z\r\n');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261223\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20261224\r\n');
    expect(ics).toContain('SUMMARY:Giỗ Ông Nội (15/11 ÂL)\r\n');
    expect(ics).toContain('TRIGGER:-P7D\r\n');
  });

  it('handles Dec 31 -> Jan 1 year rollover for DTEND', () => {
    const resolved: ResolvedMemorial[] = [
      {
        memorial: { id: 'yearend', name: 'Giỗ Cuối Năm', lunarDay: 22, lunarMonth: 11 },
        solar: { day: 31, month: 12, year: 2026 },
        actualLunarDay: 22,
        lunarYear: 2026,
        adjustedFromDay30: false,
        occurrenceIndex: 0
      }
    ];

    const ics = generateIcs(resolved, 2026, fixedStamp);
    expect(ics).toContain('DTSTART;VALUE=DATE:20261231\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20270101\r\n');
  });

  it('includes day-30 adjustment note and escapes special RFC 5545 characters', () => {
    const resolved: ResolvedMemorial[] = [
      {
        memorial: { id: 'special', name: 'Giỗ Cụ, Ông; Nội\\Ngoại', lunarDay: 30, lunarMonth: 2 },
        solar: { day: 17, month: 4, year: 2026 },
        actualLunarDay: 29,
        lunarYear: 2026,
        adjustedFromDay30: true,
        occurrenceIndex: 0
      }
    ];

    const ics = generateIcs(resolved, 2026, fixedStamp);
    const unfolded = ics.replace(/\r\n /g, '');
    expect(unfolded).toContain('SUMMARY:Giỗ Cụ\\, Ông\\; Nội\\\\Ngoại (30/02 ÂL)');
    expect(unfolded).toContain('tháng thiếu (29 ngày)');
  });

  it('escapes text and folds long UTF-8 lines at <= 75 octets without corrupting characters', () => {
    expect(escapeIcsText('A, B; C\\D\nE')).toBe('A\\, B\\; C\\\\D\\nE');

    const longLine = 'SUMMARY:' + 'Giỗ Ông Bà Cụ Kỵ Tổ Tiên '.repeat(8);
    const folded = foldIcsLine(longLine);
    const physicalLines = folded.split('\r\n');
    const encoder = new TextEncoder();
    for (let i = 0; i < physicalLines.length; i++) {
      expect(encoder.encode(physicalLines[i]).length).toBeLessThanOrEqual(75);
      if (i > 0) {
        expect(physicalLines[i].startsWith(' ')).toBe(true);
      }
    }
    expect(folded.replace(/\r\n /g, '')).toBe(longLine);
  });
});
