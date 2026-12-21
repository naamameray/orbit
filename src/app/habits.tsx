import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, Empty, IconButton, ProgressBar, Row, Screen, SectionTitle, Txt } from '../components/ui';
import { HabitSheet } from '../components/HabitSheet';
import { useData } from '../state/DataProvider';
import type { Habit } from '../state/types';
import { habitRate, habitStreak, isDoneOn, isDueOn, toggleHabit } from '../lib/habits';
import { addDays, dayLetter, today } from '../lib/dates';
import { goBack } from '../lib/nav';

export default function HabitsScreen() {
  const { data, theme: t, upsert } = useData();
  const [editing, setEditing] = useState<Habit | null>(null);
  const [adding, setAdding] = useState(false);
  const day = today();
  const week = Array.from({ length: 7 }, (_, i) => addDays(day, i - 6));
  const habits = data.habits.filter((h) => !h.archived);
  const dueToday = habits.filter((h) => isDueOn(h, day));
  const doneToday = dueToday.filter((h) => isDoneOn(h, day)).length;

  return (
    <Screen bottomInset>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={8}>
          <IconButton icon="back" label="חזרה" onPress={goBack} />
          <Txt weight="bold" size={26}>הרגלים וספורט</Txt>
        </Row>
        <IconButton icon="plus" label="הרגל חדש" filled onPress={() => setAdding(true)} />
      </Row>

      {habits.length ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt weight="bold" size={15}>היום</Txt>
            <Txt size={14} muted>{doneToday} מתוך {dueToday.length}</Txt>
          </Row>
          <ProgressBar value={dueToday.length ? doneToday / dueToday.length : 0} color={t.colors.sport} />
          <Txt size={13} muted>
            {dueToday.length === 0 ? 'אין הרגלים מתוכננים להיום. יום מנוחה ✦' : doneToday === dueToday.length ? 'סגרת את כל ההרגלים של היום! 🎉' : 'לוחצים על העיגול של היום כדי לסמן.'}
          </Txt>
        </Card>
      ) : (
        <Card>
          <Txt weight="bold" size={17}>בונים הרגלים קטנים ✦</Txt>
          <Txt size={14} muted>אימונים, מים, קריאה, שינה – כל וי שווה XP ושומר על הרצף. בוחרים באילו ימים, ומסמנים כל יום בלחיצה.</Txt>
          <Button label="הרגל ראשון" icon="plus" onPress={() => setAdding(true)} />
        </Card>
      )}

      {habits.length ? <SectionTitle>השבוע האחרון</SectionTitle> : null}
      {habits.map((h) => {
        const run = habitStreak(h, day);
        const rate = Math.round(habitRate(h, day) * 100);
        return (
          <Card key={h.id}>
            <Pressable accessibilityRole="button" accessibilityLabel={`עריכה: ${h.title}`} onPress={() => setEditing(h)}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={8} style={{ flex: 1 }}>
                  <Txt size={22}>{h.emoji}</Txt>
                  <View style={{ flex: 1 }}>
                    <Txt weight="bold" size={16}>{h.title}</Txt>
                    <Txt size={12} muted>{h.days.length === 0 ? 'כל יום' : h.days.map((d) => ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'][d]).join(' ')} · {rate}% ב־30 יום</Txt>
                  </View>
                </Row>
                <Txt weight="bold" size={15} color={run ? t.colors.exams : t.muted}>🔥 {run}</Txt>
              </Row>
            </Pressable>
            <Row gap={4} style={{ justifyContent: 'space-between' }}>
              {week.map((d) => {
                const done = isDoneOn(h, d);
                const due = isDueOn(h, d);
                return (
                  <Pressable
                    key={d}
                    accessibilityRole="checkbox"
                    accessibilityLabel={`${h.title}, ${d}`}
                    accessibilityState={{ checked: done }}
                    onPress={() => upsert('habits', toggleHabit(h, d))}
                    style={{ flex: 1, alignItems: 'center', gap: 4 }}
                  >
                    <Txt size={12} muted={d !== day} weight={d === day ? 'bold' : 'regular'}>{dayLetter(d)}</Txt>
                    <View style={{
                      width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
                      backgroundColor: done ? t.colors.sport : due ? t.surfaceAlt : 'transparent',
                      borderWidth: d === day && !done ? 2 : 0, borderColor: t.colors.sport, opacity: due || done ? 1 : 0.4,
                    }}>
                      <Txt size={12} weight="bold" color={done ? '#FFFFFF' : t.muted}>{done ? '✓' : Number(d.slice(8))}</Txt>
                    </View>
                  </Pressable>
                );
              })}
            </Row>
          </Card>
        );
      })}
      {habits.length === 0 ? <Empty text="עוד אין הרגלים. מוסיפים עם +" /> : null}

      <HabitSheet visible={adding} onClose={() => setAdding(false)} />
      <HabitSheet visible={!!editing} onClose={() => setEditing(null)} habit={editing} />
    </Screen>
  );
}
