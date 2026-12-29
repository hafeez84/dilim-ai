import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Pressable } from '@/components/Motion';
import { Rise } from '@/components/Onboarding';
import { Screen, ScreenTitle } from '@/components/Screen';
import { TimePickerSheet } from '@/components/TimePickerSheet';
import { Toggle } from '@/components/Toggle';
import type { MealTimes } from '@/lib/onboardingFlow';
import { useQuestion } from '@/lib/onboardingStore';
import { asksDoctorFirst } from '@/lib/ramadanView';
import { DEFAULT_MEAL_TIMES, type TimedSlot } from '@/lib/reminderPlan';
import { cardShadow, colors, radius, size, space, typography } from '@/theme/tokens';

const slots: readonly TimedSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
// Board 13: rows 60 high, the card 16 from the left and 8 from the right, time chips 44 high.
const ROW_HEIGHT = 60;

/**
 * Board 13 Ogunler in the onboarding: the default times are the skip (D142); the time picker is
 * board 77. "Ramazan modu" is switched on once the plan is saved (sign-up.tsx), asking a user with
 * a health condition first (board 124, D80). From the profile it is app/setup/meal-times.tsx.
 */
export default function MealTimesScreen() {
  const { t } = useTranslation('setup');
  const { answers, back, progress, advance } = useQuestion('meal-times');
  const [times, setTimes] = useState<MealTimes>(answers.mealTimes ?? DEFAULT_MEAL_TIMES);
  const [ramadan, setRamadan] = useState(answers.ramadanMode ?? false);
  const [asking, setAsking] = useState(false);
  // The picker's meal; kept after closing so the sheet keeps its title while it fades out.
  const [slot, setSlot] = useState<TimedSlot>('dinner');
  const [picking, setPicking] = useState(false);

  return (
    <Screen
      back={back}
      progress={progress}
      footer={<Button label={t('common:actions.continue')} onPress={() => advance({ mealTimes: times, ramadanMode: ramadan })} />}
    >
      <ScreenTitle title={t('mealTimes.title')} subtitle={t('mealTimes.subtitle')} />
      <View style={styles.block}>
        <Rise style={styles.card}>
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
                style={styles.chip}
              >
                <Text style={styles.chipText}>{times[s]}</Text>
              </Pressable>
            </View>
          ))}
        </Rise>
        <Toggle
          checked={ramadan}
          onChange={(on) => (asksDoctorFirst(answers.healthConditions ?? [], on) ? setAsking(true) : setRamadan(on))}
          label={t('mealTimes.ramadan')}
        />
      </View>
      {/* Board 124: "Vazgeç" leaves the mode off. */}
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
              setRamadan(true);
            },
          },
        ]}
        onDismiss={() => setAsking(false)}
      />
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.lg },
  card: { paddingLeft: space.xxl, paddingRight: space.md, borderRadius: radius.panel, backgroundColor: colors.card, ...cardShadow },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: ROW_HEIGHT },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  label: { ...typography.option, flexShrink: 1, color: colors.text },
  chip: { minHeight: size.touch, justifyContent: 'center', paddingHorizontal: space.xl, borderRadius: radius.thumb, backgroundColor: colors.line },
  chipText: { ...typography.button, color: colors.text },
});
