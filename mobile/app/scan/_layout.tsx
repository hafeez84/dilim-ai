import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';

// The plate flow (user story 2): camera 22, tips 40, analysing 23, questions 100, advice 24,
// correction 42, over target 43, failed 41 and the daily limit 90. The flow's state lives in
// src/lib/scanFlow.ts.
export default function ScanLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }} />;
}
