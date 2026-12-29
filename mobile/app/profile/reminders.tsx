import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Pressable } from '@/components/Motion';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { MoveReminderSheet } from '@/components/MoveReminderSheet';
import { Screen } from '@/components/Screen';
import { Toggle } from '@/components/Toggle';
import { isHealthConnected } from '@/lib/health';
import { MOVE_WINDOW_MINUTES } from '@/lib/movePlan';
import type { ToneSetting } from '@/lib/notificationText';
import { rescheduleReminders } from '@/lib/notifications';
import { useFocused } from '@/lib/profile';
import { EVENING_TIME, MISSED_MEAL_MINUTES, PRE_MEAL_MINUTES, WATER_EVERY_HOURS, WEIGH_IN, type ReminderKind, type Reminders } from '@/lib/reminderPlan';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { cardShadow, colors, radius, size, space, typography } from '@/theme/tokens';

type Kind = ReminderKind | 'move';
/** The board's order, with the values each second line states (FR-040, D146). */
const rows: readonly [Kind, Record<string, string | number>][] = [
  ['pre_meal', { minutes: PRE_MEAL_MINUTES }],
  ['missed_meal', { minutes: MISSED_MEAL_MINUTES }],
  ['weigh_in', { time: WEIGH_IN.time }],
  ['evening', { time: EVENING_TIME }],
  ['water', { hours: WATER_EVERY_HOURS }],
  ['move', { hours: MOVE_WINDOW_MINUTES / 60 }],
];
const TONES: readonly ToneSetting[] = ['personal', 'neutral'];
/** Board 58: the link to the meal times is 56 high, a tone button 44. */
const LINK_HEIGHT = 56;
const SEGMENT_HEIGHT = 44;

type Settings = { reminders: Reminders; tone: ToneSetting; health: boolean };

async function load(userId: string): Promise<Settings> {
  const [{ data, error }, health] = await Promise.all([
    supabase
      .from('profiles')
      .select('reminders, notification_tone')
      .eq('id', userId)
      .single()
      .overrideTypes<{ reminders: Reminders; notification_tone: ToneSetting }, { merge: false }>(),
    isHealthConnected(userId),
  ]);
  if (error) throw error;
  return { reminders: data.reminders, tone: data.notification_tone, health };
}

/** Board 58 Hatirlatma: each switch writes profiles.reminders, the tone profiles.notification_tone
 * (D147), and the reminders are scheduled again. The move reminder (D146) without health data
 * opens board 157 instead. */
export default function RemindersScreen() {
  const { t } = useTranslation('reminders');
  const userId = useSession().session?.user.id;
  const [settings, setSettings] = useFocused(load, null);
  const [needsData, setNeedsData] = useState(false);

  const save = async (next: Settings) => {
    if (!settings || !userId) return;
    setSettings(next);
    const { error } = await supabase.from('profiles').update({ reminders: next.reminders, notification_tone: next.tone }).eq('id', userId);
    if (error) return setSettings(settings); // not saved: the control goes back
    void rescheduleReminders().catch(() => undefined);
  };

  const change = (kind: Kind, on: boolean) => {
    if (!settings) return;
    if (kind === 'move' && on && !settings.health) return setNeedsData(true);
    void save({ ...settings, reminders: { ...settings.reminders, [kind]: on } });
  };

  return (
    <Screen
      // Board 58 is opened from the profile (story 8, T132).
      back={{ label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
      title={t('title')}
      headerGap={space.xxl}
    >
      <View style={styles.blocks}>
        {settings && (
          <>
            <Card style={styles.card}>
              {rows.map(([kind, values], i) => (
                <View key={kind} style={i < rows.length - 1 && styles.divider}>
                  <Toggle
                    variant="setting"
                    checked={settings.reminders[kind] ?? false}
                    onChange={(on) => change(kind, on)}
                    label={t(`items.${kind}.label`)}
                    description={t(`items.${kind}.detail`, values)}
                  />
                </View>
              ))}
            </Card>
            <View style={styles.tone}>
              <View style={styles.toneHead}>
                <Text style={styles.toneTitle}>{t('tone.title')}</Text>
                <Pressable onPress={() => router.push('/profile/notification-examples')} accessibilityRole="link" hitSlop={space.lg}>
                  <Text style={styles.examples}>{t('tone.examples')}</Text>
                </Pressable>
              </View>
              <View style={styles.segments} accessibilityRole="radiogroup" accessibilityLabel={t('tone.title')}>
                {TONES.map((tone) => (
                  <Pressable
                    key={tone}
                    onPress={() => tone !== settings.tone && void save({ ...settings, tone })}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: tone === settings.tone }}
                    style={[styles.segment, tone === settings.tone && styles.segmentOn]}
                  >
                    <Text style={[styles.segmentText, tone === settings.tone && styles.segmentTextOn]}>{t(`tone.${tone}`)}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.toneNote}>{t('tone.note')}</Text>
            </View>
          </>
        )}
        <Pressable
          onPress={() => router.push('/setup/meal-times')}
          accessibilityRole="button"
          style={styles.link}
        >
          <Text style={styles.linkText}>{t('mealTimes')}</Text>
          <Icon name="chevronRight" color={colors.textMuted} size={size.iconSmall} />
        </Pressable>
      </View>
      <MoveReminderSheet
        visible={needsData}
        variant="needsData"
        onClose={() => setNeedsData(false)}
        onAccept={() => {
          setNeedsData(false);
          // Board 14; once health data is allowed there, the reminder is switched on.
          router.push({ pathname: '/setup/health-sync', params: { move: '1' } });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: space.xxl },
  card: { paddingVertical: 0 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  tone: { gap: space.md },
  toneHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg },
  toneTitle: { ...typography.noteStrong, color: colors.textMuted },
  examples: { ...typography.noteStrong, color: colors.accentInk },
  segments: { flexDirection: 'row', gap: space.xs, padding: space.xs, borderRadius: radius.pill, backgroundColor: colors.card, ...cardShadow },
  segment: { flex: 1, height: SEGMENT_HEIGHT, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  segmentOn: { backgroundColor: colors.text },
  segmentText: { ...typography.bodySmallStrong, color: colors.text },
  segmentTextOn: { ...typography.itemTitle, color: colors.card },
  toneNote: { ...typography.note, lineHeight: 18.2, color: colors.textMuted },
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
});
