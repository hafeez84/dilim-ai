import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { BrandMark } from '@/components/BrandMark';
import { Screen } from '@/components/Screen';
import { config } from '@/lib/config';
import { localToday } from '@/lib/day';
import { formatWeekdayDate, type Lang } from '@/lib/format';
import { DEFAULT_MEAL_TIMES, PRE_MEAL_MINUTES, shiftTime } from '@/lib/reminderPlan';
import { useSession } from '@/lib/session';
import { cardShadow, colors, fontFamily, radius, space, typography } from '@/theme/tokens';

// Board 155: the clock, the app icon and the gaps of the lock screen.
const CLOCK = { fontFamily: fontFamily[600], fontSize: 84, lineHeight: 84, letterSpacing: -2.52 };
const DATE = { fontFamily: fontFamily[600], fontSize: 17, lineHeight: 22 };
const ICON = 36;
const ICON_MARK = 24;
const ICON_RADIUS = 10;
const BLOCK_GAP = 36;
const SAMPLE_GAP = 18;

/**
 * Board 155 BildirimTon, opened by "Örnekleri gör" on board 58 (D147): the dinner reminder in the
 * women's and the men's wording, at the default dinner time. In English and German both read the
 * neutral line (the tones are Turkish only).
 */
export default function NotificationExamplesScreen() {
  const { t, i18n } = useTranslation('reminders');
  const timeZone = useSession().timeZone;
  const time = shiftTime(DEFAULT_MEAL_TIMES.dinner, -PRE_MEAL_MINUTES).time;
  const date = timeZone ? formatWeekdayDate(localToday(timeZone), i18n.language as Lang) : '';
  return (
    <Screen
      back={{ label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/profile/reminders')) }}
      footer={<Text style={styles.note}>{t('examples.note')}</Text>}
    >
      <View style={styles.blocks}>
        <View style={styles.clock}>
          <Text style={styles.date}>{date}</Text>
          <Text style={styles.time}>{time}</Text>
        </View>
        <View style={styles.samples}>
          {(['female', 'male'] as const).map((tone) => (
            <View key={tone} style={styles.sample}>
              <Text style={styles.pill}>{t(`examples.${tone}`)}</Text>
              <View style={styles.notification}>
                <View style={styles.icon}>
                  <BrandMark size={ICON_MARK} onAccent />
                </View>
                <View style={styles.text}>
                  <View style={styles.head}>
                    <Text style={styles.app}>{config.productName}</Text>
                    <Text style={styles.at}>{time}</Text>
                  </View>
                  <Text style={styles.body}>{t(`tones.${tone}.pre_meal.dinner`, { minutes: PRE_MEAL_MINUTES })}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: BLOCK_GAP },
  clock: { alignItems: 'center', gap: space.xxs },
  date: { ...DATE, color: colors.textSoft },
  time: { ...CLOCK, color: colors.text },
  samples: { gap: SAMPLE_GAP },
  sample: { gap: space.md },
  pill: {
    ...typography.label,
    alignSelf: 'flex-start',
    paddingVertical: space.xs,
    paddingHorizontal: space.ml,
    borderRadius: radius.pill,
    overflow: 'hidden',
    backgroundColor: colors.card,
    color: colors.textSoft,
  },
  notification: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.lg,
    paddingVertical: space.xl,
    paddingHorizontal: space.xxl,
    borderRadius: radius.panel,
    // The board's 82 % white over its gradient; opaque here, on the plain canvas (an Android
    // shadow shows through a translucent card).
    backgroundColor: colors.card,
    ...cardShadow,
  },
  icon: { width: ICON, height: ICON, alignItems: 'center', justifyContent: 'center', borderRadius: ICON_RADIUS, backgroundColor: colors.accent },
  text: { flex: 1, gap: 3 },
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: space.lg },
  app: { ...typography.noteStrong, color: colors.text },
  at: { ...typography.note, lineHeight: typography.noteStrong.lineHeight, color: colors.textMuted },
  body: { ...typography.bodySmall, color: colors.textSoft },
  note: { ...typography.note, paddingHorizontal: space.md, color: colors.textSoft, textAlign: 'center' },
});
