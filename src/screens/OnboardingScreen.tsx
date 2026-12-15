import React, { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Chip, Field, Row, Screen, Toggle, Txt } from '../components/ui';
import { useData, useWords } from '../state/DataProvider';
import { ADDRESS_OPTIONS } from '../lib/words';
import { MODULES, PERSONAS } from '../state/modules';
import type { ModuleId, Persona } from '../state/types';
import type { ThemeId } from '../theme/themes';
import { ThemePicker } from '../components/ThemePicker';

export function OnboardingScreen() {
  const { data, updateSettings, theme } = useData();
  const w = useWords();
  const s = data.settings;
  const [step, setStep] = useState(0);
  const [name, setName] = useState(s.name);

  const pickPersona = (p: Persona) => {
    const preset = PERSONAS.find((x) => x.id === p)!;
    updateSettings({ persona: p, modules: { ...preset.modules } });
  };
  const toggle = (id: ModuleId, v: boolean) => updateSettings({ modules: { ...s.modules, [id]: v } });

  return (
    <Screen bottomInset>
      <Txt weight="bold" size={13} color={theme.accent}>שלב {step + 1} מתוך 3</Txt>

      {step === 0 && (
        <>
          <Txt weight="black" size={30}>{w('ברוכה הבאה', 'ברוך הבא', 'ברוכים הבאים')} ל-Orbit ✦</Txt>
          <Txt muted size={16} style={{ lineHeight: 24 }}>
            כל התחומים בחיים שלך מסתובבים סביבך – {w('ואת מנהלת', 'ואתה מנהל', 'ומנהלים')} אותם כמו משחק. כל משימה שסוגרים נותנת נקודות, ועולים רמות.
          </Txt>
          <Field label="איך לקרוא לך?" value={name} onChangeText={setName} placeholder="שם או כינוי" hint="אפשר שם, כינוי – מה שנוח" />
          <Txt weight="medium" size={14}>באיזו לשון לפנות?</Txt>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {ADDRESS_OPTIONS.map((o) => (
              <Chip key={o.id} label={o.label} selected={s.address === o.id} onPress={() => updateSettings({ address: o.id })} />
            ))}
          </Row>
          <Button label="המשך" onPress={() => { updateSettings({ name: name.trim() }); setStep(1); }} />
        </>
      )}

      {step === 1 && (
        <>
          <Txt weight="black" size={26}>אילו כוכבים במסלול שלך?</Txt>
          <Txt muted size={15} style={{ lineHeight: 22 }}>
            מה רלוונטי לך? אפשר לשנות בכל רגע מההגדרות, והאפליקציה מסתדרת סביב הבחירה.
          </Txt>
          <Row style={{ flexWrap: 'wrap' }} gap={8}>
            {PERSONAS.map((p) => (
              <Chip key={p.id} label={p.label} selected={s.persona === p.id} onPress={() => pickPersona(p.id)} />
            ))}
          </Row>
          <Card>
            {MODULES.map((m) => (
              <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: theme.colors[m.id] }} />
                <View style={{ flex: 1 }}>
                  <Toggle
                    label={m.name}
                    description={m.ready ? m.description : `${m.description} · בקרוב`}
                    value={m.core ? true : !!s.modules[m.id]}
                    disabled={m.core}
                    onChange={(v) => toggle(m.id, v)}
                  />
                </View>
              </View>
            ))}
          </Card>
          <Row>
            <Button label="חזרה" variant="ghost" onPress={() => setStep(0)} />
            <Button label="המשך" onPress={() => setStep(2)} style={{ flex: 1 }} />
          </Row>
        </>
      )}

      {step === 2 && (
        <>
          <Txt weight="black" size={26}>איך שזה ייראה אצלך</Txt>
          <Txt muted size={15}>בוחרים ערכת צבעים. אפשר להחליף בכל רגע בהגדרות.</Txt>
          <ThemePicker
            themeId={s.theme}
            customAccent={s.customAccent}
            onTheme={(id: ThemeId) => updateSettings({ theme: id, customAccent: null })}
            onAccent={(c) => updateSettings({ customAccent: c })}
          />
          <Row>
            <Button label="חזרה" variant="ghost" onPress={() => setStep(1)} />
            <Button label="יוצאים למסלול" onPress={() => updateSettings({ onboarded: true })} style={{ flex: 1 }} />
          </Row>
        </>
      )}
    </Screen>
  );
}

