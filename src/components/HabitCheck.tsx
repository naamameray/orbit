import React from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from './Icon';
import { Txt } from './ui';
import { useData } from '../state/DataProvider';
import type { Habit } from '../state/types';
import { habitStreak, isDoneOn, toggleHabit } from '../lib/habits';
import { XP } from '../lib/gamification';

/** One habit for one day: tap to mark it done. */
export function HabitCheck({ habit, day, onEdit }: { habit: Habit; day: string; onEdit?: (h: Habit) => void }) {
  const { theme: t, upsert } = useData();
  const done = isDoneOn(habit, day);
  const run = habitStreak(habit, day);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.surface, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12 }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={done ? `ביטול סימון: ${habit.title}` : `סימון: ${habit.title}`}
        onPress={() => upsert('habits', toggleHabit(habit, day))}
        hitSlop={6}
        style={{
          width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
          backgroundColor: done ? t.colors.sport : t.surfaceAlt, borderWidth: done ? 0 : 2, borderColor: t.border,
        }}
      >
        {done ? <Icon name="check" size={22} color="#FFFFFF" strokeWidth={3} /> : <Txt size={20}>{habit.emoji}</Txt>}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`עריכה: ${habit.title}`}
        disabled={!onEdit}
        onPress={() => onEdit?.(habit)}
        style={{ flex: 1, gap: 2, minHeight: 40, justifyContent: 'center' }}
      >
        <Txt weight="medium" size={15} muted={done}>{habit.title}</Txt>
        <Txt size={12} color={run ? t.colors.exams : t.muted}>{run ? `🔥 ${run} ברצף` : 'מתחילים רצף היום'}</Txt>
      </Pressable>
      <Txt size={12} muted ltr>+{XP.habit} XP</Txt>
    </View>
  );
}
