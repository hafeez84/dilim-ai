import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pressable } from '@/components/Motion';
import { Icon, type IconName } from '@/components/Icon';
import { colors, radius, size, space, typography } from '@/theme/tokens';

// Board 21: a 64-point pill 16 points from the edges, tabs 56 high, a 52-point lime add button.
const TAB_HEIGHT = 56;
const ADD = 52;
const TAB_ICON = 22;
/** Gap between a tab's icon and its label. */
const ICON_GAP = 3;

export type Tab = 'today' | 'menu' | 'progress' | 'dietitian';

const icons: Record<Tab, IconName> = { today: 'home', menu: 'calendar', progress: 'chart', dietitian: 'chat' };

type TabBarProps = {
  active: Tab;
  /** "Bugün", "Menü", "İlerleme", "Diyetisyen" */
  labels: Record<Tab, string>;
  /** The centre button's label for screen readers ("Ekle"). */
  addLabel: string;
  /** The bar's label for screen readers ("Ana menü"). */
  accessibilityLabel: string;
  onTabPress: (tab: Tab) => void;
  onAddPress: () => void;
  /** The menu tab is "Listem" for a user who follows their dietitian's list (board 177). */
  list?: boolean;
};

/** Four tabs with the add button in the middle (board 21). */
export function TabBar({ active, labels, addLabel, accessibilityLabel, onTabPress, onAddPress, list = false }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const tab = (key: Tab) => {
    const current = key === active;
    const color = current ? colors.accentInk : colors.textMuted;
    return (
      <Pressable
        key={key}
        onPress={() => onTabPress(key)}
        accessibilityRole="tab"
        accessibilityState={{ selected: current }}
        style={styles.tab}
      >
        <Icon name={list && key === 'menu' ? 'document' : icons[key]} color={color} size={TAB_ICON} />
        <Text style={[current ? typography.tabCurrent : typography.tab, { color }]} numberOfLines={1} adjustsFontSizeToFit>
          {labels[key]}
        </Text>
      </Pressable>
    );
  };
  return (
    <View style={[styles.outer, { paddingBottom: Math.max(insets.bottom, space.xxl) }]}>
      <View style={styles.bar} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
        {tab('today')}
        {tab('menu')}
        <View style={styles.cell}>
          <Pressable
            onPress={onAddPress}
            accessibilityRole="button"
            accessibilityLabel={addLabel}
            style={styles.add}
          >
            <Icon name="plus" color={colors.onAccent} size={24} strokeWidth={2.5} />
          </Pressable>
        </View>
        {tab('progress')}
        {tab('dietitian')}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { paddingHorizontal: space.xxl, backgroundColor: colors.canvas },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: size.tabBar,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  cell: { flex: 1, alignItems: 'center' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: ICON_GAP, minHeight: TAB_HEIGHT, paddingHorizontal: space.xxs },
  add: { width: ADD, height: ADD, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
});
