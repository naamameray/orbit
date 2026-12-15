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

export type StudyKind = 'lecture' | 'practice' | 'assignment' | 'reading' | 'review';

export interface Course {
  id: string;
  name: string;
  /** Key into the theme's module colours. */
  color: string;
}

export interface StudyItem {
  id: string;
  courseId: string;
  title: string;
  kind: StudyKind;
  /** Estimated minutes. */
  minutes: number;
  /** YYYY-MM-DD hard deadline (assignment due date). */
  dueDate?: string;
  done: boolean;
  doneAt?: string;
  /** Calendar UID when imported, so re-importing does not duplicate. */
  externalId?: string;
}

export interface Exam {
  id: string;
  /** The course this exam belongs to, if it was linked. */
  courseId?: string;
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
  /** How many minutes a day the study plan may fill. */
  studyMinutesPerDay: number;
  /** Days of the week with no studying (0 = Sunday … 6 = Saturday). */
  studyDaysOff: number[];
}

export interface AppData {
  version: 1;
  settings: Settings;
  tasks: Task[];
  exams: Exam[];
  jobs: Job[];
  shifts: Shift[];
  courses: Course[];
  studyItems: StudyItem[];
}

export type CollectionKey = 'tasks' | 'exams' | 'jobs' | 'shifts' | 'courses' | 'studyItems';
