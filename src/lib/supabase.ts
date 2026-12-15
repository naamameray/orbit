import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/**
 * The Supabase client, or null when the app runs without a cloud project
 * (local mode: data stays on this device only).
 */
export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          storage: AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          // On the web, links from Supabase emails (password reset) land back in
          // the app with the session in the URL.
          detectSessionInUrl: Platform.OS === 'web',
        },
      })
    : null;

export const cloudEnabled = supabase !== null;

/**
 * True when the page was opened from a password-reset email. Read at startup,
 * before the client strips the tokens from the address bar.
 */
export const openedFromRecoveryLink =
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  /type=recovery/.test(window.location.hash + window.location.search);

/** Where links in Supabase emails should send the user back to. */
export function appUrl(): string | undefined {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
  const base = (Constants.expoConfig?.experiments?.baseUrl ?? '').replace(/\/$/, '');
  return `${window.location.origin}${base}/`;
}
