// Board 57 HedefDuzenle: the user sets calories and macros by hand within the safety limits
// (FR-091), or goes back to the calculated plan. Both go through `plan-update`, which decides; the
// steppers stop at its limits (overrideLimits), the lower one being the board's safety line.
// Development only: `?preset=board`.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { formatNumber } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { boardProfile, loadProfile, overrideLimits, planUpdate, toastOnReturn, useFocused, type ProfileData } from '@/lib/profile';
import { sameTargets, stepTarget, type Targets } from '@/lib/profileView';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

// Board 57's sizes that the tokens do not have.
const KCAL_BUTTON = 48;
const MACRO_BUTTON = 44;
const MACRO_ROW = 60;
const MACRO_VALUE_WIDTH = 64;
const kcalFigure = { fontFamily: fontFamily[700], fontSize: 36, lineHeight: 36, letterSpacing: -1.08 };
const kcalUnit = { fontFamily: fontFamily[600], fontSize: 15, letterSpacing: 0 };

const MACROS = [
  { key: 'protein', color: colors.protein },
  { key: 'carbs', color: colors.carbs },
  { key: 'fat', color: colors.fat },
] as const;

const targetsOf = (p: ProfileData): Targets => ({ kcal: p.plan.targetKcal, protein: p.plan.protein, carbs: p.plan.carbs, fat: p.plan.fat });

export default function NutritionGoalsScreen() {
  const { t } = useTranslation('profile');
  const preset = useLocalSearchParams<{ preset?: string }>().preset === 'board';
  const [profile] = useFocused(loadProfile, preset ? boardProfile : null);
  const back = { label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/profile')) };
  if (!profile) return <Screen back={back} title={t('goals.title')} headerGap={space.xxl}>{null}</Screen>;
  return <Goals key={JSON.stringify(profile.plan)} profile={profile} back={back} preset={preset} />;
}

function Goals({ profile, back, preset }: { profile: ProfileData; back: { label: string; onPress: () => void }; preset: boolean }) {
  const { t } = useTranslation('profile');
  const lang = useLang();
  const stored = targetsOf(profile);
  const [targets, setTargets] = useState(stored);
  const [overridden, setOverridden] = useState(profile.plan.overridden);
  /** The safety line turns amber when a step under the minimum was refused, or the server refused. */
  const [refused, setRefused] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<'save' | 'reset' | null>(null);
  const limits = overrideLimits(profile);

  const step = (key: keyof Targets, direction: 1 | -1) => {
    const next = stepTarget(targets, key, direction, limits);
    setRefused(next.refused && key === 'kcal' && direction === -1);
    setTargets(next.targets);
  };

  const send = async (override: Targets | null) => {
    setBusy(override ? 'save' : 'reset');
    setFailed(false);
    const answer = await planUpdate({
      override: override && { target_kcal: override.kcal, protein_g: override.protein, carbs_g: override.carbs, fat_g: override.fat },
    });
    setBusy(null);
    if (!answer.ok) {
      if (answer.error.code === 'consent_required') router.push('/profile/privacy'); // board 64
      else if (answer.error.code === 'invalid') setRefused(true);
      else if (answer.error.code !== 'unauthorized') setFailed(true);
      return null;
    }
    return answer.data.plan;
  };

  const save = async () => {
    if (preset || sameTargets(targets, stored)) return back.onPress();
    const plan = await send(targets);
    if (!plan) return;
    toastOnReturn(t('personal.saved'));
    back.onPress();
  };

  /** "Diyetisyenin önerisine dön": the calculated plan again, shown as the server answers it. */
  const reset = async () => {
    setRefused(false);
    if (preset || !overridden) return setTargets(stored);
    const plan = await send(null);
    if (!plan) return;
    setOverridden(false);
    setTargets({ kcal: plan.target_kcal, protein: plan.protein_g, carbs: plan.carbs_g, fat: plan.fat_g });
  };

  return (
    <Screen
      back={back}
      title={t('goals.title')}
      headerGap={space.xxl}
      footer={<Button label={t('save')} onPress={() => void save()} loading={busy === 'save'} disabled={busy === 'reset'} />}
    >
      <View style={styles.blocks}>
        <View style={styles.kcalCard}>
          <View style={styles.kcalText}>
            <Text style={styles.kcalLabel}>{t('goals.daily')}</Text>
            <Text style={styles.kcal} accessibilityLiveRegion="polite">
              {formatNumber(targets.kcal, lang)} <Text style={styles.kcalUnit}>{t('goals.kcal')}</Text>
            </Text>
          </View>
          <View style={styles.kcalButtons}>
            <Step icon="minus" label={t('goals.decreaseKcal')} onPress={() => step('kcal', -1)} large />
            <Step icon="plus" label={t('goals.increaseKcal')} onPress={() => step('kcal', 1)} large />
          </View>
        </View>

        <View style={styles.macroCard}>
          {MACROS.map((m, i) => (
            <View key={m.key} style={[styles.macroRow, i < MACROS.length - 1 && styles.divider]}>
              <Text style={[styles.macroLabel, { color: m.color }]}>{t(`goals.${m.key}`)}</Text>
              <View style={styles.macroControls}>
                <Step icon="minus" label={t(`goals.decrease.${m.key}`)} onPress={() => step(m.key, -1)} />
                <Text style={styles.macroValue}>{t('goals.grams', { value: formatNumber(targets[m.key], lang) })}</Text>
                <Step icon="plus" label={t(`goals.increase.${m.key}`)} onPress={() => step(m.key, 1)} />
              </View>
            </View>
          ))}
        </View>

        <Text style={[styles.safety, refused && styles.refused]} accessibilityLiveRegion="polite">
          {t('goals.safety', { kcal: formatNumber(limits.kcalMin, lang) })}
        </Text>
        {failed && <Text style={[styles.safety, styles.refused]}>{t('error')}</Text>}
        <Pressable onPress={() => void reset()} disabled={busy !== null} accessibilityRole="button" style={({ pressed }) => [styles.reset, pressed && styles.pressed]}>
          <Text style={styles.resetText}>{t('goals.reset')}</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

function Step({ icon, label, onPress, large = false }: { icon: 'minus' | 'plus'; label: string; onPress: () => void; large?: boolean }) {
  const side = large ? KCAL_BUTTON : MACRO_BUTTON;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.step, { width: side, height: side, borderRadius: large ? radius.controlSmall : radius.thumb }, pressed && styles.pressed]}
    >
      <Icon name={icon} color={colors.text} size={large ? 18 : 16} strokeWidth={2.5} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: space.xxl },
  kcalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    paddingVertical: 18,
    paddingLeft: 18,
    paddingRight: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  kcalText: { flexShrink: 1, gap: space.xs },
  kcalLabel: { ...typography.note, fontFamily: fontFamily[500], color: colors.textMuted },
  kcal: { ...kcalFigure, color: colors.text },
  kcalUnit: { ...kcalUnit, color: colors.textMuted },
  kcalButtons: { flexDirection: 'row', gap: space.md },
  macroCard: {
    paddingVertical: space.xxs,
    paddingLeft: space.xxl,
    paddingRight: space.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  macroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: MACRO_ROW },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  macroLabel: { ...typography.buttonSecondary, flexShrink: 1 },
  macroControls: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  macroValue: { ...typography.buttonSecondary, width: MACRO_VALUE_WIDTH, textAlign: 'center', color: colors.text },
  step: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.line },
  safety: { ...typography.note, lineHeight: 19.5, paddingHorizontal: space.xs, color: colors.textMuted },
  refused: { color: colors.carbs },
  reset: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44, paddingHorizontal: space.xs },
  resetText: { ...typography.row, color: colors.accent },
  pressed: { opacity: 0.8 },
});
