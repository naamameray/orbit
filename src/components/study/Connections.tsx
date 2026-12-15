import React, { useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Chip, Field, Row, Txt } from '../ui';
import { Icon } from '../Icon';
import { useData } from '../../state/DataProvider';
import { MOODLE_PRESETS, normalizeSite } from '../../lib/connectors';

export const APK_URL = 'https://github.com/naamameray/orbit/releases/latest/download/orbit.apk';

function ago(iso?: string): string {
  if (!iso) return '';
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 2) return 'עכשיו';
  if (min < 60) return `לפני ${min} דק׳`;
  const h = Math.round(min / 60);
  if (h < 24) return h === 1 ? 'לפני שעה' : `לפני ${h} שעות`;
  const d = Math.round(h / 24);
  return d === 1 ? 'אתמול' : `לפני ${d} ימים`;
}

/** Moodle and student-portal connections. The sign-in itself runs only in the Android app. */
export function Connections() {
  const { data, theme: t, updateSettings } = useData();
  const site = data.settings.moodleSite;
  const [editing, setEditing] = useState(!site);
  const [address, setAddress] = useState(site);
  const [error, setError] = useState<string | null>(null);
  const native = Platform.OS !== 'web';
  const moodle = data.lms?.moodle;
  const levnet = data.lms?.levnet;
  const isJct = /jct\.ac\.il/.test(site) || !!levnet;

  const saveSite = (value: string) => {
    const url = normalizeSite(value);
    if (!url) return setError('כתובת לא תקינה – למשל moodle.example.ac.il');
    updateSettings({ moodleSite: url });
    setAddress(url);
    setError(null);
    setEditing(false);
  };

  const connect = (source: 'moodle' | 'levnet') => router.push({ pathname: '/connect', params: { source } });

  return (
    <Card>
      <Row gap={8}>
        <Icon name="cloud" color={t.colors.study} />
        <Txt weight="bold" size={16} style={{ flex: 1 }}>חיבור למודל{isJct ? ' וללב נט' : ''}</Txt>
      </Row>

      {editing ? (
        <View style={{ gap: 10 }}>
          <Txt size={13} muted>באיזה מוסד לומדים? בוחרים מהרשימה, או כותבים את כתובת המודל.</Txt>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {MOODLE_PRESETS.map((p) => (
              <Chip key={p.url} label={p.name} selected={site === p.url} onPress={() => saveSite(p.url)} />
            ))}
          </Row>
          <Field label="כתובת המודל" value={address} onChangeText={(v) => { setAddress(v); setError(null); }} placeholder="moodle.example.ac.il" autoCapitalize="none" error={error} />
          <Button small label="שמירה" onPress={() => saveSite(address)} />
        </View>
      ) : (
        <>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt weight="medium">מודל</Txt>
              <Txt size={12} muted ltr style={{ textAlign: 'right' }}>{site.replace(/^https:\/\//, '')}</Txt>
              {moodle ? <Txt size={12} muted>סונכרן {ago(moodle.syncedAt)} · {moodle.courses.length} קורסים</Txt> : null}
            </View>
            {native ? <Button small label={moodle ? 'סנכרון' : 'חיבור'} onPress={() => connect('moodle')} /> : null}
          </Row>
          {isJct ? (
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt weight="medium">לב נט</Txt>
                <Txt size={12} muted>{levnet ? `סונכרן ${ago(levnet.syncedAt)} · מבחנים וציונים` : 'מבחנים, מועדים וציונים'}</Txt>
              </View>
              {native ? <Button small label={levnet ? 'סנכרון' : 'חיבור'} onPress={() => connect('levnet')} /> : null}
            </Row>
          ) : null}
          <Pressable accessibilityRole="button" onPress={() => setEditing(true)} hitSlop={6}>
            <Txt size={12} color={t.accent}>שינוי מוסד</Txt>
          </Pressable>
        </>
      )}

      {!native ? (
        <View style={{ gap: 8 }}>
          <Txt size={13} muted>
            הכניסה נעשית באפליקציה לאנדרואיד: נכנסים כרגיל עם האימות הדו־שלבי, והסיסמה לא עוברת דרכנו. מה שנקרא משם מופיע גם כאן.
          </Txt>
          <Button small variant="soft" icon="cloud" label="הורדת האפליקציה לאנדרואיד" onPress={() => Linking.openURL(APK_URL)} />
        </View>
      ) : null}
    </Card>
  );
}
