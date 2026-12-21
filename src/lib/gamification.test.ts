/// <reference types="jest" />
import { levelFromXp, streak, totalXp, xpForLevel } from './gamification';
import { parseUserDate, parseUserTime, daysBetween, addDays } from './dates';
import type { Task } from '../state/types';

const task = (over: Partial<Task>): Task => ({
  id: Math.random().toString(36), title: 't', category: 'general', boss: false, done: false, createdAt: '2026-12-01T10:00:00Z', ...over,
});

describe('levels', () => {
  it('starts at level 1', () => expect(levelFromXp(0)).toMatchObject({ level: 1, into: 0, needed: 100 }));
  it('levels up exactly at the threshold', () => expect(levelFromXp(100).level).toBe(2));
  it('carries the remainder', () => expect(levelFromXp(100 + xpForLevel(2) + 7)).toMatchObject({ level: 3, into: 7 }));
});

describe('totalXp', () => {
  it('gives double for the boss task and counts shifts', () => {
    const tasks = [task({ done: true }), task({ done: true, boss: true }), task({ done: false })];
    expect(totalXp(tasks, [{ id: 's', jobId: 'j', date: '2026-12-01', hours: 5 }])).toBe(20 + 40 + 15);
  });
});

describe('streak', () => {
  const doneOn = (d: string) => task({ done: true, doneAt: `${d}T12:00:00` });
  it('counts consecutive days ending today', () => {
    expect(streak([doneOn('2026-12-15'), doneOn('2026-12-14'), doneOn('2026-12-13'), doneOn('2026-12-11')], '2026-12-15')).toBe(3);
  });
  it('keeps yesterday\'s streak when nothing is done yet today', () => {
    expect(streak([doneOn('2026-12-14'), doneOn('2026-12-13')], '2026-12-15')).toBe(2);
  });
  it('is zero after a missed day', () => expect(streak([doneOn('2026-12-12')], '2026-12-15')).toBe(0));
});

describe('dates', () => {
  it('parses short Israeli dates', () => expect(parseUserDate('20.12', '2026-12-15')).toBe('2026-12-20'));
  it('rolls a past short date into next year', () => expect(parseUserDate('2.2', '2026-12-15')).toBe('2027-02-02'));
  it('keeps a past short date in this year for logs', () => expect(parseUserDate('2.12', '2026-12-15', false)).toBe('2026-12-02'));
  it('parses full dates', () => expect(parseUserDate('2/2/27', '2026-12-15')).toBe('2027-02-02'));
  it('rejects nonsense', () => expect(parseUserDate('31.2', '2026-12-15')).toBeNull());
  it('parses times', () => {
    expect(parseUserTime('9')).toBe('09:00');
    expect(parseUserTime('17:30')).toBe('17:30');
    expect(parseUserTime('25:00')).toBeNull();
  });
  it('counts days across months', () => expect(daysBetween('2026-12-15', '2027-01-03')).toBe(19));
  it('adds days across months', () => expect(addDays('2026-12-30', 3)).toBe('2027-01-02'));
});

describe('study XP', () => {
  const { totalXp: total, studyXp: sx } = require('./gamification');
  it('counts finished study items, assignments worth more', () => {
    const items = [
      { id: '1', courseId: 'c', title: 'הרצאה 1', kind: 'lecture', minutes: 90, done: true },
      { id: '2', courseId: 'c', title: 'מטלה 1', kind: 'assignment', minutes: 120, done: true },
      { id: '3', courseId: 'c', title: 'הרצאה 2', kind: 'lecture', minutes: 90, done: false },
    ];
    expect(sx(items[1])).toBe(40);
    expect(total([], [], items)).toBe(65);
  });
});

describe('habits and projects', () => {
  const { totalXp, streak } = require('./gamification');
  test('earn XP and keep the streak', () => {
    const habits = [{ id: 'h', title: 'מים', emoji: '💧', color: 'sport', days: [], doneDates: ['2026-12-20', '2026-12-21'], createdAt: '' }];
    const projects = [{ id: 'p', title: 'דירה', color: 'projects', createdAt: '', steps: [{ id: 's', title: 'א', done: true, doneAt: '2026-12-19T10:00:00' }] }];
    expect(totalXp([], [], [], { habits, projects })).toBe(35);
    expect(streak([], '2026-12-21', [], { habits, projects })).toBe(3);
  });
});
