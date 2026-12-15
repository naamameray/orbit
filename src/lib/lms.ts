import type { AppData, Course, Exam, LmsSection, MoodleCourse, PortalGrade, StudyItem } from '../state/types';
import { toISODate } from './dates';
import { cleanTitle } from './ics';
import { termFromDates } from './semester';

/**
 * Turns what the in-app login window read from Moodle and from the student
 * portal into the app's own data. Pure functions, so they are tested without
 * a phone or a real Moodle.
 */

export interface MoodleEvent {
  id: number;
  name: string;
  courseId?: number;
  courseName?: string;
  /** Unix seconds. */
  timesort: number;
  url?: string;
  /** Module type, e.g. "assign" or "quiz". */
  modulename?: string;
}

export interface MoodleSnapshot {
  site: string;
  courses: MoodleCourse[];
  events: MoodleEvent[];
  /** The time range the events cover, unix seconds. */
  from: number;
  to: number;
}

export interface SyncSummary {
  newCourses: number;
  added: number;
  updated: number;
  completed: number;
  exams?: number;
  grades?: number;
}

export const moodleCourseKey = (id: number) => `moodle:${id}`;
const moodleEventKey = (id: number) => `moodle-ev:${id}`;

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/** Strips HTML tags and entities that Moodle leaves in names. */
export function plainText(s: string | undefined | null): string {
  return String(s ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function applyMoodle(
  data: AppData,
  snap: MoodleSnapshot,
  now: Date,
  newId: () => string,
  colorFor: (index: number) => string,
): { data: AppData; summary: SyncSummary } {
  const courses = [...data.courses];
  const summary: SyncSummary = { newCourses: 0, added: 0, updated: 0, completed: 0 };
  const byMoodleId = new Map<number, Course>();

  const ensureCourse = (id: number | undefined, rawName: string | undefined): Course | undefined => {
    if (id == null && !rawName) return undefined;
    if (id != null && byMoodleId.has(id)) return byMoodleId.get(id);
    const name = plainText(rawName) || 'קורס';
    const key = id != null ? moodleCourseKey(id) : undefined;
    let course =
      (key && courses.find((c) => c.externalId === key)) || courses.find((c) => norm(c.name) === norm(name));
    if (!course) {
      course = { id: newId(), name, color: colorFor(courses.length), externalId: key };
      courses.push(course);
      summary.newCourses++;
    } else if (key && !course.externalId) {
      course = { ...course, externalId: key };
      courses[courses.findIndex((c) => c.id === course!.id)] = course;
    }
    if (id != null) byMoodleId.set(id, course);
    return course;
  };

  for (const c of snap.courses) {
    const course = ensureCourse(c.id, c.name);
    // Fill in the semester from Moodle's course dates, unless the user already set one.
    const term = termFromDates(c.start, c.end);
    if (course && term && !course.term) {
      const updated = { ...course, term };
      courses[courses.findIndex((x) => x.id === course.id)] = updated;
      byMoodleId.set(c.id, updated);
    }
  }

  const items = [...data.studyItems];
  const seen = new Set<string>();
  for (const ev of snap.events) {
    const course = ensureCourse(ev.courseId, ev.courseName);
    if (!course) continue;
    const key = moodleEventKey(ev.id);
    seen.add(key);
    const dueDate = toISODate(new Date(ev.timesort * 1000));
    const index = items.findIndex((i) => i.externalId === key);
    if (index >= 0) {
      const old = items[index];
      if (old.dueDate !== dueDate) {
        items[index] = { ...old, dueDate, url: ev.url ?? old.url };
        summary.updated++;
      }
      continue;
    }
    items.push({
      id: newId(),
      courseId: course.id,
      title: cleanTitle(plainText(ev.name)),
      kind: 'assignment',
      minutes: ev.modulename === 'quiz' ? 60 : 120,
      dueDate,
      done: false,
      externalId: key,
      url: ev.url,
    });
    summary.added++;
  }

  // Moodle drops an assignment from the to-do list once it is submitted. One
  // that we imported, still due inside the range just read, and now missing,
  // was handed in.
  const fromDay = toISODate(new Date(snap.from * 1000));
  const toDay = toISODate(new Date(snap.to * 1000));
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (
      !it.done && it.externalId?.startsWith('moodle-ev:') && !seen.has(it.externalId) &&
      it.dueDate && it.dueDate >= fromDay && it.dueDate <= toDay
    ) {
      items[i] = { ...it, done: true, doneAt: now.toISOString() };
      summary.completed++;
    }
  }

  return {
    data: {
      ...data,
      courses,
      studyItems: items,
      lms: {
        ...data.lms,
        moodle: { site: snap.site, syncedAt: now.toISOString(), courses: snap.courses.map(cleanCourse) },
      },
    },
    summary,
  };
}

function cleanCourse(c: MoodleCourse): MoodleCourse {
  return {
    ...c,
    name: plainText(c.name),
    sections: c.sections
      .map((s): LmsSection => ({ name: plainText(s.name), items: s.items.filter((i) => i.name).map((i) => ({ ...i, name: plainText(i.name) })) }))
      .filter((s) => s.items.length || s.name),
  };
}

/* ---------- Student portal (Levnet) ---------- */

export interface PortalSnapshot {
  /** Raw JSON from the tests list. */
  tests: unknown;
  /** Raw JSON from the grades list. */
  grades: unknown;
}

/** The first array of objects in a response, wherever the portal nests it. */
export function findRows(value: unknown, depth = 0): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.filter((v) => v && typeof v === 'object') as Record<string, unknown>[];
  if (!value || typeof value !== 'object' || depth > 3) return [];
  const obj = value as Record<string, unknown>;
  for (const key of ['items', 'tests', 'grades', 'data', 'rows', 'list', 'results']) {
    const rows = findRows(obj[key], depth + 1);
    if (rows.length) return rows;
  }
  for (const v of Object.values(obj)) {
    const rows = findRows(v, depth + 1);
    if (rows.length) return rows;
  }
  return [];
}

function pick(row: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const k of keys) {
    const v = row[k];
    if (v != null && String(v).trim() !== '') return String(v).trim();
  }
  return undefined;
}

/** Dates the portal may send: ISO, /Date(ms)/, or dd/mm/yyyy [hh:mm]. */
export function parseLooseDate(raw: string | undefined): { date: string; time?: string } | null {
  if (!raw) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  const ms = raw.match(/\/Date\((-?\d+)/);
  if (ms) {
    const d = new Date(Number(ms[1]));
    return { date: toISODate(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
  }
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (iso) {
    const time = iso[4] && !(iso[4] === '00' && iso[5] === '00') ? `${iso[4]}:${iso[5]}` : undefined;
    return { date: `${iso[1]}-${iso[2]}-${iso[3]}`, time };
  }
  const dmy = raw.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (dmy) {
    const time = dmy[4] ? `${pad(+dmy[4])}:${dmy[5]}` : undefined;
    return { date: `${dmy[3]}-${pad(+dmy[2])}-${pad(+dmy[1])}`, time };
  }
  return null;
}

function termLabel(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  if (/א|^1$|\bA\b/.test(raw)) return "מועד א'";
  if (/ב|^2$|\bB\b/.test(raw)) return "מועד ב'";
  if (/ג|^3$|\bC\b/.test(raw)) return "מועד ג'";
  return raw;
}

/** Exams older than this are past semesters: not imported. */
export const EXAM_LOOKBACK_DAYS = 45;

export function applyPortal(
  data: AppData,
  snap: PortalSnapshot,
  now: Date,
  newId: () => string,
): { data: AppData; summary: SyncSummary } {
  const summary: SyncSummary = { newCourses: 0, added: 0, updated: 0, completed: 0, exams: 0, grades: 0 };
  // The portal lists exams from every year; keep the current semester's (and its make-up dates).
  const cutoff = toISODate(new Date(now.getTime() - EXAM_LOOKBACK_DAYS * 86400000));
  const exams: Exam[] = data.exams.filter((e) => !(e.externalId?.startsWith('levnet:') && e.date < cutoff));
  const findCourse = (name: string) => {
    const n = norm(name);
    return data.courses.find((c) => norm(c.name) === n) ?? data.courses.find((c) => norm(c.name).includes(n) || n.includes(norm(c.name)));
  };

  for (const row of findRows(snap.tests)) {
    const course = pick(row, 'courseName', 'CourseName', 'name');
    const when = parseLooseDate(pick(row, 'startDate', 'testDate', 'date', 'StartDate', 'TestDate'));
    if (!course || !when || when.date < cutoff) continue;
    const term = termLabel(pick(row, 'testTimeTypeName', 'moedName', 'moed', 'testTimeType'));
    const key = `levnet:${norm(course)}:${term ?? ''}`;
    const linked = findCourse(course);
    const index = exams.findIndex((e) => e.externalId === key);
    if (index >= 0) {
      const old = exams[index];
      if (old.date !== when.date || old.time !== when.time) {
        exams[index] = { ...old, date: when.date, time: when.time };
        summary.updated++;
      }
      continue;
    }
    // An exam the user typed in herself for the same course and date: link it instead of duplicating.
    const manual = exams.findIndex((e) => !e.externalId && e.date === when.date && norm(e.course) === norm(course));
    if (manual >= 0) {
      exams[manual] = { ...exams[manual], externalId: key, time: exams[manual].time ?? when.time, term: exams[manual].term ?? term };
      continue;
    }
    exams.push({ id: newId(), courseId: linked?.id, course, date: when.date, time: when.time, term, readiness: 0, externalId: key });
    summary.exams!++;
  }

  const grades: PortalGrade[] = findRows(snap.grades)
    .map((row) => ({
      course: pick(row, 'courseName', 'CourseName', 'name') ?? '',
      grade: pick(row, 'finalGrade', 'grade', 'Grade', 'gradeValue', 'FinalGrade', 'score'),
      year: pick(row, 'academicYearName', 'academicYear', 'year'),
      semester: pick(row, 'semesterName', 'semester'),
    }))
    .filter((g) => g.course);
  summary.grades = grades.length;

  return {
    data: { ...data, exams, lms: { ...data.lms, levnet: { syncedAt: now.toISOString(), grades } } },
    summary,
  };
}
