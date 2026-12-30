import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Pressable } from '@/components/Motion';
import { Icon } from '@/components/Icon';
import { colors, size, space, typography } from '@/theme/tokens';

/** Checkbox sizes: 20 next to text (boards 13, 19), 22 at the right of a setting row (58, 59, 64). */
const BOX = 20;
const BOX_SETTING = 22;
/** The boards draw the browser's checkbox; its corner is about 3 points. */
const BOX_RADIUS = 3;
/** Setting rows: 64 with a second line, 52 without (boards 58, 59, 31). */
const SETTING_HEIGHT = 64;
const SETTING_HEIGHT_PLAIN = 52;

/**
 * Every on/off control on the boards is a lime checkbox:
 * - `inline`: box at the left, 15/500 label ("Ramazan modu", board 13).
 * - `consent`: box at the left, 14/400 soft text that may wrap (the consents of board 19).
 * - `setting`: label and optional grey second line at the left, box at the right (board 59).
 */
export type ToggleVariant = 'inline' | 'consent' | 'setting';

type ToggleProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Text, or text with links (board 19's consents, D160 (3)). */
  label: ReactNode;
  /** Second line of a `setting` row ("Her öğünden 15 dakika önce"). */
  description?: string;
  variant?: ToggleVariant;
};

export function Toggle({ checked, onChange, label, description, variant = 'inline' }: ToggleProps) {
  const setting = variant === 'setting';
  const box = (
    <View style={[styles.box, { width: setting ? BOX_SETTING : BOX, height: setting ? BOX_SETTING : BOX }, checked ? styles.on : styles.off]}>
      {checked && <Icon name="check" color={colors.onAccent} size={(setting ? BOX_SETTING : BOX) - 4} strokeWidth={3} />}
    </View>
  );
  return (
    <Pressable
      onPress={() => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={[styles[variant], setting && { minHeight: description ? SETTING_HEIGHT : SETTING_HEIGHT_PLAIN }]}
    >
      {!setting && box}
      {setting ? (
        <View style={styles.settingText}>
          <Text style={[description ? typography.buttonSecondary : typography.row, styles.text]}>{label}</Text>
          {description !== undefined && <Text style={[typography.note, styles.muted]}>{description}</Text>}
        </View>
      ) : (
        <Text style={variant === 'consent' ? styles.consentText : styles.inlineText}>{label}</Text>
      )}
      {setting && box}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.lg, minHeight: size.touch, paddingHorizontal: space.xs },
  consent: { flexDirection: 'row', alignItems: 'flex-start', gap: space.lg, minHeight: size.touch, paddingVertical: space.sm },
  setting: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg },
  settingText: { flexShrink: 1, gap: space.xxs },
  inlineText: { ...typography.bodyStrong, flexShrink: 1, color: colors.text },
  consentText: { ...typography.bodySmall, flexShrink: 1, color: colors.textSoft },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  box: { alignItems: 'center', justifyContent: 'center', borderRadius: BOX_RADIUS },
  on: { backgroundColor: colors.accent },
  // The board's unchecked box is the browser's grey square with a lighter edge.
  off: { borderWidth: 1, borderColor: colors.textMuted, backgroundColor: colors.dialogLine },
});
