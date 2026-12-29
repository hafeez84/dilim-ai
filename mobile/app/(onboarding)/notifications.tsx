import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/Button';
import { Rise } from '@/components/Onboarding';
import { Screen, ScreenTitle } from '@/components/Screen';
import { config } from '@/lib/config';
import { askPermission } from '@/lib/notifications';
import { useQuestion } from '@/lib/onboardingStore';
import { DEFAULT_MEAL_TIMES, PRE_MEAL_MINUTES, shiftTime, WEIGH_IN } from '@/lib/reminderPlan';
import { cardShadow, colors, radius, space, typography } from '@/theme/tokens';

// Board 15: the app icon in the sample notifications.
const ICON = 36;
const ICON_MARK = 24;
const ICON_RADIUS = 10;
const TEXT_GAP = 3;
/** The samples slide down 14 points as they fade in, 120 ms apart. */
const SAMPLE_DELAY = 120;

/**
 * Board 15 Bildirim in the onboarding (FR-161): the explanation, then the system's own dialog
 * (board 73, FR-041). Allowed or not, the flow goes on to board 151; the reminders are scheduled
 * once the plan is saved (useReminders in app/_layout.tsx).
 */
export default function NotificationsScreen() {
  const { t } = useTranslation('setup');
  const { answers, back, progress, advance } = useQuestion('notifications');
  const [asking, setAsking] = useState(false);
  const dinner = (answers.mealTimes ?? DEFAULT_MEAL_TIMES).dinner;
  const allow = async () => {
    setAsking(true);
    await askPermission().catch(() => false);
    setAsking(false);
    advance({});
  };
  return (
    <Screen
      back={back}
      progress={progress}
      footer={
        <View style={styles.actions}>
          <Button label={t('notifications.allow')} onPress={() => void allow()} loading={asking} />
          <Button label={t('common:actions.notNow')} variant="text" onPress={() => advance({})} />
        </View>
      }
    >
      <ScreenTitle title={t('notifications.title')} subtitle={t('notifications.subtitle', { minutes: PRE_MEAL_MINUTES })} />
      {/* The two reminders as they will look, with the dinner time chosen on board 13. */}
      <View style={styles.samples}>
        <Sample
          time={shiftTime(dinner, -PRE_MEAL_MINUTES).time}
          text={t('reminders:notification.pre_meal.dinner', { minutes: PRE_MEAL_MINUTES })}
        />
        <Sample time={t('notifications.weighInWhen', { time: WEIGH_IN.time })} text={t('reminders:notification.weigh_in')} delay={SAMPLE_DELAY} />
      </View>
    </Screen>
  );
}

function Sample({ time, text, delay = 0 }: { time: string; text: string; delay?: number }) {
  return (
    <Rise delay={delay} style={styles.sample}>
      <View style={styles.icon}>
        <BrandMark size={ICON_MARK} onAccent />
      </View>
      <View style={styles.sampleText}>
        <View style={styles.sampleHead}>
          <Text style={styles.app}>{config.productName}</Text>
          <Text style={styles.time}>{time}</Text>
        </View>
        <Text style={styles.body}>{text}</Text>
      </View>
    </Rise>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space.md },
  samples: { gap: space.ml },
  sample: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.lg,
    paddingVertical: space.xl,
    paddingHorizontal: space.xxl,
    borderRadius: radius.panel,
    backgroundColor: colors.card,
    ...cardShadow,
  },
  icon: { width: ICON, height: ICON, alignItems: 'center', justifyContent: 'center', borderRadius: ICON_RADIUS, backgroundColor: colors.accent },
  sampleText: { flex: 1, gap: TEXT_GAP },
  sampleHead: { flexDirection: 'row', justifyContent: 'space-between', gap: space.lg },
  app: { ...typography.noteStrong, color: colors.text },
  time: { ...typography.note, lineHeight: typography.noteStrong.lineHeight, color: colors.textMuted },
  body: { ...typography.bodySmall, color: colors.textSoft },
});
