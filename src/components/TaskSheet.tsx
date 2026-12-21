import React, { useEffect, useState } from 'react';
import { Button, Chip, Field, Row, Sheet, Toggle, Txt } from './ui';
import { useData } from '../state/DataProvider';
import { newId } from '../state/storage';
import type { Repeat, Task, TaskCategory } from '../state/types';
import { REPEATS } from '../lib/habits';
import { addDays, parseUserDate, parseUserTime, shortDate, today } from '../lib/dates';

export const CATEGORIES: { id: TaskCategory; label: string }[] = [
  { id: 'general', label: 'כללי' },
  { id: 'errand', label: 'סגירת דברים' },
  { id: 'study', label: 'לימודים' },
  { id: 'work', label: 'עבודה' },
];

export function TaskSheet({ visible, onClose, task, defaultDate }: {
  visible: boolean; onClose: () => void; task?: Task | null; defaultDate?: string;
}) {
  const { upsert, remove, data, theme } = useData();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [category, setCategory] = useState<TaskCategory>('general');
  const [boss, setBoss] = useState(false);
  const [repeat, setRepeat] = useState<Repeat | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setTitle(task?.title ?? '');
    setDate(task ? (task.date ? shortDate(task.date) : '') : defaultDate ? shortDate(defaultDate) : '');
    setTime(task?.time ?? '');
    setCategory(task?.category ?? 'general');
    setBoss(task?.boss ?? false);
    setRepeat(task?.repeat);
    setError(null);
  }, [visible, task, defaultDate]);

  const save = () => {
    if (!title.trim()) return setError('מה המשימה?');
    // An unchanged date keeps its year, even if it already passed.
    const d = !date.trim() ? undefined : task?.date && date === shortDate(task.date) ? task.date : parseUserDate(date);
    if (date.trim() && !d) return setError('תאריך לא תקין – למשל 20.12');
    const tm = time.trim() ? parseUserTime(time) : undefined;
    if (time.trim() && !tm) return setError('שעה לא תקינה – למשל 14:30');
    if (repeat && !d) return setError('למשימה שחוזרת צריך תאריך התחלה');
    const item: Task = {
      id: task?.id ?? newId(),
      title: title.trim(),
      date: d ?? undefined,
      time: tm ?? undefined,
      category,
      boss,
      repeat,
      done: task?.done ?? false,
      doneAt: task?.doneAt,
      createdAt: task?.createdAt ?? new Date().toISOString(),
    };
    // Only one boss per day.
    if (boss && item.date) {
      data.tasks
        .filter((x) => x.boss && x.date === item.date && x.id !== item.id)
        .forEach((x) => upsert('tasks', { ...x, boss: false }));
    }
    upsert('tasks', item);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={task ? 'עריכת משימה' : 'משימה חדשה'}>
      <Field label="מה צריך לעשות?" value={title} onChangeText={setTitle} autoFocus={!task} placeholder="למשל: להגיש מטלה 3" />
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        <Chip label="היום" selected={date === shortDate(today())} onPress={() => setDate(shortDate(today()))} />
        <Chip label="מחר" selected={date === shortDate(addDays(today(), 1))} onPress={() => setDate(shortDate(addDays(today(), 1)))} />
        <Chip label="בלי תאריך" selected={date === ''} onPress={() => setDate('')} />
      </Row>
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <Field flex label="תאריך" value={date} onChangeText={setDate} placeholder="20.12" />
        <Field flex label="שעה (לא חובה)" value={time} onChangeText={setTime} placeholder="14:30" />
      </Row>
      <Txt weight="medium" size={14}>סוג</Txt>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {CATEGORIES.map((c) => (
          <Chip key={c.id} label={c.label} selected={category === c.id} onPress={() => setCategory(c.id)} />
        ))}
      </Row>
      <Txt weight="medium" size={14}>חוזרת</Txt>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        <Chip label="לא חוזרת" selected={!repeat} onPress={() => setRepeat(undefined)} />
        {REPEATS.map((r) => (
          <Chip key={r.id} label={r.label} selected={repeat === r.id} onPress={() => { setRepeat(r.id); if (!date) setDate(shortDate(today())); }} />
        ))}
      </Row>
      <Toggle label="הבוס של היום" description="המשימה הכי קשה ביום – שווה XP כפול" value={boss} onChange={setBoss} />
      {error ? <Txt size={14} color={theme.danger}>{error}</Txt> : null}
      <Button label="שמירה" onPress={save} />
      {task ? (
        <Button label="מחיקה" variant="danger" icon="trash" onPress={() => { remove('tasks', task.id); onClose(); }} />
      ) : null}
    </Sheet>
  );
}
