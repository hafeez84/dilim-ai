// Board 37 Rozetler: the streak (the database's streak()), this week's logged days (day_totals)
// and the six badges of FR-065 (the view `badges`).
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { BADGES, loadBadges, loadLoggedDays, loadStreak, loadToday, useFocusLoad, type Badge } from '@/lib/progress';
import { weekDots } from '@/lib/progressView';
import { addDays, mondayOf } from '@/lib/rules';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

// Board 37's sizes that the tokens do not have.
const HEADER_GAP = 16;
const DAY = 26;
const MARK = 48;
const streakFigure = { fontFamily: fontFamily[700], fontSize: 64, lineHeight: 64, letterSpacing: -2.56 };
const inARow = { fontFamily: fontFamily[600], fontSize: 18, lineHeight: 22 };
const dayLabel = { fontFamily: fontFamily[500], fontSize: 11, lineHeight: 13 };
/** The figure in a badge's circle: "7" 18, "30" 16, "1 kg" and "5 kg" 15. */
const markSize: Partial<Record<Badge, number>> = { streak_7: 18, streak_30: 16, first_kg: 15, lost_5kg: 15 };
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

async function load(userId: string) {
  const today = await loadToday(userId);
  const monday = mondayOf(today);
  const [streak, badges, logged] = await Promise.all([loadStreak(today), loadBadges(), loadLoggedDays(monday, addDays(monday, 6))]);
  return { streak, badges, week: weekDots(monday, today, logged) };
}

export default function BadgesScreen() {
  const { t } = useTranslation('progress');
  const data = useFocusLoad(load);
  const back = { label: t('back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/progress')) };
  if (!data) return <Screen back={back} title={t('badges.title')} headerGap={HEADER_GAP}>{null}</Screen>;

  const earned = BADGES.filter((b) => data.badges[b]).length;
  const loggedDays = data.week.flatMap((d, i) => (d.logged ? [t(`badges.long.${WEEK[i] ?? 'mon'}`)] : []));
  return (
    <Screen back={back} title={t('badges.title')} headerGap={HEADER_GAP}>
      <View style={styles.blocks}>
        <View style={styles.streakCard}>
          <View style={styles.streakRow}>
            <Text style={styles.streak}>{data.streak}</Text>
            <Text style={styles.inARow}>{t('badges.inARow')}</Text>
          </View>
          <View
            style={styles.week}
            accessible
            accessibilityRole="image"
            accessibilityLabel={loggedDays.length > 0 ? t('badges.week', { days: loggedDays.join(', ') }) : t('badges.weekNone')}
          >
            {data.week.map((day, i) => (
              <View key={day.date} style={styles.day}>
                <Text style={styles.dayLabel}>{t(`badges.short.${WEEK[i] ?? 'mon'}`)}</Text>
                <View style={day.logged ? styles.dotOn : styles.dotOff} />
              </View>
            ))}
          </View>
          <Text style={styles.hint}>{t('badges.hint')}</Text>
        </View>

        <Text style={styles.count} accessibilityRole="header">
          {t('badges.count', { count: earned, total: BADGES.length })}
        </Text>
        <View style={styles.grid}>
          {BADGES.map((badge) => {
            const on = data.badges[badge];
            const name = t(`badges.names.${badge}`);
            const color = on ? colors.onAccent : colors.textMuted;
            return (
              <View key={badge} style={[styles.badge, on ? styles.badgeOn : styles.badgeOff]} accessible accessibilityLabel={t(on ? 'badges.earned' : 'badges.notEarned', { name })}>
                <View style={[styles.mark, { backgroundColor: on ? colors.accent : colors.line }]}>
                  {badge === 'first_plate' ? (
                    <Icon name="camera" color={color} size={24} />
                  ) : badge === 'portion_master' ? (
                    <Icon name="check" color={color} size={24} />
                  ) : (
                    <Text style={[styles.markText, { fontSize: markSize[badge], color }]}>{t(`badges.marks.${badge}`)}</Text>
                  )}
                </View>
                <Text style={[styles.name, !on && styles.nameOff]}>{name}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: space.xxl },
  streakCard: {
    alignItems: 'center',
    gap: space.xl,
    paddingVertical: 22,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  streakRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  streak: { ...streakFigure, color: colors.accentInk },
  inARow: { ...inARow, color: colors.text },
  week: { alignSelf: 'stretch', flexDirection: 'row', gap: space.sm },
  day: { flex: 1, alignItems: 'center', gap: space.sm },
  dayLabel: { ...dayLabel, color: colors.textMuted },
  dotOn: { width: DAY, height: DAY, borderRadius: radius.pill, backgroundColor: colors.accent },
  dotOff: { width: DAY, height: DAY, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.lineStrong, borderRadius: radius.pill },
  hint: { ...typography.note, textAlign: 'center', color: colors.textMuted },
  count: { ...typography.itemTitle, color: colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.ml },
  badge: { flexBasis: '30%', flexGrow: 1, alignItems: 'center', gap: space.md, paddingVertical: space.xxl, paddingHorizontal: space.md, borderRadius: radius.panel },
  badgeOn: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  badgeOff: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.lineStrong },
  mark: { width: MARK, height: MARK, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  markText: { fontFamily: fontFamily[700] },
  name: { ...typography.noteStrong, lineHeight: 16.9, textAlign: 'center', color: colors.text },
  nameOff: { fontFamily: fontFamily[500], color: colors.textMuted },
});
