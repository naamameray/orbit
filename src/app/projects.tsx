import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Button, Card, Empty, FONT, IconButton, ProgressBar, Row, Screen, SectionTitle, Txt } from '../components/ui';
import { Icon } from '../components/Icon';
import { ProjectSheet } from '../components/ProjectSheet';
import { useData } from '../state/DataProvider';
import { newId } from '../state/storage';
import type { Project } from '../state/types';
import { projectProgress } from '../lib/habits';
import { daysBetween, shortDate, today } from '../lib/dates';
import { goBack } from '../lib/nav';
import { XP } from '../lib/gamification';

function ProjectCard({ project, onEdit }: { project: Project; onEdit: (p: Project) => void }) {
  const { theme: t, upsert } = useData();
  const [open, setOpen] = useState(projectProgress(project) < 1);
  const [draft, setDraft] = useState('');
  const color = (t.colors as Record<string, string>)[project.color] ?? t.colors.projects;
  const pct = projectProgress(project);
  const done = project.steps.filter((s) => s.done).length;
  const left = project.due ? daysBetween(today(), project.due) : null;

  const addStep = () => {
    if (!draft.trim()) return;
    upsert('projects', { ...project, steps: [...project.steps, { id: newId(), title: draft.trim(), done: false }] });
    setDraft('');
  };
  const toggle = (id: string) =>
    upsert('projects', {
      ...project,
      steps: project.steps.map((s) => (s.id === id ? { ...s, done: !s.done, doneAt: s.done ? undefined : new Date().toISOString() } : s)),
    });
  const removeStep = (id: string) => upsert('projects', { ...project, steps: project.steps.filter((s) => s.id !== id) });

  return (
    <Card style={{ borderRightWidth: 5, borderRightColor: color }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${project.title}, ${Math.round(pct * 100)}%`} onPress={() => setOpen(!open)}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt weight="bold" size={17}>{pct === 1 ? '🏆 ' : ''}{project.title}</Txt>
            <Txt size={12} color={left !== null && left < 0 && pct < 1 ? t.danger : t.muted}>
              {done} מתוך {project.steps.length} שלבים
              {project.due ? ` · עד ${shortDate(project.due)}${pct < 1 && left !== null ? (left < 0 ? ' (עבר)' : left === 0 ? ' (היום!)' : ` (עוד ${left} ימים)`) : ''}` : ''}
            </Txt>
          </View>
          <Txt weight="black" size={20} color={color}>{Math.round(pct * 100)}%</Txt>
        </Row>
      </Pressable>
      <ProgressBar value={pct} color={color} />
      {open ? (
        <View style={{ gap: 6 }}>
          {project.steps.map((s) => (
            <Row key={s.id} gap={10}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: s.done }}
                accessibilityLabel={s.title}
                onPress={() => toggle(s.id)}
                hitSlop={8}
                style={{
                  width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: s.done ? color : 'transparent', borderWidth: s.done ? 0 : 2, borderColor: t.muted,
                }}
              >
                {s.done ? <Icon name="check" size={16} color="#FFFFFF" strokeWidth={3} /> : null}
              </Pressable>
              <Txt size={15} muted={s.done} style={[{ flex: 1 }, s.done ? { textDecorationLine: 'line-through' } : null]}>{s.title}</Txt>
              <Pressable accessibilityRole="button" accessibilityLabel={`מחיקת שלב: ${s.title}`} onPress={() => removeStep(s.id)} hitSlop={8} style={{ padding: 6 }}>
                <Icon name="close" size={16} color={t.muted} />
              </Pressable>
            </Row>
          ))}
          <Row gap={8}>
            <TextInput
              accessibilityLabel="שלב חדש"
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={addStep}
              blurOnSubmit={false}
              placeholder="שלב חדש…"
              placeholderTextColor={t.muted}
              style={{
                flex: 1, minHeight: 44, borderRadius: 12, paddingHorizontal: 12, fontSize: 15, fontFamily: FONT.regular,
                color: t.text, backgroundColor: t.surfaceAlt, writingDirection: 'rtl', textAlign: 'right',
              }}
            />
            <IconButton icon="plus" label="הוספת שלב" filled onPress={addStep} />
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt size={12} muted>כל שלב שווה {XP.projectStep} XP</Txt>
            <Pressable accessibilityRole="button" onPress={() => onEdit(project)} hitSlop={8}>
              <Txt size={13} weight="medium" color={t.accent}>עריכה</Txt>
            </Pressable>
          </Row>
        </View>
      ) : null}
    </Card>
  );
}

export default function ProjectsScreen() {
  const { data } = useData();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const active = data.projects.filter((p) => projectProgress(p) < 1 || p.steps.length === 0);
  const finished = data.projects.filter((p) => p.steps.length > 0 && projectProgress(p) === 1);

  return (
    <Screen bottomInset>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={8}>
          <IconButton icon="back" label="חזרה" onPress={goBack} />
          <Txt weight="bold" size={26}>פרויקטים ויעדים</Txt>
        </Row>
        <IconButton icon="plus" label="פרויקט חדש" filled onPress={() => setAdding(true)} />
      </Row>

      {data.projects.length === 0 ? (
        <Card>
          <Txt weight="bold" size={17}>יעד גדול? מפרקים אותו לשלבים ✦</Txt>
          <Txt size={14} muted>מעבר דירה, פרויקט גמר, חיסכון לטיול – רושמים את השלבים, מסמנים כל אחד, ורואים את האחוזים עולים.</Txt>
          <Button label="פרויקט ראשון" icon="plus" onPress={() => setAdding(true)} />
        </Card>
      ) : null}

      {active.map((p) => <ProjectCard key={p.id} project={p} onEdit={setEditing} />)}
      {data.projects.length > 0 && active.length === 0 ? <Empty text="כל הפרויקטים הושלמו! מה היעד הבא?" /> : null}

      {finished.length ? <SectionTitle>הושלמו 🏆</SectionTitle> : null}
      {finished.map((p) => <ProjectCard key={p.id} project={p} onEdit={setEditing} />)}

      <ProjectSheet visible={adding} onClose={() => setAdding(false)} />
      <ProjectSheet visible={!!editing} onClose={() => setEditing(null)} project={editing} />
    </Screen>
  );
}
