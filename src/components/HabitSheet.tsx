import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Chip, Field, Row, Sheet, Txt } from './ui';
import { useData } from '../state/DataProvider';
import { newId } from '../state/storage';
import type { Habit } from '../state/types';
import { HABIT_IDEAS } from '../lib/habits';

const EMOJIS = ['🏃', '💪', '🚶', '🧘', '💧', '🥗', '📖', '✍️', '😴', '💊', '🎸', '🧹', '🙏', '📵', '🌱', '⭐'];
const DAY_LABELS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];

export function HabitSheet({ visible, onClose, habit }: { visible: boolean; onClose: () => void; habit?: Habit | null }) {
  const { upsert, remove, theme: t, data } = useData();
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('⭐');
  const [days, setDays] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setTitle(habit?.title ?? '');
    setEmoji(habit?.emoji ?? '⭐');
    setDays(habit?.days ?? []);
    setError(null);
  }, [visible, habit]);

  const toggleDay = (d: number) => {
    const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort();
    setDays(next.length === 7 ? [] : next);
  };

  const save = () => {
    if (!title.trim()) return setError('איך קוראים להרגל?');
    upsert('habits', {
      id: habit?.id ?? newId(),
      title: title.trim(),
      emoji,
      color: habit?.color ?? 'sport',
      days,
      doneDates: habit?.doneDates ?? [],
      createdAt: habit?.createdAt ?? new Date().toISOString(),
      archived: habit?.archived,
    });
    onClose();
  };

  const taken = new Set(data.habits.map((h) => h.title));
  const ideas = HABIT_IDEAS.filter((i) => !taken.has(i.title));

  return (
    <Sheet visible={visible} onClose={onClose} title={habit ? 'עריכת הרגל' : 'הרגל חדש'}>
      {!habit && ideas.length ? (
        <>
          <Txt weight="medium" size={14}>רעיונות מהירים</Txt>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {ideas.map((i) => (
              <Chip
                key={i.title}
                label={`${i.emoji} ${i.title}`}
                selected={title === i.title}
                onPress={() => { setTitle(i.title); setEmoji(i.emoji); setDays(i.days); }}
              />
            ))}
          </Row>
        </>
      ) : null}
      <Field label="מה ההרגל?" value={title} onChangeText={setTitle} placeholder="למשל: ריצה, 8 כוסות מים" error={error} />
      <Txt weight="medium" size={14}>סמל</Txt>
      <Row gap={6} style={{ flexWrap: 'wrap' }}>
        {EMOJIS.map((e) => (
          <Pressable
            key={e}
            accessibilityRole="button"
            accessibilityLabel={`סמל ${e}`}
            accessibilityState={{ selected: emoji === e }}
            onPress={() => setEmoji(e)}
            style={{
              width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
              backgroundColor: emoji === e ? t.surfaceAlt : 'transparent', borderWidth: 1.5, borderColor: emoji === e ? t.accent : t.border,
            }}
          >
            <Txt size={22}>{e}</Txt>
          </Pressable>
        ))}
      </Row>
      <Txt weight="medium" size={14}>באילו ימים?</Txt>
      <Row gap={6} style={{ justifyContent: 'space-between' }}>
        {DAY_LABELS.map((label, d) => {
          const on = days.length === 0 || days.includes(d);
          return (
            <Pressable
              key={d}
              accessibilityRole="checkbox"
              accessibilityLabel={`יום ${label}`}
              accessibilityState={{ checked: on }}
              onPress={() => toggleDay(d)}
              style={{
                flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
                backgroundColor: on ? t.accent : 'transparent', borderWidth: 1.5, borderColor: on ? t.accent : t.border,
              }}
            >
              <Txt weight="bold" size={15} color={on ? t.onAccent : t.text}>{label}</Txt>
            </Pressable>
          );
        })}
      </Row>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="כל יום" selected={days.length === 0} onPress={() => setDays([])} />
        <Chip label="א׳–ה׳" selected={days.join() === '0,1,2,3,4'} onPress={() => setDays([0, 1, 2, 3, 4])} />
        <Chip label="3 בשבוע" selected={days.join() === '0,2,4'} onPress={() => setDays([0, 2, 4])} />
      </View>
      <Button label="שמירה" onPress={save} />
      {habit ? (
        <Button label="מחיקה" variant="danger" icon="trash" onPress={() => { remove('habits', habit.id); onClose(); }} />
      ) : null}
    </Sheet>
  );
}
