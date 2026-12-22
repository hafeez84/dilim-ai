import { StyleSheet, Text, View } from 'react-native';

import { Pressable } from '@/components/Motion';
import { Icon } from '@/components/Icon';
import { colors, fontFamily, pills, radius, size, space, typography } from '@/theme/tokens';

// The parts boards 46 (packaged product) and 48 (food detail) share.

/** 17/700 values in the macro colours (boards 46, 48); not in the tokens. */
const macroValue = { fontFamily: fontFamily[700], fontSize: 17, lineHeight: 20.4 };
const STEP = 44;
const STEPPER_VALUE_WIDTH = 56;

type MacroCellsProps = { cells: readonly { label: string; value: string; color: string }[] };

/** Three dark cells: grams of protein, carbohydrate and fat. */
export function MacroCells({ cells }: MacroCellsProps) {
  return (
    <View style={styles.cells}>
      {cells.map((cell) => (
        <View key={cell.label} style={styles.cell} accessible>
          <Text style={[styles.cellValue, { color: cell.color }]}>{cell.value}</Text>
          <Text style={styles.cellLabel} numberOfLines={1} adjustsFontSizeToFit>
            {cell.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

type AmountRowProps = {
  /** "Miktar" */
  label: string;
  /** "1 kase" */
  value: string;
  lessLabel: string;
  moreLabel: string;
  onLess: () => void;
  onMore: () => void;
  canLess: boolean;
  canMore: boolean;
};

/** The 60-point card with the amount and its minus and plus buttons. */
export function AmountRow({ label, value, lessLabel, moreLabel, onLess, onMore, canLess, canMore }: AmountRowProps) {
  return (
    <View style={styles.amount}>
      <Text style={styles.amountLabel}>{label}</Text>
      <View style={styles.stepper}>
        <Step icon="minus" label={lessLabel} onPress={onLess} disabled={!canLess} />
        <Text style={styles.amountValue} accessibilityLiveRegion="polite">
          {value}
        </Text>
        <Step icon="plus" label={moreLabel} onPress={onMore} disabled={!canMore} />
      </View>
    </View>
  );
}

function Step({ icon, label, onPress, disabled }: { icon: 'minus' | 'plus'; label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.step, disabled && styles.dim]}
    >
      <Icon name={icon} color={colors.text} size={size.iconSmall} />
    </Pressable>
  );
}

/** The dietitian's one line in a tinted box: lime, or amber when it warns. */
export function NoteBox({ text, warn = false }: { text: string; warn?: boolean }) {
  const look = warn ? pills.half : { color: colors.accent, background: 'rgba(163, 230, 53, 0.12)' };
  return (
    <View style={[styles.note, { backgroundColor: look.background }]}>
      <Text style={[styles.noteText, { color: look.color }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cells: { flexDirection: 'row', gap: space.md },
  cell: { flex: 1, gap: space.xxs, paddingVertical: space.ml, paddingHorizontal: space.lg, borderRadius: radius.controlSmall, backgroundColor: colors.canvas },
  cellValue: macroValue,
  cellLabel: { ...typography.caption, color: colors.textMuted },
  amount: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    height: size.optionMinHeight,
    paddingLeft: space.xxl,
    paddingRight: space.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.card,
  },
  amountLabel: { ...typography.row, color: colors.text },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.ml },
  step: { width: STEP, height: STEP, alignItems: 'center', justifyContent: 'center', borderRadius: radius.thumb, backgroundColor: colors.line },
  dim: { opacity: 0.5 },
  amountValue: { ...typography.buttonSecondary, minWidth: STEPPER_VALUE_WIDTH, textAlign: 'center', color: colors.text },
  note: { paddingVertical: space.xl, paddingHorizontal: space.xxl, borderRadius: radius.panel },
  noteText: typography.bodySmallStrong,
});
