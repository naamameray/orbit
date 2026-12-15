/// <reference types="jest" />
import { buildPlan, deadlineFor, seriesTitles } from './planner';
import type { Course, Exam, StudyItem } from '../state/types';

const stats: Course = { id: 'st', name: 'סטטיסטיקה', color: 'study' };
const econ: Course = { id: 'ec', name: 'כלכלה', color: 'exams' };

let n = 0;
const item = (over: Partial<StudyItem>): StudyItem => ({
  id: `i${n++}`, courseId: 'st', title: 'x', kind: 'lecture', minutes: 60, done: false, ...over,
});

// 2026-12-15 is a Tuesday; Saturday is 2026-12-19.
const FROM = '2026-12-15';
const base = { courses: [stats, econ], exams: [] as Exam[], from: FROM, minutesPerDay: 120, daysOff: [6] };

describe('buildPlan', () => {
  it('fills each day up to the daily limit, in lecture order', () => {
    const items = seriesTitles('הרצאה', 1, 5).map((title) => item({ title }));
    const plan = buildPlan({ ...base, items });
    expect(plan.days[0].entries.map((e) => e.item.title)).toEqual(['הרצאה 1', 'הרצאה 2']);
    expect(plan.days[1].entries.map((e) => e.item.title)).toEqual(['הרצאה 3', 'הרצאה 4']);
    expect(plan.days[2].entries.map((e) => e.item.title)).toEqual(['הרצאה 5']);
  });

  it('sorts lecture 10 after lecture 9', () => {
    const items = [item({ title: 'הרצאה 10' }), item({ title: 'הרצאה 9' })];
    const plan = buildPlan({ ...base, items });
    expect(plan.days[0].entries.map((e) => e.item.title)).toEqual(['הרצאה 9', 'הרצאה 10']);
  });

  it('skips days off', () => {
    const items = Array.from({ length: 10 }, (_, i) => item({ title: `הרצאה ${i + 1}`, minutes: 120 }));
    const plan = buildPlan({ ...base, items });
    const saturday = plan.days.find((d) => d.date === '2026-12-19')!;
    expect(saturday.offDay).toBe(true);
    expect(saturday.entries).toHaveLength(0);
  });

  it('puts the course with the nearer exam first', () => {
    const exams: Exam[] = [
      { id: 'e1', courseId: 'ec', course: 'כלכלה', date: '2026-12-18', readiness: 0 },
      { id: 'e2', courseId: 'st', course: 'סטטיסטיקה', date: '2027-01-20', readiness: 0 },
    ];
    const items = [item({ courseId: 'st', title: 'הרצאה 1' }), item({ courseId: 'ec', title: 'הרצאה 1' })];
    const plan = buildPlan({ ...base, exams, items, minutesPerDay: 60 });
    expect(plan.days[0].entries[0].course?.id).toBe('ec');
    expect(plan.days[0].entries[0].deadline).toBe('2026-12-17');
  });

  it('flags work that cannot fit before its deadline', () => {
    const items = Array.from({ length: 6 }, (_, i) => item({ title: `הרצאה ${i + 1}`, minutes: 120, dueDate: '2026-12-16' }));
    const plan = buildPlan({ ...base, items });
    expect(plan.days[0].entries[0].tight).toBe(false);
    expect(plan.days.flatMap((d) => d.entries).filter((e) => e.tight).length).toBe(4);
  });

  it('lists overdue assignments', () => {
    const plan = buildPlan({ ...base, items: [item({ kind: 'assignment', dueDate: '2026-12-10' })] });
    expect(plan.overdue).toHaveLength(1);
  });

  it('keeps what was finished today on today and counts its time', () => {
    const items = [
      item({ title: 'הרצאה 1', done: true, doneAt: '2026-12-15T09:00:00' }),
      item({ title: 'הרצאה 2' }),
      item({ title: 'הרצאה 3' }),
    ];
    const plan = buildPlan({ ...base, items });
    expect(plan.days[0].entries.map((e) => e.item.title)).toEqual(['הרצאה 1', 'הרצאה 2']);
    expect(plan.days[1].entries.map((e) => e.item.title)).toEqual(['הרצאה 3']);
  });

  it('a missed day rolls forward on its own', () => {
    const items = [item({ title: 'הרצאה 1' })];
    expect(buildPlan({ ...base, items, from: '2026-12-16' }).days[0].entries[0].item.title).toBe('הרצאה 1');
  });

  it('places an item longer than a whole day alone on an empty day', () => {
    const plan = buildPlan({ ...base, items: [item({ minutes: 300 })] });
    expect(plan.days[0].entries).toHaveLength(1);
  });

  it('sends what does not fit in the horizon to later', () => {
    const items = Array.from({ length: 30 }, (_, i) => item({ title: `הרצאה ${i + 1}`, minutes: 120 }));
    const plan = buildPlan({ ...base, items, days: 7 });
    expect(plan.later.length).toBe(30 - 6);
  });
});

describe('deadlineFor', () => {
  it('prefers the due date', () => {
    expect(deadlineFor(item({ dueDate: '2026-12-20' }), [], FROM)).toBe('2026-12-20');
  });
  it('ignores exams of other courses', () => {
    const exams: Exam[] = [{ id: 'e', courseId: 'ec', course: 'כלכלה', date: '2026-12-30', readiness: 0 }];
    expect(deadlineFor(item({ courseId: 'st' }), exams, FROM)).toBeUndefined();
  });
});

describe('hidden courses', () => {
  it('leaves items of a hidden course out of the plan', () => {
    const plan = buildPlan({
      items: [{ id: 'x', courseId: 'gone', title: 'הרצאה 1', kind: 'lecture', minutes: 60, done: false }],
      courses: [{ id: 'gone', name: 'ישן', color: 'study', archived: true }],
      exams: [], from: '2026-12-15', minutesPerDay: 120, daysOff: [6],
    });
    expect(plan.days.flatMap((d) => d.entries)).toHaveLength(0);
    expect(plan.later).toHaveLength(0);
  });
});
