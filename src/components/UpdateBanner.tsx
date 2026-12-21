import React, { useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { appUrl } from '../lib/supabase';
import { THEMES } from '../theme/themes';

/** Set by the deploy workflow; empty in development, which turns the check off. */
const BUILD = process.env.EXPO_PUBLIC_BUILD_ID ?? '';
/**
 * The build number of the installed APK (its versionCode, set by the Android
 * workflow). Read from the native side, because the JavaScript now arrives as
 * an in-app update and no longer matches a single APK.
 */
export const ANDROID_BUILD = Number(Constants.nativeBuildVersion ?? process.env.EXPO_PUBLIC_ANDROID_BUILD ?? 0) || 0;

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
 * Downloads the newer APK inside the app and opens Android's install window.
 * Android always asks the person to confirm an install from outside the store.
 */
async function installApk(onProgress: (p: number) => void): Promise<void> {
  const FileSystem = require('expo-file-system/legacy') as typeof import('expo-file-system/legacy');
  const IntentLauncher = require('expo-intent-launcher') as typeof import('expo-intent-launcher');
  const target = `${FileSystem.cacheDirectory}orbit-update.apk`;
  await FileSystem.deleteAsync(target, { idempotent: true });
  const task = FileSystem.createDownloadResumable(APK_URL, target, {}, (d) => {
    if (d.totalBytesExpectedToWrite > 0) onProgress(d.totalBytesWritten / d.totalBytesExpectedToWrite);
  });
  const done = await task.downloadAsync();
  if (!done || done.status !== 200) throw new Error('download failed');
  const uri = await FileSystem.getContentUriAsync(done.uri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: uri,
    type: 'application/vnd.android.package-archive',
    flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
  });
}

/**
 * In-app updates for the Android app: new screens and fixes arrive without
 * installing anything. The app checks on launch and whenever it comes back to
 * the front, downloads in the background, and switches on the next start, or
 * right away with one tap on the banner.
 */
function LiveUpdateBanner() {
  const { isUpdatePending } = Updates.useUpdates();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!Updates.isEnabled) return;
    const pull = async () => {
      try {
        const check = await Updates.checkForUpdateAsync();
        if (check.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // Offline or the server is busy: try again next time.
      }
    };
    const sub = AppState.addEventListener('change', (s) => s === 'active' && pull());
    return () => sub.remove();
  }, []);

  if (!isUpdatePending) return null;
  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: THEMES.light.accent }}>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => {
          setBusy(true);
          Updates.reloadAsync().catch(() => setBusy(false));
        }}
        style={{ paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center' }}
      >
        <Text style={{ fontFamily: 'Rubik_700Bold', fontSize: 14, color: '#FFFFFF', writingDirection: 'rtl' }}>
          {busy ? 'מעדכנים…' : 'גרסה חדשה מוכנה ✦ לוחצים כאן להפעלה מחדש'}
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}

/**
 * Offers a one-tap update. On the web: reload the newer page. In the
 * installed Android app: download the newer APK, which installs over the old
 * one and keeps all data.
 */
export function UpdateBanner() {
  const [stale, setStale] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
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

  const update = () => {
    if (web) return window.location.reload();
    if (progress !== null) return;
    setProgress(0);
    installApk(setProgress)
      .catch(() => Linking.openURL(APK_URL))
      .finally(() => setProgress(null));
  };

  if (!stale) return Platform.OS === 'android' && Updates.isEnabled ? <LiveUpdateBanner /> : null;
  const label = web
    ? 'יש גרסה חדשה ✦ לעדכון – לוחצים כאן'
    : progress !== null
      ? `מורידים את העדכון… ${Math.round(progress * 100)}%`
      : 'יש עדכון לאפליקציה ✦ לוחצים כאן, ואז "התקנה"';
  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: THEMES.light.accent }}>
      <Pressable
        accessibilityRole="button"
        onPress={update}
        style={{ paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center' }}
      >
        {/* Plain Text on purpose: this banner sits outside the data provider, so the themed Txt cannot be used here. */}
        <Text style={{ fontFamily: 'Rubik_700Bold', fontSize: 14, color: '#FFFFFF', writingDirection: 'rtl' }}>
          {label}
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}
