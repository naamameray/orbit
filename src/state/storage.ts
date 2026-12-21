import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { PERSONAS } from './modules';
import type { AppData } from './types';
import { tidyStudy } from '../lib/lms';
import { DEFAULT_THEME } from '../theme/themes';

export function defaultData(): AppData {
  return {
    version: 1,
    settings: {
      onboarded: false,
      name: '',
      persona: 'student',
      modules: { ...PERSONAS[0].modules },
      theme: DEFAULT_THEME,
      customAccent: null,
      autoDark: false,
      creditPoints: 2.25,
      clockIn: null,
      studyMinutesPerDay: 120,
      studyDaysOff: [6],
      moodleSite: '',
      address: 'n',
    },
    tasks: [],
    exams: [],
    jobs: [],
    shifts: [],
    courses: [],
    studyItems: [],
    habits: [],
    projects: [],
  };
}

/** Fill in anything an older saved copy is missing. */
export function migrate(raw: unknown): AppData {
  const base = defaultData();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<AppData>;
  return tidyStudy({
    version: 1,
    settings: {
      ...base.settings,
      ...(r.settings ?? {}),
      modules: { ...base.settings.modules, ...(r.settings?.modules ?? {}) },
    },
    tasks: Array.isArray(r.tasks) ? r.tasks : [],
    exams: Array.isArray(r.exams) ? r.exams : [],
    jobs: Array.isArray(r.jobs) ? r.jobs : [],
    shifts: Array.isArray(r.shifts) ? r.shifts : [],
    courses: Array.isArray(r.courses) ? r.courses : [],
    studyItems: Array.isArray(r.studyItems) ? r.studyItems : [],
    habits: Array.isArray(r.habits) ? r.habits : [],
    projects: Array.isArray(r.projects) ? r.projects : [],
    lms: r.lms && typeof r.lms === 'object' ? r.lms : undefined,
  }, new Date());
}

const localKey = (userId: string) => `orbit:data:${userId}`;

export async function loadLocal(userId: string): Promise<AppData | null> {
  const s = await AsyncStorage.getItem(localKey(userId));
  if (!s) return null;
  try {
    return migrate(JSON.parse(s));
  } catch {
    return null;
  }
}

export async function saveLocal(userId: string, data: AppData): Promise<void> {
  await AsyncStorage.setItem(localKey(userId), JSON.stringify(data));
}

/** The user's copy in the cloud, or null if they have none yet. Throws on network errors. */
export async function loadRemote(userId: string): Promise<AppData | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('user_data').select('data').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data ? migrate(data.data) : null;
}

export async function saveRemote(userId: string, data: AppData): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('user_data')
    .upsert({ user_id: userId, data, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
