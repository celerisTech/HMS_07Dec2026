// ------------------------------------------------------------------------------------------------
// CLINICAL VITAL SIGNS VALIDATION HELPERS
// ------------------------------------------------------------------------------------------------

export function validateVital(
  type: 'bp' | 'pulse' | 'temp' | 'spo2' | 'rr' | 'urine' | 'gcs' | 'blood' | 'numeric',
  val: any
): { isValid: boolean; warning?: string; shortWarning?: string } {
  if (val === undefined || val === null || val === '') return { isValid: true };
  const str = String(val).trim();
  if (!str) return { isValid: true };

  switch (type) {
    case 'bp': {
      // If user is actively typing and hasn't entered slash yet, wait until > 3 chars
      if (!str.includes('/')) {
        if (str.length <= 3) return { isValid: true };
        return { isValid: false, warning: 'BP format must be SBP/DBP (e.g. 120/80)', shortWarning: 'Use 120/80' };
      }
      const parts = str.split('/');
      if (parts.length !== 2) {
        return { isValid: false, warning: 'BP format must be SBP/DBP (e.g. 120/80)', shortWarning: 'Use 120/80' };
      }
      // If user entered slash but is still typing DBP (e.g. "120/"), don't flag error yet
      if (parts[1].trim() === '') return { isValid: true };

      const sbp = parseInt(parts[0].trim(), 10);
      const dbp = parseInt(parts[1].trim(), 10);
      if (isNaN(sbp) || isNaN(dbp)) {
        return { isValid: false, warning: 'Systolic & Diastolic must be numbers', shortWarning: 'Numbers only' };
      }
      if (sbp < 50 || sbp > 280) {
        return { isValid: false, warning: 'Systolic BP normally 50 - 280 mmHg', shortWarning: 'Sys: 50-280' };
      }
      if (dbp < 30 || dbp > 180) {
        return { isValid: false, warning: 'Diastolic BP normally 30 - 180 mmHg', shortWarning: 'Dia: 30-180' };
      }
      if (sbp <= dbp) {
        return { isValid: false, warning: 'Systolic BP must be higher than Diastolic BP', shortWarning: 'Sys > Dia' };
      }
      return { isValid: true };
    }
    case 'pulse': {
      const num = Number(str);
      if (isNaN(num) || !Number.isInteger(num)) {
        return { isValid: false, warning: 'Pulse must be a whole number', shortWarning: 'Whole number' };
      }
      // Relax single-digit intermediate input while typing (e.g. "7" -> "76")
      if (str.length < 2) return { isValid: true };
      if (num < 20 || num > 250) {
        return { isValid: false, warning: 'Pulse out of clinical range (20 - 250 bpm)', shortWarning: '20 - 250 bpm' };
      }
      return { isValid: true };
    }
    case 'temp': {
      // In-flight typing like "9", "98.", or "1" (for 100)
      if (str.length < 2 || str.endsWith('.')) return { isValid: true };
      const num = Number(str);
      if (isNaN(num)) {
        return { isValid: false, warning: 'Temp must be a number', shortWarning: 'Number only' };
      }
      if (num >= 32 && num <= 43) return { isValid: true }; // Celsius
      if (num < 92 || num > 110) {
        return { isValid: false, warning: 'Temp out of range (92°F - 110°F or 32°C - 43°C)', shortWarning: '92°F - 110°F' };
      }
      return { isValid: true };
    }
    case 'spo2': {
      const num = Number(str);
      if (isNaN(num) || !Number.isInteger(num)) {
        return { isValid: false, warning: 'SpO2 must be a whole number', shortWarning: 'Whole number' };
      }
      // Relax single-digit intermediate input while typing (e.g. "9" -> "99")
      if (str.length < 2) return { isValid: true };
      if (num < 40 || num > 100) {
        return { isValid: false, warning: 'SpO2 must be between 40% and 100%', shortWarning: '40 - 100%' };
      }
      return { isValid: true };
    }
    case 'rr': {
      const num = Number(str);
      if (isNaN(num) || !Number.isInteger(num)) {
        return { isValid: false, warning: 'RR must be a whole number', shortWarning: 'Whole number' };
      }
      // Allow single digit "1", "2", "3" while typing (e.g. "1" -> "18")
      if (str.length < 2 && (num >= 1 && num <= 3)) return { isValid: true };
      if (num < 4 || num > 80) {
        return { isValid: false, warning: 'Resp Rate normally 4 - 80 /min', shortWarning: '4 - 80 /min' };
      }
      return { isValid: true };
    }
    case 'gcs': {
      const num = Number(str);
      if (isNaN(num) || !Number.isInteger(num)) {
        return { isValid: false, warning: 'GCS must be an integer', shortWarning: 'Integer only' };
      }
      // Allow single digit "1" while typing 10..15
      if (str === '1') return { isValid: true };
      if (num < 3 || num > 15) {
        return { isValid: false, warning: 'GCS score must be between 3 and 15', shortWarning: '3 - 15' };
      }
      return { isValid: true };
    }
    case 'blood':
    case 'numeric': {
      const clean = str.replace(/ml|mg\/dl|units/gi, '').trim();
      const num = Number(clean);
      if (isNaN(num) || num < 0) {
        return { isValid: false, warning: 'Must be a valid positive number', shortWarning: 'Number only' };
      }
      return { isValid: true };
    }
    default:
      return { isValid: true };
  }
}

