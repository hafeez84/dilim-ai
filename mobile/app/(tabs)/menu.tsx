// Board 32 Menu: this week's menu day by day, the changes left and "Değiştir" with the sheet of
// board 78; board 92 while a menu is prepared (the status is read until it is ready, only while the
// tab is open) and board 91 once the week's three changes are used. A user without a menu who was
// never asked is sent to the exclusions question first (board 12, FR-161). Every calorie number is
// the menu's own (weekly_menus.target_kcal, menu_meals.kcal). Development only: `?preset=board`,
// `used`, `preparing`, `sheet`, `failed`, `logged`, `error` or `sheet-error` (tap "Menüyü değiştir")
// show the boards' week without the database.
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, ScrollView, StyleSheet, Text, View, useAnimatedValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Pressable, Pulse, placeholder } from '@/components/Motion';
import { Sheet } from '@/components/Sheet';
import { formatLongDate, formatNumber, type Lang } from '@/lib/format';
import { askMenu, errorShown, loadWeek, menuErrorKey, menuToday, useMenuDone, type Week } from '@/lib/menu';
import { CHANGES_PER_WEEK, changesLeft, mealsOf, renewsOn, weekDays, type MenuMeal, type WeekMenu } from '@/lib/menuWeek';
import { useLang } from '@/lib/onboardingStore';
import { slotName } from '@/lib/ramadan';
import { mondayOf } from '@/lib/rules';
import { useSession } from '@/lib/session';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Board 32 starts 20 points below the status bar (D25).
const TOP = 20;
const DAY_HEIGHT = 60;
const ROW_HEIGHT = 64;
const THUMB = 44;
const SPINNER = 72;
const SPINNER_STROKE = 6;
/** Board 92's text is at most 300 wide and the block sits 40 points above the middle. */
const PREPARING_TEXT_WIDTH = 300;
const PREPARING_LIFT = 40;
const PILL_PADDING_Y = 6;
/** Text of the unavailable "Değiştir" (board 91), as Button's disabled text. */
const DISABLED_TEXT = '#7B8380';
const subtitleText = { ...typography.note, lineHeight: 18.2 };
const rowText = { ...typography.note, lineHeight: 16.9 };
const dayNumber = { ...typography.button, lineHeight: 19.2 };
const preparingText = { ...typography.body, lineHeight: 22.5 };
const sheetText = { ...typography.bodySmallStrong, lineHeight: 19.6 };
const dayKeys = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

export default function MenuTab() {
  const { preset } = useLocalSearchParams<{ preset?: string }>();
  return __DEV__ && preset ? <PresetMenu preset={preset} /> : <LiveMenu />;
}

function LiveMenu() {
  const { timeZone } = useSession();
  const today = menuToday(timeZone);
  const weekStart = mondayOf(today);
  const focused = useIsFocused();
  // Undefined until the first answer; 'failed' when the first menu could not be prepared.
  const [shown, setShown] = useState<Week | 'failed' | undefined>(undefined);
  const [renews, setRenews] = useState<string | null>(null);
  /** The user's change failed while it was prepared: the menu that is there stays, and they are told. */
  const [problem, setProblem] = useState<'error' | 'limit' | null>(null);
  /** The exclusions question was opened from here: it is asked once (FR-161). */
  const asked = useRef(false);
  /** A change was accepted and is being prepared. */
  const changing = useRef(false);

  /** This week's menu, asked for when there is none; undefined when the screen should stay. */
  const fetchWeek = useCallback(async (): Promise<Week | 'failed' | undefined> => {
    try {
      const first = await loadWeek(weekStart);
      if (first.week) return first.week;
      if (!first.asked && !asked.current) {
        asked.current = true;
        router.push('/setup/exclusions'); // it asks for the first menu; back here, board 92 shows
        return undefined;
      }
      // Asked before (or the question was left), and no menu this week: ask for it, with the
      // exclusions already on the profile (D46).
      const answer = await askMenu({ action: 'generate' });
      if (!answer.ok) return errorShown(answer.error) ? undefined : 'failed';
      return (await loadWeek(weekStart)).week ?? 'failed';
    } catch {
      return undefined; // no connection: what is on screen stays
    }
  }, [weekStart]);
  const refresh = useCallback(
    () =>
      void fetchWeek().then((next) => {
        if (!next) return;
        setShown(next);
        if (next !== 'failed' && changing.current && next.menu.status !== 'preparing') {
          changing.current = false;
          setProblem(next.menu.status === 'failed' ? 'error' : null);
        }
      }),
    [fetchWeek],
  );

  useEffect(() => {
    if (focused) refresh();
  }, [focused, refresh]);
  const week = shown === 'failed' ? null : shown;
  useMenuDone(week?.menu.id, focused && week?.menu.status === 'preparing', refresh);

  /** Null when the sheet should close (success or handled). Otherwise the error line to show: an
   * error without a screen of its own. The menu stays as it was in every case but success. */
  const change = async (): Promise<'error' | 'limit' | null> => {
    setProblem(null);
    const answer = await askMenu({ action: 'change' });
    if (answer.ok) {
      changing.current = true;
      // 202 with `ready`: nothing was left to change this week; read the menu at once.
      if (answer.data.status === 'preparing') {
        setShown((w) => (w && w !== 'failed' ? { ...w, menu: { ...w.menu, status: 'preparing', updated_at: new Date().toISOString() } } : w));
      } else refresh();
      return null;
    }
    if (answer.error.code === 'no_changes_left') {
      const date = answer.error.data.renews_on;
      setRenews(typeof date === 'string' ? date : renewsOn(weekStart));
      return null;
    }
    return errorShown(answer.error) ? null : menuErrorKey(answer.error);
  };

  if (shown === undefined) return <MenuLoading />;
  return (
    <MenuScreen
      weekStart={weekStart}
      today={today}
      week={week ?? null}
      failed={shown === 'failed'}
      renews={renews}
      problem={problem}
      onChange={change}
      // The first menu failed: ask for it again (the function decides whether a failed one may be
      // replaced), then read what is there.
      onRetry={() => void askMenu({ action: 'generate' }).then((answer) => (answer.ok || !errorShown(answer.error)) && refresh())}
      openMeal={(meal) => router.push({ pathname: '/menu/[mealId]', params: { mealId: meal.id } })}
    />
  );
}

/** Board 32's layout as plain shapes while the week loads (D131): title, the seven days, a day's meals, the changes card. */
function MenuLoading() {
  const insets = useSafeAreaInsets();
  return (
    <Pulse style={[styles.screen, { paddingTop: insets.top + TOP }]}>
      <View style={styles.header}>
        <View style={[placeholder, loading.title]} />
        <View style={[placeholder, loading.subtitle]} />
      </View>
      <View style={styles.content}>
        <View style={styles.days}>
          {Array.from({ length: 7 }, (_, i) => (
            <View key={i} style={[placeholder, loading.day]} />
          ))}
        </View>
        <View style={[placeholder, loading.meals]} />
        <View style={[placeholder, loading.changes]} />
      </View>
    </Pulse>
  );
}

type MenuScreenProps = {
  weekStart: string;
  today: string;
  /** Null while the first menu is asked for. */
  week: Week | null;
  /** The first menu could not be prepared (no board draws this; see the report of T088). */
  failed: boolean;
  /** From `no_changes_left`; otherwise the next Monday once the changes are used. */
  renews: string | null;
  /** The last change failed while it was prepared: the error line under the changes. */
  problem: 'error' | 'limit' | null;
  /** Resolves to the error line to show, or null to close the sheet (success or handled). */
  onChange: () => Promise<'error' | 'limit' | null>;
  onRetry: () => void;
  openMeal: (meal: MenuMeal) => void;
  sheetOpen?: boolean;
};

function MenuScreen({ weekStart, today, week, failed, renews, problem, onChange, onRetry, openMeal, sheetOpen = false }: MenuScreenProps) {
  const { t } = useTranslation('menu');
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const days = weekDays(weekStart);
  const [picked, setPicked] = useState<string | null>(null);
  const [sheet, setSheet] = useState(sheetOpen);
  const [busy, setBusy] = useState(false);
  const [sheetError, setSheetError] = useState<'error' | 'limit' | null>(null);
  const day = picked && days.includes(picked) ? picked : days.includes(today) ? today : weekStart;
  const menu = week?.menu;

  // "28 Aralık - 3 Ocak": the long date without its year.
  const noYear = (iso: string) => formatLongDate(iso, lang).replace(/ \d+$/, '');
  const range = t('range', { from: noYear(weekStart), to: noYear(days[6] ?? weekStart) });
  const left = menu ? changesLeft(menu.changes_used) : 0;
  const preparing = menu?.status === 'preparing' || (!menu && !failed);
  const meals = menu ? mealsOf(menu.meals, day) : [];
  // A day the server built in Ramadan mode has sahur and iftar; its evening snack is "Ara öğün".
  const fasting = meals.some((m) => m.slot === 'iftar' || m.slot === 'sahur');

  const confirm = async () => {
    setBusy(true);
    setSheetError(null);
    const line = await onChange();
    setBusy(false);
    if (line) setSheetError(line);
    else setSheet(false);
  };
  const openSheet = () => {
    setSheetError(null);
    setSheet(true);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + TOP }]}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {t('title')}
        </Text>
        <Text style={styles.subtitle}>{menu ? t('subtitle', { range, kcal: formatNumber(menu.target_kcal, lang) }) : range}</Text>
      </View>

      {preparing ? (
        <Preparing />
      ) : !menu || (menu.status === 'failed' && menu.meals.length === 0) ? (
        <Failed onRetry={onRetry} />
      ) : (
        <ScrollView style={styles.fill} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} alwaysBounceVertical={false}>
          <View style={styles.days}>
            {days.map((d, i) => {
              const on = d === day;
              return (
                <Pressable
                  key={d}
                  onPress={() => setPicked(d)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={formatLongDate(d, lang)}
                  style={[styles.day, on ? styles.dayOn : styles.dayOff]}
                >
                  <Text style={[on ? typography.tabCurrent : typography.tab, { color: on ? colors.onAccent : colors.textMuted }]}>{t(`days.${dayKeys[i] ?? 'mon'}`)}</Text>
                  <Text style={[dayNumber, { fontFamily: fontFamily[on ? 700 : 600], color: on ? colors.onAccent : colors.text }]}>{Number(d.slice(8))}</Text>
                </Pressable>
              );
            })}
          </View>

          {meals.length > 0 && (
            <View style={styles.meals}>
              {meals.map((meal, i) => (
                <MealLine
                  key={meal.id}
                  meal={meal}
                  week={week}
                  lang={lang}
                  last={i === meals.length - 1}
                  fasting={fasting}
                  onPress={() => openMeal(meal)}
                />
              ))}
            </View>
          )}

          <ChangesCard left={renews ? 0 : left} renews={renews ?? renewsOn(weekStart)} onPress={openSheet} />
          {problem && <ErrorLine kind={problem} />}
        </ScrollView>
      )}

      <Sheet visible={sheet} onClose={() => setSheet(false)} title={t('sheet.title')} message={t('sheet.message')} gap={space.ml + space.md}>
        <View style={styles.sheetCard}>
          <Text style={styles.sheetText}>{left > 1 ? t('sheet.left', { count: left, after: left - 1 }) : t('sheet.leftLast', { count: left })}</Text>
          <Dots left={left} big />
        </View>
        <View style={styles.sheetActions}>
          {sheetError && <ErrorLine kind={sheetError} />}
          <Button label={t('sheet.confirm')} onPress={() => void confirm()} loading={busy} />
          <Button variant="text" label={t('sheet.cancel')} onPress={() => setSheet(false)} disabled={busy} />
        </View>
      </Sheet>
    </View>
  );
}

function MealLine({ meal, week, lang, last, fasting, onPress }: { meal: MenuMeal; week: Week; lang: Lang; last: boolean; fasting: boolean; onPress: () => void }) {
  const { t } = useTranslation('menu');
  const logged = week.logged.has(meal.id);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.row, !last && styles.rowLine]}>
      {/* The boards draw each dish; the app has no drawing per food, so the bowl of Today's rows. */}
      <View style={styles.thumb}>
        <Icon name="bowl" color={colors.textMuted} size={size.icon} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{slotName(t, `slots.${meal.slot}`, meal.slot, fasting)}</Text>
        {/* The menu meal's title is the short list of its dishes (the server writes it in the
            user's language); it is also the title the meal gets when it is logged. */}
        <Text style={styles.rowDishes} numberOfLines={1}>
          {meal.title}
        </Text>
      </View>
      {logged && (
        <View style={styles.logged} accessible accessibilityLabel={t('logged')}>
          <Icon name="check" color={colors.onAccent} size={12} strokeWidth={3} />
        </View>
      )}
      <Text style={styles.rowKcal}>{t('kcal', { value: formatNumber(meal.kcal, lang) })}</Text>
    </Pressable>
  );
}

/** "Menüden sıkıldın mı?" with the changes left, or "Bu haftaki hakların bitti" with the renewal. */
function ChangesCard({ left, renews, onPress }: { left: number; renews: string; onPress: () => void }) {
  const { t } = useTranslation('menu');
  const usedUp = left === 0;
  const [, month = '1', day = '1'] = renews.split('-');
  return (
    <View style={styles.changes}>
      <View style={styles.changesText}>
        <Text style={styles.changesTitle}>{t(usedUp ? 'change.usedUp' : 'change.title')}</Text>
        <View style={styles.changesLine}>
          <Dots left={left} />
          <Text style={styles.changesNote}>
            {usedUp ? t(`change.renews.${Number(month)}`, { day: Number(day) }) : t(left === 1 ? 'change.leftOne' : 'change.left', { count: left })}
          </Text>
        </View>
      </View>
      <Pressable
        onPress={onPress}
        disabled={usedUp}
        accessibilityRole="button"
        accessibilityState={{ disabled: usedUp }}
        style={[styles.changeButton, usedUp && styles.changeButtonOff]}
      >
        <Icon name="refresh" color={usedUp ? DISABLED_TEXT : colors.onAccent} size={size.iconSmall} />
        <Text style={[styles.changeButtonText, usedUp && styles.changeButtonTextOff]}>{t('change.button')}</Text>
      </Pressable>
    </View>
  );
}

/** The line the other screens show for an error without a screen of its own (weigh-in, sign-in). */
function ErrorLine({ kind }: { kind: 'error' | 'limit' }) {
  const { t } = useTranslation('menu');
  return (
    <Text style={styles.error} accessibilityLiveRegion="polite">
      {t(kind)}
    </Text>
  );
}

/** One circle per change: used ones as rings first, then the ones left in lime (boards 32, 78, 91). */
function Dots({ left, big = false }: { left: number; big?: boolean }) {
  const { t } = useTranslation('menu');
  const used = CHANGES_PER_WEEK - left;
  const dot = big ? styles.dotBig : styles.dot;
  return (
    <View style={[styles.dots, big && styles.dotsBig]} accessible accessibilityRole="image" accessibilityLabel={t(`change.dots.${used}`, { total: CHANGES_PER_WEEK })}>
      {Array.from({ length: CHANGES_PER_WEEK }, (_, i) => (
        <View key={i} style={[dot, i < used ? styles.dotUsed : styles.dotLeft]} />
      ))}
    </View>
  );
}

/** Board 92: the turning ring while the menu is prepared. */
function Preparing() {
  const { t } = useTranslation('menu');
  const turn = useAnimatedValue(0);
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 1000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [turn]);
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const r = (SPINNER - SPINNER_STROKE * 2) / 2;
  const c = SPINNER / 2;
  return (
    <View style={styles.centre}>
      <Animated.View style={{ transform: [{ rotate }] }} accessible accessibilityRole="progressbar" accessibilityLabel={t('preparing.label')}>
        <Svg width={SPINNER} height={SPINNER} viewBox={`0 0 ${SPINNER} ${SPINNER}`} fill="none">
          <Circle cx={c} cy={c} r={r} stroke={colors.line} strokeWidth={SPINNER_STROKE} />
          <Path d={`M${c} ${c - r}a${r} ${r} 0 0 1 ${r} ${r}`} stroke={colors.accent} strokeWidth={SPINNER_STROKE} strokeLinecap="round" />
        </Svg>
      </Animated.View>
      <Text style={styles.centreTitle} accessibilityRole="header">
        {t('preparing.title')}
      </Text>
      <Text style={styles.centreText}>{t('preparing.text')}</Text>
      <View style={styles.pill}>
        <Text style={styles.pillText}>{t('preparing.pill')}</Text>
      </View>
    </View>
  );
}

/** The first menu could not be prepared: board 92's place with a retry instead of the ring. */
function Failed({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation('menu');
  return (
    <View style={styles.centre}>
      <Text style={styles.centreTitle} accessibilityRole="header">
        {t('failed.title')}
      </Text>
      <Text style={styles.centreText}>{t('failed.text')}</Text>
      <View style={styles.retry}>
        <Button label={t('failed.retry')} onPress={onRetry} />
      </View>
    </View>
  );
}

// ------------------------------------------------------------------- development presets

/** The story day's week as boards 32, 33, 78, 91 and 92 draw it (Monday 28 December 2026). */
function PresetMenu({ preset }: { preset: string }) {
  const meal = (slot: MenuMeal['slot'], dishes: [string, number][]): MenuMeal => ({
    id: `preset-${slot}`,
    day: '2026-12-28',
    slot,
    title: dishes.map(([name]) => name).join(', '),
    items: dishes.map(([name, kcal]) => ({ food_id: null, name, portion_label: '', grams: 100, kcal, protein_g: 0, carbs_g: 0, fat_g: 0 })),
    kcal: dishes.reduce((sum, [, kcal]) => sum + kcal, 0),
    note: null,
  });
  const menu: WeekMenu = {
    id: 'preset',
    week_start: '2026-12-28',
    target_kcal: 2050,
    changes_used: preset === 'used' ? 3 : 1,
    status: preset === 'preparing' ? 'preparing' : preset === 'failed' ? 'failed' : 'ready',
    updated_at: '2026-12-28T10:00:00Z',
    meals:
      preset === 'failed'
        ? []
        : [
            meal('breakfast', [['Menemen', 280], ['beyaz peynir', 100], ['ekmek', 100]]),
            meal('lunch', [['Mercimek çorbası', 180], ['ızgara tavuk', 280], ['bulgur', 160]]),
            meal('snack', [['Yoğurt', 100], ['ceviz', 80]]),
            meal('dinner', [['Izgara köfte', 320], ['taze fasulye', 180], ['cacık', 150]]),
            meal('evening_snack', [['Yarım simit', 115], ['çay', 5]]),
          ],
  };
  return (
    <MenuScreen
      key={preset}
      weekStart="2026-12-28"
      today="2026-12-28"
      week={{ menu, foods: new Map(), logged: new Map(preset === 'logged' ? [['preset-breakfast', 'logged']] : []) }}
      failed={preset === 'failed'}
      renews={null}
      problem={preset === 'error' ? 'error' : null}
      onChange={() => Promise.resolve(preset === 'sheet-error' ? 'error' : null)}
      onRetry={() => {}}
      openMeal={() => router.push({ pathname: '/menu/[mealId]', params: { mealId: 'preset', preset: 'board' } })}
      sheetOpen={preset === 'sheet' || preset === 'sheet-error'}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: space.xl, paddingHorizontal: size.screenSide, backgroundColor: colors.canvas },
  fill: { flex: 1 },
  content: { gap: space.xl, paddingBottom: space.lg },
  header: { gap: space.xs },
  title: { ...typography.greeting, color: colors.text },
  subtitle: { ...subtitleText, color: colors.textMuted },
  days: { flexDirection: 'row', gap: space.sm },
  day: { flex: 1, height: DAY_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: radius.control },
  dayOn: { backgroundColor: colors.accent },
  dayOff: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  meals: {
    paddingVertical: space.xxs,
    paddingLeft: space.ml,
    paddingRight: space.xl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, height: ROW_HEIGHT },
  rowLine: { borderBottomWidth: 1, borderColor: colors.line },
  thumb: { width: THUMB, height: THUMB, alignItems: 'center', justifyContent: 'center', borderRadius: radius.thumb, backgroundColor: colors.dialog },
  rowText: { flex: 1, minWidth: 0, gap: 3 },
  rowTitle: { ...typography.buttonSecondary, color: colors.text },
  rowDishes: { ...rowText, color: colors.textMuted },
  logged: { width: size.iconSmall, height: size.iconSmall, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  rowKcal: { ...typography.itemTitle, flexShrink: 0, color: colors.text },
  changes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    paddingVertical: space.xl,
    paddingLeft: space.xxl,
    paddingRight: space.xl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  changesText: { flexShrink: 1, gap: space.sm },
  changesTitle: { ...typography.buttonSecondary, color: colors.text },
  changesLine: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  changesNote: { ...rowText, flexShrink: 1, color: colors.textMuted },
  changeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    height: size.touch,
    paddingHorizontal: space.xxl,
    flexShrink: 0,
    borderRadius: radius.controlSmall,
    backgroundColor: colors.accent,
  },
  changeButtonOff: { backgroundColor: colors.line },
  changeButtonText: { ...typography.itemTitle, color: colors.onAccent },
  changeButtonTextOff: { color: DISABLED_TEXT },
  dots: { flexDirection: 'row', gap: space.xs },
  dotsBig: { gap: 5, flexShrink: 0 },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
  dotBig: { width: 12, height: 12, borderRadius: radius.pill },
  dotUsed: { borderWidth: 2, borderColor: colors.lineStrong },
  dotLeft: { backgroundColor: colors.accent },
  sheetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    paddingVertical: space.xl,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.canvas,
  },
  sheetText: { ...sheetText, flexShrink: 1, color: colors.text },
  sheetActions: { gap: space.md },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xxl, paddingBottom: PREPARING_LIFT },
  centreTitle: { ...typography.cardTitle, textAlign: 'center', color: colors.text },
  centreText: { ...preparingText, maxWidth: PREPARING_TEXT_WIDTH, textAlign: 'center', color: colors.textMuted },
  pill: { paddingVertical: PILL_PADDING_Y, paddingHorizontal: space.lg, borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, backgroundColor: colors.card },
  pillText: { fontFamily: fontFamily[500], fontSize: 13, lineHeight: 16.9, color: colors.textMuted },
  retry: { alignSelf: 'stretch' },
  error: { ...typography.note, textAlign: 'center', color: colors.carbs },
});

// The placeholders' sizes: board 32's title lines, day chips, four meal rows and the changes card.
const loading = StyleSheet.create({
  title: { width: 160, height: 24 },
  subtitle: { width: 240, height: 14 },
  day: { flex: 1, height: DAY_HEIGHT, borderRadius: radius.control },
  meals: { height: ROW_HEIGHT * 4 + space.xs, borderRadius: radius.card },
  changes: { height: size.touch + 2 * space.xl, borderRadius: radius.card },
});
