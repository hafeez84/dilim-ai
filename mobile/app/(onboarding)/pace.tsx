import { useEffect, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text, useAnimatedValue, View } from 'react-native';

import { Button } from '@/components/Button';
import { DailyTarget } from '@/components/DailyTarget';
import { Icon, type IconName } from '@/components/Icon';
import { Pressable } from '@/components/Motion';
import { boardEase, Rise } from '@/components/Onboarding';
import { OptionCard, type BadgeTone } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { formatLongDate, formatNumber } from '@/lib/format';
import { useReduceMotion } from '@/lib/motion';
import { formatTrimmed, inCase, noDeficitReason, planOptions, today } from '@/lib/onboardingFlow';
import { useQuestion } from '@/lib/onboardingStore';
import { lowCapReason, PARAMS, type Pace, type PlanOption } from '@/lib/rules';
import { cardShadow, colors, fontFamily, pills, radius, space, typography } from '@/theme/tokens';

type Question = ReturnType<typeof useQuestion>;

/** Board 10 Plan from `paceOptions`: a three-stop slider (D141). Its states keep their cards: 84
 * PlanKisitli (a health condition), 87 PlanKiloAl (gain), 190 and 191 (one plan from 65 or under a
 * BMI of 25, D156); 85 PlanYok and 86 PlanYokYeme (no deficit allowed) have no choice. */
export default function PaceScreen() {
  const question = useQuestion('pace');
  const a = question.answers;
  const reason = noDeficitReason(a);
  const options = planOptions(a, today());
  if (reason) return <NoDeficit question={question} option={options[0]} pregnancy={reason === 'pregnancy_breastfeeding'} />;
  const restricted = (a.healthConditions ?? []).length > 0;
  if (a.goal === 'gain' || restricted) return <Paces question={question} options={options} />;
  const low = a.birthDate && a.heightCm && a.weightKg10 ? lowCapReason({ birthDate: a.birthDate, heightCm: a.heightCm }, a.weightKg10, today()) : null;
  if (low) return <Paces question={question} options={options} low={low} />;
  return <Slider question={question} options={options} />;
}

/** Boards 84 to 87 draw the bar full (the board 10 slider keeps its place in the order). */
const FULL_BAR = 1;

/** The slider's stops, left to right. */
const STOPS = ['slow', 'balanced', 'fast'] as const;
const STOP_ICONS = { slow: 'turtle', balanced: 'walk', fast: 'run' } as const;
/** Board 10: a 28-point knob on a 4-point track, the stops 10 points; the knob slides in 450 ms. */
const KNOB = 28;
const STOP = 10;
const SLIDE = 450;

/** Board 10: the weekly loss above, the three paces, the slider and the chosen pace's card. Every
 * number is the rules module's option for that pace; a pace not offered cannot be chosen. */
function Slider({ question, options }: { question: Question; options: PlanOption[] }) {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance, lang } = question;
  const offered = (pace: Pace) => options.some((o) => o.pace === pace);
  const [picked, setPicked] = useState<Pace>();
  const selected =
    options.find((o) => o.pace === picked) ??
    options.find((o) => o.pace === answers.pace) ??
    options.find((o) => o.recommended) ??
    options[0];
  const number = (n: number) => formatNumber(n, lang);
  const kg = (kg10: number) => formatTrimmed(kg10 / 10, lang);
  const ways = { from: kg(answers.weightKg10 ?? 0), to: kg(answers.targetKg10 ?? 0) };
  const choose = (pace: Pace) => offered(pace) && setPicked(pace);
  if (!selected) return null;
  const date = selected.targetDate ? formatLongDate(selected.targetDate, lang) : '';
  return (
    <Screen
      back={back}
      progress={progress}
      footer={<Button label={t('common:actions.continue')} onPress={() => advance({ pace: selected.pace })} />}
    >
      <ScreenTitle title={t('pace.title')} subtitle={t(`pace.speeds.lose${options.length}`, ways)} />
      <View style={styles.slider}>
        <View style={styles.weekly}>
          <Text style={styles.weeklyLabel}>{t('pace.weekly')}</Text>
          <Text style={styles.weeklyValue}>{`${formatTrimmed(selected.weeklyKg ?? 0, lang)}\u00a0${t('units.kg')}`}</Text>
        </View>
        <View style={styles.stops}>
          {STOPS.map((pace) => {
            const on = pace === selected.pace;
            const color = on ? colors.accentInk : colors.textMuted;
            const option = options.find((o) => o.pace === pace);
            return (
              <Pressable
                key={pace}
                style={[styles.stop, !offered(pace) && styles.stopOff]}
                onPress={() => choose(pace)}
                disabled={!offered(pace)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on, disabled: !offered(pace) }}
              >
                <Icon name={STOP_ICONS[pace]} color={color} size={34} />
                <Text style={[styles.stopLabel, { color }, on && styles.stopLabelOn]}>{t(`pace.names.${pace}`)}</Text>
                {option?.recommended && <Text style={styles.recommended}>{t('pace.recommended')}</Text>}
              </Pressable>
            );
          })}
        </View>
        <Track index={STOPS.indexOf(selected.pace as (typeof STOPS)[number])} onChoose={(i) => choose(STOPS[i] ?? 'slow')} />
        <Rise delay={150} style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.cardTitle}>
              <Trans
                t={t}
                i18nKey="pace.reach"
                values={{ date, suffix: inCase(date, 'locative', lang).slice(date.length) }}
                components={{ hl: <Text style={styles.accent} /> }}
              />
            </Text>
            <Text style={styles.cardDays}>{t('pace.days', { days: number(selected.days ?? 0) })}</Text>
          </View>
          <Text style={styles.cardNote}>
            {t('pace.cardNote', {
              lead: t(`pace.lead.${selected.pace}`),
              kcal: number(selected.kcal),
              kg: formatTrimmed(selected.weeklyKg ?? 0, lang),
            })}
          </Text>
        </Rise>
        <Text style={styles.fine}>
          {t('pace.safety', { deficit: number(PARAMS.maxDeficitKcal), intake: number(PARAMS.minIntakeKcal[answers.sex ?? 'unspecified']) })}
        </Text>
      </View>
    </Screen>
  );
}

/** The track: the knob slides from the middle stop to the chosen one on arrival; a tap or a drag
 * snaps it to the nearest stop. */
function Track({ index, onChoose }: { index: number; onChoose: (index: number) => void }) {
  const still = useReduceMotion();
  const [width, setWidth] = useState(0);
  const x = useAnimatedValue(0);
  const placed = useRef(false);
  const travel = Math.max(0, width - KNOB);
  const last = STOPS.length - 1;
  useEffect(() => {
    if (width === 0) return;
    const to = (i: number) => (Math.max(0, width - KNOB) * i) / last;
    if (!placed.current) x.setValue(to(1));
    placed.current = true;
    const move = Animated.timing(x, { toValue: to(index), duration: still ? 0 : SLIDE, easing: boardEase, useNativeDriver: true });
    move.start();
    return () => move.stop();
  }, [index, width, still, x, last]);
  const follow = (locationX: number) => x.setValue(Math.max(0, Math.min(travel, locationX - KNOB / 2)));
  const release = (locationX: number) => {
    const i = Math.max(0, Math.min(last, Math.round(((locationX - KNOB / 2) / Math.max(travel, 1)) * last)));
    if (i === index) Animated.timing(x, { toValue: (travel * i) / last, duration: still ? 0 : SLIDE / 2, easing: boardEase, useNativeDriver: true }).start();
    onChoose(i);
  };
  return (
    <View
      style={styles.track}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(event) => follow(event.nativeEvent.locationX)}
      onResponderMove={(event) => follow(event.nativeEvent.locationX)}
      onResponderRelease={(event) => release(event.nativeEvent.locationX)}
      onResponderTerminate={() => release((travel * index) / last + KNOB / 2)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.rail} pointerEvents="none" />
      {[1, 2].map((i) => (
        <View key={i} pointerEvents="none" style={[styles.dot, { left: (travel * i) / last + KNOB / 2 - STOP / 2 }]} />
      ))}
      <Animated.View pointerEvents="none" style={[styles.knobRing, { transform: [{ translateX: x }] }]}>
        <View style={styles.knob} />
      </Animated.View>
    </View>
  );
}

function Paces({ question, options, low = null }: { question: Question; options: PlanOption[]; low?: 'age' | 'bmi' | null }) {
  const { t } = useTranslation('onboarding');
  const { answers, back, advance, lang } = question;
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
  else if (low) footnote = t('pace.lowCapSafety', { deficit: number(PARAMS.lowCapKcal) });

  const badge = (o: PlanOption): { label: string; tone: BadgeTone } => {
    if (o.recommended) return { label: t('pace.recommended'), tone: 'solid' };
    return o.pace === 'fast' ? { label: t('pace.hardest'), tone: 'leave' } : { label: t('pace.easiest'), tone: 'info' };
  };

  return (
    <Screen
      back={back}
      progress={FULL_BAR}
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
        {low && <Notice icon="info" tone={amber} text={t(`pace.lowCap.${low}`)} />}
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
  const { back, advance, lang } = question;
  const kind = pregnancy ? 'pregnancy' : 'eating';
  return (
    <Screen
      back={back}
      progress={FULL_BAR}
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
            <Icon name="heart" color={colors.fatInk} size={40} />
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
const amber: Tone = { icon: colors.carbsInk, border: colors.carbsTintLine, background: colors.carbsTint };
const blue: Tone = { icon: colors.proteinInk, border: colors.proteinTintLine, background: colors.proteinTint };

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
  // Board 10: 22 between the parts; the value 40/1.1/700; stop labels 14 (700 when chosen).
  slider: { gap: 22 },
  weekly: { alignItems: 'center', gap: space.sm },
  weeklyLabel: { ...typography.bodyStrong, lineHeight: 21, color: colors.textMuted },
  weeklyValue: { fontFamily: fontFamily[700], fontSize: 40, lineHeight: 44, letterSpacing: -1.2, color: colors.text },
  stops: { flexDirection: 'row' },
  stop: { flex: 1, alignItems: 'center', gap: space.sm },
  stopOff: { opacity: 0.4 },
  stopLabel: { fontFamily: fontFamily[600], fontSize: 14, lineHeight: 18 },
  stopLabelOn: { fontFamily: fontFamily[700] },
  recommended: { ...typography.label, color: colors.accentInk },
  // The track runs from the first column's centre to the last's (the board's margin 16.67 % − 14).
  track: { height: KNOB, marginHorizontal: '12.5%' },
  rail: { position: 'absolute', left: KNOB / 2, right: KNOB / 2, top: 12, height: 4, borderRadius: radius.pill, backgroundColor: colors.line },
  dot: { position: 'absolute', top: 9, width: STOP, height: STOP, borderRadius: radius.pill, backgroundColor: colors.lineStrong },
  // A 1-point lime outline round the white-bordered knob (box-shadow 0 0 0 1px).
  knobRing: { position: 'absolute', left: -1, top: -1, width: KNOB + 2, height: KNOB + 2, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.selectedLine },
  knob: { width: KNOB, height: KNOB, borderWidth: 4, borderColor: colors.card, borderRadius: radius.pill, backgroundColor: colors.accent },
  card: { gap: space.sm, padding: space.xxl, borderRadius: radius.panel, backgroundColor: colors.card, ...cardShadow },
  cardTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  cardTitle: { fontFamily: fontFamily[600], fontSize: 16, lineHeight: 21.6, flexShrink: 1, color: colors.text },
  cardDays: { fontFamily: fontFamily[700], fontSize: 15, lineHeight: 20, color: colors.text },
  cardNote: { ...typography.note, color: colors.textSoft },
  accent: { color: colors.accentInk },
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
