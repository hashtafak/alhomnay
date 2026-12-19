import { describe, expect, it } from 'vitest';
import {
  decodeMemorialsFromBase64,
  encodeMemorialsToBase64,
  parseMemorialData,
  parseMemorialFile,
  serializeMemorialFile
} from './storage';
import type { MemorialEvent } from './types';

describe('Memorial JSON storage serialization & validation', () => {
  it('serializes and parses valid memorial files cleanly', () => {
    const sample: MemorialEvent[] = [
      { id: '1', name: 'Giỗ Ông Nội', lunarDay: 15, lunarMonth: 11 },
      { id: '2', name: 'Giỗ Ông Ngoại', lunarDay: 30, lunarMonth: 2 }
    ];

    const json = serializeMemorialFile(sample);
    const parsed = parseMemorialFile(json);
    expect(parsed).toEqual(sample);
  });

  it('includes optional driveScriptUrl without storing any secret token', () => {
    const sample: MemorialEvent[] = [{ id: '1', name: 'Giỗ Cụ', lunarDay: 5, lunarMonth: 3 }];
    const url = 'https://script.google.com/macros/s/abc123/exec';

    const json = serializeMemorialFile(sample, { driveScriptUrl: `  ${url}  ` });
    const rawObj = JSON.parse(json) as Record<string, unknown>;
    expect(rawObj.driveScriptUrl).toBe(url);
    expect(rawObj).not.toHaveProperty('token');

    const parsed = parseMemorialData(json);
    expect(parsed.events).toEqual(sample);
    expect(parsed.driveScriptUrl).toBe(url);

    // Blank URL is omitted
    const jsonNoUrl = serializeMemorialFile(sample, { driveScriptUrl: '   ' });
    expect(JSON.parse(jsonNoUrl)).not.toHaveProperty('driveScriptUrl');
    expect(parseMemorialData(jsonNoUrl).driveScriptUrl).toBeUndefined();
  });

  it('accepts a plain array and fills missing ids', () => {
    const raw = JSON.stringify([{ name: '  Giỗ Cụ  ', lunarDay: 28, lunarMonth: 12 }]);
    const parsed = parseMemorialData(raw);
    expect(parsed.driveScriptUrl).toBeUndefined();
    expect(parsed.events).toHaveLength(1);
    expect(parsed.events[0].name).toBe('Giỗ Cụ');
    expect(parsed.events[0].lunarDay).toBe(28);
    expect(parsed.events[0].lunarMonth).toBe(12);
    expect(parsed.events[0].id.length).toBeGreaterThan(0);
  });

  it('throws friendly errors on invalid JSON or out-of-range lunar dates', () => {
    expect(() => parseMemorialFile('{not json')).toThrow('JSON');
    expect(() => parseMemorialFile('{}')).toThrow('events');
    expect(() =>
      parseMemorialFile(JSON.stringify({ version: 1, events: [{ name: '', lunarDay: 1, lunarMonth: 1 }] }))
    ).toThrow('tên');
    expect(() =>
      parseMemorialFile(JSON.stringify({ version: 1, events: [{ name: 'Test', lunarDay: 31, lunarMonth: 1 }] }))
    ).toThrow('1 đến 30');
    expect(() =>
      parseMemorialFile(JSON.stringify({ version: 1, events: [{ name: 'Test', lunarDay: 1, lunarMonth: 13 }] }))
    ).toThrow('1 đến 12');
    expect(() =>
      parseMemorialFile(JSON.stringify({ version: 1, events: [{ name: 'Test', lunarDay: true, lunarMonth: 1 }] }))
    ).toThrow('1 đến 30');
  });
});

describe('Memorial Base64 encode & decode', () => {
  it('round-trips Vietnamese diacritics, driveScriptUrl, whitespace, and URL-safe Base64', () => {
    const sample: MemorialEvent[] = [
      { id: '1', name: 'Giỗ Bà Nội (Cố)', lunarDay: 14, lunarMonth: 8 },
      { id: '2', name: 'Giỗ Ông Ngoại', lunarDay: 2, lunarMonth: 1 }
    ];
    const url = 'https://script.google.com/macros/s/demo-id/exec';

    const b64 = encodeMemorialsToBase64(sample, { driveScriptUrl: url });
    expect(b64).not.toContain('token');

    // Simulate line-wrapping / whitespace from messaging apps
    const wrapped = `  ${b64.slice(0, 20)}\n${b64.slice(20)}  `;
    expect(decodeMemorialsFromBase64(wrapped)).toEqual({
      events: sample,
      driveScriptUrl: url
    });

    // Simulate URL-safe Base64 without padding
    const urlSafe = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(decodeMemorialsFromBase64(urlSafe)).toEqual({
      events: sample,
      driveScriptUrl: url
    });
  });

  it('rejects empty, malformed Base64, and valid Base64 with invalid payload', () => {
    expect(() => decodeMemorialsFromBase64('   ')).toThrow('Base64');
    expect(() => decodeMemorialsFromBase64('not!valid!base64!')).toThrow('Base64');

    const badJsonB64 = btoa('{"version":1}');
    expect(() => decodeMemorialsFromBase64(badJsonB64)).toThrow('events');
  });
});
