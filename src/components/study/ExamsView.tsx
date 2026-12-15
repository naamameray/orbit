import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, Chip, Empty, Field, IconButton, ProgressBar, Row, Screen, SectionTitle, Sheet, Txt } from '../ui';
import { useData, useWords } from '../../state/DataProvider';
import type { Words } from '../../lib/words';
import { newId } from '../../state/storage';
import type { Exam } from '../../state/types';
import { addDays, daysBetween, parseUserDate, parseUserTime, shortDate, today } from '../../lib/dates';
import { courseColor } from './common';

const LEVELS = [0, 25, 50, 75, 100];

function readinessHint(daysLeft: number, readiness: number, w: Words): string {
  if (readiness >= 90) return w('את מוכנה', 'אתה מוכן', 'מוכנות מלאה') + '. חזרה קלה ושינה טובה ✦';
  if (daysLeft <= 0) return 'בהצלחה היום!';
  const perDay = Math.ceil((100 - readiness) / Math.max(daysLeft, 1));
  if (perDay >= 25) return 'צפוף – כדאי להתחיל היום עם החומר הכי כבד';
  return `בערך ${perDay}% מוכנות ביום, ו${w('תגיעי מוכנה', 'תגיע מוכן', 'מגיעים מוכנים')}`;
}

/** Exams, shown inside the study tab. Works without courses too, for people who only track exams. */
export function ExamsView({ embedded }: { embedded?: boolean }) {
  const { data, theme: t, upsert } = useData();
  const w = useWords();
  const [editing, setEditing] = useState<Exam | null>(null);
  const [adding, setAdding] = useState(false);
  const day = today();
  const upcoming = [...data.exams].filter((e) => e.date >= day).sort((a, b) => a.date.localeCompare(b.date));
  const recentFrom = addDays(day, -45);
  const allPast = [...data.exams].filter((e) => e.date < day).sort((a, b) => b.date.localeCompare(a.date));
  const [showOld, setShowOld] = useState(false);
  // Only this semester's past exams by default; older ones stay folded away.
  const past = showOld ? allPast : allPast.filter((e) => e.date >= recentFrom);
  const olderCount = allPast.length - allPast.filter((e) => e.date >= recentFrom).length;
  const nameOf = (e: Exam) => data.courses.find((c) => c.id === e.courseId)?.name ?? e.course;

  const body = (
    <>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt weight="bold" size={embedded ? 18 : 26}>מבחנים</Txt>
        <IconButton icon="plus" label="מבחן חדש" filled onPress={() => setAdding(true)} />
      </Row>

      {upcoming.length === 0 ? <Empty text="אין מבחנים קרובים. מוסיפים את לוח המבחנים עם +" /> : null}

      {upcoming.map((e) => {
        const left = daysBetween(day, e.date);
        return (
          <Card key={e.id}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`עריכה: ${nameOf(e)}`} onPress={() => setEditing(e)} style={{ flex: 1, gap: 2 }}>
                <Txt weight="bold" size={18}>{nameOf(e)}</Txt>
                <Txt size={13} muted>{[shortDate(e.date), e.time, e.term].filter(Boolean).join(' · ')}</Txt>
              </Pressable>
              <View style={{ alignItems: 'center' }}>
                <Txt weight="black" size={30} color={left <= 7 ? t.colors.exams : t.accent}>{left === 0 ? '!' : left}</Txt>
                <Txt size={12} muted>{left === 0 ? 'היום' : left === 1 ? 'יום' : 'ימים'}</Txt>
              </View>
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt size={13} weight="medium">מוכנות {e.readiness}%</Txt>
              <Txt size={12} muted>{readinessHint(left, e.readiness, w)}</Txt>
            </Row>
            <ProgressBar value={e.readiness / 100} color={left <= 7 ? t.colors.exams : t.accent} />
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              {LEVELS.map((lv) => (
                <Chip key={lv} label={`${lv}%`} selected={e.readiness === lv} onPress={() => upsert('exams', { ...e, readiness: lv })} />
              ))}
            </Row>
          </Card>
        );
      })}

      {past.length > 0 ? (
        <>
          <SectionTitle>עברו</SectionTitle>
          {past.map((e) => (
            <Pressable key={e.id} accessibilityRole="button" onPress={() => setEditing(e)}>
              <Card style={{ opacity: 0.7 }}>
                <Txt weight="medium">{nameOf(e)} · {shortDate(e.date)}</Txt>
              </Card>
            </Pressable>
          ))}
        </>
      ) : null}
      {olderCount > 0 ? (
        <Button small variant="ghost" label={showOld ? 'הסתרת מבחנים ישנים' : `מבחנים מסמסטרים קודמים (${olderCount})`} onPress={() => setShowOld(!showOld)} />
      ) : null}

      <ExamSheet visible={adding} onClose={() => setAdding(false)} />
      <ExamSheet visible={!!editing} onClose={() => setEditing(null)} exam={editing} />
    </>
  );
  return embedded ? body : <Screen>{body}</Screen>;
}

function ExamSheet({ visible, onClose, exam }: { visible: boolean; onClose: () => void; exam?: Exam | null }) {
  const { data, upsert, remove, theme: t } = useData();
  const [course, setCourse] = useState('');
  const [courseId, setCourseId] = useState<string | undefined>();
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [term, setTerm] = useState("מועד א'");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    const linked = data.courses.find((c) => c.id === exam?.courseId);
    setCourseId(linked?.id);
    setCourse(linked?.name ?? exam?.course ?? '');
    setDate(exam ? shortDate(exam.date) : '');
    setTime(exam?.time ?? '');
    setTerm(exam?.term ?? "מועד א'");
    setError(null);
  }, [visible, exam]);

  const save = () => {
    if (!course.trim()) return setError('איזה קורס?');
    const linked = data.courses.find((c) => c.id === courseId && c.name === course.trim())
      ?? data.courses.find((c) => c.name.trim() === course.trim());
    const d = exam && date === shortDate(exam.date) ? exam.date : parseUserDate(date);
    if (!d) return setError('תאריך לא תקין – למשל 2.2.27');
    const tm = time.trim() ? parseUserTime(time) : undefined;
    if (time.trim() && !tm) return setError('שעה לא תקינה');
    upsert('exams', { id: exam?.id ?? newId(), courseId: linked?.id, course: course.trim(), date: d, time: tm ?? undefined, term, readiness: exam?.readiness ?? 0 });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={exam ? 'עריכת מבחן' : 'מבחן חדש'}>
      {data.courses.length ? (
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {data.courses.filter((c) => !c.archived || c.id === courseId).map((c) => (
            <Chip key={c.id} label={c.name} color={courseColor(t, c)} selected={courseId === c.id} onPress={() => { setCourseId(c.id); setCourse(c.name); }} />
          ))}
        </Row>
      ) : null}
      <Field label="קורס" value={course} onChangeText={(v) => { setCourse(v); setCourseId(undefined); }} placeholder="סטטיסטיקה א'" autoFocus={!exam && !data.courses.length} />
      {data.courses.length ? <Txt size={12} muted>מבחן שמקושר לקורס נכנס לתוכנית: כל החומר של הקורס יתוכנן לפני המבחן.</Txt> : null}
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <Field flex label="תאריך" value={date} onChangeText={setDate} placeholder="2.2.27" />
        <Field flex label="שעה" value={time} onChangeText={setTime} placeholder="09:00" />
      </Row>
      <Row gap={8}>
        {["מועד א'", "מועד ב'", "מועד ג'"].map((x) => <Chip key={x} label={x} selected={term === x} onPress={() => setTerm(x)} />)}
      </Row>
      {error ? <Txt size={14} color={t.danger}>{error}</Txt> : null}
      <Button label="שמירה" onPress={save} />
      {exam ? <Button label="מחיקה" variant="danger" icon="trash" onPress={() => { remove('exams', exam.id); onClose(); }} /> : null}
    </Sheet>
  );
}
