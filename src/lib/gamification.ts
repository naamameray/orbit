import type { Shift, Task } from '../state/types';
import { addDays, today } from './dates';

export const XP = {
  task: 20,
  bossMultiplier: 2,
  shift: 15,
};

/** "+40 XP" kept left-to-right inside Hebrew text. */
export function xpLabel(n: number): string {
  return `\u2066+${n} XP\u2069`;
}

export function taskXp(task: Pick<Task, 'boss'>): number {
  return task.boss ? XP.task * XP.bossMultiplier : XP.task;
}

export function totalXp(tasks: Task[], shifts: Shift[]): number {
  return tasks.filter((t) => t.done).reduce((s, t) => s + taskXp(t), 0) + shifts.length * XP.shift;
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
export function streak(tasks: Task[], now = today()): number {
  const days = new Set(tasks.filter((t) => t.done && t.doneAt).map((t) => t.doneAt!.slice(0, 10)));
  let day = days.has(now) ? now : addDays(now, -1);
  let count = 0;
  while (days.has(day)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}
