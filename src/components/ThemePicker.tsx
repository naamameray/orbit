import React from 'react';
import { Pressable, View } from 'react-native';
import { CUSTOM_ACCENTS, THEMES, ThemeId } from '../theme/themes';
import { useTheme } from '../state/DataProvider';
import { Row, Txt } from './ui';

export function ThemePicker({ themeId, customAccent, onTheme, onAccent }: {
  themeId: ThemeId; customAccent: string | null; onTheme: (id: ThemeId) => void; onAccent: (c: string | null) => void;
}) {
  const t = useTheme();
  const ids = Object.keys(THEMES) as ThemeId[];
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {ids.map((id) => {
          const p = THEMES[id];
          const selected = themeId === id;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={`ערכת ${p.name}`}
              accessibilityState={{ selected }}
              onPress={() => onTheme(id)}
              style={{
                flexBasis: '47%', flexGrow: 1, minHeight: 84, borderRadius: 18, padding: 12, gap: 8,
                backgroundColor: p.bg, borderWidth: 2.5, borderColor: selected ? t.accent : p.track,
              }}
            >
              <Row gap={4}>
                {[p.accent, p.surface, p.track].map((c, i) => (
                  <View key={i} style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: c, borderWidth: 1, borderColor: p.track }} />
                ))}
              </Row>
              <Txt weight="bold" size={15} color={p.text}>{p.name}</Txt>
              {id === 'light' ? <Txt size={11} color={p.muted}>ברירת מחדל</Txt> : null}
            </Pressable>
          );
        })}
      </View>

      <View style={{ gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt weight="bold" size={15} muted>צבע משלך</Txt>
          {customAccent ? (
            <Pressable accessibilityRole="button" onPress={() => onAccent(null)} hitSlop={8}>
              <Txt size={13} color={t.accent} weight="medium">חזרה לצבע של הערכה</Txt>
            </Pressable>
          ) : null}
        </Row>
        <Row style={{ flexWrap: 'wrap' }} gap={10}>
          {CUSTOM_ACCENTS.map((a) => {
            const on = customAccent === a.color;
            return (
              <Pressable
                key={a.color}
                accessibilityRole="button"
                accessibilityLabel={`צבע ${a.label}`}
                accessibilityState={{ selected: on }}
                onPress={() => onAccent(a.color)}
                style={{
                  width: 44, height: 44, borderRadius: 22, backgroundColor: a.color,
                  borderWidth: 3, borderColor: on ? t.bg : 'transparent',
                  outlineWidth: on ? 2 : 0, outlineColor: a.color, outlineStyle: 'solid',
                }}
              />
            );
          })}
        </Row>
      </View>
    </View>
  );
}
