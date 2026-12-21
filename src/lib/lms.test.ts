/// <reference types="jest" />
import { applyMoodle, applyPortal, findRows, parseLooseDate, plainText, MoodleSnapshot } from './lms';
import { tidyStudy } from './lms';
import type { AppData } from '../state/types';

const defaultData = (): AppData => ({
  version: 1,
  settings: {} as AppData['settings'],
  tasks: [], exams: [], jobs: [], shifts: [], courses: [], studyItems: [], habits: [], projects: [],
});

let n = 0;
const id = () => `id${n++}`;
const color = () => 'study';
const now = new Date(2026, 11, 15, 12, 0);
const ts = (y: number, m: number, d: number, h = 23, mi = 59) => Math.floor(new Date(y, m - 1, d, h, mi).getTime() / 1000);

const snap = (events: MoodleSnapshot['events']): MoodleSnapshot => ({
  site: 'https://moodle.example.ac.il',
  courses: [
    { id: 11, name: 'מבוא לכלכלה', url: 'https://moodle.example.ac.il/course/view.php?id=11', sections: [
      { name: 'שבוע 1', items: [{ name: 'מצגת הרצאה 1<span class="accesshide"> קובץ</span>', url: 'u1', kind: 'resource' }] },
    ] },
    { id: 12, name: 'סטטיסטיקה א&#039;', url: 'u', sections: [] },
  ],
  events,
  from: ts(2026, 12, 8, 0, 0),
  to: ts(2027, 4, 15),
});

describe('applyMoodle', () => {
  const base: AppData = { ...defaultData(), courses: [{ id: 'mine', name: "סטטיסטיקה א'", color: 'exams' }] };
  const first = applyMoodle(base, snap([
    { id: 1, name: 'מטלה 1 - תאריך הגשה', courseId: 11, timesort: ts(2026, 12, 20), url: 'a1', modulename: 'assign' },
    { id: 2, name: 'בוחן 2', courseId: 12, timesort: ts(2026, 12, 22), modulename: 'quiz' },
  ]), now, id, color);

  it('creates missing courses and matches existing ones by name', () => {
    expect(first.data.courses).toHaveLength(2);
    expect(first.data.courses.find((c) => c.id === 'mine')?.externalId).toBe('moodle:12');
    expect(first.summary.newCourses).toBe(1);
  });

  it('adds open assignments with local due dates and clean titles', () => {
    expect(first.summary.added).toBe(2);
    const a = first.data.studyItems.find((i) => i.externalId === 'moodle-ev:1')!;
    expect(a).toMatchObject({ title: 'מטלה 1', dueDate: '2026-12-20', kind: 'assignment', url: 'a1' });
    expect(first.data.studyItems.find((i) => i.externalId === 'moodle-ev:2')!.courseId).toBe('mine');
  });

  it('keeps course materials, cleaned', () => {
    const c = first.data.lms!.moodle!.courses[0];
    expect(c.sections[0].items[0].name).toBe('מצגת הרצאה 1 קובץ');
    expect(first.data.lms!.moodle!.courses[1].name).toBe("סטטיסטיקה א'");
  });

  it('on the next sync: no duplicates, moved dates update, submitted ones are marked done', () => {
    const second = applyMoodle(first.data, snap([
      { id: 2, name: 'בוחן 2', courseId: 12, timesort: ts(2026, 12, 23), modulename: 'quiz' },
    ]), now, id, color);
    expect(second.summary).toMatchObject({ added: 0, updated: 1, completed: 1, newCourses: 0 });
    expect(second.data.studyItems.find((i) => i.externalId === 'moodle-ev:1')!.done).toBe(true);
    expect(second.data.studyItems.find((i) => i.externalId === 'moodle-ev:2')!.dueDate).toBe('2026-12-23');
    expect(second.data.courses).toHaveLength(2);
  });
});

describe('portal', () => {
  it('finds rows wherever they are nested', () => {
    expect(findRows({ success: true, data: { items: [{ a: 1 }] } })).toEqual([{ a: 1 }]);
    expect(findRows({ tests: [{ b: 2 }] })).toEqual([{ b: 2 }]);
    expect(findRows('nope')).toEqual([]);
  });

  it('reads the date formats the portal may use', () => {
    expect(parseLooseDate('2027-01-20T09:00:00')).toEqual({ date: '2027-01-20', time: '09:00' });
    expect(parseLooseDate('20/01/2027 13:30')).toEqual({ date: '2027-01-20', time: '13:30' });
    expect(parseLooseDate('2027-01-20T00:00:00')).toEqual({ date: '2027-01-20', time: undefined });
    expect(parseLooseDate('/Date(1800000000000)/')?.date).toMatch(/^2027-01-1[45]$/);
    expect(parseLooseDate('soon')).toBeNull();
  });

  it('adds exams once, links them to courses, adopts a hand-typed one, and keeps grades', () => {
    const data: AppData = {
      ...defaultData(),
      courses: [{ id: 'eco', name: 'מבוא לכלכלה', color: 'study' }],
      exams: [{ id: 'typed', course: 'אלגוריתמים', date: '2027-02-01', readiness: 40 }],
    };
    const tests = { tests: [
      { courseName: 'מבוא לכלכלה', testTimeTypeName: "מועד א'", startDate: '2027-01-20T09:00:00' },
      { courseName: 'אלגוריתמים', testTimeTypeName: "מועד א'", startDate: '2027-02-01T09:00:00' },
    ] };
    const grades = { items: [{ courseName: 'מבוא למחשבים', finalGrade: 92, academicYearName: 'תשפ"ו' }] };
    const r = applyPortal(data, { tests, grades }, now, id);
    expect(r.data.exams).toHaveLength(2);
    expect(r.data.exams.find((e) => e.course === 'מבוא לכלכלה')).toMatchObject({ courseId: 'eco', term: "מועד א'", time: '09:00' });
    expect(r.data.exams.find((e) => e.id === 'typed')).toMatchObject({ readiness: 40, time: '09:00' });
    expect(r.data.lms!.levnet!.grades).toEqual([{ course: 'מבוא למחשבים', grade: '92', year: 'תשפ"ו', semester: undefined }]);
    const again = applyPortal(r.data, { tests, grades }, now, id);
    expect(again.data.exams).toHaveLength(2);
    expect(again.summary.exams).toBe(0);
  });
});

it('plainText strips tags and entities', () => {
  expect(plainText('<b>א&amp;ב</b>&nbsp; ג')).toBe('א&ב ג');
});

describe('semesters and old exams', () => {
  it('fills the semester from Moodle course dates, without overriding one set by hand', () => {
    const s: MoodleSnapshot = {
      site: 'x', events: [], from: 0, to: 1,
      courses: [
        { id: 1, name: 'א', url: '', sections: [], start: ts(2026, 10, 18, 0, 0), end: ts(2027, 2, 1, 0, 0) },
        { id: 2, name: 'ב', url: '', sections: [], start: ts(2026, 10, 18, 0, 0), end: ts(2027, 2, 1, 0, 0) },
      ],
    };
    const base: AppData = { ...defaultData(), courses: [{ id: 'b', name: 'ב', color: 'study', term: { year: 5786, part: 'b' }, termManual: true }] };
    const r = applyMoodle(base, s, now, id, color);
    expect(r.data.courses.find((c) => c.name === 'א')!.term).toEqual({ year: 5787, part: 'a' });
    expect(r.data.courses.find((c) => c.id === 'b')!.term).toEqual({ year: 5786, part: 'b' });
  });

  it('skips exams from past years and clears old imported ones', () => {
    const data: AppData = {
      ...defaultData(),
      exams: [
        { id: 'old', course: 'ישן', date: '2025-07-01', readiness: 0, externalId: 'levnet:ישן:' },
        { id: 'mine', course: 'ידני', date: '2025-07-01', readiness: 0 },
      ],
    };
    const tests = { tests: [
      { courseName: 'קורס מלפני שנה', testTimeTypeName: "מועד א'", startDate: '2025-07-10T09:00:00' },
      { courseName: 'קורס עכשווי', testTimeTypeName: "מועד א'", startDate: '2027-01-25T09:00:00' },
    ] };
    const r = applyPortal(data, { tests, grades: null }, now, id);
    expect(r.data.exams.map((e) => e.course).sort()).toEqual(['ידני', 'קורס עכשווי']);
  });
});

describe('college course codes and passed courses', () => {
  it('reads the semester from the course code and trims the code from the name', () => {
    const s: MoodleSnapshot = { site: 'x', events: [], from: 0, to: 1, courses: [
      { id: 7, name: '156336.2.5787 - רשתות מחשבים מתקדמות', url: '', sections: [], start: ts(2023, 3, 1, 0, 0) },
    ] };
    const r = applyMoodle(defaultData(), s, now, id, color);
    expect(r.data.courses[0]).toMatchObject({ name: 'רשתות מחשבים מתקדמות', term: { year: 5787, part: 'b' } });
  });

  it('renames a course saved with its code, and fixes a wrong automatic semester', () => {
    const base: AppData = { ...defaultData(), courses: [
      { id: 'n', name: '156336.2.5787 - רשתות', color: 'study', externalId: 'moodle:7', term: { year: 5784, part: 'a' } },
    ] };
    const s: MoodleSnapshot = { site: 'x', events: [], from: 0, to: 1, courses: [{ id: 7, name: '156336.2.5787 - רשתות', url: '', sections: [] }] };
    const r = applyMoodle(base, s, now, id, color);
    expect(r.data.courses[0]).toMatchObject({ id: 'n', name: 'רשתות', term: { year: 5787, part: 'b' } });
  });

  it('does not bring exams of courses already passed, and removes ones imported before', () => {
    const data: AppData = { ...defaultData(),
      courses: [{ id: 'p', name: 'הסתברות', color: 'study', term: { year: 5786, part: 'b' } }],
      exams: [{ id: 'old', course: 'הסתברות', courseId: 'p', date: '2026-12-18', readiness: 0, externalId: "levnet:הסתברות:מועד א'" }],
    };
    const tests = { tests: [
      { courseName: 'הסתברות', testTimeTypeName: "מועד ב'", startDate: '2026-12-18T09:00:00' },
      { courseName: 'רשתות', testTimeTypeName: "מועד א'", startDate: '2027-01-30T09:00:00' },
    ] };
    const grades = { items: [{ courseName: 'הסתברות', finalGrade: 81, academicYearName: 'תשפ"ו', semesterName: "סמסטר ב'" }] };
    const r = applyPortal(data, { tests, grades }, now, id);
    expect(r.data.exams.map((e) => e.course)).toEqual(['רשתות']);
  });
});

it('learns what the code digits mean from the courses active now', () => {
  // Today is in semester A; the course with assignments now is coded ".2." – so here 2 means A.
  const s: MoodleSnapshot = { site: 'x', from: 0, to: 1,
    courses: [
      { id: 1, name: '156336.2.5787 - רשתות', url: '', sections: [] },
      { id: 2, name: '120701.2.5786 - הסתברות', url: '', sections: [] },
      { id: 3, name: '120800.3.5787 - קומפילציה', url: '', sections: [] },
    ],
    events: [{ id: 9, name: 'תרגול 7', courseId: 1, timesort: ts(2026, 12, 20) }],
  };
  const r = applyMoodle(defaultData(), s, now, id, color);
  const term = (n: string) => r.data.courses.find((c) => c.name === n)!.term;
  expect(term('רשתות')).toEqual({ year: 5787, part: 'a' });
  expect(term('הסתברות')).toEqual({ year: 5786, part: 'a' });
  expect(term('קומפילציה')).toEqual({ year: 5787, part: 'b' });
});

it('tidies coded names and old exams on load, without a sync', () => {
  const d = defaultData();
  d.courses = [
    { id: 'p', name: '120701.2.5786 - הסתברות', color: 'study' },
    // As the Moodle sync sets it: the code digit learned from the courses active now.
    { id: 'r', name: '156336.2.5787 - רשתות מחשבים', color: 'study', term: { year: 5787, part: 'a' }, externalId: 'moodle:5' },
  ];
  d.exams = [
    { id: 'e1', courseId: 'p', course: '120701.2.5786 - הסתברות', date: '2026-12-18', readiness: 0, externalId: 'levnet:הסתברות:' },
    { id: 'e2', courseId: 'r', course: '156336.2.5787 - רשתות מחשבים', date: '2027-02-01', readiness: 0, externalId: 'levnet:רשתות:' },
    { id: 'e3', course: 'מבחן שלי', date: '2026-12-20', readiness: 0 },
    { id: 'e4', course: 'סטטיסטיקה למהנדסים', date: '2027-01-08', readiness: 0, externalId: 'levnet:סטטיסטיקה למהנדסים:מועד מיוחד' },
  ];
  const r = tidyStudy(d, now);
  expect(r.courses.map((c) => c.name)).toEqual(['הסתברות', 'רשתות מחשבים']);
  expect(r.courses[1].term?.year).toBe(5787);
  expect(r.exams.map((e) => e.id)).toEqual(['e2', 'e3']);
  expect(r.exams[0].course).toBe('רשתות מחשבים');
});
