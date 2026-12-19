export interface SolarDate {
  day: number;
  month: number;
  year: number;
}

export interface LunarDate {
  day: number;
  month: number;
  year: number;
  isLeap: boolean;
  jd: number;
}

export interface MemorialEvent {
  id: string;
  name: string;
  lunarDay: number;
  lunarMonth: number;
}

export interface ResolvedMemorial {
  memorial: MemorialEvent;
  solar: SolarDate;
  actualLunarDay: number;
  lunarYear: number;
  adjustedFromDay30: boolean;
  occurrenceIndex: number;
}

export interface StoredMemorialFile {
  version: 1;
  events: MemorialEvent[];
  driveScriptUrl?: string;
}

export interface CalendarCell {
  solar: SolarDate;
  lunar: LunarDate;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSunday: boolean;
  weekdayName: string;
}
