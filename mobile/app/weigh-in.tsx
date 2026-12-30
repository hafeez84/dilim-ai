// Board 35 Tarti (the weekly weigh-in) with board 94 TartiOnay (a change of more than 5 kg is
// confirmed first). The options are rules.ts's weighInOptions on the phone; the server recomputes
// them when the choice is saved and refuses one it does not offer (contracts/api.md, weigh-in).
// A weight at or past the target leads to board 93; otherwise the weekly review follows (board 36).
// Losing too fast: board 140, or 187 to 189 on a plan with no slower pace (f111).
// Development only: `?kg=85.9` starts the stepper there (board 94).
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { OptionRow } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { NumberStepper } from '@/components/TextField';
import { weighIn, type WeighInChoice } from '@/lib/api';
import { formatLongDate, formatNumber, formatWeight, shownWeight, storedWeight, weightUnit } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { lastWeekStart, loadJourney, loadReview, useFocusLoad, weighInChoices, type Journey } from '@/lib/progress';
import { colors, pills, radius, space, typography } from '@/theme/tokens';

/** Board 35: 22 points between the blocks and under the close button. */
const GAP = 22;
const CHIP_PADDING_Y = 4;
const CHOICES: readonly WeighInChoice[] = ['same', 'faster', 'slower'];
/** The weights plans accept (plans.start_weight_kg: 30,0 to 300,0 kg). */
const WEIGHT_KG10 = { min: 300, max: 3000 };

const close = () => (router.canGoBack() ? router.back() : router.replace('/progress'));

export default function WeighInScreen() {
  const { t } = useTranslation('progress');
  const journey = useFocusLoad(loadJourney);
  const back = { label: t('close'), onPress: close, icon: 'close' as const };
  if (!journey) return <Screen back={back} headerGap={GAP}>{null}</Screen>;
  return <WeighIn journey={journey} back={back} />;
}

function WeighIn({ journey, back }: { journey: Journey; back: { label: string; onPress: () => void; icon: 'close' } }) {
  const { t } = useTranslation('progress');
  const lang = useLang();
  const params = useLocalSearchParams<{ kg?: string }>();
  const devKg = __DEV__ && params.kg ? Math.round(Number(params.kg) * 10) : NaN;
  const latest = journey.weighIns[journey.weighIns.length - 1];
  const [weightKg10, setWeightKg10] = useState(Number.isFinite(devKg) ? devKg : (latest?.weightKg10 ?? journey.active.startWeightKg10));
  const [picked, setPicked] = useState<WeighInChoice>();
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<'offline' | 'unknown'>();

  const c = weighInChoices(journey, weightKg10);
  const offered = CHOICES.filter((k) => c.options[k] !== undefined);
  // Nothing to choose at the target or while keeping the weight: the weight alone is saved.
  const choosing = c.options.same.pace !== 'keep';
  const recommended = offered.find((k) => c.options[k]?.recommended) ?? 'same';
  const choice = picked && offered.includes(picked) ? picked : recommended;
  const slowDown = recommended === 'slower';
  // The rapid-loss warning: board 140 with a slower pace to choose; 187 to 189 without one (a plan
  // that keeps the weight, the 275 plan), with a doctor line (f111).
  const conditions = journey.profile.healthConditions;
  const rapid = !c.options.rapid
    ? null
    : slowDown
      ? 'weighIn.rapid'
      : conditions.includes('pregnancy_breastfeeding')
        ? 'weighIn.rapidPregnancy'
        : conditions.includes('eating_disorder_history')
          ? 'weighIn.rapidEating'
          : 'weighIn.rapidKeep';

  const diff = c.lastWeek ? weightKg10 - c.lastWeek.weightKg10 : null;
  const units = journey.units;
  const imperial = units === 'imperial';
  const weight = (kg10: number) => formatWeight(kg10, units, lang);
  const chip = diff === null ? null : diff === 0 ? t('weighIn.same') : t(diff < 0 ? 'weighIn.less' : 'weighIn.more', { kg: weight(Math.abs(diff)) });

  const reference = c.lastWeek ?? c.previous;
  const jump = reference ? weightKg10 - reference.weightKg10 : 0;
  const confirmMessage = t(`weighIn.confirm.${jump <= 0 ? 'less' : 'more'}${c.lastWeek ? 'Week' : 'Last'}`, { kg: weight(Math.abs(jump)) });

  const save = async () => {
    setConfirming(false);
    setSaving(true);
    setError(undefined);
    const result = await weighIn({ weight_kg: weightKg10 / 10, local_date: journey.today, choice: choosing ? choice : 'same' });
    setSaving(false);
    if (!result.ok) {
      setError(result.error.code === 'offline' ? 'offline' : 'unknown');
      return;
    }
    // The server switched the plan to keeping the weight (FR-066), or started last week's review;
    // a later weigh-in of the week shows the review already written, if there is one.
    if (result.data.target_reached) router.replace('/target-reached');
    else if (result.data.review_status === 'preparing' || (await loadReview(lastWeekStart(journey.today)).catch(() => null))) router.replace('/weekly-review');
    else close();
  };

  return (
    <Screen
      back={back}
      headerGap={GAP}
      footer={
        <View style={styles.footer}>
          {error && <Text style={styles.error}>{t(`weighIn.error.${error}`)}</Text>}
          <Button label={t('weighIn.save')} loading={saving} onPress={() => (c.confirm ? setConfirming(true) : void save())} />
        </View>
      }
    >
      <View style={styles.blocks}>
        <ScreenTitle title={t('weighIn.title')} subtitle={t('weighIn.subtitle')} />
        {/* In lb a step is 0.2 lb, which moves the stored weight by one tenth of a kilogram. */}
        <NumberStepper
          value={shownWeight(weightKg10, units)}
          onChange={(value) => setWeightKg10(storedWeight(value, units))}
          step={imperial ? 0.2 : 0.1}
          min={shownWeight(WEIGHT_KG10.min, units)}
          max={shownWeight(WEIGHT_KG10.max, units)}
          decimals={1}
          unit={weightUnit(units)}
          lang={lang}
          label={t('weighIn.label')}
          decreaseLabel={t(imperial ? 'weighIn.decreaseLb' : 'weighIn.decrease')}
          increaseLabel={t(imperial ? 'weighIn.increaseLb' : 'weighIn.increase')}
          below={
            chip === null ? undefined : (
              <View style={styles.chip}>
                <Text style={styles.chipText}>{chip}</Text>
              </View>
            )
          }
        />
        {!choosing && rapid && <Text style={styles.hint}>{t(rapid)}</Text>}
        {choosing && (
          <View style={styles.options} accessibilityRole="radiogroup">
            <Text style={styles.hint}>{t(rapid ?? (c.note ? `weighIn.${c.note}` : c.aheadTwoWeeks ? 'weighIn.ahead' : 'weighIn.ask'))}</Text>
            {offered.map((key) => {
              const option = c.options[key];
              return (
                option && (
                  <OptionRow
                    key={key}
                    label={t(`weighIn.options.${key}`)}
                    description={t('weighIn.option', {
                      kcal: formatNumber(option.kcal, lang),
                      date: option.targetDate ? formatLongDate(option.targetDate, lang) : '',
                    })}
                    selected={key === choice}
                    onPress={() => setPicked(key)}
                  />
                )
              );
            })}
          </View>
        )}
      </View>
      <ConfirmDialog
        visible={confirming}
        title={t('weighIn.confirm.title', { kg: weight(weightKg10) })}
        message={confirmMessage}
        actions={[
          { label: t('weighIn.confirm.fix'), onPress: () => setConfirming(false), preferred: true },
          { label: t('weighIn.confirm.save'), onPress: () => void save(), tone: 'accent' },
        ]}
        onDismiss={() => setConfirming(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: GAP },
  chip: { paddingVertical: CHIP_PADDING_Y, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: pills.all.background },
  chipText: { ...typography.noteStrong, color: pills.all.color },
  options: { gap: space.ml },
  hint: { ...typography.bodySmall, color: colors.textSoft },
  footer: { gap: space.md },
  error: { ...typography.note, textAlign: 'center', color: colors.carbsInk },
});
