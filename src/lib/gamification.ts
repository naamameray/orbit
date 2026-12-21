import type { Habit, Project, Shift, StudyItem, Task } from '../state/types';
import { addDays, toISODate, today } from './dates';
import type { Address } from './words';

export const XP = {
  task: 20,
  bossMultiplier: 2,
  shift: 15,
  study: 25,
  /** Handing in an assignment is worth more. */
  assignment: 40,
  habit: 10,
  projectStep: 15,
};

/** Habits and projects, which also earn XP and keep the streak going. */
export interface Extras {
  habits?: Habit[];
  projects?: Project[];
}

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

export function totalXp(tasks: Task[], shifts: Shift[], study: StudyItem[] = [], extras: Extras = {}): number {
  return (
    tasks.filter((t) => t.done).reduce((s, t) => s + taskXp(t), 0) +
    shifts.length * XP.shift +
    study.filter((i) => i.done).reduce((s, i) => s + studyXp(i), 0) +
    (extras.habits ?? []).reduce((s, h) => s + h.doneDates.length * XP.habit, 0) +
    (extras.projects ?? []).reduce((s, p) => s + p.steps.filter((x) => x.done).length * XP.projectStep, 0)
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

const TITLES: Record<Address, string[]> = {
  f: ['טירונית חלל', 'מגלת כוכבים', 'נווטת', 'טייסת', 'חוקרת חלל', 'קפטנית', 'מפקדת צי', 'אגדה גלקטית'],
  m: ['טירון חלל', 'מגלה כוכבים', 'נווט', 'טייס', 'חוקר חלל', 'קפטן', 'מפקד צי', 'אגדה גלקטית'],
  n: ['שיגור ראשון', 'גילוי כוכבים', 'ניווט', 'טיסה חופשית', 'חקר החלל', 'פיקוד', 'צי שלם', 'אגדה גלקטית'],
};

export function levelFromXp(xp: number, address: Address = 'n'): LevelInfo {
  let level = 1;
  let rest = xp;
  while (rest >= xpForLevel(level)) {
    rest -= xpForLevel(level);
    level += 1;
  }
  const titles = TITLES[address] ?? TITLES.n;
  const title = titles[Math.min(Math.floor((level - 1) / 2), titles.length - 1)];
  return { level, into: rest, needed: xpForLevel(level), title };
}

/**
 * Days in a row with at least one finished task. Today counts if something is
 * done; if nothing is done yet today the streak from yesterday still stands.
 */
export function streak(tasks: Task[], now = today(), study: StudyItem[] = [], extras: Extras = {}): number {
  const steps = (extras.projects ?? []).flatMap((p) => p.steps);
  const days = new Set(
    [...tasks, ...study, ...steps].filter((t) => t.done && t.doneAt).map((t) => toISODate(new Date(t.doneAt!))),
  );
  for (const h of extras.habits ?? []) h.doneDates.forEach((d) => days.add(d));
  let day = days.has(now) ? now : addDays(now, -1);
  let count = 0;
  while (days.has(day)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}
