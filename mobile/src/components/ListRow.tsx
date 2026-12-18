import { Children, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { colors, radius, size, space, typography } from '@/theme/tokens';

/** Board 55's rows are 50 high; 56, 64 and 107 draw 54 (size.listRow). */
export const ROW_HEIGHT_PROFILE = 50;

type ListGroupProps = {
  /** The grey 12/600 heading over the card ("Planım", "İzinlerim"). */
  heading?: string;
  /** 20 on board 55, 24 on boards 56, 64 and 107. */
  cornerRadius?: number;
  children: ReactNode;
};

/** A card of rows with a line between them (boards 55, 56, 64, 107). */
export function ListGroup({ heading, cornerRadius = radius.card, children }: ListGroupProps) {
  const rows = Children.toArray(children);
  const card = (
    <View style={[styles.card, { borderRadius: cornerRadius }]}>
      {rows.map((row, i) => (
        <View key={i} style={i < rows.length - 1 && styles.divider}>
          {row}
        </View>
      ))}
    </View>
  );
  if (heading === undefined) return card;
  return (
    <View style={styles.group}>
      <Text style={styles.heading} accessibilityRole="header">
        {heading}
      </Text>
      {card}
    </View>
  );
}

type ListRowProps = {
  label: string;
  /** Grey text at the right; without one a chevron is drawn (board 55). */
  value?: string;
  /** Lime for a state that is on ("Açık", board 55). */
  valueTone?: 'muted' | 'accent';
  /** 14/400 values on board 55, 15/400 on board 56. */
  valueSize?: 'small' | 'body';
  /** Pink for "Hesabımı ve verilerimi sil" (board 64). */
  destructive?: boolean;
  height?: number;
  /** Without one the row is plain text (board 56's e-mail), or drawn and inert until its story (D33). */
  onPress?: () => void;
};

export function ListRow({ label, value, valueTone = 'muted', valueSize = 'small', destructive = false, height = size.listRow, onPress }: ListRowProps) {
  const content = (
    <>
      <Text style={[styles.label, destructive && styles.destructive]} numberOfLines={1}>
        {label}
      </Text>
      {value !== undefined ? (
        <Text style={[valueSize === 'small' ? styles.valueSmall : styles.value, valueTone === 'accent' && styles.accent]} numberOfLines={1}>
          {value}
        </Text>
      ) : (
        <Icon name="chevronRight" color={colors.textMuted} size={size.iconSmall} />
      )}
    </>
  );
  if (!onPress) return <View style={[styles.row, { minHeight: height }]}>{content}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, { minHeight: height }, pressed && styles.pressed]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  heading: { ...typography.label, paddingHorizontal: space.xs, color: colors.textMuted },
  card: { paddingHorizontal: space.xxl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg },
  label: { ...typography.row, flexShrink: 1, color: colors.text },
  destructive: { color: colors.fat },
  valueSmall: { ...typography.bodySmall, flexShrink: 1, color: colors.textMuted },
  value: { ...typography.body, flexShrink: 1, color: colors.textMuted },
  accent: { color: colors.accent },
  pressed: { opacity: 0.8 },
});
