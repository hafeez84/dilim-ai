import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/Button';
import { Screen, ScreenTitle } from '@/components/Screen';
import { config } from '@/lib/config';
import { askPermission } from '@/lib/notifications';
import { DEFAULT_MEAL_TIMES, PRE_MEAL_MINUTES, shiftTime, WEIGH_IN } from '@/lib/reminderPlan';
import { colors, radius, space, typography } from '@/theme/tokens';

// Board 15: the app icon in the sample notifications.
const ICON = 36;
const ICON_MARK = 24;
const ICON_RADIUS = 10;
const TEXT_GAP = 3;

const toToday = () => router.dismissTo('/');

/**
 * Board 15 Bildirim, asked once after the trial starts (FR-161; the trigger comes with story 7,
 * D36). The explanation comes first, then the system's own dialog (board 73, FR-041): allowed
 * leads on to the meal times (board 13), refused back to Today.
 */
export default function NotificationsScreen() {
  const { t } = useTranslation('setup');
  const [asking, setAsking] = useState(false);
  const allow = async () => {
    setAsking(true);
    const granted = await askPermission().catch(() => false);
    if (granted) router.replace('/setup/meal-times');
    else toToday();
  };
  return (
    <Screen
      back={{ label: t('common:actions.back'), onPress: toToday }}
      footer={
        <View style={styles.actions}>
          <Button label={t('notifications.allow')} onPress={() => void allow()} loading={asking} />
          <Button label={t('common:actions.notNow')} variant="text" onPress={toToday} />
        </View>
      }
    >
      <ScreenTitle title={t('notifications.title')} subtitle={t('notifications.subtitle', { minutes: PRE_MEAL_MINUTES })} />
      {/* The two reminders as they will look, with the default dinner time (board 13 comes next). */}
      <View style={styles.samples}>
        <Sample
          time={shiftTime(DEFAULT_MEAL_TIMES.dinner, -PRE_MEAL_MINUTES).time}
          text={t('reminders:notification.pre_meal.dinner', { minutes: PRE_MEAL_MINUTES })}
        />
        <Sample time={t('notifications.weighInWhen', { time: WEIGH_IN.time })} text={t('reminders:notification.weigh_in')} />
      </View>
    </Screen>
  );
}

function Sample({ time, text }: { time: string; text: string }) {
  return (
    <View style={styles.sample}>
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
    </View>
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
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.card,
  },
  icon: { width: ICON, height: ICON, alignItems: 'center', justifyContent: 'center', borderRadius: ICON_RADIUS, backgroundColor: colors.accent },
  sampleText: { flex: 1, gap: TEXT_GAP },
  sampleHead: { flexDirection: 'row', justifyContent: 'space-between', gap: space.lg },
  app: { ...typography.noteStrong, color: colors.text },
  time: { ...typography.note, lineHeight: typography.noteStrong.lineHeight, color: colors.textMuted },
  body: { ...typography.bodySmall, color: colors.textSoft },
});
