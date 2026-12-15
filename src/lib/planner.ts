import type { Course, Exam, StudyItem, StudyKind } from '../state/types';
import { addDays, toISODate } from './dates';

/**
 * The study planner. It is recomputed from scratch every time, from what is
 * still open, so a missed day simply rolls forward: nothing to "reschedule".
 */

export interface PlanEntry {
  item: StudyItem;
  course?: Course;
  /** Last day this should be done: its due date, or the day before its course's exam. */
  deadline?: string;
  /** Could not fit before its deadline: needs more time per day. */
  tight: boolean;
}

export interface PlanDay {
  date: string;
  entries: PlanEntry[];
  minutes: number;
  offDay: boolean;
  exams: Exam[];
}

export interface Plan {
  days: PlanDay[];
  /** Open work that did not fit in the horizon. */
  later: PlanEntry[];
  /** Open items whose due date already passed. */
  overdue: PlanEntry[];
}

export interface PlanOptions {
  items: StudyItem[];
  courses: Course[];
  exams: Exam[];
  from: string;
  days?: number;
  minutesPerDay: number;
  /** 0 = Sunday … 6 = Saturday */
  daysOff: number[];
}

const KIND_ORDER: Record<StudyKind, number> = { lecture: 0, reading: 1, practice: 2, assignment: 3, review: 4 };

const collator = new Intl.Collator('he', { numeric: true });

function weekday(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

/** The deadline an open item should meet. */
export function deadlineFor(item: StudyItem, exams: Exam[], from: string): string | undefined {
  if (item.dueDate) return item.dueDate;
  const exam = exams
    .filter((e) => e.courseId === item.courseId && e.date > from)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  return exam ? addDays(exam.date, -1) : undefined;
}

export function buildPlan(o: PlanOptions): Plan {
  const horizon = o.days ?? 14;
  const courseById = new Map(o.courses.map((c) => [c.id, c]));
  const days: PlanDay[] = Array.from({ length: horizon }, (_, i) => {
    const date = addDays(o.from, i);
    return {
      date,
      entries: [],
      minutes: 0,
      offDay: o.daysOff.includes(weekday(date)),
      exams: o.exams.filter((e) => e.date === date),
    };
  });

  // What was already finished today stays on today's list and uses its time.
  for (const item of o.items) {
    if (item.done && item.doneAt && toISODate(new Date(item.doneAt)) === o.from) {
      days[0].entries.push({ item, course: courseById.get(item.courseId), tight: false });
      days[0].minutes += item.minutes;
    }
  }

  const open = o.items
    .filter((i) => !i.done && !courseById.get(i.courseId)?.archived)
    .map((item) => ({ item, course: courseById.get(item.courseId), deadline: deadlineFor(item, o.exams, o.from), tight: false }));

  const overdue = open.filter((e) => e.item.dueDate && e.item.dueDate < o.from);

  open.sort((a, b) => {
    const da = a.deadline ?? '9999-99-99';
    const db = b.deadline ?? '9999-99-99';
    return (
      da.localeCompare(db) ||
      (a.course?.name ?? '').localeCompare(b.course?.name ?? '') ||
      KIND_ORDER[a.item.kind] - KIND_ORDER[b.item.kind] ||
      collator.compare(a.item.title, b.item.title)
    );
  });

  // Within a course, keep the order: lecture 6 never lands before lecture 5.
  const lastDayOfCourse = new Map<string, number>();
  const later: PlanEntry[] = [];

  const fits = (day: PlanDay, minutes: number) =>
    !day.offDay && (day.minutes + minutes <= o.minutesPerDay || day.minutes === 0);

  for (const entry of open) {
    const start = lastDayOfCourse.get(entry.item.courseId) ?? 0;
    let index = -1;
    for (let i = start; i < days.length; i++) {
      if (entry.deadline && days[i].date > entry.deadline) break;
      if (fits(days[i], entry.item.minutes)) {
        index = i;
        break;
      }
    }
    if (index === -1) {
      // Does not fit before its deadline: put it on the first day with room and flag it.
      entry.tight = !!entry.deadline;
      for (let i = start; i < days.length; i++) {
        if (fits(days[i], entry.item.minutes)) {
          index = i;
          break;
        }
      }
    }
    if (index === -1) {
      later.push(entry);
      continue;
    }
    days[index].entries.push(entry);
    days[index].minutes += entry.item.minutes;
    lastDayOfCourse.set(entry.item.courseId, index);
  }

  return { days, later, overdue };
}

/** "הרצאה 1" … "הרצאה 13" in one go. */
export function seriesTitles(base: string, from: number, to: number): string[] {
  const out: string[] = [];
  for (let n = from; n <= to; n++) out.push(`${base} ${n}`);
  return out;
}

export const KIND_LABELS: Record<StudyKind, string> = {
  lecture: 'הרצאה',
  practice: 'תרגול',
  assignment: 'מטלה',
  reading: 'קריאה',
  review: 'חזרה',
};

export const KIND_PLURALS: Record<StudyKind, string> = {
  lecture: 'הרצאות',
  practice: 'תרגולים',
  assignment: 'מטלות',
  reading: 'קריאות',
  review: 'חזרות',
};

export const DEFAULT_MINUTES: Record<StudyKind, number> = {
  lecture: 90,
  practice: 60,
  assignment: 120,
  reading: 45,
  review: 90,
};
