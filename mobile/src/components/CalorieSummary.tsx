import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { formatNumber, type Lang } from '@/lib/format';
import { useTween } from '@/lib/motion';
import { colors, space, typography } from '@/theme/tokens';

// The ring of board 21: 150 points, radius 65, 12-point stroke, starting at 12 o'clock.
const RING = 150;
const RADIUS = 65;
const STROKE = 12;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** Width of the eaten and target columns beside the ring. */
const SIDE = 72;
/** Four-digit numbers in the ring drop to 36 points ("2.050", board 27). */
const numberSmall = { ...typography.number, fontSize: 36, lineHeight: 36, letterSpacing: -1.08 };

type CalorieSummaryProps = {
  /** All three come from the rules module or the day's totals; nothing is computed here. */
  eaten: number;
  left: number;
  target: number;
  lang: Lang;
  /** "kcal alındı", "kcal kaldı", "hedef" */
  labels: { eaten: string; left: string; target: string };
  /** What the ring shows: "Günlük kalorinin yüzde 62'si alındı". */
  accessibilityLabel: string;
};

/**
 * Eaten at the left, the ring with what is left, the target at the right (board 21). The ring and
 * the three numbers move from the values shown before to the new ones (D131; from zero when the
 * screen first appears); the last frame shows exactly the numbers given.
 */
export function CalorieSummary({ eaten: eatenTo, left: leftTo, target: targetTo, lang, labels, accessibilityLabel }: CalorieSummaryProps) {
  const eaten = useTween(eatenTo);
  const left = useTween(leftTo);
  const target = useTween(targetTo);
  // The ring moves on its own: both numbers rising from zero together would keep their ratio.
  const share = useTween(targetTo > 0 ? Math.min(1, Math.max(0, eatenTo / targetTo)) : 0);
  const leftText = formatNumber(left, lang);
  return (
    <View style={styles.row}>
      <View style={styles.side}>
        <Text style={styles.stat} numberOfLines={1} adjustsFontSizeToFit>
          {formatNumber(eaten, lang)}
        </Text>
        <Text style={styles.caption}>{labels.eaten}</Text>
      </View>
      <View style={styles.ring} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
        <Svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`} fill="none">
          <Circle cx={RING / 2} cy={RING / 2} r={RADIUS} stroke={colors.line} strokeWidth={STROKE} />
          {/* A zero-length dash with a round cap would still draw a dot, so nothing eaten draws no arc. */}
          {share > 0 && (
            <Circle
              cx={RING / 2}
              cy={RING / 2}
              r={RADIUS}
              stroke={colors.accent}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={`${CIRCUMFERENCE * share} ${CIRCUMFERENCE}`}
              transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
            />
          )}
        </Svg>
        <View style={styles.centre}>
          {/* The size follows the final number, so it does not jump while the number moves. */}
          <Text style={[formatNumber(leftTo, lang).length > 4 ? numberSmall : typography.number, styles.text]} numberOfLines={1} adjustsFontSizeToFit>
            {leftText}
          </Text>
          <Text style={styles.caption} numberOfLines={1} adjustsFontSizeToFit>
            {labels.left}
          </Text>
        </View>
      </View>
      <View style={[styles.side, styles.end]}>
        <Text style={styles.stat} numberOfLines={1} adjustsFontSizeToFit>
          {formatNumber(target, lang)}
        </Text>
        <Text style={[styles.caption, styles.right]}>{labels.target}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  side: { width: SIDE, flexShrink: 1, gap: space.xxs },
  end: { alignItems: 'flex-end' },
  stat: { ...typography.stat, color: colors.text },
  caption: { ...typography.caption, color: colors.textMuted },
  right: { textAlign: 'right' },
  text: { color: colors.text },
  ring: { width: RING, height: RING, flexShrink: 0 },
  centre: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xxs,
    paddingHorizontal: STROKE + space.xs,
  },
});
