import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { DailyTarget } from '@/components/DailyTarget';
import { Icon, type IconName } from '@/components/Icon';
import { OptionCard, type BadgeTone } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { formatLongDate, formatNumber } from '@/lib/format';
import { formatTrimmed, noDeficitReason, planOptions, today } from '@/lib/onboardingFlow';
import { useQuestion } from '@/lib/onboardingStore';
import { PARAMS, type Pace, type PlanOption } from '@/lib/rules';
import { colors, fontFamily, pills, radius, space, typography } from '@/theme/tokens';

type Question = ReturnType<typeof useQuestion>;

/** Board 10 Plan from `paceOptions`, with its states: 84 PlanKisitli (a health condition), 85 PlanYok
 * and 86 PlanYokYeme (no deficit allowed), 87 PlanKiloAl (gain). */
export default function PaceScreen() {
  const question = useQuestion('pace');
  const reason = noDeficitReason(question.answers);
  const options = planOptions(question.answers, today());
  if (reason) return <NoDeficit question={question} option={options[0]} pregnancy={reason === 'pregnancy_breastfeeding'} />;
  return <Paces question={question} options={options} />;
}

function Paces({ question, options }: { question: Question; options: PlanOption[] }) {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance, lang } = question;
  const [picked, setPicked] = useState<Pace>();
  const selected =
    options.find((o) => o.pace === picked) ??
    options.find((o) => o.pace === answers.pace) ??
    options.find((o) => o.recommended) ??
    options[0];
  const gain = answers.goal === 'gain';
  // Restricted mode applies to weight loss only (rules.md, paceOptions).
  const restricted = gain ? [] : (answers.healthConditions ?? []).filter((c) => !PARAMS.noDeficitConditions.includes(c));
  const number = (n: number) => formatNumber(n, lang);
  const kg = (kg10: number) => formatTrimmed(kg10 / 10, lang);
  const ways = { from: kg(answers.weightKg10 ?? 0), to: kg(answers.targetKg10 ?? 0) };

  let footnote = t('pace.safety', { deficit: number(PARAMS.maxDeficitKcal), intake: number(PARAMS.minIntakeKcal[answers.sex ?? 'unspecified']) });
  if (gain) footnote = t('pace.gainSafety', { surplus: number(PARAMS.gainPaceKcal.balanced) });
  else if (restricted.length > 0) footnote = t('pace.restrictedSafety', { deficit: number(PARAMS.restrictedMaxDeficitKcal) });

  const badge = (o: PlanOption): { label: string; tone: BadgeTone } => {
    if (o.recommended) return { label: t('pace.recommended'), tone: 'solid' };
    return o.pace === 'fast' ? { label: t('pace.hardest'), tone: 'leave' } : { label: t('pace.easiest'), tone: 'info' };
  };

  return (
    <Screen
      back={back}
      progress={progress}
      headerGap={space.x3}
      footer={selected && <Button label={t(`pace.continue.${selected.pace}`)} onPress={() => advance({ pace: selected.pace })} />}
    >
      <View style={styles.block}>
        <ScreenTitle title={t('pace.title')} subtitle={t(gain ? 'pace.ways.gain' : `pace.ways.lose${options.length}`, ways)} />
        {restricted.length > 0 && (
          <Notice
            icon="info"
            tone={amber}
            text={t(restricted.length === 1 ? `pace.restricted.${restricted[0]}` : 'pace.restricted.several')}
          />
        )}
        <View style={styles.options}>
          {options.map((o) => (
            <OptionCard
              key={o.pace}
              title={t(`pace.names.${o.pace}`)}
              badge={badge(o)}
              figure={t('pace.days', { days: number(o.days ?? 0) })}
              detail={t('pace.targetDate', { date: o.targetDate ? formatLongDate(o.targetDate, lang) : '' })}
              note={t('pace.perDay', { kcal: number(o.kcal), kg: formatTrimmed(o.weeklyKg ?? 0, lang) })}
              selected={o === selected}
              onPress={() => setPicked(o.pace)}
            />
          ))}
        </View>
        <Text style={styles.fine}>{footnote}</Text>
      </View>
    </Screen>
  );
}

/** Boards 85 (pregnancy or breastfeeding) and 86 (eating-disorder history): the plan keeps the
 * weight, and the user confirms it or changes the answer. */
function NoDeficit({ question, option, pregnancy }: { question: Question; option: PlanOption | undefined; pregnancy: boolean }) {
  const { t } = useTranslation('onboarding');
  const { back, progress, advance, lang } = question;
  const kind = pregnancy ? 'pregnancy' : 'eating';
  return (
    <Screen
      back={back}
      progress={progress}
      footer={
        <View style={styles.actions}>
          <Button label={t('pace.keep')} onPress={() => advance({ pace: 'keep' })} />
          <Button variant="text" label={t('pace.change')} onPress={back.onPress} />
        </View>
      }
    >
      <View style={styles.noPlan}>
        <View style={styles.intro}>
          <View style={styles.heart}>
            <Icon name="heart" color={colors.fat} size={40} />
          </View>
          <Text style={styles.title} accessibilityRole="header">
            {t(`pace.${kind}.title`)}
          </Text>
          <Text style={styles.text}>{t(`pace.${kind}.text`)}</Text>
        </View>
        {pregnancy ? (
          <>
            <DailyTarget label={t('plan.target')} value={formatNumber(option?.kcal ?? 0, lang)} unit={t('units.kcal')} gap={space.sm}>
              <Text style={styles.keepNote}>{t('pace.pregnancy.keepPlan')}</Text>
            </DailyTarget>
            <Text style={styles.fine}>{t('pace.pregnancy.fine')}</Text>
          </>
        ) : (
          <Notice icon="info" tone={blue} text={t('pace.eating.notice')} />
        )}
      </View>
    </Screen>
  );
}

// Notice boxes of boards 84 (amber) and 86 (blue): the tone at 35 % for the border, 10 % behind.
type Tone = { icon: string; border: string; background: string };
const amber: Tone = { icon: colors.carbs, border: 'rgba(251, 191, 36, 0.35)', background: 'rgba(251, 191, 36, 0.1)' };
const blue: Tone = { icon: colors.protein, border: 'rgba(96, 165, 250, 0.35)', background: 'rgba(96, 165, 250, 0.1)' };

function Notice({ icon, tone, text }: { icon: IconName; tone: Tone; text: string }) {
  return (
    <View style={[styles.notice, { borderColor: tone.border, backgroundColor: tone.background }]}>
      <View style={styles.noticeIcon}>
        <Icon name={icon} color={tone.icon} size={20} />
      </View>
      <Text style={styles.noticeText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.x3 },
  options: { gap: space.ml },
  fine: { ...typography.fine, color: colors.textMuted },
  actions: { gap: space.xs },
  noPlan: { gap: space.x4 },
  intro: { gap: space.xxl },
  heart: { width: 88, height: 88, alignItems: 'center', justifyContent: 'center', borderRadius: 44, backgroundColor: pills.leave.background },
  title: { ...typography.title, color: colors.text },
  // Boards 85 and 86: 15/1.5/400.
  text: { ...typography.body, lineHeight: 22.5, color: colors.textMuted },
  keepNote: { fontFamily: fontFamily[400], fontSize: 13, lineHeight: 18.2, color: colors.textMuted },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: space.lg, paddingVertical: space.xl, paddingHorizontal: space.xxl, borderWidth: 1, borderRadius: radius.panel },
  noticeIcon: { marginTop: 1 },
  noticeText: { ...typography.bodySmall, flexShrink: 1, color: colors.text },
});
