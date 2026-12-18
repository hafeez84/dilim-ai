import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Screen, ScreenTitle } from '@/components/Screen';
import { TimePickerSheet } from '@/components/TimePickerSheet';
import { Toggle } from '@/components/Toggle';
import { rescheduleReminders } from '@/lib/notifications';
import { saveRamadanMode } from '@/lib/ramadan';
import { asksDoctorFirst } from '@/lib/ramadanView';
import type { MealTimes, TimedSlot } from '@/lib/reminderPlan';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { colors, radius, size, space, typography } from '@/theme/tokens';

const slots: readonly TimedSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
// Board 13: rows 60 high, the card 16 from the left and 8 from the right, time chips 44 high.
const ROW_HEIGHT = 60;

/**
 * Board 13 Ogunler, writing profiles.meal_times (D40) and scheduling the reminders again. Opened
 * after the permission of board 73 (FR-161) and from the reminders (board 58); the time picker is
 * board 77. "Ramazan modu" is saved with them through plan-update, as on board 61 (T145), asking a
 * user with a health condition first (board 124, D80).
 */
export default function MealTimesScreen() {
  const { t } = useTranslation('setup');
  const userId = useSession().session?.user.id;
  const [times, setTimes] = useState<MealTimes | null>(null);
  const [ramadan, setRamadan] = useState<{ stored: boolean; on: boolean; conditions: string[] } | null>(null);
  const [asking, setAsking] = useState(false);
  // The picker's meal; kept after closing so the sheet keeps its title while it fades out.
  const [slot, setSlot] = useState<TimedSlot>('dinner');
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) return;
    void supabase
      .from('profiles')
      .select('meal_times, ramadan_mode, health_conditions')
      .eq('id', userId)
      .single()
      .overrideTypes<{ meal_times: MealTimes; ramadan_mode: boolean; health_conditions: string[] }, { merge: false }>()
      .then(({ data }) => {
        if (!data) return;
        setTimes(data.meal_times);
        setRamadan({ stored: data.ramadan_mode, on: data.ramadan_mode, conditions: data.health_conditions });
      });
  }, [userId]);

  const save = async () => {
    if (!times || !userId) return;
    setSaving(true);
    const { error } = await supabase.from('profiles').update({ meal_times: times }).eq('id', userId);
    if (error) return setSaving(false); // not saved: the screen stays, the user can try again
    if (ramadan && ramadan.on !== ramadan.stored) {
      const answer = await saveRamadanMode(ramadan.on);
      if (!answer.ok) {
        setSaving(false);
        if (answer.error.code === 'consent_required') router.push('/profile/privacy'); // board 64
        return;
      }
    }
    setSaving(false);
    void rescheduleReminders().catch(() => undefined);
    router.dismissTo('/');
  };

  return (
    <Screen
      // Board 13's back leads to the profile (story 8, T132): back to where it was opened from.
      back={{ label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
      footer={<Button label={t('save')} onPress={() => void save()} disabled={!times} loading={saving} />}
    >
      <ScreenTitle title={t('mealTimes.title')} subtitle={t('mealTimes.subtitle')} />
      <View style={styles.block}>
        {times && (
          <Card style={styles.card}>
            {slots.map((s, i) => (
              <View key={s} style={[styles.row, i < slots.length - 1 && styles.divider]}>
                <Text style={styles.label}>{t(`mealTimes.slots.${s}`)}</Text>
                <Pressable
                  onPress={() => {
                    setSlot(s);
                    setPicking(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${t(`mealTimes.pickerTitle.${s}`)}, ${times[s]}`}
                  style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
                >
                  <Text style={styles.chipText}>{times[s]}</Text>
                </Pressable>
              </View>
            ))}
          </Card>
        )}
        {ramadan && (
          <Toggle
            checked={ramadan.on}
            onChange={(on) => (asksDoctorFirst(ramadan.conditions, on) ? setAsking(true) : setRamadan({ ...ramadan, on }))}
            label={t('mealTimes.ramadan')}
          />
        )}
      </View>
      {/* Board 124: "Vazgeç" leaves the mode off; nothing is written until "Kaydet". */}
      <ConfirmDialog
        visible={asking}
        title={t('ramadan:doctor.title')}
        message={t('ramadan:doctor.text')}
        actions={[
          { label: t('ramadan:doctor.no'), onPress: () => setAsking(false), preferred: true },
          {
            label: t('ramadan:doctor.yes'),
            tone: 'accent',
            onPress: () => {
              setAsking(false);
              if (ramadan) setRamadan({ ...ramadan, on: true });
            },
          },
        ]}
        onDismiss={() => setAsking(false)}
      />
      {times && (
        <TimePickerSheet
          visible={picking}
          title={t(`mealTimes.pickerTitle.${slot}`)}
          value={times[slot]}
          onSave={(value) => {
            setTimes({ ...times, [slot]: value });
            setPicking(false);
          }}
          onCancel={() => setPicking(false)}
          saveLabel={t('save')}
          cancelLabel={t('mealTimes.cancel')}
          labels={{
            hourUp: t('mealTimes.picker.hourUp'),
            hourDown: t('mealTimes.picker.hourDown'),
            minuteUp: t('mealTimes.picker.minuteUp'),
            minuteDown: t('mealTimes.picker.minuteDown'),
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.lg },
  card: { paddingVertical: 0, paddingLeft: space.xxl, paddingRight: space.md, borderRadius: radius.panel },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: ROW_HEIGHT },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  label: { ...typography.option, flexShrink: 1, color: colors.text },
  chip: { minHeight: size.touch, justifyContent: 'center', paddingHorizontal: space.xl, borderRadius: radius.thumb, backgroundColor: colors.line },
  chipText: { ...typography.button, color: colors.text },
  pressed: { opacity: 0.8 },
});
