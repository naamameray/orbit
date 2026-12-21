import React from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from './Icon';
import { Txt } from './ui';
import { useData } from '../state/DataProvider';
import type { Task } from '../state/types';
import { taskXp } from '../lib/gamification';
import { shortDate, today } from '../lib/dates';
import { CATEGORIES } from './TaskSheet';
import { useToggleTask } from '../state/actions';
import { REPEATS } from '../lib/habits';

export function TaskRow({ task, onEdit, showDate }: { task: Task; onEdit: (t: Task) => void; showDate?: boolean }) {
  const { theme: t } = useData();
  const toggleTask = useToggleTask();
  const color = task.category === 'study' ? t.colors.study : task.category === 'work' ? t.colors.work : task.category === 'errand' ? t.colors.money : t.colors.calendar;
  const overdue = !task.done && task.date && task.date < today();
  const meta = [
    showDate && task.date ? shortDate(task.date) : null,
    task.time,
    CATEGORIES.find((c) => c.id === task.category)?.label,
    task.repeat ? `↻ ${REPEATS.find((r) => r.id === task.repeat)?.label}` : null,
    overdue ? 'באיחור' : null,
  ].filter(Boolean).join(' · ');

  const toggle = () => toggleTask(task);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.surface, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12 }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.done }}
        accessibilityLabel={task.done ? `ביטול סימון: ${task.title}` : `סימון כבוצע: ${task.title}`}
        onPress={toggle}
        hitSlop={8}
        style={{
          width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center',
          backgroundColor: task.done ? t.accent : 'transparent', borderWidth: task.done ? 0 : 2, borderColor: t.muted,
        }}
      >
        {task.done ? <Icon name="check" size={18} color={t.onAccent} strokeWidth={3} /> : null}
      </Pressable>
      <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 4, backgroundColor: color }} />
      <Pressable accessibilityRole="button" accessibilityLabel={`עריכה: ${task.title}`} onPress={() => onEdit(task)} style={{ flex: 1, gap: 2, minHeight: 36, justifyContent: 'center' }}>
        <Txt weight="medium" size={15} muted={task.done} style={task.done ? { textDecorationLine: 'line-through' } : undefined}>
          {task.boss ? '★ ' : ''}{task.title}
        </Txt>
        {meta ? <Txt size={12} color={overdue ? t.danger : t.muted}>{meta}</Txt> : null}
      </Pressable>
      <Txt size={12} muted ltr>+{taskXp(task)} XP</Txt>
    </View>
  );
}
