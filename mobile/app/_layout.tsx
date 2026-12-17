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
  const { loading, session, hasProfile } = useSession();
  const ready = (fontsLoaded || fontError !== null) && !loading;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  // The splash stays until the fonts, the stored session and, when signed in, whether the plan is
  // saved are all known.
  if (!ready) return null;

  // Three states. Signed out: the welcome screen, the questions and sign-in/sign-up. Signed in with
  // a saved plan: the tabs. Signed in without one (the plan was never saved, or saving failed):
  // only the questions and the account screen, which saves it (app/(auth)/_layout.tsx narrows
  // this further). While a new sign-in's profile is read (hasProfile null) the user stays where
  // they are. Routes outside every guard (app/dev/, development builds only) are always reachable.
  const signedIn = session !== null;
  const planSaved = signedIn && hasProfile === true;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
      <Stack.Protected guard={!signedIn} redirectTo={planSaved ? '(tabs)' : '(auth)'}>
        <Stack.Screen name="index" />
      </Stack.Protected>
      <Stack.Protected guard={!planSaved}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={planSaved}>
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
    </Stack>
  );
}
