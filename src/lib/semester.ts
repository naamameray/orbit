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
