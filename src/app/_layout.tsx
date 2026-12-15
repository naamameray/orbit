import React, { useEffect } from 'react';
import { ActivityIndicator, I18nManager, Platform, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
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
