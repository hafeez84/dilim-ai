// Board 52 EgzersizEkle: kind, duration and pace, with what rules.ts's exerciseKcal says it burned
// for the latest weight. Saved to exercise_logs; it is not added to the daily target (FR-075:
// profiles.add_burned is off by default and its switch comes with the profile, story 8).
// `?date=` adds it to that day (from the day detail); without it, to today.
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Pressable } from '@/components/Motion';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { formatNumber } from '@/lib/format';
import { addExercise, today, weightOn } from '@/lib/logging';
import type { ExerciseKind } from '@/lib/logView';
import { useLang } from '@/lib/onboardingStore';
import { useFocusLoad } from '@/lib/progress';
import { exerciseKcal, PARAMS, type Intensity, type IsoDate } from '@/lib/rules';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Board 52's sizes and type that the tokens do not have.
const GAP = 18;
const KIND_HEIGHT = 52;
const CHOICE_HEIGHT = 48;
const CARD_PADDING = 18;
const burnedNumber = { fontFamily: fontFamily[700], fontSize: 30, lineHeight: 30, letterSpacing: -0.6 };
const burnedUnit = { fontFamily: fontFamily[600], fontSize: 14, letterSpacing: 0 };
const choiceText = { fontFamily: fontFamily[500], fontSize: 14, lineHeight: 18.2 };
const choiceTextOn = { fontFamily: fontFamily[600], fontSize: 14, lineHeight: 18.2 };

const KINDS: readonly ExerciseKind[] = ['walk', 'run', 'weights', 'other'];
const DURATIONS = [15, 30, 45, 60] as const;
const INTENSITIES: readonly Intensity[] = ['light', 'moderate', 'intense'];

/** The day to add to and the weight exerciseKcal needs. */
async function loadTarget(date: IsoDate | undefined) {
  const day = date ?? (await today());
  return { day, weightKg10: await weightOn(day) };
}

export default function ExerciseScreen() {
  const { t } = useTranslation('log');
  const lang = useLang();
  const { date } = useLocalSearchParams<{ date?: IsoDate }>();
  const target = useFocusLoad(useCallback(() => loadTarget(date), [date]));
  // The board's choices: a 30-minute moderate walk.
  const [kind, setKind] = useState<ExerciseKind>('walk');
  const [minutes, setMinutes] = useState<number>(30);
  const [intensity, setIntensity] = useState<Intensity>('moderate');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<'unknown' | 'dayLimit'>();

  const kcal = target ? exerciseKcal(kind, intensity, minutes, target.weightKg10) : null;

  const save = async () => {
    if (!target) return;
    setSaving(true);
    setError(undefined);
    try {
      if (await addExercise(target.day, kind, intensity, minutes, target.weightKg10)) return router.back();
      setError('dayLimit');
    } catch (e) {
      console.warn('exercise not saved', e);
      setError('unknown');
    }
    setSaving(false);
  };

  return (
    <Screen
      back={{ label: t('back'), onPress: () => router.back() }}
      title={t('exercise.title')}
      headerGap={GAP}
      footer={
        <View style={styles.footer}>
          {error && <Text style={styles.error}>{t(error === 'dayLimit' ? 'exercise.dayLimit' : 'error.unknown', { hours: PARAMS.exerciseMaxDayMinutes / 60 })}</Text>}
          <Button label={t('exercise.save')} onPress={() => void save()} loading={saving} disabled={!target} />
        </View>
      }
    >
      <View style={styles.blocks}>
        <Group label={t('exercise.kind')} columns={2}>
          {KINDS.map((k) => (
            <Choice key={k} label={t(`exercise.kinds.${k}`)} selected={kind === k} onPress={() => setKind(k)} tone="accent" />
          ))}
        </Group>
        <Group label={t('exercise.duration')} columns={4}>
          {DURATIONS.map((m) => (
            <Choice key={m} label={t('exercise.minutes', { count: m })} selected={minutes === m} onPress={() => setMinutes(m)} tone="light" />
          ))}
        </Group>
        <Group label={t('exercise.intensity')} columns={3}>
          {INTENSITIES.map((i) => (
            <Choice key={i} label={t(`exercise.intensities.${i}`)} selected={intensity === i} onPress={() => setIntensity(i)} tone="light" />
          ))}
        </Group>
        <Card style={styles.burned}>
          <View style={styles.burnedTop}>
            <Text style={[typography.bodySmallStrong, styles.muted]}>{t('exercise.burned')}</Text>
            <Text style={styles.burnedNumber}>
              {kcal === null ? '' : formatNumber(kcal, lang)} <Text style={[burnedUnit, styles.muted]}>{t('exercise.kcal')}</Text>
            </Text>
          </View>
          <Text style={[typography.note, styles.muted]}>{t('exercise.notAdded')}</Text>
        </Card>
      </View>
    </Screen>
  );
}

function Group({ label, columns, children }: { label: string; columns: number; children: ReactNode }) {
  return (
    <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text style={[typography.noteStrong, styles.muted]}>{label}</Text>
      <View style={[styles.grid, columns === 2 && styles.wrap]}>{children}</View>
    </View>
  );
}

type ChoiceProps = { label: string; selected: boolean; onPress: () => void; tone: 'accent' | 'light' };

/** A kind (lime when chosen) or a duration or pace (white when chosen), as on board 52. */
function Choice({ label, selected, onPress, tone }: ChoiceProps) {
  const kindTile = tone === 'accent';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={[
        styles.choice,
        kindTile ? styles.kind : styles.small,
        selected ? (kindTile ? styles.kindOn : styles.smallOn) : styles.off]}
    >
      <Text
        style={
          kindTile
            ? [selected ? typography.buttonSecondary : typography.row, { color: selected ? colors.accentInkOnSelected : colors.text }]
            : [selected ? choiceTextOn : choiceText, { color: selected ? colors.onAccent : colors.text }]
        }
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: GAP },
  group: { gap: space.md },
  grid: { flexDirection: 'row', gap: space.md },
  wrap: { flexWrap: 'wrap' },
  choice: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  kind: { flexBasis: '40%', minHeight: KIND_HEIGHT, borderRadius: radius.control },
  small: { minHeight: CHOICE_HEIGHT, borderRadius: radius.controlSmall },
  off: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  kindOn: { borderWidth: size.borderSelected, borderColor: colors.selectedLine, backgroundColor: colors.selected },
  smallOn: { backgroundColor: colors.text },
  burned: { gap: space.sm, padding: CARD_PADDING },
  burnedTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  burnedNumber: { ...burnedNumber, color: colors.text },
  muted: { color: colors.textMuted },
  footer: { gap: space.md },
  error: { ...typography.note, textAlign: 'center', color: colors.carbsInk },
});
