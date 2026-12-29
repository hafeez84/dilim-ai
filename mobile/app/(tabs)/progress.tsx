// Board 34 Ilerleme: the weight now, the way to the target, the weight line against the plan line
// (rules.ts's planLine, drawn with react-native-svg), the distance ahead of the plan (aheadKg),
// the streak (the database's streak()) and the estimated arrival (rules.ts, from the latest weight).
import { router } from 'expo-router';
import { Trans, useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { Pressable } from '@/components/Motion';
import { formatNumber, formatShortDate, formatWeight, shownWeight, weightNumber, weightUnit, type Lang, type Units } from '@/lib/format';
import { inCase } from '@/lib/onboardingFlow';
import { useTween } from '@/lib/motion';
import { useLang } from '@/lib/onboardingStore';
import { dayMonth, journeyFigures, loadJourney, loadStreak, useFocusLoad, type Journey } from '@/lib/progress';
import { BOX, chart, type Point } from '@/lib/progressView';
import { daysBetween } from '@/lib/rules';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

// Board 34's sizes that the tokens do not have.
const TOP = 20;
const CARD_PADDING = 18;
const BAR = 8;
const AXIS_Y = 125;
const LABEL_Y = 143;
const weightFigure = { fontFamily: fontFamily[700], fontSize: 36, lineHeight: 36, letterSpacing: -1.08 };
const unitText = { fontFamily: fontFamily[600], fontSize: 18, letterSpacing: 0 };
const tileFigure = { fontFamily: fontFamily[700], fontSize: 22, lineHeight: 26.4, letterSpacing: -0.44 };

async function loadTab(userId: string) {
  const journey = await loadJourney(userId);
  return { journey, streak: await loadStreak(journey.today) };
}

export default function ProgressTab() {
  const data = useFocusLoad(loadTab);
  if (!data) return <View style={styles.screen} />;
  return <Progress journey={data.journey} streak={data.streak} />;
}

function Progress({ journey, streak }: { journey: Journey; streak: number }) {
  const { t } = useTranslation('progress');
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const { start, latest, ahead, expectedKg10, segments, arrival } = journeyFigures(journey);
  if (!start || !latest) return <View style={styles.screen} />;

  const target = journey.active.targetWeightKg10;
  const change = start.weightKg10 - latest.weightKg10; // lost when positive
  const gaining = journey.active.deficitKcal < 0;
  const share = target === null || target === start.weightKg10 ? 1 : Math.min(1, Math.max(0, change / (start.weightKg10 - target)));
  const keeping = journey.active.deficitKcal === 0;
  const units = journey.units;
  const weight = (kg10: number) => formatWeight(kg10, units, lang);
  const number = (kg10: number) => weightNumber(kg10, units, lang);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + TOP }]} showsVerticalScrollIndicator={false}>
      <Text style={styles.title} accessibilityRole="header">
        {t('tab.title')}
      </Text>

      <View style={styles.card}>
        <View style={styles.nowRow}>
          <View style={styles.now}>
            <Text style={styles.label}>{t('tab.current')}</Text>
            <Text style={styles.weight}>
              {number(latest.weightKg10)} <Text style={styles.weightUnit}>{weightUnit(units)}</Text>
            </Text>
          </View>
          <Pressable onPress={() => router.push('/weigh-in')} accessibilityRole="button" style={[styles.weighIn]}>
            <Text style={styles.weighInText}>{t('tab.weighIn')}</Text>
          </Pressable>
        </View>
        <View style={styles.track} accessible accessibilityLabel={t('tab.progressBar', { percent: Math.round(share * 100) })}>
          <Fill share={share} />
        </View>
        <View style={styles.wayRow}>
          <Text style={[styles.way, styles.lost, (gaining ? change > 0 : change < 0) && styles.plain]}>
            {t(change >= 0 ? 'tab.lost' : 'tab.gained', { kg: weight(Math.abs(change)) })}
          </Text>
          {target !== null && (
            <Text style={styles.way}>{t('tab.target', { target: weight(target), left: weight(Math.abs(latest.weightKg10 - target)) })}</Text>
          )}
        </View>
      </View>

      <View style={[styles.card, styles.chartCard]}>
        <View style={styles.chartHead}>
          <Pressable onPress={() => router.push('/weight-history')} accessibilityRole="link" style={[styles.chartLink]}>
            <Text style={styles.chartTitle} accessibilityRole="header">
              {t('tab.chart.title')}
            </Text>
            <Icon name="chevronRight" color={colors.textMuted} size={16} />
          </Pressable>
          <View style={styles.legend} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <View style={styles.legendItem}>
              <View style={styles.legendLine} />
              <Text style={styles.legendText}>{t('tab.chart.you')}</Text>
            </View>
            <View style={styles.legendItem}>
              <Svg width={14} height={2}>
                <Line x1={0} y1={1} x2={14} y2={1} stroke={colors.textMuted} strokeWidth={2} strokeDasharray="5 4" />
              </Svg>
              <Text style={styles.legendText}>{t('tab.chart.plan')}</Text>
            </View>
          </View>
        </View>
        <WeightChart
          journey={journey}
          segments={segments}
          units={units}
          lang={lang}
          label={t(latest.weightKg10 <= start.weightKg10 ? 'tab.chart.down' : 'tab.chart.up', {
            days: daysBetween(start.date, latest.date) + 1,
            from: inCase(number(start.weightKg10), 'ablative', lang),
            to: inCase(number(latest.weightKg10), 'dative', lang),
            plan: number(expectedKg10),
          })}
        />
        {!keeping && (
          <Text style={styles.ahead}>
            <Trans
              t={t}
              i18nKey={ahead > 0 ? 'tab.ahead' : ahead < 0 ? 'tab.behind' : 'tab.onPlan'}
              values={{ kg: weight(Math.round(Math.abs(ahead) * 10)) }}
              components={{ hl: <Text style={ahead < 0 ? styles.behind : styles.accentStrong} /> }}
            />
          </Text>
        )}
      </View>

      <View style={styles.tiles}>
        <Pressable onPress={() => router.push('/badges')} accessibilityRole="button" style={[styles.tile]}>
          <Text style={styles.tileLabel}>{t('tab.streak')}</Text>
          <Text style={styles.tileValue}>{t(streak === 1 ? 'tab.days.one' : 'tab.days.other', { count: streak })}</Text>
        </Pressable>
        <View style={styles.tile} accessible>
          <Text style={styles.tileLabel}>{t('tab.arrival')}</Text>
          <Text style={styles.tileValue}>{arrival ? dayMonth(arrival, lang) : '–'}</Text>
        </View>
      </View>
    </ScrollView>
  );
}

/** The bar of the way to the target; it fills from where it stood (from zero on the first load, D131). */
function Fill({ share }: { share: number }) {
  const shown = useTween(share);
  return <View style={[styles.fill, { width: `${shown * 100}%` }]} />;
}

type ChartProps = { journey: Journey; segments: ReturnType<typeof journeyFigures>['segments']; units: Units; lang: Lang; label: string };

/** Board 34's chart: grid, axis, the dashed plan line, the weigh-ins with the latest filled. It is
 * drawn in tenths of the user's unit (kg or lb), so the grid falls on round numbers of that unit. */
function WeightChart({ journey, segments, units, lang, label }: ChartProps) {
  const shown = (p: Point): Point => ({ date: p.date, weightKg10: Math.round(shownWeight(p.weightKg10, units) * 10) });
  const c = chart(journey.weighIns.map(shown), segments.map((s) => ({ ...s, from: shown(s.from), to: shown(s.to) })));
  const points = c.weights;
  const latest = points[points.length - 1];
  // The weight line draws in from the first weigh-in (D131); each point shows once the line reaches it.
  const along: number[] = [];
  let length = 0;
  points.forEach((p, i) => {
    const before = points[i - 1];
    if (before) length += Math.hypot(p.x - before.x, p.y - before.y);
    along.push(length);
  });
  const drawn = length * useTween(1);
  const reached = (i: number) => (along[i] ?? 0) <= drawn;
  const text = { fill: colors.textMuted, fontFamily: fontFamily[400], fontSize: 12 };
  return (
    <Svg width="100%" height={BOX.height} viewBox={`0 0 ${BOX.width} ${BOX.height}`} accessible accessibilityRole="image" accessibilityLabel={label}>
      {c.grid.map((g) => (
        <Path key={g.kg10} d={`M${BOX.left} ${g.y}H${BOX.right}`} stroke={colors.line} strokeWidth={1} />
      ))}
      <Path d={`M${BOX.left} ${AXIS_Y}H${BOX.right}`} stroke={colors.lineStrong} strokeWidth={1} />
      {c.plan.map((s) => (
        <Line key={`${s.x1}-${s.y1}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={colors.textMuted} strokeWidth={1.5} strokeDasharray="5 5" strokeLinecap="round" />
      ))}
      {points.length > 1 && (
        <Path
          d={points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join('')}
          stroke={colors.selectedLine}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[length, length]}
          strokeDashoffset={length - drawn}
          fill="none"
        />
      )}
      {points.slice(0, -1).map((p, i) => reached(i) && <Circle key={`${p.x}-${p.y}`} cx={p.x} cy={p.y} r={3.5} fill={colors.card} stroke={colors.selectedLine} strokeWidth={2} />)}
      {latest && reached(points.length - 1) && <Circle cx={latest.x} cy={latest.y} r={5.5} fill={colors.selectedLine} />}
      {c.grid.map((g) => (
        <SvgText key={g.kg10} x={4} y={g.y + 4} {...text}>
          {formatNumber(g.kg10 / 10, lang, g.kg10 % 10 === 0 ? 0 : 1)}
        </SvgText>
      ))}
      <SvgText x={BOX.left} y={LABEL_Y} {...text}>
        {formatShortDate(c.first, lang)}
      </SvgText>
      {c.last !== c.first && (
        <SvgText x={BOX.right} y={LABEL_Y} textAnchor="end" {...text}>
          {formatShortDate(c.last, lang)}
        </SvgText>
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { gap: space.xl, paddingHorizontal: space.x3, paddingBottom: space.xl },
  title: { ...typography.greeting, color: colors.text },
  card: { gap: space.lg, padding: CARD_PADDING, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  chartCard: { gap: space.ml },
  nowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg },
  now: { flexShrink: 1, gap: space.xs },
  label: { ...typography.caption, fontSize: 13, lineHeight: 16.9, color: colors.textMuted },
  weight: { ...weightFigure, color: colors.text },
  weightUnit: { ...unitText, color: colors.textMuted },
  weighIn: { height: 44, justifyContent: 'center', paddingHorizontal: CARD_PADDING, borderRadius: radius.controlSmall, backgroundColor: colors.accent },
  weighInText: { ...typography.itemTitle, color: colors.onAccent },
  track: { height: BAR, borderRadius: radius.pill, backgroundColor: colors.line },
  fill: { height: BAR, borderRadius: radius.pill, backgroundColor: colors.accent },
  wayRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.md },
  way: { ...typography.note, lineHeight: 18.2, color: colors.textMuted },
  lost: { fontFamily: fontFamily[600], color: colors.accentInk },
  plain: { color: colors.text },
  chartHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chartLink: { flexDirection: 'row', alignItems: 'center', gap: space.xs, height: 44 },
  chartTitle: { ...typography.bodyStrong, fontFamily: fontFamily[600], color: colors.text },
  legend: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  legendLine: { width: 14, height: 3, borderRadius: 2, backgroundColor: colors.selectedLine },
  legendText: { ...typography.caption, lineHeight: 16.8, color: colors.textMuted },
  ahead: { ...typography.bodySmall, lineHeight: 19.6, color: colors.textSoft },
  accentStrong: { fontFamily: fontFamily[600], color: colors.accentInk },
  behind: { fontFamily: fontFamily[600], color: colors.text },
  tiles: { flexDirection: 'row', gap: space.ml },
  tile: { flex: 1, gap: space.xs, padding: space.xxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.panel, backgroundColor: colors.card },
  tileLabel: { ...typography.caption, color: colors.textMuted },
  tileValue: { ...tileFigure, color: colors.text },
});
