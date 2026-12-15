import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

interface AuthState {
  /** 'cloud' when a Supabase project is configured, else 'local'. */
  mode: 'cloud' | 'local';
  loading: boolean;
  session: Session | null;
  /** Id the data is stored under: the signed-in user, or "local". */
  userId: string | null;
  email: string | null;
  signIn(email: string, password: string): Promise<string | null>;
  signUp(email: string, password: string): Promise<string | null>;
  signOut(): Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

/** Supabase error messages, in Hebrew. */
function hebrewError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'המייל או הסיסמה לא נכונים';
  if (m.includes('already registered')) return 'כבר יש חשבון עם המייל הזה – נסי להתחבר';
  if (m.includes('password should be')) return 'הסיסמה צריכה להיות לפחות 6 תווים';
  if (m.includes('email not confirmed')) return 'צריך לאשר את המייל – בדקי את תיבת הדואר';
  if (m.includes('valid email') || m.includes('invalid format')) return 'כתובת המייל לא תקינה';
  if (m.includes('network') || m.includes('fetch')) return 'אין חיבור לאינטרנט';
  return 'משהו השתבש: ' + message;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(!!supabase);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const value: AuthState = {
    mode: supabase ? 'cloud' : 'local',
    loading,
    session,
    userId: supabase ? session?.user.id ?? null : 'local',
    email: session?.user.email ?? null,
    async signIn(email, password) {
      if (!supabase) return null;
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      return error ? hebrewError(error.message) : null;
    },
    async signUp(email, password) {
      if (!supabase) return null;
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
      if (error) return hebrewError(error.message);
      if (!data.session) return 'נרשמת! שלחנו לך מייל אישור – אשרי אותו ואז התחברי';
      return null;
    },
    async signOut() {
      await supabase?.auth.signOut();
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
