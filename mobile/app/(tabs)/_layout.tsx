import { router, Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useTranslation } from 'react-i18next';

import { TabBar, type Tab } from '@/components/TabBar';
import { useActiveList } from '@/lib/list';
import { useLocked } from '@/lib/purchases';
import { colors } from '@/theme/tokens';

/** The route of each tab of board 21. */
const routes: Record<Tab, string> = { today: 'index', menu: 'menu', progress: 'progress', dietitian: 'dietitian' };
const tabs = Object.keys(routes) as Tab[];

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <AppTabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.canvas } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="menu" />
      <Tabs.Screen name="progress" />
      <Tabs.Screen name="dietitian" />
    </Tabs>
  );
}

/** Its own component, so that it follows a change of language by itself. While the paid features
 * are locked, the menu and the dietitian open the trial screen instead (board 102); a list user's
 * "Listem" (board 177) is not a paid feature. */
function AppTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation('today');
  const locked = useLocked();
  const list = Boolean(useActiveList());
  return (
    <TabBar
      active={tabs.find((tab) => routes[tab] === state.routes[state.index]?.name) ?? 'today'}
      labels={{ today: t('tabs.today'), menu: list ? t('list:tab') : t('tabs.menu'), progress: t('tabs.progress'), dietitian: t('tabs.dietitian') }}
      list={list}
      addLabel={t('tabs.add')}
      accessibilityLabel={t('tabs.bar')}
      onTabPress={(tab) => {
        if (locked && ((tab === 'menu' && !list) || tab === 'dietitian')) return router.push('/paywall');
        const route = state.routes.find((r) => r.name === routes[tab]);
        if (route) navigateToTab(route.key);
      }}
      onAddPress={() => router.push('/add')}
    />
  );
}
