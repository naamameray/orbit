import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, Chip, Empty, IconButton, ProgressBar, Row, Screen, SectionTitle, Txt } from '../../components/ui';
import { useData } from '../../state/DataProvider';
import { isOn } from '../../state/modules';
import type { Course, StudyItem } from '../../state/types';
import { buildPlan, KIND_LABELS, KIND_PLURALS } from '../../lib/planner';
import { dayLetter, daysBetween, shortDate, today } from '../../lib/dates';
import { courseColor, minutesLabel, StudyRow } from '../../components/study/common';
import { CourseSheet, ImportSheet, StudyItemSheet, StudySettingsSheet } from '../../components/study/sheets';
import { ExamsView } from '../../components/study/ExamsView';
import { Connections } from '../../components/study/Connections';
import { MaterialsView } from '../../components/study/MaterialsView';

type Segment = 'plan' | 'courses' | 'exams' | 'materials';

export default function StudyScreen() {
  const { data } = useData();
  const m = data.settings.modules;
  const hasStudy = isOn(m, 'study');
  const hasExams = isOn(m, 'exams');
  const [segment, setSegment] = useState<Segment>(hasStudy ? 'plan' : 'exams');
  const hasLms = !!(data.lms?.moodle || data.lms?.levnet?.grades.length);
  const seg: Segment = !hasStudy
    ? 'exams'
    : (!hasExams && segment === 'exams') || (!hasLms && segment === 'materials')
      ? 'plan'
      : segment;

  if (!hasStudy) return <ExamsView />;

  return (
    <Screen>
      <Txt weight="bold" size={26}>לימודים</Txt>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        <Chip label="תוכנית" selected={seg === 'plan'} onPress={() => setSegment('plan')} />
        <Chip label="קורסים" selected={seg === 'courses'} onPress={() => setSegment('courses')} />
        {hasExams ? <Chip label="מבחנים" selected={seg === 'exams'} onPress={() => setSegment('exams')} /> : null}
        {hasLms ? <Chip label="מודל וציונים" selected={seg === 'materials'} onPress={() => setSegment('materials')} /> : null}
      </Row>
      {seg === 'plan' ? <PlanView onGoCourses={() => setSegment('courses')} /> : null}
      {seg === 'courses' ? <CoursesView /> : null}
      {seg === 'exams' ? <ExamsView embedded /> : null}
      {seg === 'materials' ? <MaterialsView /> : null}
    </Screen>
  );
}

function dayTitle(date: string, day: string): string {
  const d = daysBetween(day, date);
  if (d === 0) return 'היום';
  if (d === 1) return 'מחר';
  return `יום ${dayLetter(date)} · ${shortDate(date)}`;
}

function PlanView({ onGoCourses }: { onGoCourses: () => void }) {
  const { data, theme: t } = useData();
  const s = data.settings;
  const day = today();
  const [editing, setEditing] = useState<StudyItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [settings, setSettings] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const plan = useMemo(
    () =>
      buildPlan({
        items: data.studyItems,
        courses: data.courses,
        exams: data.exams,
        from: day,
        days: 14,
        minutesPerDay: s.studyMinutesPerDay,
        daysOff: s.studyDaysOff,
      }),
    [data.studyItems, data.courses, data.exams, day, s.studyMinutesPerDay, s.studyDaysOff],
  );
  const courseById = useMemo(() => new Map(data.courses.map((c) => [c.id, c])), [data.courses]);

  const sheets = (
    <>
      <StudyItemSheet visible={adding} onClose={() => setAdding(false)} />
      <StudyItemSheet visible={!!editing} onClose={() => setEditing(null)} item={editing} />
      <ImportSheet visible={importing} onClose={() => setImporting(false)} />
      <StudySettingsSheet visible={settings} onClose={() => setSettings(false)} />
    </>
  );

  if (data.courses.length === 0) {
    return (
      <>
        <Card>
          <Txt weight="bold" size={18}>בואי נבנה לך תוכנית ✦</Txt>
          <Txt size={14}>מתחברים למודל (או מוסיפים קורסים ידנית), והאפליקציה מחלקת לך את החומר לימים – לפי מועדי ההגשה והמבחנים, ולפי כמה זמן יש לך ביום.</Txt>
          <Button label="הוספת קורס ידנית" icon="plus" variant="soft" onPress={onGoCourses} />
          <Button label="ייבוא מקובץ לוח שנה" icon="calendar" variant="ghost" onPress={() => setImporting(true)} />
        </Card>
        <Connections />
        {sheets}
      </>
    );
  }

  const todayPlan = plan.days[0];
  const doneToday = todayPlan.entries.filter((e) => e.item.done).reduce((a, e) => a + e.item.minutes, 0);
  const visibleDays = plan.days.slice(1).filter((d) => d.entries.length || d.exams.length);
  const shown = showAll ? visibleDays : visibleDays.slice(0, 5);
  const tightCount = plan.days.reduce((a, d) => a + d.entries.filter((e) => e.tight && !e.item.done).length, 0);

  return (
    <>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt weight="bold" size={16}>היום</Txt>
          <Pressable accessibilityRole="button" accessibilityLabel="הגדרות תוכנית" onPress={() => setSettings(true)} hitSlop={8}>
            <Txt size={13} color={t.accent} weight="medium">{minutesLabel(s.studyMinutesPerDay)} ביום · שינוי</Txt>
          </Pressable>
        </Row>
        {todayPlan.offDay && todayPlan.entries.length === 0 ? (
          <Txt muted>יום מנוחה מלימודים ✦</Txt>
        ) : todayPlan.entries.length === 0 ? (
          <Txt muted>אין מה ללמוד היום – הכול בשליטה ✦</Txt>
        ) : (
          <>
            <ProgressBar value={todayPlan.minutes ? doneToday / todayPlan.minutes : 0} color={t.colors.study} />
            <Txt size={13} muted>{minutesLabel(doneToday)} מתוך {minutesLabel(todayPlan.minutes)}</Txt>
          </>
        )}
      </Card>

      {todayPlan.exams.map((e) => (
        <Card key={e.id} tint={t.colors.exams}>
          <Txt weight="bold" color="#FFFFFF">מבחן היום: {courseById.get(e.courseId ?? '')?.name ?? e.course}. בהצלחה!</Txt>
        </Card>
      ))}

      {todayPlan.entries.map((e) => (
        <StudyRow key={e.item.id} item={e.item} course={e.course} tight={e.tight} onEdit={setEditing} />
      ))}

      {plan.overdue.length ? (
        <>
          <SectionTitle>באיחור</SectionTitle>
          {plan.overdue.map((e) => <StudyRow key={e.item.id} item={e.item} course={e.course} onEdit={setEditing} />)}
        </>
      ) : null}

      {tightCount ? (
        <Card>
          <Txt weight="bold" color={t.danger}>{tightCount} פריטים לא נכנסים בזמן</Txt>
          <Txt size={13}>כדי להספיק לפני ההגשה או המבחן, אפשר להוסיף זמן ביום או לבטל יום מנוחה.</Txt>
          <Button small label="שינוי זמן ביום" variant="soft" onPress={() => setSettings(true)} />
        </Card>
      ) : null}

      <SectionTitle
        action={
          <Row gap={8}>
            <Button small label="ייבוא" icon="calendar" variant="soft" onPress={() => setImporting(true)} />
            <Button small label="חומר" icon="plus" variant="soft" onPress={() => setAdding(true)} />
          </Row>
        }
      >
        הימים הבאים
      </SectionTitle>

      {shown.length === 0 ? <Empty text="אין עוד חומר מתוכנן. הוסיפי הרצאות ומטלות, או ייבאי ממודל." /> : null}

      {shown.map((d) => (
        <View key={d.date} style={{ gap: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt weight="bold" size={14}>{dayTitle(d.date, day)}</Txt>
            <Txt size={12} muted>{d.minutes ? minutesLabel(d.minutes) : ''}</Txt>
          </Row>
          {d.exams.map((e) => (
            <Txt key={e.id} size={13} weight="bold" color={t.colors.exams}>מבחן: {courseById.get(e.courseId ?? '')?.name ?? e.course}</Txt>
          ))}
          {d.entries.map((e) => (
            <StudyRow key={e.item.id} item={e.item} course={e.course} tight={e.tight} onEdit={setEditing} />
          ))}
        </View>
      ))}
      {visibleDays.length > 5 ? (
        <Button small variant="ghost" label={showAll ? 'פחות' : `עוד ${visibleDays.length - 5} ימים`} onPress={() => setShowAll(!showAll)} />
      ) : null}
      {plan.later.length ? <Txt size={13} muted>ועוד {plan.later.length} פריטים אחרי השבועיים הקרובים.</Txt> : null}

      {sheets}
    </>
  );
}

function CoursesView() {
  const { data, theme: t } = useData();
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [addingCourse, setAddingCourse] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [addTo, setAddTo] = useState<string | null>(null);
  const [editing, setEditing] = useState<StudyItem | null>(null);
  const [importing, setImporting] = useState(false);
  const day = today();

  return (
    <>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt weight="bold" size={18}>הקורסים שלי</Txt>
        <Row gap={8}>
          <Button small label="ייבוא" icon="calendar" variant="soft" onPress={() => setImporting(true)} />
          <IconButton icon="plus" label="קורס חדש" filled onPress={() => setAddingCourse(true)} />
        </Row>
      </Row>
      {data.courses.length === 0 ? <Empty text="עוד אין קורסים. הוסיפי עם + או ייבאי את המטלות ממודל." /> : null}

      {data.courses.map((c) => {
        const items = data.studyItems.filter((i) => i.courseId === c.id);
        const done = items.filter((i) => i.done).length;
        const exam = data.exams
          .filter((e) => e.courseId === c.id && e.date >= day)
          .sort((a, b) => a.date.localeCompare(b.date))[0];
        const color = courseColor(t, c);
        const expanded = open === c.id;
        const sorted = [...items].sort(
          (a, b) => Number(a.done) - Number(b.done) || (a.dueDate ?? '~').localeCompare(b.dueDate ?? '~') || a.title.localeCompare(b.title, 'he', { numeric: true }),
        );
        const byKind = Object.entries(
          items.reduce<Record<string, number>>((acc, i) => ({ ...acc, [i.kind]: (acc[i.kind] ?? 0) + 1 }), {}),
        );
        return (
          <Card key={c.id}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              accessibilityLabel={c.name}
              onPress={() => setOpen(expanded ? null : c.id)}
              style={{ gap: 8 }}
            >
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={8} style={{ flex: 1 }}>
                  <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color }} />
                  <Txt weight="bold" size={17} style={{ flex: 1 }}>{c.name}</Txt>
                </Row>
                <Txt size={13} muted>{done}/{items.length}</Txt>
              </Row>
              <ProgressBar value={items.length ? done / items.length : 0} color={color} height={8} />
              <Txt size={12} muted>
                {[
                  byKind.map(([k, n]) => (n === 1 ? KIND_LABELS[k as keyof typeof KIND_LABELS] : `${n} ${KIND_PLURALS[k as keyof typeof KIND_PLURALS]}`)).join(' · ') || 'אין עדיין חומר',
                  exam ? `מבחן בעוד ${daysBetween(day, exam.date)} ימים` : null,
                ].filter(Boolean).join(' · ')}
              </Txt>
            </Pressable>
            {expanded ? (
              <View style={{ gap: 8 }}>
                {sorted.map((i) => <StudyRow key={i.id} item={i} course={c} hideCourse onEdit={setEditing} />)}
                <Row gap={8}>
                  <Button small label="הוספת חומר" icon="plus" onPress={() => setAddTo(c.id)} style={{ flex: 1 }} />
                  <Button small label="עריכת קורס" variant="ghost" onPress={() => setEditingCourse(c)} />
                </Row>
              </View>
            ) : null}
          </Card>
        );
      })}

      <Connections />

      <CourseSheet visible={addingCourse} onClose={() => setAddingCourse(false)} />
      <CourseSheet visible={!!editingCourse} onClose={() => setEditingCourse(null)} course={editingCourse} />
      <StudyItemSheet visible={!!addTo} onClose={() => setAddTo(null)} courseId={addTo ?? undefined} />
      <StudyItemSheet visible={!!editing} onClose={() => setEditing(null)} item={editing} />
      <ImportSheet visible={importing} onClose={() => setImporting(false)} />
    </>
  );
}
