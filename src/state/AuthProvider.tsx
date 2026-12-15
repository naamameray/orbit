import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { appUrl, openedFromRecoveryLink, supabase } from '../lib/supabase';
import { passwordProblem } from '../lib/validation';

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
  /** Sends a reset link. Returns an error message or null. */
  sendReset(email: string): Promise<string | null>;
  /** True after the user arrived from a reset link and must choose a new password. */
  recovering: boolean;
  setNewPassword(password: string): Promise<string | null>;
  cancelRecovery(): void;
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
  if (m.includes('rate limit') || m.includes('security purposes')) return 'יותר מדי ניסיונות – חכי דקה ונסי שוב';
  if (m.includes('same as the old') || m.includes('different from the old')) return 'הסיסמה החדשה צריכה להיות שונה מהקודמת';
  if (m.includes('weak') || m.includes('pwned') || m.includes('leaked')) return 'הסיסמה הזאת חלשה או דלפה בעבר – בחרי אחרת';
  return 'משהו השתבש: ' + message;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(!!supabase);
  const [recovering, setRecovering] = useState(openedFromRecoveryLink);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
    });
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
      const problem = passwordProblem(password);
      if (problem) return problem;
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: appUrl() },
      });
      if (error) return hebrewError(error.message);
      if (!data.session) return 'נרשמת! שלחנו לך מייל אישור – אשרי אותו ואז התחברי';
      return null;
    },
    async signOut() {
      await supabase?.auth.signOut();
    },
    async sendReset(email) {
      if (!supabase) return null;
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: appUrl() });
      return error ? hebrewError(error.message) : null;
    },
    recovering,
    async setNewPassword(password) {
      if (!supabase) return null;
      const problem = passwordProblem(password);
      if (problem) return problem;
      const { error } = await supabase.auth.updateUser({ password });
      if (error) return hebrewError(error.message);
      setRecovering(false);
      return null;
    },
    cancelRecovery() {
      setRecovering(false);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
