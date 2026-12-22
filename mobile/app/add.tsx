// Board 39 Ekle: the add sheet over Today. Under the ways to log, the meals the user often eats at
// this time of day (FR-173: `frequent_meals` for the next meal of the day); one tap logs one again,
// so a frequent meal is two taps from Today (the plus, then the row).
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { useToday } from '@/lib/day';
import { frequentMeals, logStored, type FrequentMeal } from '@/lib/foods';
import { formatNumber } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { backToToday, devNow } from '@/lib/scanFlow';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

const SNAP_HEIGHT = 72;
const SNAP_PADDING = 18;
const TILE_HEIGHT = 84;
const FREQUENT_HEIGHT = 52;
const FREQUENT_PLUS = 36;
const frequentHeading = { fontFamily: fontFamily[600], fontSize: 13, lineHeight: 18.2 };
const frequentSubtitle = { fontFamily: fontFamily[400], fontSize: 12, lineHeight: 15.6 };

const tiles: readonly { icon: IconName; color: string; label: string; open: () => void }[] = [
  { icon: 'barcode', color: colors.accent, label: 'barcode', open: () => router.replace('/scan/barcode') },
  // The sheet is a modal that cannot stay under a pushed screen, so the search reopens it on its
  // back button (board 47) when it came from here.
  { icon: 'search', color: colors.accent, label: 'search', open: () => router.replace({ pathname: '/food/search', params: { from: 'add' } }) },
  { icon: 'dumbbell', color: colors.accent, label: 'exercise', open: () => router.replace('/exercise') },
  { icon: 'drop', color: colors.protein, label: 'water', open: () => router.replace('/water') },
];

/** Development only (`?preset=board`): board 39's two rows as drawn (the reference user's dinners
 * differ every day, so the story day has none). */
const BOARD_FREQUENT: FrequentMeal[] = [
  { title: 'Izgara köfte, taze fasulye, cacık', slot: 'dinner', kcal: 650, items: [] },
  { title: 'Mercimek çorbası, ızgara tavuk', slot: 'dinner', kcal: 620, items: [] },
];

export default function AddSheet() {
  const { t } = useTranslation('add');
  const lang = useLang();
  const today = useToday(devNow());
  const { preset } = useLocalSearchParams<{ preset?: string }>();
  const board = __DEV__ && preset === 'board';
  const slot = today ? (today.entrySlot ?? today.next?.slot ?? 'evening_snack') : null;
  const [frequent, setFrequent] = useState<FrequentMeal[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!slot) return;
    let current = true;
    (board ? Promise.resolve(BOARD_FREQUENT) : frequentMeals(slot))
      .then((meals) => {
        if (current) setFrequent(meals);
      })
      .catch(() => undefined); // no connection: the section stays away
    return () => {
      current = false;
    };
  }, [slot, board]);

  const log = (meal: FrequentMeal) => {
    if (busy) return;
    setBusy(true);
    logStored(meal.title, meal.items, meal.slot)
      .then(backToToday)
      .catch(() => setBusy(false)); // nothing logged: the row can be tapped again
  };

  return (
    <Sheet visible onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))} title={t('title')} closeLabel={t('close')} gap={space.xl}>
      <Pressable
        onPress={() => router.replace('/scan')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.snap, pressed && styles.pressed]}
      >
        <Icon name="camera" color={colors.onAccent} size={26} />
        <View style={styles.snapText}>
          <Text style={styles.snapTitle}>{t('snap')}</Text>
          <Text style={styles.snapSubtitle}>{t('snapHint')}</Text>
        </View>
      </Pressable>
      <View style={styles.tiles}>
        {tiles.map((tile) => (
          <Pressable
            key={tile.label}
            onPress={tile.open}
            accessibilityRole="button"
            style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
          >
            <Icon name={tile.icon} color={tile.color} size={22} />
            <Text style={styles.tileText}>{t(tile.label)}</Text>
          </Pressable>
        ))}
      </View>
      {frequent.length > 0 && (
        <View style={styles.frequent}>
          <Text style={styles.frequentHeading}>{t('frequent')}</Text>
          {frequent.map((meal) => (
            <Pressable
              key={meal.title}
              onPress={() => log(meal)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={t('frequentAdd', { title: meal.title })}
              style={({ pressed }) => [styles.frequentRow, pressed && styles.pressed]}
            >
              <View style={styles.frequentText}>
                <Text style={styles.frequentTitle} numberOfLines={1}>
                  {meal.title}
                </Text>
                <Text style={styles.frequentSubtitle}>{t('frequentRow', { kcal: formatNumber(meal.kcal, lang) })}</Text>
              </View>
              <View style={styles.frequentPlus}>
                <Icon name="plus" color={colors.accent} size={size.iconSmall} />
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  snap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xl,
    minHeight: SNAP_HEIGHT,
    paddingHorizontal: SNAP_PADDING,
    borderRadius: radius.panel,
    backgroundColor: colors.accent,
  },
  pressed: { opacity: 0.8 },
  snapText: { flexShrink: 1, gap: space.xxs },
  snapTitle: { fontFamily: fontFamily[700], fontSize: 17, lineHeight: 20.4, color: colors.onAccent },
  snapSubtitle: { ...typography.caption, fontSize: 13, lineHeight: 16.9, color: colors.onAccent },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.ml },
  tile: {
    flexBasis: '40%',
    flexGrow: 1,
    justifyContent: 'center',
    gap: space.md,
    minHeight: TILE_HEIGHT,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.canvas,
  },
  tileText: { ...typography.buttonSecondary, color: colors.text },
  frequent: { gap: space.md },
  frequentHeading: { ...frequentHeading, color: colors.textMuted },
  frequentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    height: FREQUENT_HEIGHT,
    paddingLeft: space.xxl,
    paddingRight: space.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.canvas,
  },
  frequentText: { flexShrink: 1, gap: space.hair },
  frequentTitle: { ...typography.itemTitle, color: colors.text },
  frequentSubtitle: { ...frequentSubtitle, color: colors.textMuted },
  frequentPlus: {
    width: FREQUENT_PLUS,
    height: FREQUENT_PLUS,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.line,
  },
});
