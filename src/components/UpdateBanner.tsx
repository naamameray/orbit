import React, { useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { appUrl } from '../lib/supabase';
import { THEMES } from '../theme/themes';

/** Set by the deploy workflow; empty in development, which turns the check off. */
const BUILD = process.env.EXPO_PUBLIC_BUILD_ID ?? '';
/** Set by the Android workflow: the build number of this APK. */
const ANDROID_BUILD = Number(process.env.EXPO_PUBLIC_ANDROID_BUILD ?? 0);

const RELEASE_API = 'https://api.github.com/repos/naamameray/orbit/releases/tags/android-latest';
const APK_URL = 'https://github.com/naamameray/orbit/releases/latest/download/orbit.apk';

async function webIsStale(): Promise<boolean> {
  const base = appUrl();
  if (!base) return false;
  const res = await fetch(`${base}app-version.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return false;
  const { build } = (await res.json()) as { build?: string };
  return !!build && build !== BUILD;
}

/**
 * The release notes carry "orbit-build: N"; newer N means a newer APK.
 * (Earlier builds looked for another marker and crashed when showing the
 * banner, so the marker changed: they simply never see one.)
 */
async function apkIsStale(): Promise<boolean> {
  const res = await fetch(RELEASE_API, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) return false;
  const { body } = (await res.json()) as { body?: string };
  const latest = Number(/orbit-build: (\d+)/.exec(body ?? '')?.[1] ?? 0);
  return latest > ANDROID_BUILD;
}

/**
 * Offers a one-tap update. On the web: reload the newer page. In the
 * installed Android app: download the newer APK, which installs over the old
 * one and keeps all data.
 */
export function UpdateBanner() {
  const [stale, setStale] = useState(false);
  const web = Platform.OS === 'web';

  useEffect(() => {
    const enabled = web ? !!BUILD && typeof document !== 'undefined' : Platform.OS === 'android' && ANDROID_BUILD > 0;
    if (!enabled) return;
    const check = () => {
      (web ? webIsStale() : apkIsStale()).then((s) => s && setStale(true)).catch(() => {});
    };
    check();
    const timer = setInterval(check, 30 * 60 * 1000);
    if (web) {
      const onVisible = () => document.visibilityState === 'visible' && check();
      document.addEventListener('visibilitychange', onVisible);
      return () => {
        document.removeEventListener('visibilitychange', onVisible);
        clearInterval(timer);
      };
    }
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [web]);

  if (!stale) return null;
  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: THEMES.light.accent }}>
      <Pressable
        accessibilityRole="button"
        onPress={() => (web ? window.location.reload() : Linking.openURL(APK_URL))}
        style={{ paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center' }}
      >
        {/* Plain Text on purpose: this banner sits outside the data provider, so the themed Txt cannot be used here. */}
        <Text style={{ fontFamily: 'Rubik_700Bold', fontSize: 14, color: '#FFFFFF', writingDirection: 'rtl' }}>
          {web ? 'יש גרסה חדשה ✦ לעדכון – לוחצים כאן' : 'יש עדכון לאפליקציה ✦ לוחצים כאן, ואז "התקנה"'}
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}
