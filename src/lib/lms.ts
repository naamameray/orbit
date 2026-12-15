import type { AppData, Course, Exam, LmsSection, MoodleCourse, PortalGrade, StudyItem } from '../state/types';
import { toISODate } from './dates';
import { cleanTitle } from './ics';
import { academicYear, courseCode, courseDisplayName, DigitMap, digitMapFrom, isCurrentTerm, termFromDates, termFromText, termOf, Term } from './semester';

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
  /** sections is null for courses whose materials were not read this time. */
  courses: (Omit<MoodleCourse, 'sections'> & { sections: LmsSection[] | null })[];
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
    const raw = plainText(rawName);
    const name = courseDisplayName(raw) || 'קורס';
    const key = id != null ? moodleCourseKey(id) : undefined;
    let course =
      (key && courses.find((c) => c.externalId === key)) || courses.find((c) => norm(c.name) === norm(name));
    // Names saved before codes were trimmed: tidy them (a name the user typed stays).
    if (course && raw && course.name === raw && name !== raw) {
      course = { ...course, name };
      courses[courses.findIndex((c) => c.id === course!.id)] = course;
    }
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

  const digits = learnDigits(snap, now);
  for (const c of snap.courses) {
    const course = ensureCourse(c.id, c.name);
    // The semester: from what Moodle writes about the course (category, code,
    // name), else from its dates when they look real. Never over one the user chose.
    const term = moodleTerm(c, digits);
    if (course && term && !course.termManual && !sameTermValue(course.term, term)) {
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
        moodle: {
          site: snap.site,
          syncedAt: now.toISOString(),
          // Courses whose materials were not read this time keep the ones read before.
          courses: snap.courses.map((c) =>
            cleanCourse(c.sections ? { ...c, sections: c.sections } : { ...c, sections: data.lms?.moodle?.courses.find((o) => o.id === c.id)?.sections ?? [] }),
          ),
        },
      },
    },
    summary,
  };
}

function sameTermValue(a?: Term, b?: Term): boolean {
  return !!a && !!b && a.year === b.year && a.part === b.part;
}

/**
 * Courses with assignments due around now belong to the current semester.
 * Their code digit (in this year's courses) tells what the digits mean here.
 */
export function learnDigits(snap: MoodleSnapshot, now: Date): DigitMap | undefined {
  const year = academicYear(now);
  const recent = now.getTime() / 1000 - 21 * 86400;
  const active = new Set(snap.events.filter((e) => e.timesort >= recent).map((e) => e.courseId));
  const counts: Record<string, number> = {};
  for (const c of snap.courses) {
    if (!active.has(c.id)) continue;
    const code = [c.shortname, c.idnumber, c.name].map((x) => courseCode(plainText(x))).find(Boolean);
    if (code && code.year === year) counts[code.digit] = (counts[code.digit] ?? 0) + 1;
  }
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best ? digitMapFrom(best[0], termOf(now).part) : undefined;
}

export function moodleTerm(c: Omit<MoodleCourse, 'sections'>, digits?: DigitMap): Term | undefined {
  const texts = [c.category, c.shortname, c.idnumber, c.name].map((x) => plainText(x));
  const fallbackYear = c.start ? academicYear(new Date((c.start + 14 * 86400) * 1000)) : undefined;
  const fromText = termFromText(texts, fallbackYear, digits);
  if (fromText) return fromText;
  // Dates alone are trusted only when the course has a real end date.
  return c.end && c.start && c.end > c.start ? termFromDates(c.start, c.end) : undefined;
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

function readGrades(raw: unknown): PortalGrade[] {
  return findRows(raw)
    .map((row) => ({
      course: pick(row, 'courseName', 'CourseName', 'name') ?? '',
      grade: pick(row, 'finalGrade', 'grade', 'Grade', 'gradeValue', 'FinalGrade', 'score'),
      year: pick(row, 'academicYearName', 'academicYear', 'year'),
      semester: pick(row, 'semesterName', 'semester'),
    }))
    .filter((g) => g.course);
}

/** A passing final grade: 60 and up, or a pass/exemption word. */
export function isPassing(grade: string | undefined): boolean {
  if (!grade) return false;
  const n = Number(grade.replace(',', '.'));
  if (Number.isFinite(n)) return n >= 60;
  return /עבר|פטור|pass|exempt/i.test(grade);
}

/**
 * Portal exams worth showing: those of this semester's courses. The portal
 * also lists special and make-up dates of courses taken in earlier years.
 * With no course marked as this semester's, nothing can be told apart, so all stay.
 */
export function examBelongsNow(courseName: string, courseId: string | undefined, courses: Course[], now: Date): boolean {
  const current = courses.filter((c) => !c.archived && isCurrentTerm(c.term, now));
  if (!current.length) return true;
  if (courseId && current.some((c) => c.id === courseId)) return true;
  const n = norm(courseDisplayName(courseName));
  return current.some((c) => {
    const m = norm(c.name);
    return m === n || (m.length > 3 && n.length > 3 && (m.includes(n) || n.includes(m)));
  });
}

/**
 * Tidies study data on every load, without waiting for a sync: trims course
 * codes from names, and drops portal exams of courses already passed or not
 * taken this semester. The semester itself comes from the Moodle sync, which
 * knows what the code digits mean at the institution.
 */
export function tidyStudy(data: AppData, now: Date): AppData {
  const courses = data.courses.map((c) => {
    const name = courseDisplayName(c.name) || c.name;
    const term = c.term ?? (courseCode(c.name) ? termFromText([c.name]) : undefined);
    return name === c.name && term === c.term ? c : { ...c, name, term };
  });
  const passed = (data.lms?.levnet?.grades ?? []).filter((g) => isPassing(g.grade)).map((g) => norm(courseDisplayName(g.course)));
  const isPassed = (course: string) => {
    const n = norm(courseDisplayName(course));
    return passed.some((p) => p === n || (p.length > 3 && (p.includes(n) || n.includes(p))));
  };
  const exams = data.exams
    .filter((e) => !e.externalId?.startsWith('levnet:') || (!isPassed(e.course) && examBelongsNow(e.course, e.courseId, courses, now)))
    .map((e) => {
      const course = courseDisplayName(e.course);
      return course === e.course ? e : { ...e, course };
    });
  return { ...data, courses, exams };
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
    const n = norm(courseDisplayName(name));
    const matches = data.courses.filter((c) => norm(c.name) === n || norm(c.name).includes(n) || n.includes(norm(c.name)));
    // Prefer this semester's course over an older one with the same name.
    return matches.find((c) => !c.archived && isCurrentTerm(c.term, now)) ?? matches.find((c) => norm(c.name) === n) ?? matches[0];
  };

  const grades = readGrades(snap.grades);
  // Courses already passed: their exams (other students' make-up dates) are not yours.
  const passed = grades.filter((g) => isPassing(g.grade)).map((g) => norm(courseDisplayName(g.course)));
  const isPassed = (course: string) => {
    const n = norm(courseDisplayName(course));
    return passed.some((p) => p === n || (p.length > 3 && (p.includes(n) || n.includes(p))));
  };
  for (let i = exams.length - 1; i >= 0; i--) {
    const e = exams[i];
    if (e.externalId?.startsWith('levnet:') && (isPassed(e.course) || !examBelongsNow(e.course, e.courseId, data.courses, now))) exams.splice(i, 1);
  }

  for (const row of findRows(snap.tests)) {
    const course = pick(row, 'courseName', 'CourseName', 'name');
    const when = parseLooseDate(pick(row, 'startDate', 'testDate', 'date', 'StartDate', 'TestDate'));
    if (!course || !when || when.date < cutoff || isPassed(course)) continue;
    const term = termLabel(pick(row, 'testTimeTypeName', 'moedName', 'moed', 'testTimeType'));
    const key = `levnet:${norm(course)}:${term ?? ''}`;
    const linked = findCourse(course);
    // Special and make-up dates of courses not taken this semester.
    if (!examBelongsNow(course, linked?.id, data.courses, now)) continue;
    const index = exams.findIndex((e) => e.externalId === key);
    if (index >= 0) {
      const old = exams[index];
      if (old.date !== when.date || old.time !== when.time) summary.updated++;
      exams[index] = { ...old, date: when.date, time: when.time, courseId: linked?.id ?? old.courseId, course: courseDisplayName(course) };
      continue;
    }
    // An exam the user typed in by hand for the same course and date: link it instead of duplicating.
    const manual = exams.findIndex((e) => !e.externalId && e.date === when.date && norm(e.course) === norm(course));
    if (manual >= 0) {
      exams[manual] = { ...exams[manual], externalId: key, time: exams[manual].time ?? when.time, term: exams[manual].term ?? term };
      continue;
    }
    exams.push({ id: newId(), courseId: linked?.id, course: courseDisplayName(course), date: when.date, time: when.time, term, readiness: 0, externalId: key });
    summary.exams!++;
  }

  summary.grades = grades.length;

  // A grade row names its year and semester: courses without one get it from there.
  const courses = data.courses.map((c) => {
    if (c.term || c.termManual) return c;
    const g = grades.find((x) => norm(x.course) === norm(c.name) || norm(c.name).includes(norm(x.course)));
    const sem = g?.semester && g.semester.replace(/['׳"\s]/g, '').length <= 2 ? `סמסטר ${g.semester}` : g?.semester;
    const term = g ? termFromText([g.year, sem]) : undefined;
    return term ? { ...c, term } : c;
  });

  return {
    data: { ...data, courses, exams, lms: { ...data.lms, levnet: { syncedAt: now.toISOString(), grades } } },
    summary,
  };
}
