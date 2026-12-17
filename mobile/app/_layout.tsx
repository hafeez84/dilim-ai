import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import '@/lib/i18n';
import { SessionProvider, useSession } from '@/lib/session';
import { colors, fontFamily } from '@/theme/tokens';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SessionProvider>
      <Routes />
    </SessionProvider>
  );
}

function Routes() {
  const [fontsLoaded, fontError] = useFonts({
    [fontFamily[400]]: Inter_400Regular,
    [fontFamily[500]]: Inter_500Medium,
    [fontFamily[600]]: Inter_600SemiBold,
    [fontFamily[700]]: Inter_700Bold,
  });
  const { loading, session } = useSession();
  const ready = (fontsLoaded || fontError !== null) && !loading;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  // The splash stays until the fonts and the stored session are both read.
  if (!ready) return null;

  // Signed out: the welcome route; signed in: the tabs. Routes outside both guards (app/dev/,
  // development builds only) are reachable either way.
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
      <Stack.Protected guard={!session} redirectTo="(tabs)">
        <Stack.Screen name="index" />
      </Stack.Protected>
      <Stack.Protected guard={!!session} redirectTo="index">
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
    </Stack>
  );
}
