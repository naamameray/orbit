import React, { useEffect, useState } from 'react';
import { Button, Chip, Field, Row, Sheet, Txt } from './ui';
import { useData } from '../state/DataProvider';
import { newId } from '../state/storage';
import type { Project } from '../state/types';
import { parseUserDate, shortDate } from '../lib/dates';

const COLORS = ['projects', 'study', 'sport', 'exams', 'money', 'work'] as const;

export function ProjectSheet({ visible, onClose, project }: { visible: boolean; onClose: () => void; project?: Project | null }) {
  const { upsert, remove, theme: t } = useData();
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [color, setColor] = useState<string>('projects');
  const [steps, setSteps] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setTitle(project?.title ?? '');
    setDue(project?.due ? shortDate(project.due) : '');
    setColor(project?.color ?? 'projects');
    setSteps('');
    setError(null);
  }, [visible, project]);

  const save = () => {
    if (!title.trim()) return setError('איך קוראים לפרויקט?');
    const d = !due.trim() ? undefined : project?.due && due === shortDate(project.due) ? project.due : parseUserDate(due);
    if (due.trim() && !d) return setError('תאריך לא תקין – למשל 30.6');
    const newSteps = steps.split('\n').map((s) => s.trim()).filter(Boolean).map((s) => ({ id: newId(), title: s, done: false }));
    upsert('projects', {
      id: project?.id ?? newId(),
      title: title.trim(),
      color,
      due: d ?? undefined,
      steps: [...(project?.steps ?? []), ...newSteps],
      createdAt: project?.createdAt ?? new Date().toISOString(),
    });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={project ? 'עריכת פרויקט' : 'פרויקט חדש'}>
      <Field label="מה היעד?" value={title} onChangeText={setTitle} placeholder="למשל: לעבור דירה, פרויקט גמר" error={error} />
      <Field label="עד מתי? (לא חובה)" value={due} onChangeText={setDue} placeholder="30.6" />
      <Txt weight="medium" size={14}>צבע</Txt>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {COLORS.map((c) => (
          <Chip key={c} label="  " color={t.colors[c]} selected={color === c} onPress={() => setColor(c)} />
        ))}
      </Row>
      {!project ? (
        <Field label="שלבים – כל שורה שלב (לא חובה)" value={steps} onChangeText={setSteps} placeholder={'לחפש דירה\nלחתום חוזה\nלהזמין מובילים'} multiline />
      ) : null}
      <Button label="שמירה" onPress={save} />
      {project ? (
        <Button label="מחיקת הפרויקט" variant="danger" icon="trash" onPress={() => { remove('projects', project.id); onClose(); }} />
      ) : null}
    </Sheet>
  );
}
