import React, { useState } from 'react';
import { ScrollView, Text, TextInput, Pressable, View, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../state/AuthProvider';
import { buildTheme, DEFAULT_THEME } from '../theme/themes';
import { FONT } from '../components/ui';

// The login screen lives outside the data provider (no user yet), so it uses
// the default theme directly instead of the themed UI components.
const t = buildTheme(DEFAULT_THEME, null);

export function LoginScreen() {
  const auth = useAuth();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.includes('@')) return setMessage('כתבי כתובת מייל');
    if (password.length < 6) return setMessage('הסיסמה צריכה להיות לפחות 6 תווים');
    setBusy(true);
    setMessage(null);
    const err = mode === 'in' ? await auth.signIn(email, password) : await auth.signUp(email, password);
    setBusy(false);
    if (err) setMessage(err);
  };

  const input = {
    minHeight: 52, borderRadius: 14, paddingHorizontal: 14, fontSize: 16, fontFamily: FONT.regular, color: t.text,
    backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.border, writingDirection: 'rtl' as const,
  };
  const label = { fontFamily: FONT.medium, fontSize: 14, color: t.text, writingDirection: 'rtl' as const };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center', gap: 18 }}>
          <View style={{ alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <View style={{ width: 84, height: 84, borderRadius: 42, borderWidth: 1.5, borderColor: t.border, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.accent }} />
            </View>
            <Text style={{ fontFamily: FONT.black, fontSize: 40, color: t.text }}>Orbit</Text>
            <Text style={{ fontFamily: FONT.regular, fontSize: 16, color: t.muted, textAlign: 'center' }}>
              כל החיים שלך במסלול אחד
            </Text>
          </View>

          <View style={{ flexDirection: 'row', backgroundColor: t.surfaceAlt, borderRadius: 999, padding: 4 }}>
            {(['in', 'up'] as const).map((m) => (
              <Pressable
                key={m}
                accessibilityRole="button"
                accessibilityState={{ selected: mode === m }}
                onPress={() => { setMode(m); setMessage(null); }}
                style={{ flex: 1, minHeight: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: mode === m ? t.surface : 'transparent' }}
              >
                <Text style={{ fontFamily: FONT.bold, fontSize: 15, color: mode === m ? t.text : t.muted }}>
                  {m === 'in' ? 'התחברות' : 'הרשמה'}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={{ gap: 6 }}>
            <Text style={label}>מייל</Text>
            <TextInput
              accessibilityLabel="מייל"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              style={input}
              placeholder="name@example.com"
              placeholderTextColor={t.muted}
            />
          </View>
          <View style={{ gap: 6 }}>
            <Text style={label}>סיסמה</Text>
            <TextInput
              accessibilityLabel="סיסמה"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              style={input}
              onSubmitEditing={submit}
            />
          </View>

          {message ? (
            <Text style={{ fontFamily: FONT.medium, fontSize: 14, color: message.startsWith('נרשמת') ? t.colors.inbox : t.danger, textAlign: 'center' }}>
              {message}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={submit}
            disabled={busy}
            style={({ pressed }) => ({ minHeight: 54, borderRadius: 18, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center', opacity: pressed || busy ? 0.8 : 1 })}
          >
            {busy ? <ActivityIndicator color={t.onAccent} /> : (
              <Text style={{ fontFamily: FONT.black, fontSize: 17, color: t.onAccent }}>
                {mode === 'in' ? 'כניסה' : 'יצירת חשבון'}
              </Text>
            )}
          </Pressable>

          <Text style={{ fontFamily: FONT.regular, fontSize: 13, color: t.muted, textAlign: 'center' }}>
            המידע שלך נשמר בענן ורק את יכולה לראות אותו
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
