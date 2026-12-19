import { getCanChiYear } from './lunar';
import type { ResolvedMemorial, SolarDate } from './types';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatIcsDate(solar: SolarDate): string {
  return `${solar.year}${pad2(solar.month)}${pad2(solar.day)}`;
}

function addOneDay(solar: SolarDate): SolarDate {
  const d = new Date(Date.UTC(solar.year, solar.month - 1, solar.day + 1));
  return {
    day: d.getUTCDate(),
    month: d.getUTCMonth() + 1,
    year: d.getUTCFullYear()
  };
}

function formatDtstamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}` +
    `${pad2(date.getUTCMonth() + 1)}` +
    `${pad2(date.getUTCDate())}T` +
    `${pad2(date.getUTCHours())}` +
    `${pad2(date.getUTCMinutes())}` +
    `${pad2(date.getUTCSeconds())}Z`
  );
}

/**
 * Escape text values per RFC 5545 Section 3.3.11.
 */
export function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Fold a single iCalendar content line so no physical line exceeds 75 UTF-8 octets
 * without splitting multi-byte UTF-8 characters.
 */
export function foldIcsLine(line: string, maxOctets = 75): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= maxOctets) {
    return line;
  }

  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = maxOctets;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    if (currentBytes + chBytes > limit && current.length > 0) {
      chunks.push(current);
      current = ' ' + ch;
      currentBytes = 1 + chBytes;
      limit = maxOctets;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks.join('\r\n');
}

/**
 * Generate an RFC 5545 .ics calendar string for all resolved memorials in `targetYear`.
 * Each event is an all-day event (VALUE=DATE) with a 7-day prior VALARM (-P7D).
 */
export function generateIcs(
  resolved: ResolvedMemorial[],
  targetYear: number,
  dtstamp: Date = new Date()
): string {
  const stamp = formatDtstamp(dtstamp);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AlHomNay//Vietnamese Lunar Memorials//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`Ngày Giỗ Âm Lịch ${targetYear}`)}`,
    'X-WR-TIMEZONE:Asia/Ho_Chi_Minh'
  ];

  for (const item of resolved) {
    const { memorial, solar, actualLunarDay, lunarYear, adjustedFromDay30, occurrenceIndex } = item;
    const lunarLabel = `${pad2(memorial.lunarDay)}/${pad2(memorial.lunarMonth)} ÂL`;
    const suffix = occurrenceIndex > 0 ? `-${occurrenceIndex}` : '';
    const uid = `${memorial.id}-${targetYear}${suffix}@alhomnay.local`;
    const startDate = formatIcsDate(solar);
    const endDate = formatIcsDate(addOneDay(solar));
    const canChi = getCanChiYear(lunarYear);

    const descParts = [
      `Ngày giỗ theo Âm lịch Việt Nam: ${lunarLabel} (năm ${canChi}).`
    ];
    if (adjustedFromDay30) {
      descParts.push(
        `Lưu ý: Tháng ${memorial.lunarMonth}/${lunarYear} ÂL là tháng thiếu (29 ngày), tự động chuyển sang ngày ${pad2(actualLunarDay)}/${pad2(memorial.lunarMonth)} ÂL.`
      );
    }
    descParts.push('Tạo bởi Âm Lịch Hôm Nay.');

    const summary = `${memorial.name} (${lunarLabel})`;
    const alarmDesc = `Nhắc trước 1 tuần: ${summary}`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${startDate}`,
      `DTEND;VALUE=DATE:${endDate}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:-P7D',
      `DESCRIPTION:${escapeIcsText(alarmDesc)}`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.map((l) => foldIcsLine(l)).join('\r\n') + '\r\n';
}
