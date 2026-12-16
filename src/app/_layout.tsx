import React, { useEffect } from 'react';
import { ActivityIndicator, I18nManager, Platform, Pressable, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts, Rubik_400Regular, Rubik_500Medium, Rubik_700Bold, Rubik_800ExtraBold } from '@expo-google-fonts/rubik';
import { AuthProvider, useAuth } from '../state/AuthProvider';
import { DataProvider, useData } from '../state/DataProvider';
import { LoginScreen, NewPasswordScreen } from '../screens/LoginScreen';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { THEMES } from '../theme/themes';
import { UpdateBanner } from '../components/UpdateBanner';

// The whole app is Hebrew, right to left.
I18nManager.allowRTL(true);
if (!I18nManager.isRTL && Platform.OS !== 'web') I18nManager.forceRTL(true);

/**
 * Shown instead of closing the app if a screen throws. Plain components only:
 * the error may have come from the data or theme providers themselves.
 */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  const t = THEMES.light;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 }}>
      <Text style={{ fontSize: 20, fontWeight: '700', color: t.text, textAlign: 'center' }}>משהו השתבש</Text>
      <Text style={{ fontSize: 15, color: t.muted, textAlign: 'center' }}>המידע שלך שמור. אפשר לנסות שוב.</Text>
      <Pressable
        accessibilityRole="button"
        onPress={retry}
        style={{ backgroundColor: t.accent, borderRadius: 999, paddingHorizontal: 24, minHeight: 48, justifyContent: 'center' }}
      >
        <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 16 }}>לנסות שוב</Text>
      </Pressable>
      <Text style={{ fontSize: 11, color: t.muted, textAlign: 'center', writingDirection: 'ltr' }}>{String(error?.message ?? error)}</Text>
    </View>
  );
}

function Splash() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: THEMES.light.bg }}>
      <ActivityIndicator color={THEMES.light.accent} size="large" />
    </View>
  );
}

function AppBody() {
  const { data, ready, theme } = useData();
  if (!ready) return <Splash />;
  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      {data.settings.onboarded ? (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }} />
      ) : (
        <OnboardingScreen />
      )}
    </>
  );
}

function Gate() {
  const auth = useAuth();
  if (auth.loading) return <Splash />;
  if (auth.recovering) return <NewPasswordScreen />;
  if (!auth.userId) return <LoginScreen />;
  return (
    <DataProvider key={auth.userId} userId={auth.userId} cloud={auth.mode === 'cloud'}>
      <AppBody />
    </DataProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Rubik_400Regular, Rubik_500Medium, Rubik_700Bold, Rubik_800ExtraBold });

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.dir = 'rtl';
      document.documentElement.lang = 'he';
      document.title = 'Orbit';
    }
  }, []);

  return (
    <SafeAreaProvider>
      {fontsLoaded ? <UpdateBanner /> : null}
      {fontsLoaded && process.env.EXPO_PUBLIC_CHANNEL === 'preview' ? <PreviewLabel /> : null}
      {fontsLoaded ? (
        <AuthProvider>
          <Gate />
        </AuthProvider>
      ) : (
        <Splash />
      )}
    </SafeAreaProvider>
  );
}

/** Marks the preview site (unreleased work), so it is never mistaken for the app. */
function PreviewLabel() {
  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: '#F59E0B' }}>
      <Text style={{ fontFamily: 'Rubik_700Bold', fontSize: 12, color: '#1F1300', textAlign: 'center', paddingVertical: 3 }}>
        גרסת ניסיון – לא שוחררה עדיין
      </Text>
    </SafeAreaView>
  );
}
