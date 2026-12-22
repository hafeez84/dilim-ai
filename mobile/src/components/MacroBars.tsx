import { StyleSheet, Text, View } from 'react-native';

import { formatNumber, type Lang } from '@/lib/format';
import { useTween } from '@/lib/motion';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Column widths of board 21; they grow with larger text instead of cutting it.
const LABEL_WIDTH = 92;
const VALUE_WIDTH = 76;

export type Macro = 'protein' | 'carbs' | 'fat';
const order: readonly Macro[] = ['protein', 'carbs', 'fat'];

type MacroBarsProps = {
  /** Grams so far and the day's targets, from the day's totals and the rules module. */
  eaten: Record<Macro, number>;
  target: Record<Macro, number>;
  /** "Protein", "Karbonhidrat", "Yağ" */
  labels: Record<Macro, string>;
  /** "g" */
  unit: string;
  lang: Lang;
};

/** Three bars in the macro colours with "78 / 140 g" at the right (board 21). */
export function MacroBars({ eaten, target, labels, unit, lang }: MacroBarsProps) {
  return (
    <View style={styles.list}>
      {order.map((macro) => (
        <MacroBar key={macro} macro={macro} eaten={eaten[macro]} target={target[macro]} label={labels[macro]} unit={unit} lang={lang} />
      ))}
    </View>
  );
}

type MacroBarProps = { macro: Macro; eaten: number; target: number; label: string; unit: string; lang: Lang };

/** One bar; it and its grams move from the values shown before to the new ones (D131). */
function MacroBar({ macro, eaten: eatenTo, target: targetTo, label, unit, lang }: MacroBarProps) {
  const eaten = useTween(eatenTo);
  const target = useTween(targetTo);
  const share = useTween(targetTo > 0 ? Math.min(1, Math.max(0, eatenTo / targetTo)) : 0);
  return (
    <View style={styles.row} accessible>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${share * 100}%`, backgroundColor: colors[macro] }]} />
      </View>
      <Text style={styles.value}>
        <Text style={styles.eaten}>{formatNumber(eaten, lang)}</Text> / {formatNumber(target, lang)} {unit}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.ml },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.ml },
  label: { ...typography.label, minWidth: LABEL_WIDTH, color: colors.text },
  track: { flex: 1, height: size.macroBar, borderRadius: radius.pill, backgroundColor: colors.line },
  fill: { height: size.macroBar, borderRadius: radius.pill },
  value: { ...typography.caption, minWidth: VALUE_WIDTH, textAlign: 'right', color: colors.textMuted },
  eaten: { fontFamily: fontFamily[600], color: colors.text },
});
