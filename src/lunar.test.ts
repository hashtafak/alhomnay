import { describe, expect, it } from 'vitest';
import {
  getCanChiYear,
  getLunarMonthLength,
  getMonthCalendarGrid,
  lunarToSolar,
  resolveMemorialsForYear,
  solarToLunar
} from './lunar';
import type { MemorialEvent } from './types';

describe('Vietnamese Lunar Calendar (UTC+7)', () => {
  it('converts Unix Epoch 1970-01-01 to 24/11/1969 ÂL (Kỷ Dậu)', () => {
    const lunar = solarToLunar(1, 1, 1970);
    expect(lunar.day).toBe(24);
    expect(lunar.month).toBe(11);
    expect(lunar.year).toBe(1969);
    expect(lunar.isLeap).toBe(false);
    expect(getCanChiYear(lunar.year)).toBe('Kỷ Dậu');
  });

  it('handles 1985 Tết difference between Vietnam (UTC+7: Jan 21) and China (UTC+8: Feb 20)', () => {
    const vnTet = solarToLunar(21, 1, 1985);
    expect(vnTet.day).toBe(1);
    expect(vnTet.month).toBe(1);
    expect(vnTet.year).toBe(1985);
    expect(vnTet.isLeap).toBe(false);
    expect(getCanChiYear(1985)).toBe('Ất Sửu');
  });

  it('matches known Vietnamese Tết dates (2024–2030)', () => {
    const cases: Array<[number, number, number, string]> = [
      [10, 2, 2024, 'Giáp Thìn'],
      [29, 1, 2025, 'Ất Tỵ'],
      [17, 2, 2026, 'Bính Ngọ'],
      [6, 2, 2027, 'Đinh Mùi'],
      [26, 1, 2028, 'Mậu Thân'],
      [13, 2, 2029, 'Kỷ Dậu'],
      [2, 2, 2030, 'Canh Tuất'] // VN UTC+7 New Moon is Feb 2 23:07 (CN UTC+8 is Feb 3 00:07)
    ];

    for (const [dd, mm, yy, expectedCanChi] of cases) {
      const lunar = solarToLunar(dd, mm, yy);
      expect(lunar.day).toBe(1);
      expect(lunar.month).toBe(1);
      expect(lunar.year).toBe(yy);
      expect(lunar.isLeap).toBe(false);
      expect(getCanChiYear(lunar.year)).toBe(expectedCanChi);
    }
  });

  it('converts 2026-12-17 accurately to 9/11/2026 ÂL', () => {
    const lunar = solarToLunar(17, 12, 2026);
    expect(lunar.day).toBe(9);
    expect(lunar.month).toBe(11);
    expect(lunar.year).toBe(2026);
    expect(lunar.isLeap).toBe(false);
  });

  it('detects Vietnamese leap months (2023 nhuận tháng 2, 2025 nhuận tháng 6)', () => {
    const leap2023 = solarToLunar(22, 3, 2023);
    expect(leap2023).toMatchObject({ day: 1, month: 2, year: 2023, isLeap: true });

    const leap2025 = solarToLunar(25, 7, 2025);
    expect(leap2025).toMatchObject({ day: 1, month: 6, year: 2025, isLeap: true });
  });

  it('round-trips every day from 2020-01-01 to 2030-12-31 accurately', () => {
    const start = new Date(Date.UTC(2020, 0, 1));
    const end = new Date(Date.UTC(2030, 11, 31));
    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const dd = d.getUTCDate();
      const mm = d.getUTCMonth() + 1;
      const yy = d.getUTCFullYear();
      const lunar = solarToLunar(dd, mm, yy);
      const back = lunarToSolar(lunar.day, lunar.month, lunar.year, lunar.isLeap);
      expect(back).toEqual({ day: dd, month: mm, year: yy });
    }
  });

  it('returns null when requesting day 30 in a 29-day month or a nonexistent leap month', () => {
    expect(getLunarMonthLength(2, 2026, false)).toBe(29);
    expect(lunarToSolar(30, 2, 2026, false)).toBeNull();
    expect(lunarToSolar(1, 5, 2026, true)).toBeNull();
    expect(lunarToSolar(1, 12, 2026, true)).toBeNull();
  });

  it('builds a Monday-first December 2026 calendar grid', () => {
    const grid = getMonthCalendarGrid(2026, 12, { day: 17, month: 12, year: 2026 });
    expect(grid.length).toBe(35);
    expect(grid[0].solar).toEqual({ day: 30, month: 11, year: 2026 });
    expect(grid[0].isCurrentMonth).toBe(false);
    const todayCell = grid.find((c) => c.isToday);
    expect(todayCell?.solar).toEqual({ day: 17, month: 12, year: 2026 });
    expect(todayCell?.lunar).toMatchObject({ day: 9, month: 11, year: 2026 });
  });

  it('resolves memorials for a Gregorian year including day-30 fallback and cross-year Chạp dates', () => {
    const memorials: MemorialEvent[] = [
      { id: '1', name: 'Giỗ Ông Nội', lunarDay: 15, lunarMonth: 11 },
      { id: '2', name: 'Giỗ Ông Ngoại', lunarDay: 30, lunarMonth: 2 },
      { id: '3', name: 'Giỗ Cụ Cố', lunarDay: 28, lunarMonth: 12 }
    ];

    const resolved = resolveMemorialsForYear(memorials, 2026);
    // 15/11 ÂL occurs twice in Gregorian 2026 (Jan 3 for 2025 ÂL and Dec 23 for 2026 ÂL)
    expect(resolved).toHaveLength(4);

    // 28/12/2025 ÂL falls in Feb 2026
    const cuCo = resolved.find((r) => r.memorial.id === '3');
    expect(cuCo?.solar).toEqual({ day: 15, month: 2, year: 2026 });
    expect(cuCo?.lunarYear).toBe(2025);
    expect(cuCo?.adjustedFromDay30).toBe(false);

    // 30/02/2026 ÂL falls back to 29/02/2026 ÂL (month 2/2026 has 29 days)
    const ongNgoai = resolved.find((r) => r.memorial.id === '2');
    expect(ongNgoai?.adjustedFromDay30).toBe(true);
    expect(ongNgoai?.actualLunarDay).toBe(29);
    expect(ongNgoai?.solar).toEqual({ day: 16, month: 4, year: 2026 });

    // 15/11/2026 ÂL
    const ongNoiDec = resolved.find((r) => r.memorial.id === '1' && r.lunarYear === 2026);
    expect(ongNoiDec?.solar).toEqual({ day: 23, month: 12, year: 2026 });
  });

  it('does not duplicate memorials in a leap-month year (2025 nhuận tháng 6)', () => {
    const memorials: MemorialEvent[] = [
      { id: 'leap-test', name: 'Giỗ Tháng Sáu', lunarDay: 10, lunarMonth: 6 }
    ];
    const resolved = resolveMemorialsForYear(memorials, 2025);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].solar).toEqual({ day: 4, month: 7, year: 2025 });
  });
});
