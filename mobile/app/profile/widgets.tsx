// Board 66 Widget (story 13, FR-140): what the home-screen widget shows, drawn with the user's
// own numbers, and the three steps to add it. The native widget targets wait for the owner's
// developer account; this screen and widgetData.ts are what feeds them. The numbers are
// Today's (day.ts): the calories left and the next meal with its time and budget. The section
// "Kilit ekranı" (D128) previews the three lock-screen widgets: calories eaten, left, and both.
// Since D162 the preview is direction B (board 185): the calories left in a ring of the day's
// share, the three macros as thin bars and the next meal with the camera. A user in the pink look
// sees board 181 (D158): the pink ring and number, violet fat and a sparkle by the meal.
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { useToday, wallClock } from '@/lib/day';
import { formatNumber } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { useSession } from '@/lib/session';
import { widgetData, type WidgetData } from '@/lib/widgetData';
import { currentAccent } from '@/theme/accent';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

// Boards 66 and 185's sizes that the tokens do not have.
const BLOCK_GAP = 18;
const STEP = 26;
const STEPS_PADDING = 18;
const ROUND = 72;
const WIDGET_HEIGHT = 164;
const CAMERA = 34;
const MACRO_BAR = 5;
const MACRO_TRACK = '#EEF0EC';
// The ring (board 185): the accent over its own 25 % tint; on the lock screen, the phone's grey.
const RING = 120;
const RING_STROKE = 12;
const LOCK_RING = 6;
const WIDE_RING = 48;
const WIDE_RING_STROKE = 5;
const PINK = currentAccent() === 'pink';
const RING_TRACK = PINK ? 'rgba(244, 114, 182, 0.25)' : 'rgba(163, 230, 53, 0.25)';
const LOCK_TRACK = 'rgba(17, 20, 18, 0.15)';
const SPARKLE = 'M12 2c.6 4.8 2.2 8.4 10 10-7.8 1.6-9.4 5.2-10 10-.6-4.8-2.2-8.4-10-10 7.8-1.6 9.4-5.2 10-10z';

/** A ring of the day's share from 12 o'clock, drawn behind what sits in its middle. */
function Ring({ size, stroke, share, color, track }: { size: number; stroke: number; share: number; color: string; track: string }) {
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill} accessible={false}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
      {/* Nothing eaten: a dot where the day starts (board 185's morning); a zero-length dash with a
          round cap would draw one too, but not on every platform. */}
      {share === 0 && <Circle cx={size / 2} cy={stroke / 2} r={stroke / 2} fill={color} />}
      {share > 0 && (
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${length * share} ${length}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      )}
    </Svg>
  );
}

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
      {today && <WidgetPreview data={widgetData(today, clock)} />}
    </Screen>
  );
}

/** The widget's picture with its numbers, then how to add it. "Tabağı çek" is part of the
 * picture of the widget, not a button of this screen. */
function WidgetPreview({ data }: { data: WidgetData }) {
  const { t } = useTranslation('profile');
  const lang = useLang();
  const { left, next } = data;
  const meal = next ? t(`widget.meals.${next.slot}`) : '';
  const grams = data.macros;
  const macros = grams
    ? (['protein', 'carbs', 'fat'] as const).map((key) => ({
        key,
        eaten: grams.eaten[key],
        target: grams.target[key],
        share: grams.target[key] > 0 ? Math.min(1, grams.eaten[key] / grams.target[key]) : 0,
        color: colors[key],
      }))
    : [];
  // Android has no lock screen: the same three are small home-screen widgets, so the section's
  // heading and line say that instead (board 66's line about the phone's own colour is iOS's).
  const android = Platform.OS === 'android';
  return (
    <View style={styles.blocks}>
      <View style={styles.widget}>
        <View style={styles.ring}>
          <Ring size={RING} stroke={RING_STROKE} share={data.share} color={colors.accent} track={RING_TRACK} />
          <Text style={styles.leftNumber} numberOfLines={1} adjustsFontSizeToFit>
            {formatNumber(left, lang)}
          </Text>
          <Text style={styles.leftLabel}>{t('widget.left')}</Text>
        </View>
        <View style={styles.side}>
          {macros.map((m) => (
            <View key={m.key} style={styles.macro}>
              <View style={styles.macroRow}>
                <Text style={styles.macroName}>{t(`widget.${m.key}`)}</Text>
                <Text style={styles.macroAmount}>{`${formatNumber(m.eaten, lang)} / ${formatNumber(m.target, lang)} g`}</Text>
              </View>
              <View style={styles.macroTrack}>
                <View style={[styles.macroFill, { width: `${Math.round(m.share * 100)}%`, backgroundColor: m.color }]} />
              </View>
            </View>
          ))}
          <View style={styles.nextRow}>
            <View style={styles.nextText}>
              {/* The next meal; after the last planned meal, what was eaten today (board 185). */}
              <View style={styles.nextTitle}>
                <Text style={styles.nextMeal} numberOfLines={1}>
                  {next
                    ? next.time
                      ? t('widget.next', { meal, time: next.time })
                      : t('widget.nextNoTime', { meal })
                    : t('widget.eatenLine', { kcal: formatNumber(data.eaten, lang) })}
                </Text>
                {PINK && <Sparkle size={10} color={colors.accentInk} />}
              </View>
              {next && <Text style={styles.nextBudget}>{t('widget.budget', { kcal: formatNumber(next.budget, lang) })}</Text>}
            </View>
            <View style={styles.camera}>
              <Icon name="camera" size={16} color={colors.onAccent} />
            </View>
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
            <Ring size={ROUND} stroke={LOCK_RING} share={data.share} color={colors.text} track={LOCK_TRACK} />
            <Text style={styles.roundNumber}>{formatNumber(left, lang)}</Text>
            <Text style={styles.roundLabel}>{t('widget.leftShort')}</Text>
          </View>
          <View style={styles.wide}>
            <View style={styles.wideRing}>
              <Ring size={WIDE_RING} stroke={WIDE_RING_STROKE} share={data.share} color={colors.text} track={LOCK_TRACK} />
            </View>
            <View style={styles.wideText}>
              <View style={styles.nextTitle}>
                <Text style={styles.wideLeft} numberOfLines={1} adjustsFontSizeToFit>
                  {t('widget.leftLine', { kcal: formatNumber(left, lang) })}
                </Text>
                {PINK && <Sparkle size={11} color={colors.text} />}
              </View>
              <Text style={styles.wideEaten}>{t('widget.eatenLine', { kcal: formatNumber(data.eaten, lang) })}</Text>
            </View>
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
  // Board 185's medium widget: one white surface with a soft shadow.
  widget: {
    height: WIDGET_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xxl,
    padding: space.xxl,
    borderRadius: radius.card,
    backgroundColor: colors.card,
    shadowColor: colors.text,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center', gap: space.hair },
  leftNumber: { ...typography.number, fontSize: 30, lineHeight: 32, maxWidth: RING - 2 * RING_STROKE - space.lg, color: colors.accentInk },
  leftLabel: { fontFamily: fontFamily[600], fontSize: 11, lineHeight: 13, color: colors.textMuted },
  side: { flex: 1, gap: 7 },
  macro: { gap: space.xs },
  macroRow: { flexDirection: 'row', justifyContent: 'space-between' },
  macroName: { fontFamily: fontFamily[600], fontSize: 11, lineHeight: 13, color: colors.textMuted },
  macroAmount: { fontFamily: fontFamily[600], fontSize: 11, lineHeight: 13, color: colors.text },
  macroTrack: { height: MACRO_BAR, borderRadius: radius.pill, backgroundColor: MACRO_TRACK, overflow: 'hidden' },
  macroFill: { height: MACRO_BAR, borderRadius: radius.pill },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  nextText: { flex: 1, gap: space.hair },
  nextTitle: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  nextMeal: { fontFamily: fontFamily[700], fontSize: 13, lineHeight: 16, color: colors.text, flexShrink: 1 },
  nextBudget: { fontFamily: fontFamily[400], fontSize: 11, lineHeight: 13, color: colors.textMuted },
  camera: { width: CAMERA, height: CAMERA, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.ml,
    paddingHorizontal: space.lg,
    borderRadius: radius.control,
    backgroundColor: colors.line,
  },
  wideRing: { width: WIDE_RING, height: WIDE_RING },
  wideText: { flex: 1, gap: 3 },
  wideLeft: { fontFamily: fontFamily[700], fontSize: 13, lineHeight: 16, color: colors.text, flexShrink: 1 },
  wideEaten: { ...typography.caption, lineHeight: 14, color: colors.textSoft },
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
