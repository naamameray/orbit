import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import { Button, Card, Chip, Field, Row, Screen, SectionTitle, Toggle, Txt } from '../../components/ui';
import { AccountSheet } from '../../components/AccountSheet';
import { ADDRESS_OPTIONS } from '../../lib/words';
import { Icon } from '../../components/Icon';
import { ThemePicker } from '../../components/ThemePicker';
import { useAuth } from '../../state/AuthProvider';
import { useData } from '../../state/DataProvider';
import { MODULES } from '../../state/modules';
import { TAX_CONFIG } from '../../lib/salary';
import * as Updates from 'expo-updates';
import { ANDROID_BUILD } from '../../components/UpdateBanner';
import { shortDate, toISODate } from '../../lib/dates';

export default function SettingsScreen() {
  const auth = useAuth();
  const { data, theme: t, updateSettings, sync } = useData();
  const s = data.settings;
  const [points, setPoints] = useState(String(s.creditPoints));
  const [name, setName] = useState(s.name);
  const [account, setAccount] = useState<'email' | 'password' | null>(null);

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
        {auth.mode === 'cloud' ? (
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            <Button small variant="soft" label="שינוי מייל" onPress={() => setAccount('email')} />
            <Button small variant="soft" label="שינוי סיסמה" onPress={() => setAccount('password')} />
            <Button small variant="ghost" label="התנתקות" onPress={auth.signOut} />
          </Row>
        ) : null}
      </Card>

      <SectionTitle>איך לפנות</SectionTitle>
      <Card>
        <Field label="שם או כינוי" value={name} onChangeText={setName} placeholder="מה שנוח" />
        {name.trim() !== s.name ? <Button small label="שמירה" onPress={() => updateSettings({ name: name.trim() })} /> : null}
        <Txt weight="medium" size={14}>לשון פנייה</Txt>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {ADDRESS_OPTIONS.map((o) => (
            <Chip key={o.id} label={o.label} selected={s.address === o.id} onPress={() => updateSettings({ address: o.id })} />
          ))}
        </Row>
      </Card>
      <AccountSheet mode={account} onClose={() => setAccount(null)} />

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
      <Txt size={12} muted style={{ textAlign: 'center' }}>Orbit · גרסה 0.2 · {Platform.OS}{ANDROID_BUILD ? ` · בנייה ${ANDROID_BUILD}` : ''}{Updates.isEnabled && Updates.createdAt && !Updates.isEmbeddedLaunch ? ` · עדכון ${shortDate(toISODate(Updates.createdAt))}` : ''}</Txt>
    </Screen>
  );
}
