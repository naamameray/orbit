import type { Job, Shift } from '../lib/salary';
import type { ThemeId } from '../theme/themes';

export type { Job, Shift };

export type ModuleId = 'calendar' | 'study' | 'exams' | 'sport' | 'money' | 'work' | 'projects' | 'inbox';

export type TaskCategory = 'general' | 'errand' | 'study' | 'work';

export interface Task {
  id: string;
  title: string;
  /** YYYY-MM-DD, or undefined for "someday" */
  date?: string;
  /** HH:MM */
  time?: string;
  category: TaskCategory;
  /** The day's hardest task: double XP. */
  boss: boolean;
  done: boolean;
  doneAt?: string;
  createdAt: string;
}

export interface Exam {
  id: string;
  course: string;
  /** YYYY-MM-DD */
  date: string;
  time?: string;
  /** "מועד א'" / "מועד ב'" */
  term?: string;
  /** 0–100 */
  readiness: number;
}

export interface ClockIn {
  jobId: string;
  /** ISO timestamp */
  start: string;
}

export type Persona = 'student' | 'worker' | 'parent' | 'fit';

export interface Settings {
  onboarded: boolean;
  name: string;
  persona: Persona;
  modules: Record<ModuleId, boolean>;
  theme: ThemeId;
  customAccent: string | null;
  /** Dark palette after 21:00. */
  autoDark: boolean;
  creditPoints: number;
  clockIn: ClockIn | null;
}

export interface AppData {
  version: 1;
  settings: Settings;
  tasks: Task[];
  exams: Exam[];
  jobs: Job[];
  shifts: Shift[];
}

export type CollectionKey = 'tasks' | 'exams' | 'jobs' | 'shifts';
