/**
 * Hospital Time & Date Utility Standards
 * Centralizes all date/time formatting and day-boundary calculations around
 * the Hospital Timezone & Clinical Clock Configuration (defaults to Asia/Kolkata UTC+05:30).
 */

export interface HospitalTimeConfig {
  timezone: string;
  timeFormat: '24H' | '12H';
  dateFormat: string;
}

export const DEFAULT_HOSPITAL_TIME_CONFIG: HospitalTimeConfig = {
  timezone: 'Asia/Kolkata', // IST (+05:30)
  timeFormat: '24H',        // Standard for NABH ICU / Ward charts
  dateFormat: 'DD/MM/YYYY'
};

/**
 * Common hospital timezones
 */
export const HOSPITAL_TIMEZONES = [
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST - India Standard Time, UTC+05:30)' },
  { value: 'Asia/Dubai', label: 'Asia/Dubai (GST - Gulf Standard Time, UTC+04:00)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT, UTC+08:00)' },
  { value: 'UTC', label: 'UTC (Coordinated Universal Time, UTC+00:00)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST, UTC+00:00 / +01:00)' },
  { value: 'America/New_York', label: 'America/New_York (EST/EDT, UTC-05:00 / -04:00)' },
];

export const HOSPITAL_DAY_NAMES = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
] as const;

export function getActiveHospitalTimezone(): string {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('hospital_timezone');
      if (stored && stored.trim()) return stored.trim();
    } catch {}
  }
  return DEFAULT_HOSPITAL_TIME_CONFIG.timezone;
}

/**
 * Returns the active time format ('24H' or '12H') configured in the hospital settings or localStorage.
 * Defaults to '24H' (NABH medical standard).
 */
export function getActiveHospitalTimeFormat(): '24H' | '12H' {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('hospital_time_format');
      if (stored === '12H' || stored === '24H') return stored;
    } catch {}
  }
  return DEFAULT_HOSPITAL_TIME_CONFIG.timeFormat;
}

export function getActiveHospitalDateFormat(): string {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('hospital_date_format');
      if (stored && stored.trim()) return stored.trim();
    } catch {}
  }
  return DEFAULT_HOSPITAL_TIME_CONFIG.dateFormat;
}

/**
 * Extracts calendar & clock parts of a Date in the specified IANA timezone.
 */
export function getHospitalDateParts(
  date: Date = new Date(),
  timezone: string = getActiveHospitalTimezone()
): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(date);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value || 0);
    const hour = get('hour');
    return {
      year: get('year'),
      month: get('month'),
      day: get('day'),
      hour: hour === 24 ? 0 : hour,
      minute: get('minute'),
      second: get('second'),
    };
  } catch {
    // Fallback to IST (+05:30) if an invalid timezone string is passed
    const ist = new Date(date.getTime() + 330 * 60 * 1000);
    return {
      year: ist.getUTCFullYear(),
      month: ist.getUTCMonth() + 1,
      day: ist.getUTCDate(),
      hour: ist.getUTCHours(),
      minute: ist.getUTCMinutes(),
      second: ist.getUTCSeconds(),
    };
  }
}

/**
 * Computes the UTC offset (in milliseconds) of a given IANA timezone at refDate.
 * Positive for east of UTC (e.g. Asia/Kolkata => +19800000).
 */
export function getHospitalTimezoneOffsetMs(
  timezone: string = DEFAULT_HOSPITAL_TIME_CONFIG.timezone,
  refDate: Date = new Date()
): number {
  const parts = getHospitalDateParts(refDate, timezone);
  const asUtcMs = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const refSecMs = Math.floor(refDate.getTime() / 1000) * 1000;
  return asUtcMs - refSecMs;
}

/**
 * Converts a calendar date (YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, or Date) to the exact UTC Date
 * representing 00:00:00.000 in the given Hospital Timezone.
 */
export function parseHospitalDate(
  dateInput?: string | Date | null,
  timezone: string = DEFAULT_HOSPITAL_TIME_CONFIG.timezone
): Date | null {
  if (!dateInput) return null;

  let year: number | null = null;
  let month: number | null = null;
  let day: number | null = null;

  if (dateInput instanceof Date) {
    if (isNaN(dateInput.getTime())) return null;
    const parts = getHospitalDateParts(dateInput, timezone);
    year = parts.year;
    month = parts.month;
    day = parts.day;
  } else {
    const trimmed = String(dateInput).trim();
    if (!trimmed) return null;

    const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    const ymdMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);

    if (dmyMatch) {
      day = parseInt(dmyMatch[1], 10);
      month = parseInt(dmyMatch[2], 10);
      year = parseInt(dmyMatch[3], 10);
    } else if (ymdMatch) {
      year = parseInt(ymdMatch[1], 10);
      month = parseInt(ymdMatch[2], 10);
      day = parseInt(ymdMatch[3], 10);
    } else {
      const parsed = new Date(trimmed);
      if (isNaN(parsed.getTime())) return null;
      const parts = getHospitalDateParts(parsed, timezone);
      year = parts.year;
      month = parts.month;
      day = parts.day;
    }
  }

  if (!year || !month || !day) return null;
  const approxUtc = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const offsetMs = getHospitalTimezoneOffsetMs(timezone, approxUtc);
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - offsetMs);
}

/**
 * Returns { start, end, nextDay } UTC Date bounds for a full 24h calendar day in the Hospital Timezone.
 * Defaults to "today" in the Hospital Timezone if dateInput is omitted.
 */
export function getHospitalDayRange(
  dateInput?: string | Date | null,
  timezone: string = DEFAULT_HOSPITAL_TIME_CONFIG.timezone
): { start: Date; end: Date; nextDay: Date } {
  const start = parseHospitalDate(dateInput ?? new Date(), timezone) || parseHospitalDate(new Date(), timezone)!;
  const nextDay = new Date(start.getTime() + 86400000);
  const end = new Date(nextDay.getTime() - 1);
  return { start, end, nextDay };
}

/**
 * Returns today's date as YYYY-MM-DD in the Hospital Timezone.
 */
export function getHospitalTodayYMD(timezone: string = getActiveHospitalTimezone()): string {
  const { year, month, day } = getHospitalDateParts(new Date(), timezone);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Returns uppercase weekday name (e.g. 'MONDAY') for a Date in the Hospital Timezone.
 */
export function getHospitalWeekday(
  date: Date = new Date(),
  timezone: string = DEFAULT_HOSPITAL_TIME_CONFIG.timezone
): (typeof HOSPITAL_DAY_NAMES)[number] {
  const { year, month, day } = getHospitalDateParts(date, timezone);
  const utcDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return HOSPITAL_DAY_NAMES[utcDay];
}

/**
 * Formats a Date object or the current time into the standard hospital time string
 * in the configured Hospital Timezone.
 */
export function getHospitalCurrentTime(
  date: Date = new Date(),
  overrideFormat?: '24H' | '12H',
  overrideTimezone?: string
): string {
  const fmt = overrideFormat || getActiveHospitalTimeFormat();
  const tz = overrideTimezone || getActiveHospitalTimezone();

  try {
    return date.toLocaleTimeString(fmt === '12H' ? 'en-US' : 'en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: fmt === '12H',
    });
  } catch {
    const parts = getHospitalDateParts(date, tz);
    if (fmt === '12H') {
      const meridiem = parts.hour >= 12 ? 'PM' : 'AM';
      const h12 = parts.hour % 12 || 12;
      return `${String(h12).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')} ${meridiem}`;
    }
    return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
  }
}

/**
 * Formats a Date in the configured Hospital Timezone and Date Format (DD/MM/YYYY, MM/DD/YYYY, YYYY-MM-DD).
 */
export function getHospitalFormattedDate(
  date: Date = new Date(),
  overrideDateFormat?: string,
  overrideTimezone?: string
): string {
  const tz = overrideTimezone || getActiveHospitalTimezone();
  const fmt = overrideDateFormat || getActiveHospitalDateFormat();
  const { year, month, day } = getHospitalDateParts(date, tz);
  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  const yyyy = String(year);

  if (fmt === 'MM/DD/YYYY') return `${mm}/${dd}/${yyyy}`;
  if (fmt === 'YYYY-MM-DD') return `${yyyy}-${mm}-${dd}`;
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Normalizes any time string (e.g. converts '04:37 PM' to '16:37' in 24H mode, or '16:37' to '04:37 PM' in 12H mode).
 */
export function normalizeHospitalTime(timeStr: string, targetFormat: '24H' | '12H' = '24H'): string {
  if (!timeStr) return '';
  const trimmed = timeStr.trim();

  const is24H = /^([01]?[0-9]|2[0-3]):([0-5][0-9])$/.test(trimmed);
  const match12H = trimmed.match(/^([0]?[1-9]|1[0-2]):([0-5][0-9])\s*(AM|PM)$/i);

  if (targetFormat === '24H') {
    if (is24H) {
      const [h, m] = trimmed.split(':');
      return `${h.padStart(2, '0')}:${m}`;
    }
    if (match12H) {
      let hour = parseInt(match12H[1], 10);
      const min = match12H[2];
      const meridiem = match12H[3].toUpperCase();
      if (meridiem === 'PM' && hour < 12) hour += 12;
      if (meridiem === 'AM' && hour === 12) hour = 0;
      return `${String(hour).padStart(2, '0')}:${min}`;
    }
  } else {
    // Target 12H
    if (match12H) return trimmed.toUpperCase();
    if (is24H) {
      const [hStr, m] = trimmed.split(':');
      let hour = parseInt(hStr, 10);
      const meridiem = hour >= 12 ? 'PM' : 'AM';
      hour = hour % 12 || 12;
      return `${String(hour).padStart(2, '0')}:${m} ${meridiem}`;
    }
  }

  return trimmed;
}
