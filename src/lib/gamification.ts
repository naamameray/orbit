import type { Shift, StudyItem, Task } from '../state/types';
import { addDays, toISODate, today } from './dates';

export const XP = {
  task: 20,
  bossMultiplier: 2,
  shift: 15,
  study: 25,
  /** Handing in an assignment is worth more. */
  assignment: 40,
};

/** "+40 XP" kept left-to-right inside Hebrew text. */
export function xpLabel(n: number): string {
  return `\u2066+${n} XP\u2069`;
}

export function taskXp(task: Pick<Task, 'boss'>): number {
  return task.boss ? XP.task * XP.bossMultiplier : XP.task;
}

export function studyXp(item: Pick<StudyItem, 'kind'>): number {
  return item.kind === 'assignment' ? XP.assignment : XP.study;
}

export function totalXp(tasks: Task[], shifts: Shift[], study: StudyItem[] = []): number {
  return (
    tasks.filter((t) => t.done).reduce((s, t) => s + taskXp(t), 0) +
    shifts.length * XP.shift +
    study.filter((i) => i.done).reduce((s, i) => s + studyXp(i), 0)
  );
}

/** XP needed to go from `level` to `level + 1`. Grows slowly so early levels come fast. */
export function xpForLevel(level: number): number {
  return 100 + (level - 1) * 50;
}

export interface LevelInfo {
  level: number;
  /** XP earned inside the current level. */
  into: number;
  /** XP the current level needs. */
  needed: number;
  title: string;
}

const TITLES = ['טירונית חלל', 'מגלת כוכבים', 'נווטת', 'טייסת', 'חוקרת חלל', 'קפטנית', 'מפקדת צי', 'אגדה גלקטית'];

export function levelFromXp(xp: number): LevelInfo {
  let level = 1;
  let rest = xp;
  while (rest >= xpForLevel(level)) {
    rest -= xpForLevel(level);
    level += 1;
  }
  const title = TITLES[Math.min(Math.floor((level - 1) / 2), TITLES.length - 1)];
  return { level, into: rest, needed: xpForLevel(level), title };
}

/**
 * Days in a row with at least one finished task. Today counts if something is
 * done; if nothing is done yet today the streak from yesterday still stands.
 */
export function streak(tasks: Task[], now = today(), study: StudyItem[] = []): number {
  const days = new Set(
    [...tasks, ...study].filter((t) => t.done && t.doneAt).map((t) => toISODate(new Date(t.doneAt!))),
  );
  let day = days.has(now) ? now : addDays(now, -1);
  let count = 0;
  while (days.has(day)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}
