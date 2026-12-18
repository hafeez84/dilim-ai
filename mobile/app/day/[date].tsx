// Board 54 GunDetay: the day in detail, opened from Today's calorie card. The health score and its
// checks are rules.ts's (healthScore, healthChecks), hidden for the users of FR-182; the tip is
// templated from the checks (D61); fibre, sugar, sodium, water and movement are the database's.
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { formatNumber } from '@/lib/format';
import { loadDay, type DayDetail } from '@/lib/logging';
import { healthTip } from '@/lib/logView';
import { useLang } from '@/lib/onboardingStore';
import { useFocusLoad } from '@/lib/progress';
import { PARAMS, type IsoDate } from '@/lib/rules';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

// Sizes, type and the fibre colour of board 54 that the tokens do not have.
const GAP = 14;
const CARD_PADDING = 18;
const SCORE_BAR = 8;
const TILE_BAR = 5;
const ROW_HEIGHT = 64;
const PILL_HEIGHT = 36;
const FIBRE = '#A78BFA';
const MAX_SCORE = 10;
const scoreTitle = { fontFamily: fontFamily[600], fontSize: 15, lineHeight: 18 };
const scoreNumber = { fontFamily: fontFamily[700], fontSize: 26, lineHeight: 26, letterSpacing: -0.52 };
const scoreUnit = { fontFamily: fontFamily[600], fontSize: 14 };
const tileValue = { fontFamily: fontFamily[700], fontSize: 18, lineHeight: 19.8 };
const tileFoot = { fontFamily: fontFamily[500], fontSize: 11, lineHeight: 13.2 };
const rowSubtitle = { fontFamily: fontFamily[400], fontSize: 13, lineHeight: 16.9 };
const pillText = { fontFamily: fontFamily[600], fontSize: 14, lineHeight: 16.8 };

export default function DayScreen() {
  const { t } = useTranslation('day');
  const { date } = useLocalSearchParams<{ date: IsoDate }>();
  const load = useCallback(() => loadDay(date), [date]);
  const day = useFocusLoad(load);
  return (
    <Screen back={{ label: t('back'), onPress: () => router.back() }} title={t('title')} headerGap={GAP}>
      {day && <Detail day={day} date={date} />}
    </Screen>
  );
}

function Detail({ day, date }: { day: DayDetail; date: IsoDate }) {
  const { t } = useTranslation('day');
  const lang = useLang();
  const n = (value: number) => formatNumber(Math.round(value), lang);
  const h = PARAMS.health;

  const tip = day.health && healthTip(day.health.checks);
  // Sugar and sodium cannot come back under their limit the same day: their suggestion is for tomorrow.
  const evening = (check: string) => day.eveningLeft || check === 'sugar' || check === 'sodium';
  const tipText =
    tip &&
    [tip.praise && t(`praise.${tip.praise}`), tip.suggest && t(evening(tip.suggest) ? `suggest.${tip.suggest}` : `suggestTomorrow.${tip.suggest}`)]
      .filter(Boolean)
      .join(' ');

  const movement = [
    ...(day.steps !== null ? [t('steps', { value: n(day.steps) })] : []),
    ...day.exercise.map((e) => t(`exercise.${e.kind}`, { count: e.minutes })),
  ].join(' · ');

  const go = (pathname: '/water' | '/exercise') => router.push({ pathname, params: { date } });

  return (
    <View style={styles.blocks}>
      {/* FR-182: no score for an eating-disorder history or when the user turned it off. A day with
          no meal has no score: the rule would give 8 for nothing eaten, so a dash stands there. */}
      {(day.health || day.empty) && (
        <Card style={styles.scoreCard}>
          <View style={styles.scoreTop}>
            <Text style={styles.scoreTitle}>{t('score')}</Text>
            {day.health ? (
              <Text style={styles.scoreNumber} accessibilityLabel={t('scoreLabel', { score: day.health.score })}>
                {day.health.score} <Text style={styles.scoreUnit}>{t('outOf')}</Text>
              </Text>
            ) : (
              <Text style={[styles.scoreNumber, styles.muted]}>–</Text>
            )}
          </View>
          <Bar share={day.health ? day.health.score / MAX_SCORE : 0} color={colors.accent} height={SCORE_BAR} />
          {tipText ? <Text style={styles.tip}>{tipText}</Text> : null}
        </Card>
      )}

      <View style={styles.tiles}>
        <Tile label={t('fibre')} value={t('grams', { value: n(day.nutrients.fibre) })} share={day.nutrients.fibre / h.fibreGoalG} color={FIBRE} foot={t('fibreGoal', { value: n(h.fibreGoalG) })} />
        <Tile label={t('sugar')} value={t('grams', { value: n(day.nutrients.sugar) })} share={day.nutrients.sugar / h.sugarLimitG} color={colors.fat} foot={t('sugarLimit', { value: n(h.sugarLimitG) })} />
        <Tile label={t('sodium')} value={t('mg', { value: n(day.nutrients.sodium) })} share={day.nutrients.sodium / h.sodiumLimitMg} color={colors.carbs} foot={t('sodiumLimit', { value: n(h.sodiumLimitMg) })} />
      </View>

      <Row
        title={t('water')}
        subtitle={t('waterLine', { count: day.water.glasses, goal: day.water.goalGlasses, ml: n(day.water.ml) })}
        action={t('addWater')}
        color={colors.protein}
        onPress={() => go('/water')}
      />
      <Row title={t('movement')} subtitle={movement || t('noMovement')} action={t('addExercise')} color={colors.accent} onPress={() => go('/exercise')} />
    </View>
  );
}

function Bar({ share, color, height }: { share: number; color: string; height: number }) {
  return (
    <View style={[styles.track, { height }]}>
      <View style={{ width: `${Math.min(1, Math.max(0, share)) * 100}%`, height, borderRadius: radius.pill, backgroundColor: color }} />
    </View>
  );
}

function Tile({ label, value, share, color, foot }: { label: string; value: string; share: number; color: string; foot: string }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}, ${value}, ${foot}`}>
      <Text style={[typography.caption, styles.muted]}>{label}</Text>
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Bar share={share} color={color} height={TILE_BAR} />
      <Text style={[tileFoot, styles.muted]} numberOfLines={1} adjustsFontSizeToFit>
        {foot}
      </Text>
    </View>
  );
}

type RowProps = { title: string; subtitle: string; action: string; color: string; onPress: () => void };

function Row({ title, subtitle, action, color, onPress }: RowProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}, ${action}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.rowText}>
        <Text style={styles.scoreTitle}>{title}</Text>
        <Text style={[rowSubtitle, styles.muted]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <View style={styles.pill}>
        <Text style={[pillText, { color }]}>{action}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: GAP },
  scoreCard: { gap: space.ml, padding: CARD_PADDING },
  scoreTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  scoreTitle: { ...scoreTitle, color: colors.text },
  scoreNumber: { ...scoreNumber, color: colors.accent },
  scoreUnit: { ...scoreUnit, letterSpacing: 0, color: colors.textMuted },
  tip: { ...typography.note, color: colors.textMuted },
  muted: { color: colors.textMuted },
  track: { borderRadius: radius.pill, backgroundColor: colors.line },
  tiles: { flexDirection: 'row', gap: space.md },
  tile: {
    flex: 1,
    gap: space.sm,
    paddingVertical: space.xl,
    paddingHorizontal: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.tile,
    backgroundColor: colors.card,
  },
  tileValue: { ...tileValue, color: colors.text },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    minHeight: ROW_HEIGHT,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.card,
  },
  rowText: { flexShrink: 1, gap: space.xxs },
  pill: { justifyContent: 'center', height: PILL_HEIGHT, paddingHorizontal: space.xl, borderRadius: radius.thumb, backgroundColor: colors.line },
  pressed: { opacity: 0.8 },
});
