/// <reference types="jest" />
import { habitRate, habitStreak, isDueOn, nextOccurrence, nextRepeatDate, projectProgress, toggleHabit } from './habits';
import type { Habit, Task } from '../state/types';

const habit = (over: Partial<Habit> = {}): Habit => ({
  id: 'h', title: 'ריצה', emoji: '🏃', color: 'sport', days: [], doneDates: [], createdAt: '2026-12-01T08:00:00', ...over,
});

describe('habits', () => {
  test('due on chosen weekdays only', () => {
    // 2026-12-20 is a Sunday.
    expect(isDueOn(habit({ days: [0] }), '2026-12-20')).toBe(true);
    expect(isDueOn(habit({ days: [0] }), '2026-12-21')).toBe(false);
    expect(isDueOn(habit(), '2026-12-21')).toBe(true);
  });

  test('toggle adds and removes a day', () => {
    const h = toggleHabit(habit(), '2026-12-21');
    expect(h.doneDates).toEqual(['2026-12-21']);
    expect(toggleHabit(h, '2026-12-21').doneDates).toEqual([]);
  });

  test('streak counts days in a row and today does not break it', () => {
    const h = habit({ doneDates: ['2026-12-18', '2026-12-19', '2026-12-20'] });
    expect(habitStreak(h, '2026-12-21')).toBe(3);
    expect(habitStreak({ ...h, doneDates: [...h.doneDates, '2026-12-21'] }, '2026-12-21')).toBe(4);
    expect(habitStreak(h, '2026-12-22')).toBe(0);
  });

  test('streak skips days the habit is not planned for', () => {
    // Sunday, Tuesday, Thursday. Done Thu 17, Sun 20; today Mon 21.
    const h = habit({ days: [0, 2, 4], doneDates: ['2026-12-15', '2026-12-17', '2026-12-20'] });
    expect(habitStreak(h, '2026-12-21')).toBe(3);
  });

  test('rate counts only planned days since the habit was made', () => {
    const h = habit({ createdAt: '2026-12-18T10:00:00', doneDates: ['2026-12-18', '2026-12-20'] });
    expect(habitRate(h, '2026-12-21')).toBeCloseTo(2 / 4);
  });
});

describe('projects', () => {
  test('progress is the share of steps done', () => {
    expect(projectProgress({ steps: [] })).toBe(0);
    expect(projectProgress({ steps: [{ id: '1', title: 'a', done: true }, { id: '2', title: 'b', done: false }] })).toBe(0.5);
  });
});

describe('repeating tasks', () => {
  test('next dates', () => {
    expect(nextRepeatDate('2026-12-21', 'daily')).toBe('2026-12-22');
    expect(nextRepeatDate('2026-12-21', 'weekly')).toBe('2026-12-28');
    // Thursday → Sunday.
    expect(nextRepeatDate('2026-12-24', 'weekdays')).toBe('2026-12-27');
    expect(nextRepeatDate('2027-01-31', 'monthly')).toBe('2027-02-28');
    expect(nextRepeatDate('2026-12-15', 'monthly')).toBe('2027-01-15');
  });

  test('next occurrence is made once', () => {
    const t: Task = { id: 'a', title: 'שכר דירה', date: '2026-12-01', category: 'errand', boss: false, done: true, createdAt: '', repeat: 'monthly' };
    const next = nextOccurrence(t, [t], () => 'b')!;
    expect(next).toMatchObject({ id: 'b', date: '2027-01-01', done: false, repeat: 'monthly' });
    expect(nextOccurrence(t, [t, next], () => 'c')).toBeNull();
    expect(nextOccurrence({ ...t, repeat: undefined }, [t], () => 'c')).toBeNull();
  });
});
