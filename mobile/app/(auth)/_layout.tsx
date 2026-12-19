import { Stack } from 'expo-router';

import { useSession } from '@/lib/session';
import { colors } from '@/theme/tokens';

// Boards 19, 70, 71 and 72. Sign-in and the e-mail screens are for getting a session: once there is
// one and its plan is known to be missing, they close and the account screen remains, which saves
// the plan (or sends a user without answers to the questions). A saved plan opens the tabs instead
// (app/_layout.tsx).
// The stack opens on the account screen: without this the first route is the alphabetically first
// file, "email", which is closed to a user who has a session but no plan, and the screen stays blank.
export const unstable_settings = { initialRouteName: 'sign-up' };

export default function AuthLayout() {
  const { session, hasProfile } = useSession();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
      <Stack.Screen name="sign-up" />
      <Stack.Protected guard={session === null || hasProfile === null}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="email" />
        <Stack.Screen name="email-code" />
      </Stack.Protected>
    </Stack>
  );
}
