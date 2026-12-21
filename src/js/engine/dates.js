// Date-only arithmetic in UTC so calendar days never shift with local time zones.
// Intervals of ≥4 months are calendar months; 4 weeks = 28 days (AAP/CDC Table 2 notes).

export const GRACE_DAYS = 4;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function isISODate(value) {
  return typeof value === 'string' && ISO.test(value) && Boolean(parseISO(value));
}

export function parseISO(iso) {
  if (typeof iso !== 'string' || !ISO.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}

export function toISO(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO(now = new Date()) {
  return toISO(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

export function addDays(iso, days) {
  const dt = parseISO(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  return toISO(dt);
}

export function addWeeks(iso, weeks) {
  return addDays(iso, weeks * 7);
}

function daysInMonth(year, monthIndex) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

export function addMonths(iso, months) {
  const dt = parseISO(iso);
  const day = dt.getUTCDate();
  dt.setUTCDate(1);
  dt.setUTCMonth(dt.getUTCMonth() + months);
  const max = daysInMonth(dt.getUTCFullYear(), dt.getUTCMonth());
  dt.setUTCDate(Math.min(day, max));
  return toISO(dt);
}

export function addYears(iso, years) {
  return addMonths(iso, years * 12);
}

export function diffDays(fromISO, toISODate) {
  const a = parseISO(fromISO);
  const b = parseISO(toISODate);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function compareISO(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function maxISO(...values) {
  return values.filter(Boolean).sort(compareISO).at(-1) || null;
}

export function minISO(...values) {
  return values.filter(Boolean).sort(compareISO)[0] || null;
}

export function dateAtAge(dob, { years = 0, months = 0, weeks = 0, days = 0 } = {}) {
  return addDays(addMonths(addYears(dob, years), months), weeks * 7 + days);
}

export function ageParts(dob, on) {
  const totalDays = diffDays(dob, on);
  let years = 0;
  while (dateAtAge(dob, { years: years + 1 }) <= on) years += 1;
  let months = 0;
  while (dateAtAge(dob, { years, months: months + 1 }) <= on) months += 1;
  const monthAnchor = dateAtAge(dob, { years, months });
  const days = diffDays(monthAnchor, on);
  return { years, months, days, totalDays };
}

export function ageInCalendarMonths(dob, on) {
  const { years, months } = ageParts(dob, on);
  return years * 12 + months;
}

export function formatAge(dob, on) {
  const { years, months, days, totalDays } = ageParts(dob, on);
  if (totalDays < 0) return 'before birth';
  if (years === 0 && months === 0) {
    if (totalDays < 14) return `${totalDays} day${totalDays === 1 ? '' : 's'}`;
    const weeks = Math.floor(totalDays / 7);
    const rem = totalDays % 7;
    return rem ? `${weeks} wk ${rem} d` : `${weeks} wk`;
  }
  if (years === 0) return days ? `${months} mo ${days} d` : `${months} mo`;
  if (months === 0 && days === 0) return `${years} y`;
  if (months === 0) return `${years} y ${days} d`;
  return days && years < 2 ? `${years} y ${months} mo ${days} d` : `${years} y ${months} mo`;
}

export function formatDisplayDate(iso) {
  const dt = parseISO(iso);
  if (!dt) return '';
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export function impliedDobFromAge(today, { years = 0, months = 0, days = 0 } = {}) {
  return addDays(addMonths(addYears(today, -Number(years) || 0), -(Number(months) || 0)), -(Number(days) || 0));
}

export function applyInterval(iso, interval) {
  if (!interval) return iso;
  if (interval.months) return addMonths(iso, interval.months);
  if (interval.weeks) return addWeeks(iso, interval.weeks);
  return addDays(iso, interval.days || 0);
}

export function meetsMinimumDate(actual, minimum, { grace = true } = {}) {
  if (!actual || !minimum) return false;
  const earliest = grace ? addDays(minimum, -GRACE_DAYS) : minimum;
  return actual >= earliest;
}

export function daysBeforeMinimum(actual, minimum) {
  return diffDays(actual, minimum);
}
