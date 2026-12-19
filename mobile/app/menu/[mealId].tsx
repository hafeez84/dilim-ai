// Board 33 Tarif: a meal of the weekly menu with its dishes, values and the dietitian's note.
// "Menüdeki gibi yedim" logs it as the menu has it and returns to Today; "Yerken tabağı çek" opens
// the camera; "Bu yemeği sevmedim, bir daha önerme" (FR-178) has the meal replaced and shows the
// replacement once it is ready. A meal already logged says so. Every number is the menu's own.
// Development only: `?preset=board` shows the board's dinner without the database, `?preset=logged`
// the same dinner logged.
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { formatNumber, formatWeekdayDate } from '@/lib/format';
import { askMenu, eatAsMenu, errorShown, loadMenuMeal, menuErrorKey, useMenuDone } from '@/lib/menu';
import { itemName, type Food, type MenuMeal, type WeekMenu } from '@/lib/menuWeek';
import { online, showOffline } from '@/lib/offlineQueue';
import { useLang } from '@/lib/onboardingStore';
import { slotName } from '@/lib/ramadan';
import { backToToday } from '@/lib/scanFlow';
import { colors, fontFamily, pills, radius, size, space, typography } from '@/theme/tokens';

const HERO_HEIGHT = 240;
const HERO_ICON = 64;
const ITEM_ROW = 46;
const DISLIKE_HEIGHT = 36;
const when = { fontFamily: fontFamily[500], fontSize: 13, lineHeight: 16.9 };
const title = { ...typography.greeting, lineHeight: 27.6 };
const kcal = { ...typography.figure, lineHeight: 26 };
const noteTitle = { ...typography.itemTitle, lineHeight: 19.6 };
const noteText = { ...typography.bodySmall, lineHeight: 21 };

type Loaded = { meal: MenuMeal; menuId: string; foods: Map<string, Food>; loggedMealId: string | null };

export default function MenuMealScreen() {
  const { mealId, preset } = useLocalSearchParams<{ mealId: string; preset?: string }>();
  const board = __DEV__ && (preset === 'board' || preset === 'logged');
  const [loaded, setLoaded] = useState<Loaded | null>(board && boardMeal ? { ...boardMeal, loggedMealId: preset === 'logged' ? 'logged' : null } : null);
  const [waiting, setWaiting] = useState(false);
  /** The dislike failed without a screen of its own, or while it was prepared: the meal stays. */
  const [error, setError] = useState<'error' | 'limit' | null>(null);

  // Read again on every focus: a meal logged through the camera, or replaced by a change.
  const focused = useIsFocused();
  useEffect(() => {
    if (board || !focused) return;
    let current = true;
    loadMenuMeal({ id: mealId })
      .then((found) => {
        if (!current) return;
        if (found) setLoaded(found);
        else router.back(); // replaced by a change meanwhile
      })
      .catch(() => undefined); // no connection: the hero keeps its back button
    return () => {
      current = false;
    };
  }, [board, mealId, focused]);

  // After "Bu yemeği sevmedim": the replacement, found by day and slot (it may be a new row).
  const meal = loaded?.meal;
  const replaced = (status: WeekMenu['status']) => {
    if (!loaded || !meal) return;
    void loadMenuMeal({ menuId: loaded.menuId, day: meal.day, slot: meal.slot }).then((next) => {
      setWaiting(false);
      setError(status === 'failed' ? 'error' : null);
      if (next) setLoaded(next);
    });
  };
  useMenuDone(loaded?.menuId, waiting && focused, replaced);

  if (!loaded) {
    return (
      <View style={styles.fill}>
        <Hero />
      </View>
    );
  }
  return (
    <MealView
      loaded={loaded}
      waiting={waiting}
      error={error}
      onError={() => setError('error')}
      onDislike={async () => {
        if (board) return;
        setError(null);
        const answer = await askMenu({ action: 'dislike', menu_meal_id: loaded.meal.id });
        // 202 without work to wait for (the meal is not one still to come): read it at once.
        if (answer.ok) return answer.data.status === 'preparing' ? setWaiting(true) : replaced(answer.data.status);
        if (!errorShown(answer.error)) setError(menuErrorKey(answer.error)); // the meal stays as it is
      }}
    />
  );
}

/** The dish's place, with the back button. The app has no drawing per food, so the bowl of the
 * logged meal's screen (board 44) stands in for the board's drawing. The picture runs under the
 * status bar and keeps the board's 240 points, so the screen fits as the board does (D25). */
function Hero() {
  const { t } = useTranslation('menu');
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.hero, { height: HERO_HEIGHT, paddingTop: insets.top }]}>
      <Icon name="bowl" color={colors.textMuted} size={HERO_ICON} />
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel={t('meal.back')}
        style={({ pressed }) => [styles.back, { top: insets.top + space.xxl }, pressed && styles.pressed]}
      >
        <Icon name="back" color={colors.text} size={size.icon} />
      </Pressable>
    </View>
  );
}

type MealViewProps = { loaded: Loaded; waiting: boolean; error: 'error' | 'limit' | null; onError: () => void; onDislike: () => Promise<void> };

function MealView({ loaded, waiting, error, onError, onDislike }: MealViewProps) {
  const { t } = useTranslation('menu');
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState<'ate' | 'dislike' | null>(null);
  const { meal, foods, loggedMealId } = loaded;
  const number = (n: number) => formatNumber(n, lang);
  const weekday = formatWeekdayDate(meal.day, lang).split(',')[0];
  const locked = busy !== null || waiting;

  const ate = async () => {
    setBusy('ate');
    try {
      await eatAsMenu(meal, foods, lang);
      backToToday(); // Today shows the meal; nothing interrupts the user after logging (FR-176)
    } catch (problem) {
      if (!(await online())) showOffline(true);
      else {
        console.warn('menu meal not logged', problem);
        onError();
      }
      setBusy(null);
    }
  };
  const dislike = async () => {
    setBusy('dislike');
    await onDislike();
    setBusy(null);
  };

  return (
    <ScrollView
      style={styles.fill}
      contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, size.screenBottom) }]}
      showsVerticalScrollIndicator={false}
      alwaysBounceVertical={false}
    >
      <Hero />
      <View style={styles.body}>
        <View style={styles.blocks}>
          <View style={styles.titleRow}>
            <View style={styles.titleText}>
              <Text style={styles.when}>{t('meal.when', { day: weekday, slot: slotName(t, `slots.${meal.slot}`, meal.slot) })}</Text>
              <Text style={styles.title} accessibilityRole="header">
                {meal.title}
              </Text>
            </View>
            <Text style={styles.kcal}>
              {number(meal.kcal)} <Text style={styles.kcalUnit}>{t('meal.kcal')}</Text>
            </Text>
          </View>
          {loggedMealId && (
            <View style={styles.pill}>
              <Text style={styles.pillText}>{t('meal.logged')}</Text>
            </View>
          )}
          <View style={styles.items}>
            {meal.items.map((item, i) => {
              const name = itemName(item, foods, lang);
              return (
                <View key={i} style={[styles.item, i < meal.items.length - 1 && styles.itemLine]} accessible>
                  <Text style={styles.itemName}>{item.portion_label ? t('meal.item', { name, portion: item.portion_label }) : name}</Text>
                  <Text style={styles.itemKcal}>{t('kcal', { value: number(item.kcal) })}</Text>
                </View>
              );
            })}
          </View>
          {meal.note && (
            <View style={styles.note}>
              <Text style={styles.noteTitle} accessibilityRole="header">
                {t('meal.note')}
              </Text>
              <Text style={styles.noteText}>{meal.note}</Text>
            </View>
          )}
        </View>
        {/* Logged already: logging it again would count it twice. */}
        {!loggedMealId && (
          <View style={styles.actions}>
            {/* The line the other screens show for an error without a screen of its own (weigh-in, sign-in). */}
            {error && (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {t(error)}
              </Text>
            )}
            {/* The photo is for this meal: the advice is asked for its slot and the meal logged is linked to it. */}
            <Button
              label={t('meal.snap')}
              onPress={() => router.push({ pathname: '/scan', params: { menuMealId: meal.id, slot: meal.slot } })}
              disabled={locked}
            />
            <Button variant="text" label={t('meal.ate')} onPress={() => void ate()} loading={busy === 'ate'} disabled={locked} />
            <Pressable
              onPress={() => void dislike()}
              disabled={locked}
              accessibilityRole="button"
              accessibilityState={{ busy: busy === 'dislike' || waiting }}
              style={({ pressed }) => [styles.dislike, pressed && styles.pressed]}
            >
              {busy === 'dislike' || waiting ? (
                <ActivityIndicator color={colors.textMuted} />
              ) : (
                <Text style={styles.dislikeText}>{t('meal.dislike')}</Text>
              )}
            </Pressable>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

/** Board 33's dinner on the story day (development only). */
const boardMeal: Loaded | null = __DEV__
  ? {
      menuId: 'preset',
      foods: new Map(),
      loggedMealId: null,
      meal: {
        id: 'preset',
        day: '2026-12-28',
        slot: 'dinner',
        title: 'Izgara köfte ve taze fasulye',
        kcal: 650,
        note: 'Köfteyi yağsız tavada ya da ızgarada pişir. Fasulyeye bir yemek kaşığından fazla zeytinyağı koyma.',
        items: (
          [
            ['Izgara köfte', '4 adet (120 g)', 120, 320],
            ['Zeytinyağlı taze fasulye', '200 g', 200, 180],
            ['Cacık', '1 kase', 200, 90],
            ['Tam buğday ekmeği', '1 ince dilim', 25, 60],
          ] as const
        ).map(([name, portion_label, grams, kcal]) => ({ food_id: null, name, portion_label, grams, kcal, protein_g: 0, carbs_g: 0, fat_g: 0 })),
      },
    }
  : null;

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.canvas },
  pressed: { opacity: 0.8 },
  hero: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dialog },
  back: {
    position: 'absolute',
    left: size.screenSide,
    width: size.touch,
    height: size.touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.canvas,
  },
  content: { flexGrow: 1 },
  body: { flexGrow: 1, justifyContent: 'space-between', gap: space.x4, paddingTop: space.x3, paddingHorizontal: size.screenSide },
  blocks: { gap: space.xxl },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.lg },
  titleText: { flexShrink: 1, gap: space.xs },
  when: { ...when, color: colors.textMuted },
  title: { ...title, color: colors.text },
  kcal: { ...kcal, flexShrink: 0, color: colors.text },
  kcalUnit: { ...typography.itemTitle, letterSpacing: 0, color: colors.textMuted },
  pill: { alignSelf: 'flex-start', paddingVertical: space.xs, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: pills.all.background },
  pillText: { ...typography.noteStrong, color: pills.all.color },
  items: {
    paddingVertical: space.xxs,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.card,
  },
  item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg, minHeight: ITEM_ROW },
  itemLine: { borderBottomWidth: 1, borderColor: colors.line },
  itemName: { ...typography.bodySmallStrong, flexShrink: 1, color: colors.text },
  itemKcal: { ...typography.itemTitle, flexShrink: 0, color: colors.text },
  note: { gap: space.md },
  noteTitle: { ...noteTitle, color: colors.textMuted },
  noteText: { ...noteText, color: colors.textSoft },
  actions: { gap: space.md },
  error: { ...typography.note, textAlign: 'center', color: colors.carbs },
  dislike: { minHeight: DISLIKE_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  dislikeText: { fontFamily: fontFamily[500], fontSize: 14, lineHeight: 18.2, textAlign: 'center', color: colors.textMuted },
});
