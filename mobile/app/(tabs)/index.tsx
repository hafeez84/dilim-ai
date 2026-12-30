// Board 21 Bugun2 (Today), board 27 BugunBos (the first day) and board 102 BugunKilitli (no trial or
// subscription after the free first advice), under the theme of the day (T141): the season's
// drawing over the top and inside the calorie card (boards 21, 28 to 30), the city's weather in the
// date line, and a first sentence for the weather or the season on the next-meal card. In Ramadan
// mode (story 10, D78) the day is sahur, iftar and the evening snack, under their Ramadan names.
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { CalorieSummary } from '@/components/CalorieSummary';
import { Card } from '@/components/Card';
import { ListToday } from '@/components/list/ListToday';
import { UnfinishedListCard } from '@/components/list/UnfinishedListCard';
import { Icon, type IconName } from '@/components/Icon';
import { MacroBars } from '@/components/MacroBars';
import { MealRow } from '@/components/MealRow';
import { Enter, Leave, Pressable, Pulse, placeholder } from '@/components/Motion';
import { Notice } from '@/components/Notice';
import { RenewalCard } from '@/components/RenewalCard';
import { useTodayState, type Today } from '@/lib/day';
import { pendingListPhoto, useActiveList } from '@/lib/list';
import { formatNumber, formatWeekdayDate } from '@/lib/format';
import { GLASS_ML } from '@/lib/logView';
import { useLang } from '@/lib/onboardingStore';
import { slotName } from '@/lib/ramadan';
import { firstPaywall, refreshSubscription, useLocked, useSubscription, useYearlyPrice } from '@/lib/purchases';
import { refusal } from '@/lib/refusal';
import { PARAMS, season as seasonOf, themeFor, waterGoal } from '@/lib/rules';
import { useSession } from '@/lib/session';
import { useLook, useSeasonDish } from '@/lib/weather';
import { firstSentence, type Condition } from '@/lib/weatherView';
import { seasonArt, useMotion } from '@/theme/seasons';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

/** Today starts 36 points below the status bar (board 21), not 16 like the other screens. */
const TOP = 36;
const HEADER_HEIGHT = 48;
const PILL_PADDING_Y = 3;
const WEATHER_ICON = 14;
const DATE_MIN_SCALE = 0.8;

const conditionIcon: Record<Condition, IconName> = { snow: 'snowflake', rain: 'cloudRain', clear: 'sun', cloudy: 'cloud' };

export default function TodayScreen() {
  const { now } = useLocalSearchParams<{ now?: string }>();
  const { today, failed, retry } = useTodayState(now);
  const lock = usePaywall();
  const list = useActiveList();
  useKeptListPhoto();
  // Until the stored copy or the database answers (well under a second): the day's shapes, pulsing (D131).
  if ((!today && !failed) || (today && list === undefined)) return <TodayLoading />;
  // The first load failed with nothing stored: board 128, with the way to load again (D91).
  if (!today) return <TodayFailed onRetry={retry} />;
  // A user who follows their dietitian's list (boards 174, 179; D152, D153).
  if (list) return <ListToday today={today} list={list} onLogged={retry} />;
  return <TodayView today={today} lock={lock} />;
}

let keptPhotoOffered = false;

/** D154 (2): a list photographed in the onboarding is read once the account exists (board 171).
 * Offered once per run, so going back from the reading screen does not send it again. */
function useKeptListPhoto() {
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused || keptPhotoOffered) return;
    void pendingListPhoto().then((uri) => {
      if (!uri || keptPhotoOffered) return;
      keptPhotoOffered = true;
      router.push('/list/reading');
    });
  }, [focused]);
}

/** Board 128: nothing to show and the load failed; "Tekrar dene" loads the day again. */
function TodayFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation('today');
  return (
    <Notice icon="alert" title={t('failed.title')} text={t('failed.text')}>
      <Button label={t('failed.retry')} onPress={onRetry} />
    </Notice>
  );
}

/** Today's layout as plain shapes while the day loads (D131): header, the day card, the next meal, two meals. */
function TodayLoading() {
  const insets = useSafeAreaInsets();
  return (
    <Pulse style={[styles.screen, styles.content, { paddingTop: insets.top + TOP }]}>
      <View style={styles.header}>
        <View style={styles.greeting}>
          <View style={[placeholder, loading.date]} />
          <View style={[placeholder, loading.hello]} />
        </View>
        <View style={styles.headerEnd}>
          <View style={[placeholder, loading.streak]} />
          <View style={[placeholder, loading.avatar]} />
        </View>
      </View>
      <View style={[placeholder, loading.dayCard]} />
      <View style={[placeholder, loading.next]} />
      <View style={styles.meals}>
        <View style={[placeholder, loading.title]} />
        {[0, 1].map((i) => (
          <View key={i} style={loading.meal}>
            <View style={[placeholder, loading.thumb]} />
            <View style={[placeholder, loading.line]} />
          </View>
        ))}
      </View>
    </Pulse>
  );
}

/**
 * Whether the AI features are locked (board 102: the free first advice is used and no trial or
 * subscription is open, FR-081), read again on every focus. Opens the screen of a refused AI call
 * over Today (the trial screen, board 20, or the privacy screen, board 64: refusal.ts), and the
 * trial screen once by itself after the first advice; never again by itself (spec.md US7 scenario 6). After a guarantee claim (`claimed`, D70) nothing can be
 * bought back: no card offers the trial, and the trial screen sends the user to board 113.
 */
function usePaywall(): Lock {
  const focused = useIsFocused();
  const userId = useSession().session?.user.id;
  const locked = useLocked();
  const { access, row } = useSubscription();
  const claimed = access === 'claimed';
  const due = useSyncExternalStore(refusal.subscribe, refusal.due);

  useEffect(() => {
    if (focused) void refreshSubscription();
  }, [focused]);

  useEffect(() => {
    if (!focused || !userId) return;
    if (due) {
      refusal.take();
      if (due === '/paywall') void firstPaywall(userId); // the trial screen has been seen now
      router.push(due);
    } else if (locked && !claimed) {
      void firstPaywall(userId).then((first) => first && router.push('/paywall'));
    }
  }, [focused, due, locked, claimed, userId]);

  // A trial or subscription ran before (it has a start): the card offers subscribing, not a trial
  // (board 123), as the stores give one trial.
  return !locked ? 'open' : claimed ? 'closed' : row?.started_at ? 'renew' : 'offer';
}

/** `offer`: board 102; `renew`: board 123; `closed`: after a guarantee claim, no card (D70). */
type Lock = 'open' | 'offer' | 'renew' | 'closed';

function TodayView({ today, lock }: { today: Today; lock: Lock }) {
  const { t } = useTranslation('today');
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const email = useSession().session?.user.email;
  const number = (n: number) => formatNumber(n, lang);
  const { name, firstDay } = today;
  // Sign-up asks no name (D17): then the greeting goes without one and the circle shows the
  // first letter of the e-mail address.
  const initial = (name ?? email ?? '').charAt(0).toLocaleUpperCase(lang);
  const greeting = firstDay ? (name ? t('welcome', { name }) : t('welcomeNoName')) : name ? t('hello', { name }) : t('helloNoName');
  const percent = today.target > 0 ? Math.round((today.eaten / today.target) * 100) : 0;
  const snap = () => router.push('/scan');

  // The theme of the day; until the settings are known (well under a second), the base look.
  const look = useLook();
  const moving = useMotion(look?.weather_motion ?? false);
  const weather = look?.weather ?? null;
  const theme = look ? themeFor(today.date, weather?.condition ?? null, look.theme) : null;
  const Layer = theme ? seasonArt[theme.season] : null;
  const date = formatWeekdayDate(today.date, lang);
  // A season picked by hand comes without the weather (themeFor): then the date alone, as with no city.
  const weatherLine = theme?.weather && weather ? t('theme:weather', { temp: number(weather.temp_c), condition: t(`theme:conditions.${weather.condition}`) }) : null;
  // The first sentence follows the real season and weather, whatever look was picked.
  const season = seasonOf(today.date);
  const seasonDish = useSeasonDish(today.date, season === 'autumn');
  const nextBody = (slot: string, budget: number) => {
    const first = firstSentence(slot, season, weather, PARAMS.hotDayHighC, seasonDish);
    if (!first) return t('next.body', { budget: number(budget) });
    const extra = weather ? (waterGoal(weather.high_c) - waterGoal(null)) / GLASS_ML : 0;
    const sentence = t(`theme:first.${first}`, { temp: number(weather?.high_c ?? 0), glasses: number(extra) });
    return t('theme:first.body', { first: sentence, budget: number(budget) });
  };

  // Board 102 or 123 while locked, nothing after a guarantee claim, board 27 on the first day, then the next meal.
  const nextCard =
    lock === 'offer' || lock === 'renew' ? (
      <LockedCard renew={lock === 'renew'} />
    ) : lock === 'closed' ? null : firstDay ? (
      <NextCard title={t('first.title')} body={t('first.body')} snapLabel={t('snap')} onSnap={snap} />
    ) : (
      today.next && (
        <NextCard
          title={t(today.ramadan ? `ramadan:next.${today.next.slot}` : `next.${today.next.slot}`)}
          time={today.next.time}
          body={nextBody(today.next.slot, today.next.budget)}
          snapLabel={t('snap')}
          onSnap={snap}
        />
      )
    );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + TOP }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Behind everything that follows; it takes no touch and no reader focus. */}
      {Layer && <Layer part="top" top={insets.top} moving={moving} />}
      <View style={styles.header}>
        <View style={styles.greeting}>
          {theme && weather && weatherLine ? (
            <View style={styles.dateRow}>
              <Icon name={conditionIcon[weather.condition]} color={colors.season[theme.season]} size={WEATHER_ICON} />
              {/* One line as on the boards; a long weekday and month (German) shrink it a little. */}
              <Text style={[styles.date, styles.weatherDate, { color: colors.season[theme.season] }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={DATE_MIN_SCALE}>
                {t('theme:dateLine', { date, weather: weatherLine })}
              </Text>
            </View>
          ) : (
            <Text style={styles.date}>{date}</Text>
          )}
          <Text style={styles.hello} accessibilityRole="header" numberOfLines={1}>
            {greeting}
          </Text>
        </View>
        <View style={styles.headerEnd}>
          <Pressable
            onPress={() => router.push('/badges')}
            accessibilityRole="button"
            accessibilityLabel={today.streak > 0 ? t('streak.label', { count: today.streak }) : t('streak.none')}
            style={[styles.streak]}
          >
            <Icon name="flame" color={today.streak > 0 ? colors.accentInk : colors.textMuted} size={14} />
            <Text style={[styles.streakText, today.streak === 0 && styles.muted]}>
              {t(today.streak === 1 ? 'streak.one' : 'streak.other', { count: today.streak })}
            </Text>
          </Pressable>
          <Pressable onPress={() => router.push('/profile')} accessibilityRole="button" accessibilityLabel={t('profile')} style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </Pressable>
        </View>
      </View>

      {/* Board 21 links the whole card to the day's details (board 54). */}
      <Enter>
      <Card
        style={[styles.dayCard, theme && { borderColor: colors.seasonLine[theme.season] }]}
        onPress={() => router.push({ pathname: '/day/[date]', params: { date: today.date } })}
        accessibilityLabel={t('day:open')}
      >
        {Layer && <Layer part="card" moving={moving} />}
        <CalorieSummary
          eaten={today.eaten}
          left={today.left}
          target={today.target}
          lang={lang}
          labels={{ eaten: t('eaten'), left: t('left'), target: t('target') }}
          accessibilityLabel={today.eaten > 0 ? t('ring', { percent }) : t('ringNone')}
        />
        <MacroBars
          eaten={today.macros.eaten}
          target={today.macros.target}
          labels={{ protein: t('macros.protein'), carbs: t('macros.carbs'), fat: t('macros.fat') }}
          unit={t('macros.unit')}
          lang={lang}
        />
      </Card>
      </Enter>

      <UnfinishedListCard />
      <RenewalCard />

      {/* It leaves once the day's last meal is logged; the meals below slide up into its place. */}
      <Leave gap={styles.content.gap}>{nextCard && <Enter index={1}>{nextCard}</Enter>}</Leave>

      {/* No meals yet: no section; the card above says what to do (board 27, D139). */}
      {today.meals.length > 0 && (
        <Enter index={2} style={styles.meals}>
          <Text style={styles.mealsTitle} accessibilityRole="header">
            {t('meals')}
          </Text>
          {today.meals.map((meal) => (
            // A meal logged while Today stays open enters by itself; the others stay where they are.
            <Enter key={meal.id}>
              <MealRow
                title={meal.title}
                subtitle={t('mealSubtitle', { slot: slotName(t, `slots.${meal.slot}`, meal.slot, today.ramadan), time: meal.time })}
                trailing={t('kcal', { value: number(meal.kcal) })}
                onPress={() => router.push({ pathname: '/meal/[id]', params: { id: meal.id } })}
              />
            </Enter>
          ))}
        </Enter>
      )}
    </ScrollView>
  );
}

type NextCardProps = { title: string; time?: string; body: string; snapLabel: string; onSnap: () => void };

/** The lime card: the next meal with its time and budget (board 21) or the first meal (board 27). */
function NextCard({ title, time, body, snapLabel, onSnap }: NextCardProps) {
  return (
    <View style={styles.next}>
      <View style={styles.nextText}>
        <View style={styles.nextTop}>
          <Text style={styles.nextTitle}>{title}</Text>
          {time !== undefined && (
            <View style={styles.timePill}>
              <Text style={styles.timeText}>{time}</Text>
            </View>
          )}
        </View>
        <Text style={styles.nextBody}>{body}</Text>
      </View>
      <Pressable onPress={onSnap} accessibilityRole="button" style={[styles.snap]}>
        <Icon name="camera" color={colors.accentInk} size={size.icon} />
        <Text style={styles.snapText}>{snapLabel}</Text>
      </Pressable>
    </View>
  );
}

/** Board 102: the AI features wait for the trial; logging by hand stays free. Board 123 (`renew`)
 * after a trial or subscription has ended: subscribing again, with the yearly plan's full amount. */
function LockedCard({ renew }: { renew: boolean }) {
  const { t } = useTranslation('subscription');
  const price = useYearlyPrice(useLang(), renew);
  const key = renew ? 'renew' : 'locked';
  return (
    <View style={styles.locked}>
      <View style={styles.nextText}>
        <Text style={styles.lockedTitle}>{t(`${key}.title`)}</Text>
        {(!renew || price) && <Text style={styles.lockedBody}>{t(`${key}.body`, { price })}</Text>}
      </View>
      <Pressable onPress={() => router.push('/paywall')} accessibilityRole="button" style={[styles.lockedButton]}>
        <Text style={styles.lockedButtonText}>{t(`${key}.start`)}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { gap: space.lg, paddingHorizontal: size.screenSide, paddingBottom: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, minHeight: HEADER_HEIGHT },
  greeting: { flexShrink: 1, gap: space.xs },
  date: { ...typography.caption, color: colors.textMuted },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  weatherDate: { flexShrink: 1 },
  hello: { ...typography.greeting, color: colors.text },
  headerEnd: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    height: size.touch,
    paddingHorizontal: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  streakText: { ...typography.label, color: colors.text },
  muted: { color: colors.textMuted },
  avatar: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  avatarText: { fontFamily: fontFamily[700], fontSize: 16, lineHeight: 20, color: colors.onAccent },
  dayCard: { gap: space.xl, overflow: 'hidden' },
  next: { gap: space.lg, padding: space.xxl, borderRadius: radius.card, backgroundColor: colors.accent },
  nextText: { gap: space.xs },
  nextTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  nextTitle: { ...typography.heading, letterSpacing: -0.18, flexShrink: 1, color: colors.onAccent },
  timePill: { paddingVertical: PILL_PADDING_Y, paddingHorizontal: space.ml, borderRadius: radius.pill, backgroundColor: colors.canvas },
  timeText: { ...typography.label, color: colors.accentInk },
  nextBody: { ...typography.bodySmallStrong, color: colors.onAccent },
  snap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    minHeight: size.touch,
    borderRadius: radius.controlSmall,
    backgroundColor: colors.canvas,
  },
  snapText: { ...typography.buttonSecondary, color: colors.text },
  locked: {
    gap: space.lg,
    padding: space.xxl,
    borderWidth: size.borderSelected,
    borderColor: colors.selectedLine,
    borderRadius: radius.card,
    backgroundColor: colors.selected,
  },
  lockedTitle: { ...typography.heading, letterSpacing: -0.18, color: colors.text },
  lockedBody: { ...typography.bodySmall, color: colors.textSoft },
  lockedButton: { alignItems: 'center', justifyContent: 'center', minHeight: size.touch, borderRadius: radius.controlSmall, backgroundColor: colors.accent },
  lockedButtonText: { ...typography.buttonSecondary, color: colors.onAccent },
  meals: { gap: space.xs },
  mealsTitle: { ...typography.itemTitle, marginBottom: space.xxs, color: colors.text },
});

// The placeholders' sizes: the lines of the header, the day card with ring and bars (board 21's
// 150-point ring, 16 padding, three bars), the next-meal card and two meal rows.
const DAY_CARD_HEIGHT = 266;
const NEXT_CARD_HEIGHT = 154;
const THUMB = 40;
const loading = StyleSheet.create({
  date: { width: 150, height: 12 },
  hello: { width: 190, height: 24 },
  streak: { width: 72, height: size.touch, borderRadius: radius.pill },
  avatar: { width: size.touch, height: size.touch, borderRadius: radius.pill },
  dayCard: { height: DAY_CARD_HEIGHT, borderRadius: radius.card },
  next: { height: NEXT_CARD_HEIGHT, borderRadius: radius.card },
  title: { width: 100, height: 14, marginBottom: space.sm },
  meal: { flexDirection: 'row', alignItems: 'center', gap: space.lg, height: 50 },
  thumb: { width: THUMB, height: THUMB },
  line: { flex: 1, height: 14 },
});
