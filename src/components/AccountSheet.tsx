import React, { useEffect, useState } from 'react';
import { Button, Field, Sheet, Txt } from './ui';
import { useAuth } from '../state/AuthProvider';
import { useTheme } from '../state/DataProvider';
import { isValidEmail } from '../lib/validation';

/** Change the account's email or password. */
export function AccountSheet({ mode, onClose }: { mode: 'email' | 'password' | null; onClose: () => void }) {
  const auth = useAuth();
  const t = useTheme();
  const [email, setEmail] = useState('');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; good?: boolean } | null>(null);

  useEffect(() => {
    setEmail('');
    setCurrent('');
    setNext('');
    setMessage(null);
  }, [mode]);

  const saveEmail = async () => {
    if (!isValidEmail(email)) return setMessage({ text: 'כתובת המייל לא תקינה' });
    setBusy(true);
    const r = await auth.changeEmail(email);
    setBusy(false);
    setMessage(r.error ? { text: r.error } : { text: r.info!, good: true });
  };

  const savePassword = async () => {
    if (!current) return setMessage({ text: 'חסרה הסיסמה הנוכחית' });
    setBusy(true);
    const err = await auth.changePassword(current, next);
    setBusy(false);
    setMessage(err ? { text: err } : { text: 'הסיסמה עודכנה ✦', good: true });
    if (!err) {
      setCurrent('');
      setNext('');
    }
  };

  const done = message?.good;

  return (
    <Sheet visible={!!mode} onClose={onClose} title={mode === 'email' ? 'שינוי מייל' : 'שינוי סיסמה'}>
      {mode === 'email' ? (
        <>
          <Txt size={14} muted>המייל הנוכחי: {auth.email}</Txt>
          <Field label="מייל חדש" value={email} onChangeText={(v) => { setEmail(v); setMessage(null); }} keyboardType="email-address" autoCapitalize="none" autoFocus />
        </>
      ) : (
        <>
          <Field label="הסיסמה הנוכחית" value={current} onChangeText={(v) => { setCurrent(v); setMessage(null); }} secure autoCapitalize="none" autoFocus />
          <Field label="סיסמה חדשה" value={next} onChangeText={(v) => { setNext(v); setMessage(null); }} secure autoCapitalize="none" hint="לפחות 8 תווים, עם אות וספרה" />
        </>
      )}
      {message ? <Txt size={14} color={message.good ? t.colors.money : t.danger}>{message.text}</Txt> : null}
      {done ? (
        <Button label="סגירה" onPress={onClose} />
      ) : (
        <Button label={busy ? 'רגע…' : 'שמירה'} disabled={busy} onPress={mode === 'email' ? saveEmail : savePassword} />
      )}
    </Sheet>
  );
}
