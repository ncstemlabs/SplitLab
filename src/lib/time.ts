/**
 * All times in SplitLab are stored as integer centiseconds (1 cs = 0.01 s).
 * Integer math keeps split tables exact and avoids floating-point drift.
 */
export type Precision = 0 | 1 | 2 | 'auto';

export const CS_PER_SECOND = 100;
export const CS_PER_MINUTE = 6000;
export const CS_PER_HOUR = 360000;

/** Largest time any single field accepts: 99:59:59.99. */
export const MAX_TIME_CS = 99 * CS_PER_HOUR + 59 * CS_PER_MINUTE + 59 * CS_PER_SECOND + 99;

export interface FormatOptions {
  /** Decimal places for seconds. "auto" shows only the digits a value needs. */
  precision?: Precision;
  /** "pad" renders MM:SS (01:40); "trim" renders M:SS (1:40). */
  minutes?: 'pad' | 'trim';
}

function parseSecondsPart(text: string): number | null {
  // One or two digits before the decimal, optionally one or two decimals.
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(text)) return null;
  const [wholeText, fracText = ''] = text.split('.');
  const whole = Number(wholeText);
  if (!Number.isFinite(whole) || whole >= 60) return null;
  const frac = Number((fracText + '00').slice(0, 2));
  return whole * 100 + frac;
}

/**
 * Parse a human time into centiseconds.
 * Accepts: SS, S.t, M:SS, M:SS.t, MM:SS, HH:MM:SS, HH:MM:SS.t (up to two decimals).
 * Returns null for negative, malformed or out-of-range input.
 */
export function parseTimeCs(raw: string): number | null {
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (!text) return null;
  if (text.startsWith('-') || text.startsWith('+')) return null;

  const parts = text.split(':');
  if (parts.length > 3) return null;

  if (parts.length === 1) {
    const part = parts[0];
    if (!/^\d+(\.\d{1,2})?$/.test(part)) return null;
    const [wholeText, fracText = ''] = part.split('.');
    if (wholeText.length > 9) return null;
    const whole = Number(wholeText);
    const frac = Number((fracText + '00').slice(0, 2));
    const total = whole * 100 + frac;
    if (!Number.isSafeInteger(total) || total > MAX_TIME_CS) return null;
    return total;
  }

  if (parts.length === 2) {
    const [minText, secText] = parts;
    if (!/^\d+$/.test(minText)) return null;
    const seconds = parseSecondsPart(secText);
    if (seconds === null) return null;
    const minutes = Number(minText);
    if (!Number.isFinite(minutes) || minutes > 5999) return null;
    const total = minutes * CS_PER_MINUTE + seconds;
    return total > MAX_TIME_CS ? null : total;
  }

  const [hourText, minText, secText] = parts;
  if (!/^\d+$/.test(hourText) || !/^\d{1,2}$/.test(minText)) return null;
  const seconds = parseSecondsPart(secText);
  if (seconds === null) return null;
  const hours = Number(hourText);
  const minutes = Number(minText);
  if (!Number.isFinite(hours) || minutes > 59) return null;
  const total = hours * CS_PER_HOUR + minutes * CS_PER_MINUTE + seconds;
  return total > MAX_TIME_CS ? null : total;
}

/** Parse a plain decimal number of seconds (for step sizes) into centiseconds. */
export function parseSecondsToCs(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [wholeText, fracText = ''] = text.split('.');
  if (wholeText.length > 6) return null;
  const whole = Number(wholeText);
  const frac = Number((fracText + '00').slice(0, 2));
  const total = whole * 100 + frac;
  if (!Number.isSafeInteger(total) || total > MAX_TIME_CS) return null;
  return total;
}

/**
 * Format centiseconds for display.
 * Times of one hour or more always use HH:MM:SS (with decimals when requested).
 */
export function formatTimeCs(csInput: number, options: FormatOptions = {}): string {
  const safe = Number.isFinite(csInput) ? csInput : 0;
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const precision = options.precision ?? 'auto';

  let decimals: 0 | 1 | 2;
  if (precision === 'auto') {
    const rounded = Math.round(abs);
    decimals = rounded % 100 === 0 ? 0 : rounded % 10 === 0 ? 1 : 2;
  } else {
    decimals = precision;
  }

  const unit = decimals === 0 ? 100 : decimals === 1 ? 10 : 1;
  const totalUnits = Math.round(abs / unit);
  const unitsPerSecond = 100 / unit;
  const unitsPerMinute = 60 * unitsPerSecond;
  const unitsPerHour = 60 * unitsPerMinute;

  const hours = Math.floor(totalUnits / unitsPerHour);
  const remainderHours = totalUnits % unitsPerHour;
  const minutes = Math.floor(remainderHours / unitsPerMinute);
  const remainderMinutes = remainderHours % unitsPerMinute;
  const seconds = Math.floor(remainderMinutes / unitsPerSecond);
  const fraction = remainderMinutes % unitsPerSecond;

  const secondText = String(seconds).padStart(2, '0');
  const fractionText = decimals > 0 ? '.' + String(fraction).padStart(decimals, '0') : '';
  const sign = negative ? '-' : '';

  if (hours > 0) {
    return `${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${secondText}${fractionText}`;
  }
  const minuteText = options.minutes === 'trim' ? String(minutes) : String(minutes).padStart(2, '0');
  return `${sign}${minuteText}:${secondText}${fractionText}`;
}

/** Compact exact time used in builder cards and previews (M:SS, M:SS.t or M:SS.hh). */
export function formatSmart(cs: number): string {
  return formatTimeCs(cs, { precision: 'auto', minutes: 'trim' });
}

/** Fixed two-decimal split table time: M:SS.hh, or HH:MM:SS.hh past an hour. */
export function formatSplitTime(cs: number): string {
  return formatTimeCs(cs, { precision: 2, minutes: 'trim' });
}

/** Format centiseconds as a plain seconds value for step inputs (e.g. 0.5, 5, 23.75). */
export function formatSecondsValue(cs: number): string {
  const safe = Math.max(0, Math.round(cs));
  const whole = Math.floor(safe / 100);
  const frac = safe % 100;
  if (frac === 0) return String(whole);
  if (frac % 10 === 0) return `${whole}.${frac / 10}`;
  return `${whole}.${String(frac).padStart(2, '0')}`;
}

/** Parse a decimal time entry with a friendly error message for inline validation. */
export function describeTimeError(raw: string, minCs: number, label = 'a valid time'): string {
  const text = raw.trim();
  if (!text) return 'Enter a time.';
  const parsed = parseTimeCs(text);
  if (parsed === null) return 'Use m:ss, m:ss.t or h:mm:ss.';
  if (parsed < minCs) {
    if (minCs <= 0) return 'Enter a valid time.';
    return `Use at least ${formatSmart(minCs)}.`;
  }
  return `Enter ${label}.`;
}
