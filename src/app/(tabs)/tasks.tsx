import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Chip, Empty, IconButton, Row, Screen, SectionTitle, Txt } from '../../components/ui';
import { TaskRow } from '../../components/TaskRow';
import { TaskSheet } from '../../components/TaskSheet';
import { FileImportSheet } from '../../components/FileImportSheet';
import { useData } from '../../state/DataProvider';
import type { Task } from '../../state/types';
import { addDays, dayLetter, today, weekStart } from '../../lib/dates';

type Filter = 'day' | 'open' | 'someday' | 'done';

export default function TasksScreen() {
  const { data, theme: t } = useData();
  const [selected, setSelected] = useState(today());
  const [filter, setFilter] = useState<Filter>('day');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [importing, setImporting] = useState(false);

  const start = addDays(weekStart(today()), weekOffset * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const countOn = (d: string) => data.tasks.filter((x) => x.date === d && !x.done).length;

  const list = useMemo(() => {
    const byTime = (a: Task, b: Task) =>
      Number(a.done) - Number(b.done) || (a.date ?? '9999').localeCompare(b.date ?? '9999') || (a.time ?? '99').localeCompare(b.time ?? '99');
    switch (filter) {
      case 'day':
        return data.tasks.filter((x) => x.date === selected).sort(byTime);
      case 'open':
        return data.tasks.filter((x) => !x.done).sort(byTime);
      case 'someday':
        return data.tasks.filter((x) => !x.date && !x.done).sort(byTime);
      case 'done':
        return data.tasks.filter((x) => x.done).sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? ''));
    }
  }, [data.tasks, filter, selected]);

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt weight="bold" size={26}>משימות</Txt>
        <Row gap={8}>
          <Button small label="מקובץ" icon="calendar" variant="soft" onPress={() => setImporting(true)} />
          <IconButton icon="plus" label="משימה חדשה" filled onPress={() => setAdding(true)} />
        </Row>
      </Row>

      <View style={{ backgroundColor: t.surface, borderRadius: 20, padding: 12, gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <IconButton icon="chevronRight" label="שבוע קודם" onPress={() => setWeekOffset(weekOffset - 1)} />
          <Pressable accessibilityRole="button" onPress={() => { setWeekOffset(0); setSelected(today()); setFilter('day'); }}>
            <Txt weight="bold" size={14} color={t.accent}>{weekOffset === 0 ? 'השבוע' : 'חזרה להיום'}</Txt>
          </Pressable>
          <IconButton icon="chevronLeft" label="שבוע הבא" onPress={() => setWeekOffset(weekOffset + 1)} />
        </Row>
        <Row gap={4} style={{ justifyContent: 'space-between' }}>
          {days.map((d) => {
            const on = filter === 'day' && d === selected;
            const n = countOn(d);
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityLabel={`${d}, ${n} משימות`}
                accessibilityState={{ selected: on }}
                onPress={() => { setSelected(d); setFilter('day'); }}
                style={{
                  flex: 1, minHeight: 60, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 2,
                  backgroundColor: on ? t.accent : d === today() ? t.surfaceAlt : 'transparent',
                }}
              >
                <Txt size={12} color={on ? t.onAccent : t.muted}>{dayLetter(d)}</Txt>
                <Txt weight="bold" size={16} color={on ? t.onAccent : t.text}>{Number(d.slice(8))}</Txt>
                <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: n ? (on ? t.onAccent : t.accent) : 'transparent' }} />
              </Pressable>
            );
          })}
        </Row>
      </View>

      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        <Chip label="לפי יום" selected={filter === 'day'} onPress={() => setFilter('day')} />
        <Chip label="כל הפתוחות" selected={filter === 'open'} onPress={() => setFilter('open')} />
        <Chip label="בלי תאריך" selected={filter === 'someday'} onPress={() => setFilter('someday')} />
        <Chip label="בוצעו" selected={filter === 'done'} onPress={() => setFilter('done')} />
      </Row>

      <SectionTitle>{list.length} משימות</SectionTitle>
      {list.length === 0 ? (
        <Empty text={filter === 'done' ? 'עוד לא סגרת משימות. הראשונה בדרך!' : 'אין כאן משימות. מוסיפים עם +'} />
      ) : (
        list.map((task) => <TaskRow key={task.id} task={task} onEdit={setEditing} showDate={filter !== 'day'} />)
      )}

      <TaskSheet visible={adding} onClose={() => setAdding(false)} defaultDate={filter === 'day' ? selected : undefined} />
      <TaskSheet visible={!!editing} onClose={() => setEditing(null)} task={editing} />
      <FileImportSheet visible={importing} onClose={() => setImporting(false)} />
    </Screen>
  );
}
