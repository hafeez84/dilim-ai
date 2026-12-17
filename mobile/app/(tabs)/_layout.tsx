import { Tabs } from 'expo-router';

import { colors } from '@/theme/tokens';

// Placeholder: the tab bar of board 21 comes with the Today screen.
export default function TabsLayout() {
  return (
    <Tabs tabBar={() => null} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.canvas } }}>
      <Tabs.Screen name="index" />
    </Tabs>
  );
}
