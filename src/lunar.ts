import type { CalendarCell, LunarDate, MemorialEvent, ResolvedMemorial, SolarDate } from './types';

export const VN_TIMEZONE = 7;

const PI = Math.PI;

const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
const WEEKDAYS_VI = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

function INT(d: number): number {
  return Math.floor(d);
}

/**
 * Compute Julian Day Number from a Gregorian calendar date (dd/mm/yyyy).
 */
export function jdFromDate(dd: number, mm: number, yy: number): number {
  const a = INT((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd =
    dd +
    INT((153 * m + 2) / 5) +
    365 * y +
    INT(y / 4) -
    INT(y / 100) +
    INT(y / 400) -
    32045;
  if (jd < 2299161) {
    jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
  }
  return jd;
}

/**
 * Convert a Julian Day Number back to a Gregorian calendar date.
 */
export function jdToDate(jd: number): SolarDate {
  let a: number;
  let b: number;
  let c: number;
  if (jd > 2299160) {
    a = jd + 32044;
    b = INT((4 * a + 3) / 146097);
    c = a - INT((b * 146097) / 4);
  } else {
    b = 0;
    c = jd + 32082;
  }
  const d = INT((4 * c + 3) / 1461);
  const e = c - INT((1461 * d) / 4);
  const m = INT((5 * e + 2) / 153);
  const day = e - INT((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * INT(m / 10);
  const year = b * 100 + d - 4800 + INT(m / 10);
  return { day, month, year };
}

/**
 * Compute the time of the k-th new moon after Jan 1, 1900 13:51 UTC (Julian day).
 * Jean Meeus, Astronomical Algorithms.
 */
function newMoon(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = PI / 180;
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 = Jd1 + 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr);
  C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  C1 = C1 + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  const deltat =
    T < -11
      ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return Jd1 + C1 - deltat;
}

/**
 * Sun longitude in radians at a given Julian day (00:00 UTC).
 */
function sunLongitude(jdn: number): number {
  const T = (jdn - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = L0 + DL;
  L = L * dr;
  L = L - PI * 2 * INT(L / (PI * 2));
  return L;
}

function getNewMoonDay(k: number, timeZone: number): number {
  return INT(newMoon(k) + 0.5 + timeZone / 24);
}

function getSunLongitude(dayNumber: number, timeZone: number): number {
  return INT((sunLongitude(dayNumber - 0.5 - timeZone / 24) / PI) * 6);
}

function getLunarMonth11(yy: number, timeZone: number): number {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = INT(off / 29.530588853);
  let nm = getNewMoonDay(k, timeZone);
  const sunLong = getSunLongitude(nm, timeZone);
  if (sunLong >= 9) {
    nm = getNewMoonDay(k - 1, timeZone);
  }
  return nm;
}

function getLeapMonthOffset(a11: number, timeZone: number): number {
  const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  do {
    last = arc;
    i++;
    arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  } while (arc !== last && i < 14);
  return i - 1;
}

/**
 * Convert a Gregorian date to Vietnamese Lunar date (UTC+7 by default).
 */
export function solarToLunar(
  dd: number,
  mm: number,
  yy: number,
  timeZone = VN_TIMEZONE
): LunarDate {
  const dayNumber = jdFromDate(dd, mm, yy);
  const k = INT((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = getNewMoonDay(k + 1, timeZone);
  if (monthStart > dayNumber) {
    monthStart = getNewMoonDay(k, timeZone);
  }
  let a11 = getLunarMonth11(yy, timeZone);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = yy;
    a11 = getLunarMonth11(yy - 1, timeZone);
  } else {
    lunarYear = yy + 1;
    b11 = getLunarMonth11(yy + 1, timeZone);
  }
  const lunarDay = dayNumber - monthStart + 1;
  const diff = INT((monthStart - a11) / 29);
  let lunarLeap = false;
  let lunarMonth = diff + 11;
  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, timeZone);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      if (diff === leapMonthDiff) {
        lunarLeap = true;
      }
    }
  }
  if (lunarMonth > 12) {
    lunarMonth = lunarMonth - 12;
  }
  if (lunarMonth >= 11 && diff < 4) {
    lunarYear -= 1;
  }
  return {
    day: lunarDay,
    month: lunarMonth,
    year: lunarYear,
    isLeap: lunarLeap,
    jd: dayNumber
  };
}

/**
 * Convert a Vietnamese Lunar date to a Gregorian date.
 * Returns null if the requested lunar day/month does not exist in that lunar year
 * (e.g. day 30 in a 29-day month, or a leap month in a non-leap year).
 */
export function lunarToSolar(
  lunarDay: number,
  lunarMonth: number,
  lunarYear: number,
  isLeap = false,
  timeZone = VN_TIMEZONE
): SolarDate | null {
  if (lunarDay < 1 || lunarDay > 30 || lunarMonth < 1 || lunarMonth > 12) {
    return null;
  }

  let a11: number;
  let b11: number;
  if (lunarMonth < 11) {
    a11 = getLunarMonth11(lunarYear - 1, timeZone);
    b11 = getLunarMonth11(lunarYear, timeZone);
  } else {
    a11 = getLunarMonth11(lunarYear, timeZone);
    b11 = getLunarMonth11(lunarYear + 1, timeZone);
  }

  const k = INT(0.5 + (a11 - 2415021.076998695) / 29.530588853);
  let off = lunarMonth - 11;
  if (off < 0) {
    off += 12;
  }
  if (b11 - a11 > 365) {
    const leapOff = getLeapMonthOffset(a11, timeZone);
    let leapMonth = leapOff - 2;
    if (leapMonth <= 0) {
      leapMonth += 12;
    }
    if (isLeap && lunarMonth !== leapMonth) {
      return null;
    } else if (isLeap || off >= leapOff) {
      off += 1;
    }
  } else if (isLeap) {
    return null;
  }

  const monthStart = getNewMoonDay(k + off, timeZone);
  const candidate = jdToDate(monthStart + lunarDay - 1);
  const check = solarToLunar(candidate.day, candidate.month, candidate.year, timeZone);
  if (
    check.day !== lunarDay ||
    check.month !== lunarMonth ||
    check.year !== lunarYear ||
    check.isLeap !== isLeap
  ) {
    return null;
  }
  return candidate;
}

/**
 * Return the length (29 or 30) of a given Vietnamese lunar month in a lunar year.
 */
export function getLunarMonthLength(
  lunarMonth: number,
  lunarYear: number,
  isLeap = false,
  timeZone = VN_TIMEZONE
): 29 | 30 | null {
  const day1 = lunarToSolar(1, lunarMonth, lunarYear, isLeap, timeZone);
  if (!day1) return null;
  const day30 = lunarToSolar(30, lunarMonth, lunarYear, isLeap, timeZone);
  return day30 ? 30 : 29;
}

/**
 * Get the Vietnamese Can-Chi year name (e.g., 1969 -> Kỷ Dậu, 2026 -> Bính Ngọ).
 */
export function getCanChiYear(lunarYear: number): string {
  const canIdx = ((lunarYear + 6) % 10 + 10) % 10;
  const chiIdx = ((lunarYear + 8) % 12 + 12) % 12;
  return `${CAN[canIdx]} ${CHI[chiIdx]}`;
}

export function getWeekdayName(solar: SolarDate): string {
  const d = new Date(Date.UTC(solar.year, solar.month - 1, solar.day));
  return WEEKDAYS_VI[d.getUTCDay()];
}

export function getShortWeekday(solar: SolarDate): string {
  const d = new Date(Date.UTC(solar.year, solar.month - 1, solar.day));
  const day = d.getUTCDay();
  return day === 0 ? 'CN' : `T${day + 1}`;
}

/**
 * Build a Monday-first calendar grid (35 or 42 cells) for a given Gregorian month.
 */
export function getMonthCalendarGrid(
  year: number,
  month: number,
  today: SolarDate
): CalendarCell[] {
  const firstDayJd = jdFromDate(1, month, year);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstUtcDay = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0=Sun..6=Sat
  const leadingDays = (firstUtcDay + 6) % 7; // Mon=0..Sun=6
  const totalCells = leadingDays + daysInMonth > 35 ? 42 : 35;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const jd = firstDayJd - leadingDays + i;
    const solar = jdToDate(jd);
    const lunar = solarToLunar(solar.day, solar.month, solar.year, VN_TIMEZONE);
    const utcDay = new Date(Date.UTC(solar.year, solar.month - 1, solar.day)).getUTCDay();
    cells.push({
      solar,
      lunar,
      isCurrentMonth: solar.year === year && solar.month === month,
      isToday:
        solar.year === today.year &&
        solar.month === today.month &&
        solar.day === today.day,
      isSunday: utcDay === 0,
      weekdayName: WEEKDAYS_VI[utcDay]
    });
  }
  return cells;
}

/**
 * Resolve all fixed-lunar memorials into exact Gregorian dates occurring in `gregorianYear`.
 * - Uses regular (non-leap) lunar months.
 * - If lunarDay === 30 falls on a 29-day month, resolves to day 29 with adjustedFromDay30 = true.
 * - Scans lunarYear - 1, lunarYear, lunarYear + 1 so late-Chạp / early-Giêng dates are never missed.
 */
export function resolveMemorialsForYear(
  memorials: MemorialEvent[],
  gregorianYear: number
): ResolvedMemorial[] {
  const raw: Omit<ResolvedMemorial, 'occurrenceIndex'>[] = [];

  for (const memorial of memorials) {
    for (const lunarYear of [gregorianYear - 1, gregorianYear, gregorianYear + 1]) {
      let actualLunarDay = memorial.lunarDay;
      let adjustedFromDay30 = false;
      let solar = lunarToSolar(
        memorial.lunarDay,
        memorial.lunarMonth,
        lunarYear,
        false,
        VN_TIMEZONE
      );

      if (!solar && memorial.lunarDay === 30) {
        solar = lunarToSolar(29, memorial.lunarMonth, lunarYear, false, VN_TIMEZONE);
        if (solar) {
          actualLunarDay = 29;
          adjustedFromDay30 = true;
        }
      }

      if (solar && solar.year === gregorianYear) {
        raw.push({
          memorial,
          solar,
          actualLunarDay,
          lunarYear,
          adjustedFromDay30
        });
      }
    }
  }

  raw.sort((a, b) => {
    if (a.solar.year !== b.solar.year) return a.solar.year - b.solar.year;
    if (a.solar.month !== b.solar.month) return a.solar.month - b.solar.month;
    if (a.solar.day !== b.solar.day) return a.solar.day - b.solar.day;
    return a.memorial.name.localeCompare(b.memorial.name, 'vi');
  });

  const seenCount = new Map<string, number>();
  return raw.map((item) => {
    const count = seenCount.get(item.memorial.id) ?? 0;
    seenCount.set(item.memorial.id, count + 1);
    return {
      ...item,
      occurrenceIndex: count
    };
  });
}
