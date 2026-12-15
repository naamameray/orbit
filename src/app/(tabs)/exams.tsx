import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, Chip, Empty, Field, IconButton, ProgressBar, Row, Screen, SectionTitle, Sheet, Txt } from '../../components/ui';
import { useData } from '../../state/DataProvider';
import { newId } from '../../state/storage';
import type { Exam } from '../../state/types';
import { daysBetween, parseUserDate, parseUserTime, shortDate, today } from '../../lib/dates';

const LEVELS = [0, 25, 50, 75, 100];

function readinessHint(daysLeft: number, readiness: number): string {
  if (readiness >= 90) return 'את מוכנה. חזרה קלה ושינה טובה ✦';
  if (daysLeft <= 0) return 'בהצלחה היום!';
  const perDay = Math.ceil((100 - readiness) / Math.max(daysLeft, 1));
  if (perDay >= 25) return 'צפוף – כדאי להתחיל היום עם החומר הכי כבד';
  return `בערך ${perDay}% מוכנות ביום ותגיעי מוכנה`;
}

export default function ExamsScreen() {
  const { data, theme: t, upsert } = useData();
  const [editing, setEditing] = useState<Exam | null>(null);
  const [adding, setAdding] = useState(false);
  const day = today();
  const upcoming = [...data.exams].filter((e) => e.date >= day).sort((a, b) => a.date.localeCompare(b.date));
  const past = [...data.exams].filter((e) => e.date < day).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt weight="bold" size={26}>מבחנים</Txt>
        <IconButton icon="plus" label="מבחן חדש" filled onPress={() => setAdding(true)} />
      </Row>

      {upcoming.length === 0 ? <Empty text="אין מבחנים קרובים. הוסיפי את לוח המבחנים שלך עם +" /> : null}

      {upcoming.map((e) => {
        const left = daysBetween(day, e.date);
        return (
          <Card key={e.id}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`עריכה: ${e.course}`} onPress={() => setEditing(e)} style={{ flex: 1, gap: 2 }}>
                <Txt weight="bold" size={18}>{e.course}</Txt>
                <Txt size={13} muted>{[shortDate(e.date), e.time, e.term].filter(Boolean).join(' · ')}</Txt>
              </Pressable>
              <View style={{ alignItems: 'center' }}>
                <Txt weight="black" size={30} color={left <= 7 ? t.colors.exams : t.accent}>{left === 0 ? '!' : left}</Txt>
                <Txt size={12} muted>{left === 0 ? 'היום' : left === 1 ? 'יום' : 'ימים'}</Txt>
              </View>
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt size={13} weight="medium">מוכנות {e.readiness}%</Txt>
              <Txt size={12} muted>{readinessHint(left, e.readiness)}</Txt>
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
                <Txt weight="medium">{e.course} · {shortDate(e.date)}</Txt>
              </Card>
            </Pressable>
          ))}
        </>
      ) : null}

      <ExamSheet visible={adding} onClose={() => setAdding(false)} />
      <ExamSheet visible={!!editing} onClose={() => setEditing(null)} exam={editing} />
    </Screen>
  );
}

function ExamSheet({ visible, onClose, exam }: { visible: boolean; onClose: () => void; exam?: Exam | null }) {
  const { upsert, remove, theme: t } = useData();
  const [course, setCourse] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [term, setTerm] = useState("מועד א'");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setCourse(exam?.course ?? '');
    setDate(exam ? shortDate(exam.date) : '');
    setTime(exam?.time ?? '');
    setTerm(exam?.term ?? "מועד א'");
    setError(null);
  }, [visible, exam]);

  const save = () => {
    if (!course.trim()) return setError('איזה קורס?');
    const d = exam && date === shortDate(exam.date) ? exam.date : parseUserDate(date);
    if (!d) return setError('תאריך לא תקין – למשל 2.2.27');
    const tm = time.trim() ? parseUserTime(time) : undefined;
    if (time.trim() && !tm) return setError('שעה לא תקינה');
    upsert('exams', { id: exam?.id ?? newId(), course: course.trim(), date: d, time: tm ?? undefined, term, readiness: exam?.readiness ?? 0 });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={exam ? 'עריכת מבחן' : 'מבחן חדש'}>
      <Field label="קורס" value={course} onChangeText={setCourse} placeholder="סטטיסטיקה א'" autoFocus={!exam} />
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
