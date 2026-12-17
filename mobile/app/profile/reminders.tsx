import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Toggle } from '@/components/Toggle';
import { rescheduleReminders } from '@/lib/notifications';
import { EVENING_TIME, MISSED_MEAL_MINUTES, PRE_MEAL_MINUTES, WATER_EVERY_HOURS, WEIGH_IN, type ReminderKind, type Reminders } from '@/lib/reminderPlan';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { colors, radius, size, space, typography } from '@/theme/tokens';

/** The board's order, with the values each second line states (FR-040). */
const rows: readonly [ReminderKind, Record<string, string | number>][] = [
  ['pre_meal', { minutes: PRE_MEAL_MINUTES }],
  ['missed_meal', { minutes: MISSED_MEAL_MINUTES }],
  ['weigh_in', { time: WEIGH_IN.time }],
  ['evening', { time: EVENING_TIME }],
  ['water', { hours: WATER_EVERY_HOURS }],
];
/** Board 58: the link to the meal times is 56 high. */
const LINK_HEIGHT = 56;

/** Board 58 Hatirlatma: each switch writes profiles.reminders and schedules the reminders again. */
export default function RemindersScreen() {
  const { t } = useTranslation('reminders');
  const userId = useSession().session?.user.id;
  const [reminders, setReminders] = useState<Reminders | null>(null);

  useEffect(() => {
    if (!userId) return;
    void supabase
      .from('profiles')
      .select('reminders')
      .eq('id', userId)
      .single()
      .overrideTypes<{ reminders: Reminders }, { merge: false }>()
      .then(({ data }) => data && setReminders(data.reminders));
  }, [userId]);

  const change = async (kind: ReminderKind, on: boolean) => {
    if (!reminders || !userId) return;
    const next = { ...reminders, [kind]: on };
    setReminders(next);
    const { error } = await supabase.from('profiles').update({ reminders: next }).eq('id', userId);
    if (error) return setReminders(reminders); // not saved: the switch goes back
    void rescheduleReminders().catch(() => undefined);
  };

  return (
    <Screen
      // Board 58 is opened from the profile (story 8, T132).
      back={{ label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
      title={t('title')}
      headerGap={space.xxl}
    >
      <View style={styles.blocks}>
        {reminders && (
          <Card style={styles.card}>
            {rows.map(([kind, values], i) => (
              <View key={kind} style={i < rows.length - 1 && styles.divider}>
                <Toggle
                  variant="setting"
                  checked={reminders[kind]}
                  onChange={(on) => void change(kind, on)}
                  label={t(`items.${kind}.label`)}
                  description={t(`items.${kind}.detail`, values)}
                />
              </View>
            ))}
          </Card>
        )}
        <Pressable
          onPress={() => router.push('/setup/meal-times')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}
        >
          <Text style={styles.linkText}>{t('mealTimes')}</Text>
          <Icon name="chevronRight" color={colors.textMuted} size={size.iconSmall} />
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: space.xxl },
  card: { paddingVertical: 0 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: LINK_HEIGHT,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.card,
  },
  linkText: { ...typography.buttonSecondary, flexShrink: 1, color: colors.text },
  pressed: { opacity: 0.8 },
});
