import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Empty, money, ProgressBar, Row, Screen, SectionTitle, Txt } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { TaskRow } from '../../components/TaskRow';
import { TaskSheet } from '../../components/TaskSheet';
import { useData, useWords } from '../../state/DataProvider';
import { isOn } from '../../state/modules';
import type { Task } from '../../state/types';
import { levelFromXp, streak, taskXp, totalXp, xpLabel } from '../../lib/gamification';
import { currentMonth, daysBetween, greeting, longHebrewDate, today } from '../../lib/dates';
import { computeMonth } from '../../lib/salary';
import { buildPlan } from '../../lib/planner';
import { minutesLabel, StudyRow } from '../../components/study/common';
import { HabitCheck } from '../../components/HabitCheck';
import { useToggleTask } from '../../state/actions';
import { isDoneOn, isDueOn, projectProgress } from '../../lib/habits';

export default function TodayScreen() {
  const { data, theme: t } = useData();
  const toggleTask = useToggleTask();
  const w = useWords();
  const s = data.settings;
  const [editing, setEditing] = useState<Task | null>(null);
  const [adding, setAdding] = useState(false);
  const day = today();

  const extras = { habits: data.habits, projects: data.projects };
  const xp = totalXp(data.tasks, data.shifts, data.studyItems, extras);
  const lvl = levelFromXp(xp, s.address);
  const fire = streak(data.tasks, day, data.studyItems, extras);
  const showHabits = isOn(s.modules, 'sport');
  const habitsToday = data.habits.filter((h) => !h.archived && isDueOn(h, day));
  const habitsDone = habitsToday.filter((h) => isDoneOn(h, day)).length;
  const showProjects = isOn(s.modules, 'projects');
  const activeProjects = data.projects
    .filter((p) => projectProgress(p) < 1 || p.steps.length === 0)
    .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'))
    .slice(0, 3);

  const studyToday = useMemo(() => {
    if (!isOn(s.modules, 'study') || data.studyItems.length === 0) return null;
    return buildPlan({
      items: data.studyItems,
      courses: data.courses,
      exams: data.exams,
      from: day,
      days: 14,
      minutesPerDay: s.studyMinutesPerDay,
      daysOff: s.studyDaysOff,
    }).days[0];
  }, [data.studyItems, data.courses, data.exams, day, s.modules, s.studyMinutesPerDay, s.studyDaysOff]);

  const todays = useMemo(
    () =>
      data.tasks
        .filter((x) => x.date === day || (!x.done && x.date && x.date < day))
        .sort((a, b) => Number(a.done) - Number(b.done) || (a.time ?? '99').localeCompare(b.time ?? '99')),
    [data.tasks, day],
  );
  const boss = todays.find((x) => x.boss && !x.done);
  const rest = todays.filter((x) => x !== boss);

  const nextExam = isOn(s.modules, 'exams')
    ? [...data.exams].filter((e) => e.date >= day).sort((a, b) => a.date.localeCompare(b.date))[0]
    : undefined;

  const showMoney = (isOn(s.modules, 'money') || isOn(s.modules, 'work')) && data.jobs.length > 0;
  const month = showMoney ? computeMonth(data.jobs, data.shifts, currentMonth(), { creditPoints: s.creditPoints }) : null;

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ gap: 2, flex: 1 }}>
          <Txt muted size={14}>{longHebrewDate(day)}</Txt>
          <Txt weight="bold" size={26}>{greeting()}{s.name ? `, ${s.name}` : ''} ✦</Txt>
        </View>
        <Row gap={6} style={{ backgroundColor: t.surface, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 }}>
          <Icon name="flame" size={16} color={t.colors.exams} strokeWidth={2.4} />
          <Txt weight="bold" size={15} accessibilityLabel={`רצף של ${fire} ימים`}>{fire}</Txt>
        </Row>
      </Row>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt weight="bold" size={14}>רמה {lvl.level} · {lvl.title}</Txt>
          <Txt size={13} muted ltr>{lvl.into} / {lvl.needed} XP</Txt>
        </Row>
        <ProgressBar value={lvl.into / lvl.needed} />
      </Card>

      {boss ? (
        <View style={{ backgroundColor: t.accent, borderRadius: 22, padding: 18, gap: 8 }}>
          <Txt weight="bold" size={13} color={t.onAccent}>הבוס של היום · XP כפול</Txt>
          <Txt weight="black" size={21} color={t.onAccent}>{boss.title}</Txt>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt weight="medium" size={14} color={t.onAccent}>{boss.time ? `עד ${boss.time}` : 'היום'} · {xpLabel(taskXp(boss))}</Txt>
            <Pressable
              accessibilityRole="button"
              onPress={() => toggleTask(boss)}
              style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 999, backgroundColor: t.bg, justifyContent: 'center' }}
            >
              <Txt weight="bold" size={14} color={t.text}>ניצחתי אותו!</Txt>
            </Pressable>
          </Row>
        </View>
      ) : null}

      <SectionTitle action={<Button small label="משימה" icon="plus" variant="soft" onPress={() => setAdding(true)} />}>
        היום שלך
      </SectionTitle>
      {rest.length === 0 && !boss ? (
        <Empty text={w('אין משימות להיום. הוסיפי משהו – או תיהני מיום פנוי ✦', 'אין משימות להיום. הוסף משהו – או תיהנה מיום פנוי ✦', 'אין משימות להיום. אפשר להוסיף משהו – או ליהנות מיום פנוי ✦')} />
      ) : (
        rest.map((task) => <TaskRow key={task.id} task={task} onEdit={setEditing} showDate={task.date !== day} />)
      )}

      {showHabits ? (
        <>
          <SectionTitle
            action={
              <Pressable accessibilityRole="button" onPress={() => router.push('/habits')} hitSlop={8}>
                <Txt size={13} weight="medium" color={t.accent}>{data.habits.length ? 'כל ההרגלים' : 'הוספת הרגל'}</Txt>
              </Pressable>
            }
          >
            {habitsToday.length ? `הרגלים · ${habitsDone}/${habitsToday.length}` : 'הרגלים'}
          </SectionTitle>
          {data.habits.length === 0 ? (
            <Pressable accessibilityRole="button" onPress={() => router.push('/habits')}>
              <Empty text="אימון, מים, קריאה – מוסיפים הרגל ומסמנים וי כל יום 🔥" />
            </Pressable>
          ) : habitsToday.length === 0 ? (
            <Empty text="אין הרגלים מתוכננים להיום. יום מנוחה ✦" />
          ) : (
            habitsToday.map((h) => <HabitCheck key={h.id} habit={h} day={day} />)
          )}
        </>
      ) : null}

      {studyToday && studyToday.entries.length ? (
        <>
          <SectionTitle
            action={
              <Pressable accessibilityRole="button" onPress={() => router.navigate('/study')} hitSlop={8}>
                <Txt size={13} weight="medium" color={t.accent}>לתוכנית המלאה</Txt>
              </Pressable>
            }
          >
            {`ללמוד היום · ${minutesLabel(studyToday.minutes)}`}
          </SectionTitle>
          {studyToday.entries.map((e) => (
            <StudyRow key={e.item.id} item={e.item} course={e.course} tight={e.tight} />
          ))}
        </>
      ) : null}

      {(nextExam || month) ? (
        <Row gap={10} style={{ alignItems: 'stretch' }}>
          {nextExam ? (
            <Pressable accessibilityRole="button" onPress={() => router.navigate('/study')} style={{ flex: 1 }}>
              <Card style={{ flex: 1, gap: 4 }}>
                <Txt size={12} muted>מבחן קרוב</Txt>
                <Txt weight="black" size={26} color={t.colors.exams}>
                  {daysBetween(day, nextExam.date) === 0 ? 'היום!' : `${daysBetween(day, nextExam.date)} ימים`}
                </Txt>
                <Txt size={13}>{data.courses.find((c) => c.id === nextExam.courseId)?.name ?? nextExam.course} · מוכנות {nextExam.readiness}%</Txt>
              </Card>
            </Pressable>
          ) : null}
          {month ? (
            <Pressable accessibilityRole="button" onPress={() => router.navigate('/money')} style={{ flex: 1 }}>
              <Card style={{ flex: 1, gap: 4 }}>
                <Txt size={12} muted>נטו החודש עד עכשיו</Txt>
                <Txt weight="black" size={24} color={t.colors.money}>{money(month.net)}</Txt>
                <Txt size={13}>{month.perJob.reduce((a, j) => a + j.hours, 0)} שעות</Txt>
              </Card>
            </Pressable>
          ) : null}
        </Row>
      ) : null}

      {showProjects ? (
        <>
          <SectionTitle
            action={
              <Pressable accessibilityRole="button" onPress={() => router.push('/projects')} hitSlop={8}>
                <Txt size={13} weight="medium" color={t.accent}>{data.projects.length ? 'כל הפרויקטים' : 'פרויקט חדש'}</Txt>
              </Pressable>
            }
          >
            פרויקטים ויעדים
          </SectionTitle>
          {activeProjects.length === 0 ? (
            <Pressable accessibilityRole="button" onPress={() => router.push('/projects')}>
              <Empty text={data.projects.length ? 'כל הפרויקטים הושלמו 🏆 מה היעד הבא?' : 'יעד גדול? מפרקים אותו לשלבים ורואים את האחוזים עולים'} />
            </Pressable>
          ) : (
            activeProjects.map((p) => {
              const pct = projectProgress(p);
              const color = (t.colors as Record<string, string>)[p.color] ?? t.colors.projects;
              const next = p.steps.find((x) => !x.done);
              return (
                <Pressable key={p.id} accessibilityRole="button" onPress={() => router.push('/projects')}>
                  <Card style={{ gap: 8 }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Txt weight="bold" size={15} style={{ flex: 1 }}>{p.title}</Txt>
                      <Txt weight="bold" size={15} color={color}>{Math.round(pct * 100)}%</Txt>
                    </Row>
                    <ProgressBar value={pct} color={color} height={8} />
                    {next ? <Txt size={13} muted>הצעד הבא: {next.title}</Txt> : null}
                  </Card>
                </Pressable>
              );
            })
          )}
        </>
      ) : null}

      <TaskSheet visible={adding} onClose={() => setAdding(false)} defaultDate={day} />
      <TaskSheet visible={!!editing} onClose={() => setEditing(null)} task={editing} />
    </Screen>
  );
}
