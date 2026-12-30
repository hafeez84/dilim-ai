// Board 66 Widget (story 13, FR-140): what the home-screen widget shows, drawn with the user's
// own numbers, and the three steps to add it. The native widget targets wait for the owner's
// developer account; this screen and widgetData.ts are what feeds them. The numbers are
// Today's (day.ts): the calories left and the next meal with its time and budget. The section
// "Kilit ekranı" (D128) previews the three lock-screen widgets: calories eaten, left, and both.
// A user in the pink look sees board 181 (D158): pink-tinted tiles, the calories left in a ring of
// the day's share, sparkles and the day's playful line, as the native widgets draw them.
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Screen } from '@/components/Screen';
import { useToday, wallClock } from '@/lib/day';
import { formatNumber } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { useSession } from '@/lib/session';
import { widgetData, widgetLine, type WidgetData } from '@/lib/widgetData';
import { currentAccent } from '@/theme/accent';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

// Board 66's sizes that the tokens do not have.
const BLOCK_GAP = 18;
const TILE = 150;
const SNAP_HEIGHT = 40;
const STEP = 26;
const STEPS_PADDING = 18;
const ROUND = 72;
const BAR = 4;
// Board 181 (the pink look): the tiles' tint and line, the ring, the number in it and the sparkle.
const PINK = currentAccent() === 'pink';
const PINK_TILE = '#FDF2F8';
const PINK_LINE = '#FBCFE8';
const RING = 112;
const RING_STROKE = 10;
const RING_RADIUS = (RING - RING_STROKE) / 2;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const RING_NUMBER = 32;
const MARK_INSET = 16;
const SPARKLE = 'M12 2c.6 4.8 2.2 8.4 10 10-7.8 1.6-9.4 5.2-10 10-.6-4.8-2.2-8.4-10-10 7.8-1.6 9.4-5.2 10-10z';

/** The pink look's mark (board 181), decorative. */
function Sparkle({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path d={SPARKLE} fill={color} />
    </Svg>
  );
}

/** Development only, as Today's `?now=` (day.ts `devNow`): the boards' clock on this route too,
 * so board 66 can be compared on the story day. */
function devClock(value: string | undefined): { date: string; time: string } | undefined {
  const match = __DEV__ && value ? /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(value) : null;
  return match?.[1] && match[2] ? { date: match[1], time: match[2] } : undefined;
}

export default function WidgetsScreen() {
  const { t } = useTranslation('profile');
  const { now } = useLocalSearchParams<{ now?: string }>();
  // As Today loads its day; the stored copy shows at once and is refreshed after.
  const today = useToday(now);
  const zone = useSession().timeZone ?? 'Europe/Istanbul';
  const clock = devClock(now) ?? wallClock(new Date(), zone);
  const back = { label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/profile')) };
  return (
    <Screen back={back} title={t('widget.title')} headerGap={BLOCK_GAP}>
      {/* Until the day answers (well under a second) the frame alone shows. */}
      {today && <WidgetPreview data={widgetData(today, clock)} date={clock.date} />}
    </Screen>
  );
}

/** The widget's picture with its numbers, then how to add it. "Tabağı çek" is part of the
 * picture of the widget, not a button of this screen. */
function WidgetPreview({ data, date }: { data: WidgetData; date: string }) {
  const { t } = useTranslation('profile');
  const lang = useLang();
  const { left, next } = data;
  const meal = next ? t(`widget.meals.${next.slot}`) : '';
  // Android has no lock screen: the same three are small home-screen widgets, so the section's
  // heading and line say that instead (board 66's line about the phone's own colour is iOS's).
  const android = Platform.OS === 'android';
  return (
    <View style={styles.blocks}>
      <View style={styles.preview}>
        <View style={styles.leftTile}>
          {PINK && (
            <>
              <Svg width={RING} height={RING} style={styles.ring} accessible={false}>
                <Circle cx={RING / 2} cy={RING / 2} r={RING_RADIUS} stroke={PINK_LINE} strokeWidth={RING_STROKE} fill="none" />
                {/* A zero-length dash with a round cap would still draw a dot. */}
                {data.share > 0 && (
                  <Circle
                    cx={RING / 2}
                    cy={RING / 2}
                    r={RING_RADIUS}
                    stroke={colors.accent}
                    strokeWidth={RING_STROKE}
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={`${RING_LENGTH * data.share} ${RING_LENGTH}`}
                    transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
                  />
                )}
              </Svg>
              <View style={styles.corner}>
                <Sparkle size={14} color={colors.accentInk} />
              </View>
            </>
          )}
          <Text style={styles.leftNumber} numberOfLines={1} adjustsFontSizeToFit>
            {formatNumber(left, lang)}
          </Text>
          <Text style={styles.leftLabel}>{t('widget.left')}</Text>
        </View>
        <View style={[styles.nextTile, next === null && styles.nextTileOnly]}>
          {next && (
            <View style={styles.nextTitle}>
              <Text style={styles.nextMeal}>{next.time ? t('widget.next', { meal, time: next.time }) : t('widget.nextNoTime', { meal })}</Text>
              {PINK && <Sparkle size={12} color={colors.accentInk} />}
            </View>
          )}
          {next && <Text style={styles.nextBudget}>{t('widget.budget', { kcal: formatNumber(next.budget, lang) })}</Text>}
          {PINK && next && <Text style={styles.line}>{t(widgetLine(date))}</Text>}
          <View style={styles.snap}>
            <Text style={styles.snapText}>{t('widget.snap')}</Text>
          </View>
        </View>
      </View>
      <View style={styles.lock}>
        <Text style={styles.lockTitle}>{t(android ? 'widget.lockTitleAndroid' : 'widget.lockTitle')}</Text>
        <View style={styles.lockRow}>
          <View style={styles.round}>
            <Text style={styles.roundNumber}>{formatNumber(data.eaten, lang)}</Text>
            <Text style={styles.roundLabel}>{t('widget.eatenShort')}</Text>
          </View>
          <View style={styles.round}>
            <Text style={styles.roundNumber}>{formatNumber(left, lang)}</Text>
            <Text style={styles.roundLabel}>{t('widget.leftShort')}</Text>
          </View>
          <View style={styles.wide}>
            <View style={styles.nextTitle}>
              <Text style={styles.wideEaten}>{t('widget.eatenLine', { kcal: formatNumber(data.eaten, lang) })}</Text>
              {PINK && <Sparkle size={11} color={colors.text} />}
            </View>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${Math.round(data.share * 100)}%` }]} />
            </View>
            <Text style={styles.wideLeft}>{t('widget.leftLine', { kcal: formatNumber(left, lang) })}</Text>
          </View>
        </View>
        <Text style={styles.lockText}>{t(android ? 'widget.lockTextAndroid' : 'widget.lockText')}</Text>
      </View>
      <View style={styles.how}>
        <Text style={styles.howTitle}>{t('widget.how')}</Text>
        {[1, 2, 3].map((n) => (
          <View key={n} style={styles.step}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>{n}</Text>
            </View>
            <Text style={styles.stepText}>{t(`widget.step${n}`)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: BLOCK_GAP },
  preview: { flexDirection: 'row', gap: space.lg },
  leftTile: {
    width: TILE,
    height: TILE,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    borderWidth: 1,
    borderColor: PINK ? PINK_LINE : colors.line,
    borderRadius: radius.sheet,
    backgroundColor: PINK ? PINK_TILE : colors.card,
  },
  // Placed inside the tile's 1 px border, so its insets are the board's less 1.
  ring: { position: 'absolute', top: (TILE - RING) / 2 - 1, left: (TILE - RING) / 2 - 1 },
  corner: { position: 'absolute', top: MARK_INSET - 1, right: MARK_INSET - 1 },
  leftNumber: { ...typography.number, ...(PINK && { fontSize: RING_NUMBER, lineHeight: RING_NUMBER, maxWidth: RING - 2 * RING_STROKE - space.lg }), color: colors.accentInk },
  leftLabel: { ...typography.caption, color: colors.textMuted },
  nextTile: {
    flex: 1,
    height: TILE,
    justifyContent: 'space-between',
    padding: space.xxl,
    borderWidth: 1,
    borderColor: PINK ? PINK_LINE : colors.line,
    borderRadius: radius.sheet,
    backgroundColor: PINK ? PINK_TILE : colors.card,
  },
  nextTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // No next meal: the shortcut alone, at the bottom where the board puts it.
  nextTileOnly: { justifyContent: 'flex-end' },
  nextMeal: { ...typography.noteStrong, color: colors.text },
  nextBudget: { ...typography.fine, color: colors.textMuted },
  line: { ...typography.fine, fontFamily: fontFamily[500], color: colors.accentInk },
  snap: {
    height: SNAP_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.thumb,
    backgroundColor: colors.accent,
  },
  snapText: { ...typography.noteStrong, color: colors.onAccent },
  lock: { gap: space.lg },
  lockTitle: { ...typography.bodyStrong, fontFamily: fontFamily[600], color: colors.text },
  lockRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  lockText: { ...typography.fine, color: colors.textMuted },
  // The lock screen draws these in the phone's single colour: a grey on the line colour, no lime.
  round: {
    width: ROUND,
    height: ROUND,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xxs,
    borderRadius: radius.pill,
    backgroundColor: colors.line,
  },
  roundNumber: { ...typography.heading, letterSpacing: -0.36, color: colors.text },
  roundLabel: { fontFamily: fontFamily[500], fontSize: 10, lineHeight: 12, color: colors.textSoft },
  wide: {
    flex: 1,
    height: ROUND,
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.xl,
    borderRadius: radius.control,
    backgroundColor: colors.line,
  },
  wideEaten: { ...typography.noteStrong, lineHeight: 16, color: colors.text },
  wideLeft: { ...typography.caption, lineHeight: 14, color: colors.textSoft },
  bar: { height: BAR, borderRadius: radius.pill, backgroundColor: colors.canvas },
  barFill: { height: BAR, borderRadius: radius.pill, backgroundColor: colors.text },
  how: {
    gap: space.xl,
    padding: STEPS_PADDING,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  howTitle: { ...typography.bodyStrong, fontFamily: fontFamily[600], color: colors.text },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  stepNumber: {
    width: STEP,
    height: STEP,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.line,
  },
  stepNumberText: { ...typography.noteStrong, fontFamily: fontFamily[700], color: colors.text },
  stepText: { ...typography.bodySmall, flex: 1, color: colors.textSoft },
});
