import React from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput,
  TextProps, TextStyle, View, ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../state/DataProvider';
import type { Theme } from '../theme/themes';
import { Icon, IconName } from './Icon';

export const FONT = {
  regular: 'Rubik_400Regular',
  medium: 'Rubik_500Medium',
  bold: 'Rubik_700Bold',
  black: 'Rubik_800ExtraBold',
};

type Weight = keyof typeof FONT;

export function Txt({
  weight = 'regular', size = 15, color, muted, ltr, style, ...rest
}: TextProps & { weight?: Weight; size?: number; color?: string; muted?: boolean; /** Numbers and Latin like "20 / 100 XP". */ ltr?: boolean }) {
  const t = useTheme();
  return (
    <Text
      {...rest}
      style={[{ fontFamily: FONT[weight], fontSize: size, color: color ?? (muted ? t.muted : t.text), writingDirection: ltr ? 'ltr' : 'rtl' }, style]}
    />
  );
}

export function Screen({ children, scroll = true, padded = true, bottomInset }: {
  children: React.ReactNode; scroll?: boolean; padded?: boolean;
  /** For screens without the tab bar: keep clear of the system navigation bar. */
  bottomInset?: boolean;
}) {
  const t = useTheme();
  const { bottom } = useSafeAreaInsets();
  const inner = padded ? { padding: 20, paddingBottom: 40 + (bottomInset ? bottom : 0), gap: 16 } : undefined;
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: t.bg }}>
      {scroll ? (
        <ScrollView contentContainerStyle={inner} keyboardShouldPersistTaps="handled">
          <View style={styles.maxWidth}>{children}</View>
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner]}>
          <View style={[styles.maxWidth, { flex: 1 }]}>{children}</View>
        </View>
      )}
    </SafeAreaView>
  );
}

export function Card({ children, style, tint }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tint?: string }) {
  const t = useTheme();
  return <View style={[cardStyle(t), tint ? { backgroundColor: tint } : null, style]}>{children}</View>;
}

export function cardStyle(t: Theme): ViewStyle {
  return {
    backgroundColor: t.surface,
    borderRadius: 20,
    padding: 16,
    gap: 10,
    ...(t.dark
      ? {}
      : Platform.select({
          web: { boxShadow: '0 1px 3px rgba(30,31,43,0.08)' } as ViewStyle,
          default: { shadowColor: '#1E1F2B', shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
        })),
  };
}

export function Row({ children, gap = 10, style }: { children: React.ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
      <Txt weight="bold" size={15} muted>{children}</Txt>
      {action}
    </Row>
  );
}

export function Button({
  label, onPress, variant = 'primary', icon, disabled, small, style,
}: {
  label: string; onPress: () => void; variant?: 'primary' | 'ghost' | 'danger' | 'soft';
  icon?: IconName; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const bg = variant === 'primary' ? t.accent : variant === 'soft' ? t.surfaceAlt : 'transparent';
  const fg = variant === 'primary' ? t.onAccent : variant === 'danger' ? t.danger : t.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: small ? 40 : 50,
          paddingHorizontal: small ? 14 : 20,
          borderRadius: 999,
          backgroundColor: bg,
          borderWidth: variant === 'ghost' || variant === 'danger' ? 1.5 : 0,
          borderColor: variant === 'danger' ? t.danger : t.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Txt weight="bold" size={small ? 14 : 16} color={fg}>{label}</Txt>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, filled }: { icon: IconName; label: string; onPress: () => void; filled?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({
        width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
        backgroundColor: filled ? t.accent : t.surface, opacity: pressed ? 0.75 : 1,
      })}
    >
      <Icon name={icon} color={filled ? t.onAccent : t.text} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, color }: { label: string; selected: boolean; onPress: () => void; color?: string }) {
  const t = useTheme();
  const c = color ?? t.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        minHeight: 40, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center',
        backgroundColor: selected ? c : 'transparent', borderWidth: 1.5, borderColor: selected ? c : t.border,
      }}
    >
      <Txt weight="medium" size={14} color={selected ? t.onAccent : t.text}>{label}</Txt>
    </Pressable>
  );
}

export function ProgressBar({ value, color, height = 10 }: { value: number; color?: string; height?: number }) {
  const t = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={{ height, borderRadius: 999, backgroundColor: t.track, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height: '100%', borderRadius: 999, backgroundColor: color ?? t.accent }} />
    </View>
  );
}

export function Field({
  label, value, onChangeText, placeholder, keyboardType, secure, autoFocus, hint, error, autoCapitalize, flex, multiline, onSubmitEditing,
}: {
  label: string; value: string; onChangeText: (s: string) => void; placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'email-address'; secure?: boolean; autoFocus?: boolean;
  hint?: string; error?: string | null; autoCapitalize?: 'none' | 'sentences'; flex?: boolean;
  multiline?: boolean; onSubmitEditing?: () => void;
}) {
  const t = useTheme();
  return (
    <View style={{ gap: 6, flex: flex ? 1 : undefined }}>
      <Txt weight="medium" size={14}>{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={t.muted}
        keyboardType={keyboardType}
        secureTextEntry={secure}
        autoFocus={autoFocus}
        autoCapitalize={autoCapitalize}
        multiline={multiline}
        onSubmitEditing={onSubmitEditing}
        blurOnSubmit={onSubmitEditing ? false : undefined}
        style={{
          minHeight: multiline ? 100 : 50, paddingVertical: multiline ? 12 : undefined, textAlignVertical: multiline ? 'top' : undefined, borderRadius: 14, paddingHorizontal: 14, fontSize: 16, fontFamily: FONT.regular,
          color: t.text, backgroundColor: t.surfaceAlt, borderWidth: 1.5, borderColor: error ? t.danger : t.border,
          writingDirection: 'rtl',
        }}
      />
      {error ? <Txt size={13} color={t.danger}>{error}</Txt> : hint ? <Txt size={13} muted>{hint}</Txt> : null}
    </View>
  );
}

export function Toggle({ value, onChange, label, description, disabled }: {
  value: boolean; onChange: (v: boolean) => void; label: string; description?: string; disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, opacity: disabled ? 0.6 : 1 }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Txt weight="medium" size={15}>{label}</Txt>
        {description ? <Txt size={12} muted>{description}</Txt> : null}
      </View>
      <View style={{
        width: 46, height: 28, borderRadius: 999, padding: 3, backgroundColor: value ? t.accent : t.track,
        flexDirection: 'row', justifyContent: value ? 'flex-end' : 'flex-start',
      }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: value ? t.onAccent : '#FFFFFF' }} />
      </View>
    </Pressable>
  );
}

/** Bottom sheet used for every "add / edit" form. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const t = useTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable accessibilityLabel="סגירה" onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} />
        <View style={{ backgroundColor: t.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '88%' }}>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 36 + bottom }} keyboardShouldPersistTaps="handled">
            <View style={styles.maxWidth}>
              <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                <Txt weight="bold" size={20}>{title}</Txt>
                <IconButton icon="close" label="סגירה" onPress={onClose} />
              </Row>
              <View style={{ gap: 14 }}>{children}</View>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Empty({ text }: { text: string }) {
  const t = useTheme();
  return (
    <View style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.border, borderRadius: 18, padding: 18 }}>
      <Txt muted size={14} style={{ textAlign: 'center' }}>{text}</Txt>
    </View>
  );
}

export const money = (n: number) => '₪' + Math.round(n).toLocaleString('he-IL');

const styles = StyleSheet.create({
  maxWidth: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: 16 } as ViewStyle,
});

export type { TextStyle };
