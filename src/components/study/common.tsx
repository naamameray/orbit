import React from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../Icon';
import { Txt } from '../ui';
import { useData } from '../../state/DataProvider';
import type { Course, StudyItem } from '../../state/types';
import type { Theme } from '../../theme/themes';
import { KIND_LABELS } from '../../lib/planner';
import { studyXp, xpLabel } from '../../lib/gamification';
import { shortDate, today } from '../../lib/dates';

/** Course colours are keys into the theme, so they follow the theme the user picks. */
export const COURSE_COLORS = ['study', 'exams', 'calendar', 'money', 'sport', 'projects', 'work', 'inbox'] as const;

export function courseColor(t: Theme, course?: Course): string {
  if (!course) return t.muted;
  return (t.colors as Record<string, string>)[course.color] ?? t.accent;
}

export function minutesLabel(m: number): string {
  if (m < 60) return `${m} דק׳`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  const hours = h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : `${h} שעות`;
  return rest ? `${hours} ו־${rest} דק׳` : hours;
}

export function toggleStudy(item: StudyItem): StudyItem {
  return { ...item, done: !item.done, doneAt: item.done ? undefined : new Date().toISOString() };
}

export function StudyRow({
  item, course, onEdit, tight, hideCourse,
}: { item: StudyItem; course?: Course; onEdit?: (i: StudyItem) => void; tight?: boolean; hideCourse?: boolean }) {
  const { theme: t, upsert } = useData();
  const late = !item.done && !!item.dueDate && item.dueDate < today();
  const meta = [
    hideCourse ? null : course?.name,
    KIND_LABELS[item.kind],
    minutesLabel(item.minutes),
    item.dueDate ? `הגשה ${shortDate(item.dueDate)}` : null,
    late ? 'באיחור' : tight ? 'צפוף' : null,
  ].filter(Boolean).join(' · ');

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.surface, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12 }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.done }}
        accessibilityLabel={item.done ? `ביטול סימון: ${item.title}` : `סימון כבוצע: ${item.title}`}
        onPress={() => upsert('studyItems', toggleStudy(item))}
        hitSlop={8}
        style={{
          width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center',
          backgroundColor: item.done ? t.accent : 'transparent', borderWidth: item.done ? 0 : 2, borderColor: t.muted,
        }}
      >
        {item.done ? <Icon name="check" size={18} color={t.onAccent} strokeWidth={3} /> : null}
      </Pressable>
      <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 4, backgroundColor: courseColor(t, course) }} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`עריכה: ${item.title}`}
        disabled={!onEdit}
        onPress={() => onEdit?.(item)}
        style={{ flex: 1, gap: 2, minHeight: 36, justifyContent: 'center' }}
      >
        <Txt weight="medium" size={15} muted={item.done} style={item.done ? { textDecorationLine: 'line-through' } : undefined}>
          {item.title}
        </Txt>
        <Txt size={12} color={late || tight ? t.danger : t.muted}>{meta}</Txt>
      </Pressable>
      <Txt size={12} muted>{xpLabel(studyXp(item))}</Txt>
    </View>
  );
}
