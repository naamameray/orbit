import React, { useEffect, useState } from 'react';
import { Platform, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Txt } from './ui';
import { appUrl } from '../lib/supabase';
import { THEMES } from '../theme/themes';

/** Set by the deploy workflow; empty in development, which turns the check off. */
const BUILD = process.env.EXPO_PUBLIC_BUILD_ID ?? '';

/**
 * The web app installed on a phone keeps the page it loaded, sometimes for
 * days. Each deploy writes version.json; when it differs from the running
 * build, offer a one-tap reload.
 */
export function UpdateBanner() {
  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || !BUILD || typeof document === 'undefined') return;
    const base = appUrl();
    if (!base) return;
    const check = async () => {
      try {
        const res = await fetch(`${base}version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const { build } = (await res.json()) as { build?: string };
        if (build && build !== BUILD) setStale(true);
      } catch {
        // Offline: try again next time.
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    check();
    document.addEventListener('visibilitychange', onVisible);
    const timer = setInterval(check, 10 * 60 * 1000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(timer);
    };
  }, []);

  if (!stale) return null;
  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: THEMES.light.accent }}>
      <Pressable
        accessibilityRole="button"
        onPress={() => window.location.reload()}
        style={{ paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center' }}
      >
        <Txt weight="bold" size={14} color="#FFFFFF">יש גרסה חדשה ✦ לעדכון – לוחצים כאן</Txt>
      </Pressable>
    </SafeAreaView>
  );
}
