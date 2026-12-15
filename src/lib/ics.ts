import type { Course, StudyItem } from '../state/types';
import { toISODate } from './dates';

/**
 * A small iCalendar (.ics) reader, enough for the calendar export every Moodle
 * site offers (Calendar → Import or export calendars → Export), and for other
 * calendars that list due dates.
 */

export interface IcsEvent {
  uid: string;
  summary: string;
  description: string;
  /** Course name (Moodle puts it in CATEGORIES). */
  category: string;
  /** Local date YYYY-MM-DD */
  date: string;
  /** Local time HH:MM, when the event has one. */
  time?: string;
}

function unfold(text: string): string[] {
  return text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
}

function unescape(v: string): string {
  return v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim();
}

const pad = (n: number) => String(n).padStart(2, '0');

/** DTSTART value → local date and time. Times ending in Z are UTC. */
export function parseIcsDate(value: string): { date: string; time?: string } | null {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, , z] = m;
  if (!h) return { date: `${y}-${mo}-${d}` };
  const dt = z
    ? new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi))
    : new Date(+y, +mo - 1, +d, +h, +mi);
  return { date: toISODate(dt), time: `${pad(dt.getHours())}:${pad(dt.getMinutes())}` };
}

export function parseIcs(text: string): IcsEvent[] {
  const events: IcsEvent[] = [];
  let cur: Record<string, string> | null = null;
  for (const line of unfold(text)) {
    if (line === 'BEGIN:VEVENT') {
      cur = {};
      continue;
    }
    if (line === 'END:VEVENT') {
      if (cur) {
        const when = parseIcsDate(cur.DTSTART ?? '');
        if (when && cur.SUMMARY) {
          events.push({
            uid: cur.UID || `${cur.SUMMARY}-${cur.DTSTART}`,
            summary: unescape(cur.SUMMARY),
            description: unescape(cur.DESCRIPTION ?? ''),
            category: unescape(cur.CATEGORIES ?? ''),
            ...when,
          });
        }
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const name = line.slice(0, colon).split(';')[0].toUpperCase();
    cur[name] = line.slice(colon + 1);
  }
  return events;
}

/** "מטלה 2 - תאריך הגשה" → "מטלה 2", "Essay is due" → "Essay". */
export function cleanTitle(summary: string): string {
  const t = summary.replace(/\s*[-–:]?\s*(תאריך הגשה|מועד הגשה|is due|due)\s*$/i, '').trim();
  return t || summary;
}

/** Events that mark something opening, not something due. */
const OPENS = /\bopens?\b|נפתח|נפתחת|פתיחת/i;

export interface ImportPreview {
  newCourses: Course[];
  added: StudyItem[];
  updated: StudyItem[];
  skippedPast: number;
}

/**
 * Turns calendar events into study items. Courses are matched by name and
 * created when missing; events seen before (same UID) update in place.
 */
export function previewImport(
  events: IcsEvent[],
  courses: Course[],
  items: StudyItem[],
  from: string,
  newId: () => string,
  colorFor: (index: number) => string,
): ImportPreview {
  const norm = (s: string) => s.trim().toLowerCase();
  const byName = new Map(courses.map((c) => [norm(c.name), c]));
  const byExternal = new Map(items.filter((i) => i.externalId).map((i) => [i.externalId!, i]));
  const newCourses: Course[] = [];
  const added: StudyItem[] = [];
  const updated: StudyItem[] = [];
  let skippedPast = 0;

  for (const ev of events) {
    if (OPENS.test(ev.summary)) continue;
    if (ev.date < from) {
      skippedPast++;
      continue;
    }
    const courseName = ev.category || 'כללי';
    let course = byName.get(norm(courseName));
    if (!course) {
      course = { id: newId(), name: courseName, color: colorFor(courses.length + newCourses.length) };
      newCourses.push(course);
      byName.set(norm(courseName), course);
    }
    const existing = byExternal.get(ev.uid);
    if (existing) {
      if (existing.dueDate !== ev.date) {
        updated.push({ ...existing, dueDate: ev.date });
      }
      continue;
    }
    added.push({
      id: newId(),
      courseId: course.id,
      title: cleanTitle(ev.summary),
      kind: 'assignment',
      minutes: 120,
      dueDate: ev.date,
      done: false,
      externalId: ev.uid,
    });
  }
  return { newCourses, added, updated, skippedPast };
}
