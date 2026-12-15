import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, Chip, Empty, IconButton, ProgressBar, Row, Screen, SectionTitle, Txt } from '../../components/ui';
import { useData } from '../../state/DataProvider';
import { isOn } from '../../state/modules';
import type { Course, StudyItem } from '../../state/types';
import { buildPlan, KIND_LABELS, KIND_PLURALS } from '../../lib/planner';
import { dayLetter, daysBetween, shortDate, today } from '../../lib/dates';
import { courseColor, minutesLabel, StudyRow } from '../../components/study/common';
import { isCurrentTerm, termLabel, termRank } from '../../lib/semester';
import { AssignTermSheet, CourseSheet, ImportSheet, StudyItemSheet, StudySettingsSheet } from '../../components/study/sheets';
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

      {shown.length === 0 ? <Empty text="אין עוד חומר מתוכנן. אפשר להוסיף הרצאות ומטלות, או להתחבר למודל." /> : null}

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
  const { data, theme: t, replaceAll } = useData();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [showHidden, setShowHidden] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [addingCourse, setAddingCourse] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [addTo, setAddTo] = useState<string | null>(null);
  const [editing, setEditing] = useState<StudyItem | null>(null);
  const [importing, setImporting] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const day = today();
  const now = new Date();
  const visible = data.courses.filter((c) => !c.archived);
  const hidden = data.courses.filter((c) => c.archived);
  const groups = Object.values(
    visible.reduce<Record<string, { key: string; label: string; rank: number; current: boolean; courses: Course[] }>>((acc, c) => {
      const key = c.term ? `${c.term.year}-${c.term.part}` : 'none';
      acc[key] ??= { key, label: termLabel(c.term), rank: termRank(c.term), current: isCurrentTerm(c.term, now), courses: [] };
      acc[key].courses.push(c);
      return acc;
    }, {}),
  ).sort((a, b) => Number(b.current) - Number(a.current) || b.rank - a.rank);
  // With a single group there is nothing to fold away.
  if (groups.length === 1) groups[0].current = groups[0].current || !groups[0].courses[0]?.term;

  const upsertCourse = (c: Course) => replaceAll({ ...data, courses: data.courses.map((x) => (x.id === c.id ? c : x)) });
  const hideAll = (list: Course[]) => {
    const ids = new Set(list.map((c) => c.id));
    replaceAll({ ...data, courses: data.courses.map((c) => (ids.has(c.id) ? { ...c, archived: true } : c)) });
  };

  return (
    <>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt weight="bold" size={18}>הקורסים שלי</Txt>
        <Row gap={8}>
          <Button small label="ייבוא" icon="calendar" variant="soft" onPress={() => setImporting(true)} />
          <IconButton icon="plus" label="קורס חדש" filled onPress={() => setAddingCourse(true)} />
        </Row>
      </Row>
      {data.courses.length === 0 ? <Empty text="עוד אין קורסים. מוסיפים עם +, או מתחברים למודל." /> : null}

      {groups.map((g) => {
        const isOpen = openGroups[g.key] ?? g.current;
        return (
          <View key={g.key} style={{ gap: 10 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                onPress={() => setOpenGroups({ ...openGroups, [g.key]: !isOpen })}
                style={{ flex: 1, minHeight: 40, justifyContent: 'center' }}
              >
                <Txt weight="bold" size={15} color={g.current ? t.accent : t.muted}>
                  {isOpen ? '▾' : '◂'} {g.label}{g.current ? ' · עכשיו' : ''} ({g.courses.length})
                </Txt>
              </Pressable>
              {g.key === 'none' ? <Button small variant="soft" label="שיוך לסמסטר" onPress={() => setAssigning(true)} /> : null}
              {!g.current ? <Button small variant="ghost" label="הסתרת כולם" onPress={() => hideAll(g.courses)} /> : null}
            </Row>
            {isOpen ? g.courses.map(renderCourse) : null}
          </View>
        );
      })}

      {hidden.length ? (
        <View style={{ gap: 8 }}>
          <Pressable accessibilityRole="button" onPress={() => setShowHidden(!showHidden)} style={{ minHeight: 40, justifyContent: 'center' }}>
            <Txt weight="bold" size={14} muted>{showHidden ? '▾' : '◂'} קורסים מוסתרים ({hidden.length})</Txt>
          </Pressable>
          {showHidden
            ? hidden.map((c) => (
                <Row key={c.id} style={{ justifyContent: 'space-between' }}>
                  <Txt style={{ flex: 1 }} muted>{c.name} · {termLabel(c.term)}</Txt>
                  <Button small variant="soft" label="החזרה" onPress={() => upsertCourse({ ...c, archived: false })} />
                </Row>
              ))
            : null}
        </View>
      ) : null}

      <Connections />

      <CourseSheet visible={addingCourse} onClose={() => setAddingCourse(false)} />
      <CourseSheet visible={!!editingCourse} onClose={() => setEditingCourse(null)} course={editingCourse} />
      <StudyItemSheet visible={!!addTo} onClose={() => setAddTo(null)} courseId={addTo ?? undefined} />
      <StudyItemSheet visible={!!editing} onClose={() => setEditing(null)} item={editing} />
      <ImportSheet visible={importing} onClose={() => setImporting(false)} />
      <AssignTermSheet visible={assigning} onClose={() => setAssigning(false)} courses={visible.filter((c) => !c.term)} />
    </>
  );

  function renderCourse(c: Course) {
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
  }
}
