import type { Habit, Project, Repeat, Task } from '../state/types';
import { addDays, toISODate } from './dates';

const weekday = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
};

/** Whether the habit is planned for that day. */
export function isDueOn(habit: Pick<Habit, 'days'>, iso: string): boolean {
  return habit.days.length === 0 || habit.days.includes(weekday(iso));
}

export function isDoneOn(habit: Pick<Habit, 'doneDates'>, iso: string): boolean {
  return habit.doneDates.includes(iso);
}

/** Marks or unmarks the habit for that day. */
export function toggleHabit(habit: Habit, iso: string): Habit {
  return isDoneOn(habit, iso)
    ? { ...habit, doneDates: habit.doneDates.filter((d) => d !== iso) }
    : { ...habit, doneDates: [...habit.doneDates, iso].sort() };
}

/**
 * Planned days in a row that were done. Days it is not planned for are
 * skipped; today, if not done yet, does not break the run.
 */
export function habitStreak(habit: Pick<Habit, 'days' | 'doneDates'>, now: string): number {
  const done = new Set(habit.doneDates);
  let day = now;
  let count = 0;
  if (!done.has(day)) day = addDays(day, -1);
  for (let i = 0; i < 400; i++) {
    if (isDueOn(habit, day)) {
      if (!done.has(day)) break;
      count += 1;
    } else if (done.has(day)) {
      count += 1;
    }
    day = addDays(day, -1);
  }
  return count;
}

/** Share of planned days done in the last `days` days, today included. 0–1. */
export function habitRate(habit: Pick<Habit, 'days' | 'doneDates' | 'createdAt'>, now: string, days = 30): number {
  const made = habit.createdAt ? toISODate(new Date(habit.createdAt)) : addDays(now, -(days - 1));
  // Days marked before the habit was added (filling in the past) count too.
  const since = [made, ...habit.doneDates].sort()[0];
  let due = 0;
  let done = 0;
  for (let i = 0; i < days; i++) {
    const d = addDays(now, -i);
    if (d < since) break;
    if (!isDueOn(habit, d)) continue;
    due += 1;
    if (habit.doneDates.includes(d)) done += 1;
  }
  return due ? done / due : 0;
}

export function projectProgress(project: Pick<Project, 'steps'>): number {
  if (!project.steps.length) return 0;
  return project.steps.filter((s) => s.done).length / project.steps.length;
}

export const REPEATS: { id: Repeat; label: string }[] = [
  { id: 'daily', label: 'כל יום' },
  { id: 'weekdays', label: 'ימי חול' },
  { id: 'weekly', label: 'כל שבוע' },
  { id: 'monthly', label: 'כל חודש' },
];

/** The date a repeating task comes back on after `date`. */
export function nextRepeatDate(date: string, repeat: Repeat): string {
  switch (repeat) {
    case 'daily':
      return addDays(date, 1);
    case 'weekdays': {
      // Sunday to Thursday, the Israeli work week.
      let d = addDays(date, 1);
      while (weekday(d) === 5 || weekday(d) === 6) d = addDays(d, 1);
      return d;
    }
    case 'weekly':
      return addDays(date, 7);
    case 'monthly': {
      const [y, m, d] = date.split('-').map(Number);
      const last = new Date(y, m + 1, 0).getDate();
      return toISODate(new Date(y, m, Math.min(d, last)));
    }
  }
}

/**
 * The next copy of a repeating task once this one is done, or null when it
 * does not repeat or the next copy is already in the list.
 */
export function nextOccurrence(task: Task, all: Task[], newId: () => string): Task | null {
  if (!task.repeat) return null;
  const base = task.date ?? toISODate(new Date());
  const date = nextRepeatDate(base, task.repeat);
  if (all.some((x) => x.id !== task.id && x.title === task.title && x.date === date && x.repeat === task.repeat)) return null;
  return {
    ...task,
    id: newId(),
    date,
    done: false,
    doneAt: undefined,
    boss: false,
    createdAt: new Date().toISOString(),
  };
}

export const HABIT_IDEAS: { title: string; emoji: string; days: number[] }[] = [
  { title: 'אימון', emoji: '🏃', days: [0, 2, 4] },
  { title: '8 כוסות מים', emoji: '💧', days: [] },
  { title: 'קריאה 20 דקות', emoji: '📖', days: [] },
  { title: 'שינה לפני 23:30', emoji: '😴', days: [] },
  { title: 'מדיטציה', emoji: '🧘', days: [] },
  { title: 'ויטמינים', emoji: '💊', days: [] },
];
