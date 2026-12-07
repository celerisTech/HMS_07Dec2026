/**
 * Hospital Time & Date Utility Standards
 * Supports Indian Standard Time (IST UTC+05:30) and NABH 24-Hour / 12-Hour formatting.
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
  return '24H';
}

/**
 * Formats a Date object or the current time into the standard hospital time string.
 * @param date Optional date (defaults to now)
 * @param overrideFormat Optional format override ('24H' | '12H')
 */
export function getHospitalCurrentTime(date: Date = new Date(), overrideFormat?: '24H' | '12H'): string {
  const fmt = overrideFormat || getActiveHospitalTimeFormat();
  
  if (fmt === '12H') {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }

  // Standard 24H: HH:mm (e.g. 14:46)
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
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

