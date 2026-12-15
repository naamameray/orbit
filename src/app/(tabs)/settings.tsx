import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import { Button, Card, Field, Row, Screen, SectionTitle, Toggle, Txt } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { ThemePicker } from '../../components/ThemePicker';
import { useAuth } from '../../state/AuthProvider';
import { useData } from '../../state/DataProvider';
import { MODULES } from '../../state/modules';
import { TAX_CONFIG } from '../../lib/salary';

export default function SettingsScreen() {
  const auth = useAuth();
  const { data, theme: t, updateSettings, sync } = useData();
  const s = data.settings;
  const [points, setPoints] = useState(String(s.creditPoints));
  const [name, setName] = useState(s.name);

  const syncText = {
    local: 'מצב מקומי – המידע נשמר רק במכשיר הזה',
    synced: 'הכול שמור בענן',
    saving: 'שומרת…',
    offline: 'אין חיבור – נשמר במכשיר ויסונכרן כשיחזור האינטרנט',
  }[sync];

  return (
    <Screen>
      <Txt weight="bold" size={26}>הגדרות</Txt>

      <Card>
        <Row gap={10}>
          <Icon name={sync === 'local' || sync === 'offline' ? 'cloudOff' : 'cloud'} color={t.accent} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt weight="medium">{auth.email ?? 'ללא חשבון'}</Txt>
            <Txt size={13} muted>{syncText}</Txt>
          </View>
        </Row>
        <Field label="השם שלך" value={name} onChangeText={setName} />
        {name.trim() !== s.name ? <Button small label="שמירת השם" onPress={() => updateSettings({ name: name.trim() })} /> : null}
        {auth.mode === 'cloud' ? <Button small variant="ghost" label="התנתקות" onPress={auth.signOut} /> : null}
      </Card>

      <SectionTitle>ערכת צבעים</SectionTitle>
      <ThemePicker
        themeId={s.theme}
        customAccent={s.customAccent}
        onTheme={(id) => updateSettings({ theme: id, customAccent: null })}
        onAccent={(c) => updateSettings({ customAccent: c })}
      />
      <Card>
        <Toggle
          label="כהה אוטומטית בלילה"
          description="מ-21:00 עד 06:00 הערכה הבהירה מתחלפת בגרסה כהה"
          value={s.autoDark}
          onChange={(v) => updateSettings({ autoDark: v })}
        />
      </Card>

      <SectionTitle>המודולים שלי</SectionTitle>
      <Card>
        {MODULES.map((m) => (
          <Toggle
            key={m.id}
            label={m.name}
            description={m.ready ? m.description : `${m.description} · בקרוב`}
            value={m.core ? true : !!s.modules[m.id]}
            disabled={m.core}
            onChange={(v) => updateSettings({ modules: { ...s.modules, [m.id]: v } })}
          />
        ))}
      </Card>

      <SectionTitle>מס ושכר</SectionTitle>
      <Card>
        <Field
          label="נקודות זיכוי"
          value={points}
          onChangeText={setPoints}
          keyboardType="decimal-pad"
          hint="תושבת: 2.25, אישה: עוד 0.5 (סה״כ 2.75). תואר אקדמי, ילדים ועוד מוסיפים נקודות – הכמות מופיעה בתלוש."
        />
        {Number(points.replace(',', '.')) !== s.creditPoints && Number(points.replace(',', '.')) >= 0 ? (
          <Button small label="שמירה" onPress={() => updateSettings({ creditPoints: Number(points.replace(',', '.')) })} />
        ) : null}
        <Txt size={12} muted>ערכי מס של {TAX_CONFIG.year}: נקודת זיכוי ₪{TAX_CONFIG.creditPointValue} לחודש.</Txt>
      </Card>

      <Button small variant="ghost" label="להתחיל מחדש את הפתיחה" onPress={() => updateSettings({ onboarded: false })} />
      <Txt size={12} muted style={{ textAlign: 'center' }}>Orbit · גרסה 0.1 · {Platform.OS}</Txt>
    </Screen>
  );
}
