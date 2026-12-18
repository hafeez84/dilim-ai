// Board 21 Bugun2 (Today) and board 27 BugunBos (the first day), in the brand's base look: the
// season themes, the snow and the weather in the date line come with story 9 (T141).
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CalorieSummary } from '@/components/CalorieSummary';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { MacroBars } from '@/components/MacroBars';
import { MealRow } from '@/components/MealRow';
import { useToday, type Today } from '@/lib/day';
import { formatNumber, formatWeekdayDate } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { useSession } from '@/lib/session';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

/** Today starts 36 points below the status bar (board 21), not 16 like the other screens. */
const TOP = 36;
const HEADER_HEIGHT = 48;
const EMPTY_HEIGHT = 96;
const PILL_PADDING_Y = 3;

export default function TodayScreen() {
  const { now } = useLocalSearchParams<{ now?: string }>();
  const today = useToday(now);
  // Until the stored copy or the database answers (well under a second) the canvas stays empty.
  if (!today) return <View style={styles.screen} />;
  return <TodayView today={today} />;
}

function TodayView({ today }: { today: Today }) {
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

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + TOP }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.greeting}>
          <Text style={styles.date}>{formatWeekdayDate(today.date, lang)}</Text>
          <Text style={styles.hello} accessibilityRole="header" numberOfLines={1}>
            {greeting}
          </Text>
        </View>
        <View style={styles.headerEnd}>
          <Pressable
            onPress={() => router.push('/badges')}
            accessibilityRole="button"
            accessibilityLabel={today.streak > 0 ? t('streak.label', { count: today.streak }) : t('streak.none')}
            style={({ pressed }) => [styles.streak, pressed && styles.pressed]}
          >
            <Icon name="flame" color={today.streak > 0 ? colors.accent : colors.textMuted} size={14} />
            <Text style={[styles.streakText, today.streak === 0 && styles.muted]}>
              {t(today.streak === 1 ? 'streak.one' : 'streak.other', { count: today.streak })}
            </Text>
          </Pressable>
          {/* T132 opens the profile (board 55, app/profile/index.tsx) from here. */}
          <View style={styles.avatar} accessible accessibilityLabel={t('profile')}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
        </View>
      </View>

      {/* Board 21 links the whole card to the day's details (board 54). */}
      <Card
        style={styles.dayCard}
        onPress={() => router.push({ pathname: '/day/[date]', params: { date: today.date } })}
        accessibilityLabel={t('day:open')}
      >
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

      {firstDay ? (
        <NextCard title={t('first.title')} body={t('first.body')} snapLabel={t('snap')} onSnap={snap} />
      ) : (
        today.next && (
          <NextCard
            title={t(`next.${today.next.slot}`)}
            time={today.next.time}
            body={t('next.body', { budget: number(today.next.budget) })}
            snapLabel={t('snap')}
            onSnap={snap}
          />
        )
      )}

      <View style={today.meals.length > 0 ? styles.meals : styles.mealsEmpty}>
        <Text style={[styles.mealsTitle, today.meals.length > 0 && styles.mealsTitleGap]} accessibilityRole="header">
          {t('meals')}
        </Text>
        {today.meals.length > 0 ? (
          today.meals.map((meal) => (
            <MealRow
              key={meal.id}
              title={meal.title}
              subtitle={t('mealSubtitle', { slot: t(`slots.${meal.slot}`), time: meal.time })}
              trailing={t('kcal', { value: number(meal.kcal) })}
              onPress={() => router.push({ pathname: '/meal/[id]', params: { id: meal.id } })}
            />
          ))
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{t('empty')}</Text>
          </View>
        )}
      </View>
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
      <Pressable onPress={onSnap} accessibilityRole="button" style={({ pressed }) => [styles.snap, pressed && styles.pressed]}>
        <Icon name="camera" color={colors.accent} size={size.icon} />
        <Text style={styles.snapText}>{snapLabel}</Text>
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
  dayCard: { gap: space.xl },
  next: { gap: space.lg, padding: space.xxl, borderRadius: radius.card, backgroundColor: colors.accent },
  nextText: { gap: space.xs },
  nextTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  nextTitle: { ...typography.heading, letterSpacing: -0.18, flexShrink: 1, color: colors.onAccent },
  timePill: { paddingVertical: PILL_PADDING_Y, paddingHorizontal: space.ml, borderRadius: radius.pill, backgroundColor: colors.canvas },
  timeText: { ...typography.label, color: colors.accent },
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
  pressed: { opacity: 0.8 },
  meals: { gap: space.xs },
  mealsEmpty: { gap: space.md },
  mealsTitle: { ...typography.itemTitle, color: colors.text },
  mealsTitleGap: { marginBottom: space.xxs },
  empty: {
    minHeight: EMPTY_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.x4,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
    borderRadius: radius.panel,
  },
  emptyText: { ...typography.bodySmall, textAlign: 'center', color: colors.textMuted },
});
