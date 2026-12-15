import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../state/AuthProvider';
import { buildTheme, DEFAULT_THEME } from '../theme/themes';
import { FONT } from '../components/ui';
import { isValidEmail, passwordProblem } from '../lib/validation';

// The login screens live outside the data provider (no user yet), so they use
// the default theme directly instead of the themed UI components.
const t = buildTheme(DEFAULT_THEME, null);

const input = {
  flex: 1, minHeight: 52, paddingHorizontal: 14, fontSize: 16, fontFamily: FONT.regular, color: t.text,
  writingDirection: 'rtl' as const,
};
const box = { flexDirection: 'row' as const, alignItems: 'center' as const, borderRadius: 14, backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.border };
const label = { fontFamily: FONT.medium, fontSize: 14, color: t.text, writingDirection: 'rtl' as const };

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center', gap: 18 }}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Logo({ subtitle }: { subtitle: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 10, marginBottom: 12 }}>
      <View style={{ width: 84, height: 84, borderRadius: 42, borderWidth: 1.5, borderColor: t.border, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.accent }} />
      </View>
      <Text style={{ fontFamily: FONT.black, fontSize: 40, color: t.text }}>Orbit</Text>
      <Text style={{ fontFamily: FONT.regular, fontSize: 16, color: t.muted, textAlign: 'center' }}>{subtitle}</Text>
    </View>
  );
}

function PasswordField({ value, onChange, labelText, isNew, onSubmit }: {
  value: string; onChange: (s: string) => void; labelText: string; isNew: boolean; onSubmit: () => void;
}) {
  const [show, setShow] = useState(false);
  const problem = isNew && value ? passwordProblem(value) : null;
  return (
    <View style={{ gap: 6 }}>
      <Text style={label}>{labelText}</Text>
      <View style={box}>
        <TextInput
          accessibilityLabel={labelText}
          value={value}
          onChangeText={onChange}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoComplete={isNew ? 'new-password' : 'current-password'}
          style={input}
          onSubmitEditing={onSubmit}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={show ? 'הסתרת הסיסמה' : 'הצגת הסיסמה'}
          onPress={() => setShow(!show)}
          style={{ minWidth: 64, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontFamily: FONT.medium, fontSize: 13, color: t.accent }}>{show ? 'הסתרה' : 'הצגה'}</Text>
        </Pressable>
      </View>
      {isNew ? (
        <Text style={{ fontFamily: FONT.regular, fontSize: 13, color: problem ? t.muted : t.colors.inbox, writingDirection: 'rtl' }}>
          {problem ?? '✓ סיסמה טובה'}
        </Text>
      ) : null}
    </View>
  );
}

function Primary({ text, onPress, busy }: { text: string; onPress: () => void; busy: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => ({ minHeight: 54, borderRadius: 18, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center', opacity: pressed || busy ? 0.8 : 1 })}
    >
      {busy ? <ActivityIndicator color={t.onAccent} /> : <Text style={{ fontFamily: FONT.black, fontSize: 17, color: t.onAccent }}>{text}</Text>}
    </Pressable>
  );
}

function Message({ text, good }: { text: string | null; good?: boolean }) {
  if (!text) return null;
  return (
    <Text style={{ fontFamily: FONT.medium, fontSize: 14, lineHeight: 21, color: good ? t.colors.inbox : t.danger, textAlign: 'center' }}>{text}</Text>
  );
}

function LinkText({ text, onPress }: { text: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: FONT.medium, fontSize: 14, color: t.accent }}>{text}</Text>
    </Pressable>
  );
}

export function LoginScreen() {
  const auth = useAuth();
  const [mode, setMode] = useState<'in' | 'up' | 'forgot'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<{ text: string; good?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const switchTo = (m: 'in' | 'up' | 'forgot') => {
    setMode(m);
    setMessage(null);
  };

  const submit = async () => {
    if (!isValidEmail(email)) return setMessage({ text: 'כתובת המייל לא תקינה' });
    if (mode === 'forgot') {
      setBusy(true);
      const err = await auth.sendReset(email);
      setBusy(false);
      return setMessage(err ? { text: err } : { text: 'אם יש חשבון עם המייל הזה, שלחנו אליו קישור לאיפוס הסיסמה. כדאי לבדוק גם בספאם.', good: true });
    }
    if (!password) return setMessage({ text: 'חסרה סיסמה' });
    if (mode === 'up') {
      const problem = passwordProblem(password);
      if (problem) return setMessage({ text: problem });
    }
    setBusy(true);
    setMessage(null);
    const err = mode === 'in' ? await auth.signIn(email, password) : await auth.signUp(email, password);
    setBusy(false);
    if (err) setMessage({ text: err, good: err.startsWith('ההרשמה הצליחה') });
  };

  const emailField = (
    <View style={{ gap: 6 }}>
      <Text style={label}>מייל</Text>
      <View style={box}>
        <TextInput
          accessibilityLabel="מייל"
          value={email}
          onChangeText={(v) => { setEmail(v); setMessage(null); }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          style={input}
          placeholder="name@example.com"
          placeholderTextColor={t.muted}
          onSubmitEditing={submit}
        />
      </View>
    </View>
  );

  if (mode === 'forgot') {
    return (
      <Shell>
        <Logo subtitle="איפוס סיסמה" />
        <Text style={{ fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: t.muted, textAlign: 'center' }}>
          מה המייל שאיתו נרשמת? נשלח אליו קישור לבחירת סיסמה חדשה.
        </Text>
        {emailField}
        <Message text={message?.text ?? null} good={message?.good} />
        <Primary text="שליחת קישור" onPress={submit} busy={busy} />
        <LinkText text="חזרה להתחברות" onPress={() => switchTo('in')} />
      </Shell>
    );
  }

  return (
    <Shell>
      <Logo subtitle="כל החיים שלך במסלול אחד" />
      <View style={{ flexDirection: 'row', backgroundColor: t.surfaceAlt, borderRadius: 999, padding: 4 }}>
        {(['in', 'up'] as const).map((m) => (
          <Pressable
            key={m}
            accessibilityRole="button"
            accessibilityState={{ selected: mode === m }}
            onPress={() => switchTo(m)}
            style={{ flex: 1, minHeight: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: mode === m ? t.surface : 'transparent' }}
          >
            <Text style={{ fontFamily: FONT.bold, fontSize: 15, color: mode === m ? t.text : t.muted }}>
              {m === 'in' ? 'התחברות' : 'הרשמה'}
            </Text>
          </Pressable>
        ))}
      </View>
      {emailField}
      <PasswordField value={password} onChange={(v) => { setPassword(v); setMessage(null); }} labelText="סיסמה" isNew={mode === 'up'} onSubmit={submit} />
      <Message text={message?.text ?? null} good={message?.good} />
      <Primary text={mode === 'in' ? 'כניסה' : 'יצירת חשבון'} onPress={submit} busy={busy} />
      {mode === 'in' ? <LinkText text="שכחתי סיסמה" onPress={() => switchTo('forgot')} /> : null}
      <Text style={{ fontFamily: FONT.regular, fontSize: 13, color: t.muted, textAlign: 'center' }}>
        המידע שלך נשמר בענן, ורק לך יש גישה אליו
      </Text>
    </Shell>
  );
}

/** Shown after opening a password-reset link. */
export function NewPasswordScreen() {
  const auth = useAuth();
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const problem = passwordProblem(password);
    if (problem) return setMessage(problem);
    setBusy(true);
    const err = await auth.setNewPassword(password);
    setBusy(false);
    if (err) setMessage(err);
  };

  return (
    <Shell>
      <Logo subtitle="בחירת סיסמה חדשה" />
      {auth.session ? (
        <>
          <PasswordField value={password} onChange={setPassword} labelText="סיסמה חדשה" isNew onSubmit={submit} />
          <Message text={message} />
          <Primary text="שמירת הסיסמה" onPress={submit} busy={busy} />
        </>
      ) : (
        <>
          <Text style={{ fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: t.muted, textAlign: 'center' }}>
            הקישור כבר לא בתוקף. בקשי קישור חדש ממסך ההתחברות.
          </Text>
          <LinkText text="למסך ההתחברות" onPress={auth.cancelRecovery} />
        </>
      )}
    </Shell>
  );
}
