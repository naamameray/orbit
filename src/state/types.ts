import type { Job, Shift } from '../lib/salary';
import type { ThemeId } from '../theme/themes';
import type { Term } from '../lib/semester';

export type { Job, Shift };

export type ModuleId = 'calendar' | 'study' | 'exams' | 'sport' | 'money' | 'work' | 'projects' | 'inbox';

export type Repeat = 'daily' | 'weekdays' | 'weekly' | 'monthly';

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
  /** Comes back after it is done: the next copy is added on the next date. */
  repeat?: Repeat;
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
  /** "moodle:<id>" when it came from Moodle. */
  externalId?: string;
  /** Year and semester, e.g. תשפ"ז semester A. */
  term?: Term;
  /** Set when the user chose the term; syncs then leave it alone. */
  termManual?: boolean;
  /** Hidden from lists, the plan and the home screen (kept so Moodle sync does not bring it back). */
  archived?: boolean;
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
  /** Link to the activity (e.g. the Moodle assignment page). */
  url?: string;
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
  /** Set when it came from the student portal (Levnet). */
  externalId?: string;
}

/** Something to do again and again: drink water, run, read. */
export interface Habit {
  id: string;
  title: string;
  emoji: string;
  /** Key into the theme's module colours. */
  color: string;
  /** Days of the week it is due (0 = Sunday … 6 = Saturday). Empty means every day. */
  days: number[];
  /** YYYY-MM-DD of every day it was done. */
  doneDates: string[];
  createdAt: string;
  archived?: boolean;
}

export interface ProjectStep {
  id: string;
  title: string;
  done: boolean;
  doneAt?: string;
}

/** A bigger goal broken into steps, with progress. */
export interface Project {
  id: string;
  title: string;
  color: string;
  /** YYYY-MM-DD target date. */
  due?: string;
  steps: ProjectStep[];
  createdAt: string;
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
  /** How the app addresses the user: feminine, masculine or neutral. */
  address: 'f' | 'm' | 'n';
  /** The user's Moodle address, e.g. https://moodle.jct.ac.il */
  moodleSite: string;
}

/** What was read from the learning systems, shown as-is in the study tab. */
export interface LmsMaterial {
  name: string;
  url?: string;
  /** Moodle module type: resource, assign, url, forum, quiz, page, folder… */
  kind: string;
}

export interface LmsSection {
  name: string;
  items: LmsMaterial[];
}

export interface MoodleCourse {
  id: number;
  name: string;
  url: string;
  sections: LmsSection[];
  /** Course details from Moodle that often name the year and semester. */
  shortname?: string;
  idnumber?: string;
  category?: string;
  /** Course dates from Moodle, unix seconds. */
  start?: number;
  end?: number;
}

export interface PortalGrade {
  course: string;
  grade?: string;
  year?: string;
  semester?: string;
}

export interface LmsData {
  moodle?: { site: string; syncedAt: string; courses: MoodleCourse[] };
  levnet?: { syncedAt: string; grades: PortalGrade[] };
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
  habits: Habit[];
  projects: Project[];
  lms?: LmsData;
}

export type CollectionKey = 'tasks' | 'exams' | 'jobs' | 'shifts' | 'courses' | 'studyItems' | 'habits' | 'projects';
