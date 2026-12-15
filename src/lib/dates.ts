const pad = (n: number) => String(n).padStart(2, '0');

/** Local date as YYYY-MM-DD. */
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function today(): string {
  return toISODate(new Date());
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return toISODate(new Date(y, m - 1, d + days));
}

/** Whole days from a to b (b - a), both YYYY-MM-DD. */
export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function currentMonth(): string {
  return today().slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

const HE_DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const HE_DAYS_SHORT = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];
const HE_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

function parse(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** "יום שלישי, 15 בדצמבר" */
export function longHebrewDate(iso: string): string {
  const d = parse(iso);
  return `יום ${HE_DAYS[d.getDay()]}, ${d.getDate()} ב${HE_MONTHS[d.getMonth()]}`;
}

/** "15.12" */
export function shortDate(iso: string): string {
  const d = parse(iso);
  return `${d.getDate()}.${d.getMonth() + 1}`;
}

export function dayLetter(iso: string): string {
  return HE_DAYS_SHORT[parse(iso).getDay()];
}

export function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${HE_MONTHS[m - 1]} ${y}`;
}

/** The Sunday that starts the week containing iso. */
export function weekStart(iso: string): string {
  return addDays(iso, -parse(iso).getDay());
}

export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 5) return 'לילה טוב';
  if (h < 12) return 'בוקר טוב';
  if (h < 17) return 'צהריים טובים';
  if (h < 21) return 'ערב טוב';
  return 'לילה טוב';
}

export function isValidISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parse(s);
  return toISODate(d) === s;
}

/**
 * Accepts "15.12", "15/12/2026", "2026-12-15". Returns YYYY-MM-DD or null.
 * Without a year, the reference year is used; with preferFuture a date that
 * already passed moves to next year (exams, tasks), without it stays (shifts).
 */
export function parseUserDate(input: string, ref = today(), preferFuture = true): string | null {
  const s = input.trim();
  if (!s) return null;
  if (isValidISODate(s)) return s;
  const m = s.match(/^(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  let year = m[3] ? Number(m[3]) : Number(ref.slice(0, 4));
  if (year < 100) year += 2000;
  const iso = `${year}-${pad(month)}-${pad(day)}`;
  if (!isValidISODate(iso)) return null;
  // Without a year, a date that already passed means next year.
  if (preferFuture && !m[3] && iso < ref) return `${year + 1}-${pad(month)}-${pad(day)}`;
  return iso;
}

/** Accepts "9", "9:30", "09:30". */
export function parseUserTime(input: string): string | null {
  const s = input.trim();
  if (!s) return null;
  const m = s.match(/^(\d{1,2})(?::(\d{2}))?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (h > 23 || min > 59) return null;
  return `${pad(h)}:${pad(min)}`;
}
