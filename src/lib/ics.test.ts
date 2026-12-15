/// <reference types="jest" />
import { cleanTitle, parseIcs, parseIcsDate, previewImport } from './ics';
import type { Course, StudyItem } from '../state/types';

// Shaped like a Moodle calendar export.
const SAMPLE = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Moodle Pty Ltd//NONSGML Moodle Version 2023100900//EN',
  'BEGIN:VEVENT',
  'UID:1234@moodle.jct.ac.il',
  'SUMMARY:מטלה 3 - תאריך הגשה',
  'DESCRIPTION:הגשה דרך המודל\\, בקובץ PDF',
  'CLASS:PUBLIC',
  'LAST-MODIFIED:20261201T100000Z',
  'DTSTAMP:20261215T100000Z',
  'DTSTART:20261220T215900Z',
  'DTEND:20261220T215900Z',
  'CATEGORIES:סטטיסטיקה א\'',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:1235@moodle.jct.ac.il',
  'SUMMARY:Quiz 2 opens',
  'DTSTART:20261218T080000Z',
  'CATEGORIES:Intro to Economics',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:1236@moodle.jct.ac.il',
  'SUMMARY:Assignment 1 is due with a very long title that the calendar foldes acr',
  ' oss lines',
  'DTSTART;VALUE=DATE:20270105',
  'CATEGORIES:Intro to Economics',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:old@moodle',
  'SUMMARY:Old assignment',
  'DTSTART:20261101T100000Z',
  'CATEGORIES:Intro to Economics',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

describe('parseIcs', () => {
  const events = parseIcs(SAMPLE);
  it('reads every event', () => expect(events).toHaveLength(4));
  it('unescapes text and reads the course', () => {
    expect(events[0].summary).toBe('מטלה 3 - תאריך הגשה');
    expect(events[0].description).toBe('הגשה דרך המודל, בקובץ PDF');
    expect(events[0].category).toBe("סטטיסטיקה א'");
  });
  it('joins folded lines', () => expect(events[2].summary).toMatch(/across lines$/));
  it('reads all-day dates', () => { expect(events[2].date).toBe('2027-01-05'); expect(events[2].time).toBeUndefined(); });
});

describe('parseIcsDate', () => {
  it('reads local times', () => expect(parseIcsDate('20261220T093000')).toEqual({ date: '2026-12-20', time: '09:30' }));
  it('rejects junk', () => expect(parseIcsDate('tomorrow')).toBeNull());
});

describe('previewImport', () => {
  let n = 0;
  const id = () => `n${n++}`;
  const color = () => 'study';
  const stats: Course = { id: 'st', name: "סטטיסטיקה א'", color: 'study' };

  it('matches existing courses, creates new ones, skips "opens" and past events', () => {
    const p = previewImport(parseIcs(SAMPLE), [stats], [], '2026-12-15', id, color);
    expect(p.newCourses.map((c) => c.name)).toEqual(['Intro to Economics']);
    expect(p.added).toHaveLength(2);
    expect(p.added[0]).toMatchObject({ courseId: 'st', kind: 'assignment', dueDate: '2026-12-20' });
    expect(p.skippedPast).toBe(1);
  });

  it('does not duplicate on a second import, and picks up a moved due date', () => {
    const first = previewImport(parseIcs(SAMPLE), [stats], [], '2026-12-15', id, color);
    const items: StudyItem[] = first.added.map((i) => (i.externalId === '1234@moodle.jct.ac.il' ? { ...i, dueDate: '2026-12-19' } : i));
    const second = previewImport(parseIcs(SAMPLE), [stats, ...first.newCourses], items, '2026-12-15', id, color);
    expect(second.added).toHaveLength(0);
    expect(second.newCourses).toHaveLength(0);
    expect(second.updated).toHaveLength(1);
    expect(second.updated[0].dueDate).toBe('2026-12-20');
  });
});

describe('cleanTitle', () => {
  it('drops Moodle suffixes', () => {
    expect(cleanTitle('מטלה 3 - תאריך הגשה')).toBe('מטלה 3');
    expect(cleanTitle('Essay 2 is due')).toBe('Essay 2');
    expect(cleanTitle('תרגיל 4')).toBe('תרגיל 4');
  });
});
