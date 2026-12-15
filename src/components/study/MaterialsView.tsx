import React, { useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Card, Empty, Row, SectionTitle, Txt } from '../ui';
import { useData } from '../../state/DataProvider';
import type { LmsMaterial } from '../../state/types';
import { moodleCourseKey } from '../../lib/lms';
import { courseDisplayName } from '../../lib/semester';
import { courseColor } from './common';
import { Connections } from './Connections';

const KIND: Record<string, string> = {
  resource: 'קובץ', assign: 'מטלה', url: 'קישור', forum: 'פורום', quiz: 'בוחן', page: 'דף', folder: 'תיקייה',
  zoom: 'זום', lti: 'כלי חיצוני', book: 'ספר', choice: 'סקר', feedback: 'משוב', glossary: 'מילון', wiki: 'ויקי',
  h5pactivity: 'תרגול אינטראקטיבי', hvp: 'תרגול אינטראקטיבי', lesson: 'שיעור', workshop: 'סדנה', attendance: 'נוכחות',
};

function open(item: LmsMaterial) {
  if (!item.url) return;
  if (Platform.OS === 'web') Linking.openURL(item.url);
  else router.push({ pathname: '/connect', params: { source: 'moodle', url: item.url } });
}

/** What was read from Moodle (course by course, section by section) and the grades from the portal. */
export function MaterialsView() {
  const { data, theme: t } = useData();
  const moodle = data.lms?.moodle;
  const grades = data.lms?.levnet?.grades ?? [];
  const [openCourse, setOpenCourse] = useState<number | null>(null);

  return (
    <>
      <Connections />

      {moodle ? (
        <>
          <SectionTitle>החומרים במודל</SectionTitle>
          {moodle.courses.length === 0 ? <Empty text="לא נמצאו קורסים פעילים במודל." /> : null}
          {moodle.courses.map((c) => {
            const mine = data.courses.find((x) => x.externalId === moodleCourseKey(c.id));
            if (mine?.archived) return null;
            const expanded = openCourse === c.id;
            const count = c.sections.reduce((a, s) => a + s.items.length, 0);
            return (
              <Card key={c.id}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  onPress={() => setOpenCourse(expanded ? null : c.id)}
                  style={{ gap: 4 }}
                >
                  <Row gap={8}>
                    <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: courseColor(t, mine) }} />
                    <Txt weight="bold" size={16} style={{ flex: 1 }}>{courseDisplayName(c.name)}</Txt>
                    <Txt size={12} muted>{count} פריטים</Txt>
                  </Row>
                </Pressable>
                {expanded
                  ? c.sections.map((s, si) => (
                      <View key={si} style={{ gap: 4 }}>
                        {s.name ? <Txt weight="bold" size={14} color={t.accent}>{s.name}</Txt> : null}
                        {s.items.map((it, ii) => (
                          <Pressable
                            key={ii}
                            accessibilityRole="link"
                            disabled={!it.url}
                            onPress={() => open(it)}
                            style={{ flexDirection: 'row', gap: 8, paddingVertical: 6, alignItems: 'center' }}
                          >
                            <Txt size={11} muted style={{ minWidth: 56 }}>{KIND[it.kind] ?? (it.kind || 'פריט')}</Txt>
                            <Txt size={14} style={{ flex: 1 }} color={it.url ? t.text : t.muted}>{it.name}</Txt>
                          </Pressable>
                        ))}
                        {s.items.length === 0 ? <Txt size={12} muted>אין פריטים</Txt> : null}
                      </View>
                    ))
                  : null}
                {expanded && c.sections.length === 0 ? (
                  <Txt size={13} muted>לא הצלחתי לקרוא את תוכן הקורס הזה. אפשר לפתוח אותו במודל.</Txt>
                ) : null}
              </Card>
            );
          })}
        </>
      ) : null}

      {grades.length ? (
        <>
          <SectionTitle>ציונים</SectionTitle>
          <Card>
            {grades.map((g, i) => (
              <Row key={i} style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt weight="medium">{courseDisplayName(g.course)}</Txt>
                  {g.year || g.semester ? <Txt size={12} muted>{[g.year, g.semester].filter(Boolean).join(' · ')}</Txt> : null}
                </View>
                <Txt weight="black" size={18} color={Number(g.grade) >= 60 ? t.colors.money : g.grade ? t.danger : t.muted}>{g.grade ?? '—'}</Txt>
              </Row>
            ))}
          </Card>
        </>
      ) : null}
    </>
  );
}
