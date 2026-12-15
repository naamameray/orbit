/**
 * Academic terms, Israeli style: the academic year starts in October and is
 * named by its Hebrew year (October 2026 starts תשפ"ז). Semester A runs
 * October–January, B March–June, and summer July–September.
 */

export type TermPart = 'a' | 'b' | 'summer' | 'year';

export interface Term {
  /** Hebrew year, e.g. 5787 for תשפ"ז. */
  year: number;
  part: TermPart;
}

const PART_LABELS: Record<TermPart, string> = {
  a: "סמסטר א'",
  b: "סמסטר ב'",
  summer: 'סמסטר קיץ',
  year: 'שנתי',
};

export const TERM_PARTS: TermPart[] = ['a', 'b', 'summer', 'year'];

export function partLabel(part: TermPart): string {
  return PART_LABELS[part];
}

const ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
const TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
const HUNDREDS = ['', 'ק', 'ר', 'ש', 'ת'];

/** 5787 → תשפ"ז (the thousands are left out, as usual). */
export function hebrewYear(year: number): string {
  let n = year % 1000;
  let s = '';
  while (n >= 400) {
    s += 'ת';
    n -= 400;
  }
  s += HUNDREDS[Math.floor(n / 100)];
  n %= 100;
  // 15 and 16 are written ט"ו and ט"ז, not spelling the divine name.
  if (n === 15) s += 'טו';
  else if (n === 16) s += 'טז';
  else s += TENS[Math.floor(n / 10)] + ONES[n % 10];
  return s.length > 1 ? `${s.slice(0, -1)}"${s.slice(-1)}` : `${s}'`;
}

/** The Hebrew academic year a date falls in. */
export function academicYear(date: Date): number {
  const y = date.getFullYear();
  return date.getMonth() >= 8 ? y + 3761 : y + 3760; // September onward belongs to the next year
}

export function termOf(date: Date): Term {
  const m = date.getMonth(); // 0 = January
  const part: TermPart = m >= 8 || m === 0 ? 'a' : m <= 5 ? 'b' : 'summer';
  return { year: academicYear(date), part: m === 0 ? 'a' : part };
}

/**
 * A course's term from its start and end dates (unix seconds, as Moodle sends
 * them). A course that runs longer than seven months is a year-long course.
 */
export function termFromDates(start?: number, end?: number): Term | undefined {
  if (!start) return undefined;
  const s = new Date(start * 1000);
  // Some courses open a few weeks early; judge by two weeks after the start.
  const t = termOf(new Date((start + 14 * 86400) * 1000));
  if (end && end > start && end - start > 7 * 30 * 86400) return { year: academicYear(new Date((start + 14 * 86400) * 1000)), part: 'year' };
  return s ? t : undefined;
}

export function termLabel(term?: Term): string {
  if (!term) return 'בלי סמסטר';
  return `${hebrewYear(term.year)} · ${PART_LABELS[term.part]}`;
}

/** Sort key: newest year first, then summer, B, A, year-long within a year. */
export function termRank(term?: Term): number {
  if (!term) return -1;
  const order: Record<TermPart, number> = { a: 1, b: 2, summer: 3, year: 0 };
  return term.year * 10 + order[term.part];
}

export function sameTerm(a?: Term, b?: Term): boolean {
  return !!a && !!b && a.year === b.year && a.part === b.part;
}

/** True if the course's term is the current one (a year-long course counts all year). */
export function isCurrentTerm(term: Term | undefined, now: Date): boolean {
  if (!term) return false;
  const cur = termOf(now);
  return term.year === cur.year && (term.part === cur.part || term.part === 'year');
}

const LETTER_VALUES: Record<string, number> = {
  א: 1, ב: 2, ג: 3, ד: 4, ה: 5, ו: 6, ז: 7, ח: 8, ט: 9, י: 10, כ: 20, ך: 20, ל: 30, מ: 40, ם: 40, נ: 50, ן: 50,
  ס: 60, ע: 70, פ: 80, ף: 80, צ: 90, ץ: 90, ק: 100, ר: 200, ש: 300, ת: 400,
};

function gematria(letters: string): number {
  return [...letters].reduce((s, ch) => s + (LETTER_VALUES[ch] ?? 0), 0);
}

/** A Hebrew academic year written in text: תשפ"ז, תשפז, 5787, or 2026-2027 / 2026/27. */
export function yearFromText(text: string): number | undefined {
  const heb = text.match(/(?:^|[^א-ת])(ת[א-ת]{0,2})["״׳']?([א-ת])(?=$|[^א-ת])/);
  if (heb) {
    const n = gematria(heb[1] + heb[2]);
    if (n >= 760 && n <= 820) return 5000 + n;
  }
  const full = text.match(/\b(57[6-9]\d)\b/);
  if (full) return Number(full[1]);
  const range = text.match(/\b(20[2-4]\d)\s*[-–/]\s*(?:20)?([2-4]\d)\b/);
  if (range && (Number(range[2]) === (Number(range[1]) + 1) % 100)) return Number(range[1]) + 3761;
  return undefined;
}

/** "סמסטר א'", "סמ' ב", "Semester B", "קיץ", "שנתי". */
export function partFromText(text: string): TermPart | undefined {
  if (/קיץ|summer/i.test(text)) return 'summer';
  if (/שנתי|annual|yearly/i.test(text)) return 'year';
  const he = text.match(/סמ(?:סטר)?['׳"]?\s*([אב])(?=$|[^א-ת])/);
  if (he) return he[1] === 'א' ? 'a' : 'b';
  const en = text.match(/\bsem(?:ester)?\.?\s*([AB12])\b/i);
  if (en) return /[A1]/i.test(en[1]) ? 'a' : 'b';
  return undefined;
}

/** Which semester each digit in a course code stands for. Institutions differ. */
export type DigitMap = Record<string, TermPart>;

export const DEFAULT_DIGITS: DigitMap = { '1': 'a', '2': 'b', '3': 'summer', '4': 'year' };

/** The digit and year in a code like "156336.2.5787". */
export function courseCode(text: string): { digit: string; year: number } | undefined {
  const m = text.match(/(?:^|\D)\d{3,8}\.([1-4])\.(5[78]\d\d)(?!\d)/);
  return m ? { digit: m[1], year: Number(m[2]) } : undefined;
}

/**
 * Learns the digits from one known pair: the digit of the courses active right
 * now stands for the current semester, and the others follow in order (A, B, summer).
 */
export function digitMapFrom(currentDigit: string, currentPart: TermPart): DigitMap {
  const order: TermPart[] = ['a', 'b', 'summer'];
  const at = order.indexOf(currentPart === 'year' ? 'a' : currentPart);
  const map: DigitMap = { '4': 'year' };
  for (const d of ['1', '2', '3']) map[d] = order[(at + Number(d) - Number(currentDigit) + 30) % 3];
  return map;
}

/** Course codes like "156336.2.5787": course number, semester digit, Hebrew year. */
export function termFromCourseCode(text: string, digits: DigitMap = DEFAULT_DIGITS): Term | undefined {
  const c = courseCode(text);
  return c ? { year: c.year, part: digits[c.digit] ?? DEFAULT_DIGITS[c.digit] } : undefined;
}

/** "156336.2.5787 - רשתות מחשבים" → "רשתות מחשבים". */
export function courseDisplayName(name: string): string {
  const cleaned = name.replace(/^\s*\d{3,8}(?:\.\d){0,1}(?:\.\d{4})?\s*[-–:]\s*/, '').replace(/\s*[-–]\s*\d{3,8}\.\d\.\d{4}\s*$/, '').trim();
  return cleaned || name;
}

/**
 * The term written in course details (category, code, name). Needs the
 * semester; the year may come from the text or, failing that, the fallback.
 */
export function termFromText(texts: (string | undefined)[], fallbackYear?: number, digits?: DigitMap): Term | undefined {
  let year: number | undefined;
  let part: TermPart | undefined;
  for (const t of texts) {
    if (!t) continue;
    const coded = termFromCourseCode(t, digits);
    if (coded) return coded;
    year ??= yearFromText(t);
    part ??= partFromText(t);
  }
  year ??= fallbackYear;
  return year && part ? { year, part } : undefined;
}
