import type { ModuleId, Persona } from './types';

export interface ModuleInfo {
  id: ModuleId;
  name: string;
  description: string;
  /** Available in this version of the app. Others show as "coming soon". */
  ready: boolean;
  /** Cannot be turned off. */
  core?: boolean;
}

export const MODULES: ModuleInfo[] = [
  { id: 'calendar', name: 'יומן ומשימות', description: 'תמיד כאן – הבסיס', ready: true, core: true },
  { id: 'study', name: 'לימודים', description: 'קורסים, תוכנית למידה וייבוא ממודל', ready: true },
  { id: 'exams', name: 'מבחנים', description: 'ספירה לאחור ומד מוכנות', ready: true },
  { id: 'money', name: 'כסף ושכר', description: 'ברוטו→נטו עם כל ההורדות', ready: true },
  { id: 'work', name: 'עבודות ומשמרות', description: 'שעון נוכחות ותעריפים', ready: true },
  { id: 'sport', name: 'הרגלים וספורט', description: 'אימונים, מים, קריאה – וי יומי ורצפים', ready: true },
  { id: 'projects', name: 'פרויקטים ויעדים', description: 'שלבים ואחוזי התקדמות', ready: true },
  { id: 'inbox', name: 'קורא התראות', description: 'וואטסאפ ומייל ליומן (אנדרואיד)', ready: false },
];

const all = (v: boolean): Record<ModuleId, boolean> => ({
  calendar: true, study: v, exams: v, sport: v, money: v, work: v, projects: v, inbox: v,
});

export const PERSONAS: { id: Persona; label: string; modules: Record<ModuleId, boolean> }[] = [
  { id: 'student', label: 'סטודנט/ית', modules: all(true) },
  { id: 'worker', label: 'עובד/ת', modules: { ...all(true), study: false, exams: false } },
  { id: 'parent', label: 'הורה', modules: { ...all(false), money: true, sport: true, inbox: true } },
  { id: 'fit', label: 'רק כושר', modules: { ...all(false), sport: true } },
];

export function isOn(modules: Record<ModuleId, boolean>, id: ModuleId): boolean {
  return id === 'calendar' || !!modules[id];
}
