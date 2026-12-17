import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, space } from '@/theme/tokens';

// Board 18 PlanHazir: label 14/1.4/500, figure 32/1.1/700 with its unit 16/600.
const label = { fontFamily: fontFamily[500], fontSize: 14, lineHeight: 19.6 };
const figure = { fontFamily: fontFamily[700], fontSize: 32, lineHeight: 35.2, letterSpacing: -0.64 };
const unit = { fontFamily: fontFamily[600], fontSize: 16 };
const PADDING = 18;

type DailyTargetProps = {
  /** "Günlük hedefin" */
  label: string;
  /** "2.050" */
  value: string;
  /** "kcal" */
  unit: string;
  /** What follows the figure: the macros (board 18, gap 14) or a line of text (board 85, gap 6). */
  children: ReactNode;
  gap: number;
};

/** The daily calorie target in a card (boards 18, 85, 89). */
export function DailyTarget({ label: labelText, value, unit: unitText, children, gap }: DailyTargetProps) {
  return (
    <View style={[styles.card, { gap }]}>
      <View style={styles.row}>
        <Text style={styles.label}>{labelText}</Text>
        <Text style={styles.figure}>
          {value} <Text style={styles.unit}>{unitText}</Text>
        </Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: PADDING, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  label: { ...label, color: colors.textMuted },
  figure: { ...figure, color: colors.text },
  unit: { ...unit, color: colors.textMuted },
});
