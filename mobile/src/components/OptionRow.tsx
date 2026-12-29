import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { cheer } from '@/components/Character';
import { Icon, type IconName } from '@/components/Icon';
import { Grow, Pressable } from '@/components/Motion';
import { cardShadow, colors, pills, radius, size, space, typography } from '@/theme/tokens';

// Heights from the boards: 60 for a label (02, 07), 68 with a second line (03), 56 in the longer
// lists of the setup boards (11), tiles 64 (09) or 72 (12).
const ROW_HEIGHT = 60;
const ROW_HEIGHT_DESCRIBED = 68;
const ROW_HEIGHT_COMPACT = 56;
/** Gap between an option's label and its second line (board 03). */
const LINE_GAP = 3;
/** Second line of an option, 13/1.3/400 (board 03); `typography.note` has line height 1.45. */
const secondLine = { ...typography.note, lineHeight: 16.9 };
/** The icon's circle on the onboarding's rows, and the checkbox's corner (boards 02, 09). */
const ICON_CIRCLE = 40;
const SQUARE_RADIUS = 7;
/** Pills are 3 by 10 points (board 10). */
const BADGE_PADDING_Y = 3;

/** A choice made: the sign-up character hops (D132; elsewhere nothing listens). */
const choose = (selected: boolean, onPress: () => void) => () => {
  if (!selected) cheer();
  onPress();
};

/** The 22-point circle (or rounded square) at the right of an option: lime with a check that grows
 * in (D131), or an empty outline. */
function Indicator({ selected, square = false }: { selected: boolean; square?: boolean }) {
  const shape = square && styles.square;
  return selected ? (
    <Grow style={[styles.indicator, styles.indicatorOn, shape]}>
      <Icon name="check" color={colors.onAccent} size={14} strokeWidth={3} />
    </Grow>
  ) : (
    <View style={[styles.indicator, styles.indicatorOff, shape]} />
  );
}

type OptionRowProps = {
  label: string;
  /** Second line in grey, as on board 03 ("Ara sıra hareket ediyorum"). */
  description?: string;
  selected: boolean;
  onPress: () => void;
  /** Several can be chosen (boards 09 "Hiçbiri", 11): read as a checkbox instead of a radio button. */
  multiple?: boolean;
  /** 56 points high, for the five-option lists of the setup boards (11). */
  compact?: boolean;
  /** The onboarding's look (D141, boards 02 to 13 and 141 to 147): this icon in a 40-point circle on
   * the left, a white row with a shadow, the boards' own height. */
  icon?: IconName;
  /** Row height of an icon row: 60 by default, 54 (141), 52 (09), 56 (12), 68 with a second line. */
  height?: number;
  /** A rounded square instead of the circle (boards 09, 12). */
  square?: boolean;
};

/** A full-width choice with the circle indicator (boards 02, 03, 07, 09, 11). */
export function OptionRow({ label, description, selected, onPress, multiple = false, compact = false, icon, height, square = false }: OptionRowProps) {
  const minHeight = height ?? (description !== undefined ? ROW_HEIGHT_DESCRIBED : compact ? ROW_HEIGHT_COMPACT : ROW_HEIGHT);
  if (icon) {
    return (
      <Pressable
        onPress={choose(selected, onPress)}
        accessibilityRole={multiple ? 'checkbox' : 'radio'}
        accessibilityState={{ checked: selected }}
        style={[styles.iconRow, { minHeight }, selected ? styles.on : styles.raised]}
      >
        <View style={styles.iconCircle}>
          <Icon name={icon} color={selected ? colors.accentInk : colors.text} size={size.icon} />
        </View>
        <View style={styles.iconRowText}>
          <Text style={[selected ? typography.optionSelected : typography.option, styles.text]}>{label}</Text>
          {description !== undefined && <Text style={[secondLine, selected ? styles.mutedOnSelected : styles.muted]}>{description}</Text>}
        </View>
        <Indicator selected={selected} square={square} />
      </Pressable>
    );
  }
  return (
    <Pressable
      onPress={choose(selected, onPress)}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selected }}
      style={[styles.row, { minHeight }, selected ? styles.on : styles.off]}
    >
      <View style={styles.rowText}>
        <Text style={[selected ? typography.optionSelected : typography.option, styles.text]}>{label}</Text>
        {description !== undefined && <Text style={[secondLine, selected ? styles.mutedOnSelected : styles.muted]}>{description}</Text>}
      </View>
      <Indicator selected={selected} />
    </Pressable>
  );
}

type OptionTileProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** 64 on board 09, 72 on board 12. */
  height?: 64 | 72;
};

/** A multiple-choice tile without an indicator, two per row inside `OptionGrid` (boards 09, 12). */
export function OptionTile({ label, selected, onPress, height = 64 }: OptionTileProps) {
  return (
    <Pressable
      onPress={choose(selected, onPress)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      style={[styles.tile, { minHeight: height }, selected ? styles.on : styles.off]}
    >
      <Text style={selected ? [typography.buttonSecondary, styles.accentOnSelected] : [typography.row, styles.text]}>{label}</Text>
    </Pressable>
  );
}

/** Two columns with 10 points between tiles, like the boards' `grid-template-columns: repeat(2, 1fr)`. */
export function OptionGrid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

/** Pill colours: solid lime ("Önerilen"), or one of the tinted pills of the tokens. */
export type BadgeTone = 'solid' | keyof typeof pills;

type OptionCardProps = {
  /** "Dengeli" */
  title: string;
  /** "Önerilen", "En zor", "En kolay" */
  badge?: { label: string; tone: BadgeTone };
  /** The large figure at the right, lime when selected: "168 gün". */
  figure: string;
  /** "Hedef tarih: 3 Haziran 2027" */
  detail: string;
  /** "Günde 2.050 kcal · haftada yaklaşık 0,5 kg" */
  note: string;
  selected: boolean;
  onPress: () => void;
};

/** A plan option card (boards 10, 84, 87). */
export function OptionCard({ title, badge, figure, detail, note, selected, onPress }: OptionCardProps) {
  const tone = badge && (badge.tone === 'solid' ? { color: colors.onAccent, background: colors.accent } : pills[badge.tone]);
  return (
    <Pressable
      onPress={choose(selected, onPress)}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={[styles.card, selected ? styles.on : styles.off]}
    >
      <View style={styles.cardTop}>
        <View style={styles.cardTitle}>
          <Text style={[typography.heading, styles.text]}>{title}</Text>
          {badge && tone && (
            <View style={[styles.badge, { backgroundColor: tone.background }]}>
              <Text style={[typography.label, { color: tone.color }]}>{badge.label}</Text>
            </View>
          )}
        </View>
        <Text style={[typography.figure, selected ? styles.accentOnSelected : styles.text]}>{figure}</Text>
      </View>
      <Text style={[typography.bodySmallStrong, styles.text]}>{detail}</Text>
      <Text style={[typography.note, selected ? styles.mutedOnSelected : styles.muted]}>{note}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    paddingVertical: space.md,
    paddingHorizontal: space.xxl,
    borderRadius: radius.control,
  },
  rowText: { flexShrink: 1, gap: LINE_GAP },
  // Boards 02 and 141: padding 8 16 8 10, 14 between icon, text and indicator.
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: space.xl, paddingVertical: space.md, paddingLeft: space.ml, paddingRight: space.xxl, borderRadius: radius.control },
  iconCircle: { width: ICON_CIRCLE, height: ICON_CIRCLE, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.canvas },
  iconRowText: { flex: 1, gap: space.xxs },
  raised: { borderWidth: size.borderSelected, borderColor: 'transparent', backgroundColor: colors.card, ...cardShadow },
  mutedOnSelected: { color: colors.textMutedOnSelected },
  square: { borderRadius: SQUARE_RADIUS },
  tile: {
    flexBasis: '40%',
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: space.md,
    paddingHorizontal: space.xl,
    borderRadius: radius.control,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.ml },
  card: { gap: space.sm, padding: space.xxl, borderRadius: radius.panel },
  cardTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  cardTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  badge: { paddingVertical: BADGE_PADDING_Y, paddingHorizontal: space.ml, borderRadius: radius.pill },
  on: { borderWidth: size.borderSelected, borderColor: colors.selectedLine, backgroundColor: colors.selected },
  off: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  accentOnSelected: { color: colors.accentInkOnSelected },
  indicator: { width: size.radio, height: size.radio, borderRadius: radius.pill },
  indicatorOn: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  indicatorOff: { borderWidth: size.borderSelected, borderColor: colors.lineStrong },
});
