export type ThemeId = 'light' | 'calm' | 'warm' | 'neon';

export interface Palette {
  name: string;
  dark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  muted: string;
  track: string;
  border: string;
  accent: string;
  /** Module colours, softened per theme. */
  colors: {
    calendar: string;
    study: string;
    exams: string;
    sport: string;
    money: string;
    work: string;
    projects: string;
    inbox: string;
  };
  danger: string;
}

export const THEMES: Record<ThemeId, Palette> = {
  light: {
    name: 'בהיר',
    dark: false,
    bg: '#FAF7F2',
    surface: '#FFFFFF',
    surfaceAlt: '#F3EFE8',
    text: '#1E1F2B',
    muted: '#5E6275',
    track: '#ECE8F2',
    border: '#EAE5DC',
    accent: '#6C5CE7',
    colors: { calendar: '#A99CF0', study: '#6C5CE7', exams: '#D9663A', sport: '#2A9D8F', money: '#C9962A', work: '#D96C93', projects: '#4A7BD9', inbox: '#1E874A' },
    danger: '#C2410C',
  },
  calm: {
    name: 'רגוע',
    dark: true,
    bg: '#11131F',
    surface: '#1B1E30',
    surfaceAlt: '#232740',
    text: '#EEF0F7',
    muted: '#A0A6C0',
    track: '#2B2F48',
    border: '#262A40',
    accent: '#A3B1FF',
    colors: { calendar: '#B4A7F5', study: '#A3B1FF', exams: '#E8A27F', sport: '#7CC7BE', money: '#E8CF8E', work: '#E3A5BE', projects: '#8FB0F0', inbox: '#86C9A0' },
    danger: '#F0A090',
  },
  warm: {
    name: 'חמים',
    dark: true,
    bg: '#1A1414',
    surface: '#261D1C',
    surfaceAlt: '#302523',
    text: '#F7EFEA',
    muted: '#C2B1A9',
    track: '#3A2D2B',
    border: '#332826',
    accent: '#F2A68B',
    colors: { calendar: '#C9A2D8', study: '#F2A68B', exams: '#E8B07A', sport: '#9CC5B0', money: '#F0C98A', work: '#E29BAE', projects: '#A9B8E0', inbox: '#A9C99A' },
    danger: '#F2A08B',
  },
  neon: {
    name: 'ניאון',
    dark: true,
    bg: '#0E0F1A',
    surface: '#181A2B',
    surfaceAlt: '#22244A',
    text: '#F4F4F8',
    muted: '#A3A6C2',
    track: '#2A2D45',
    border: '#23253D',
    accent: '#C6F432',
    colors: { calendar: '#8B7CFF', study: '#C6F432', exams: '#FF8A5B', sport: '#4FD1C5', money: '#FFD166', work: '#F78FB3', projects: '#5B8CFF', inbox: '#25D366' },
    danger: '#FF8A5B',
  },
};

export const DEFAULT_THEME: ThemeId = 'light';

export const CUSTOM_ACCENTS = [
  { color: '#E8577A', label: 'ורוד' },
  { color: '#F2994A', label: 'כתום' },
  { color: '#2BB673', label: 'ירוק' },
  { color: '#2F9BD6', label: 'כחול' },
  { color: '#8E6CEF', label: 'סגול' },
  { color: '#D4A72C', label: 'זהב' },
];

function luminance(hex: string): number {
  const c = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** Readable text colour on top of a filled accent. */
export function onColor(hex: string): string {
  return luminance(hex) > 0.35 ? '#14151F' : '#FFFFFF';
}

export interface Theme extends Palette {
  id: ThemeId;
  onAccent: string;
}

export function buildTheme(id: ThemeId, customAccent: string | null): Theme {
  const base = THEMES[id] ?? THEMES[DEFAULT_THEME];
  const accent = customAccent ?? base.accent;
  return { ...base, id, accent, onAccent: onColor(accent) };
}
