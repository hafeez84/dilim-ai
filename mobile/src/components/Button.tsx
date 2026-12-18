import { ActivityIndicator, Pressable, StyleSheet, Text, type TextStyle, type ViewStyle } from 'react-native';

import { colors, radius, size, space, typography } from '@/theme/tokens';

/** Text of a disabled button (boards 110 GarantiDurum, 91 MenuHakBitti); not in the tokens. */
const DISABLED_TEXT = '#7B8380';
/** Sign-in buttons are 2 points taller than the others (boards 19 Hesap, 70 Giris). */
const PROVIDER_HEIGHT = 54;

/**
 * - `primary`: lime, the main action of a screen (52).
 * - `secondary`: card with a line border (52, 15/600).
 * - `text`: no background, "Şimdi değil", "Vazgeç" (44, 15/500).
 * - `link`: lime text at the left, "Kodu tekrar gönder" (board 72).
 * - `light` and `provider`: the sign-in buttons of board 19 (white "Apple", card "Google", "E-posta").
 * - `danger`: pink text on the canvas inside a sheet, "App Store'da iptal et" (board 81).
 * - `quiet`: grey 14/500 without a background, "Satın alımı geri yükle" (boards 20, 106).
 */
export type ButtonVariant = 'primary' | 'secondary' | 'text' | 'link' | 'light' | 'provider' | 'danger' | 'quiet';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Shows a spinner instead of the label and ignores presses; the size stays the same. */
  loading?: boolean;
  accessibilityHint?: string;
};

export function Button({ label, onPress, variant = 'primary', disabled = false, loading = false, accessibilityHint }: ButtonProps) {
  const look = looks[variant];
  const color = disabled ? DISABLED_TEXT : look.color;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [styles.base, look.container, disabled && look.filled && styles.disabled, pressed && styles.pressed]}
    >
      {loading ? <ActivityIndicator color={color} /> : <Text style={[look.text, styles.label, { color }]}>{label}</Text>}
    </Pressable>
  );
}

type Look = { container: ViewStyle; text: TextStyle; color: string; filled: boolean };

const looks: Record<ButtonVariant, Look> = {
  primary: {
    container: { minHeight: size.button, backgroundColor: colors.accent },
    text: typography.button,
    color: colors.onAccent,
    filled: true,
  },
  secondary: {
    container: { minHeight: size.button, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
    text: typography.buttonSecondary,
    color: colors.text,
    filled: true,
  },
  text: {
    container: { minHeight: size.touch },
    text: typography.row,
    color: colors.text,
    filled: false,
  },
  link: {
    container: { minHeight: size.touch, alignSelf: 'flex-start', paddingHorizontal: 0 },
    text: typography.row,
    color: colors.accent,
    filled: false,
  },
  light: {
    container: { minHeight: PROVIDER_HEIGHT, backgroundColor: colors.text },
    text: typography.button,
    color: colors.onAccent,
    filled: true,
  },
  provider: {
    container: { minHeight: PROVIDER_HEIGHT, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
    text: typography.button,
    color: colors.text,
    filled: true,
  },
  quiet: {
    container: { minHeight: size.touch },
    text: typography.bodySmallStrong,
    color: colors.textMuted,
    filled: false,
  },
  danger: {
    container: { minHeight: size.button, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.canvas },
    text: typography.button,
    color: colors.fat,
    filled: true,
  },
};

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xxl,
    borderRadius: radius.control,
  },
  label: { textAlign: 'center' },
  disabled: { borderWidth: 0, backgroundColor: colors.line },
  pressed: { opacity: 0.8 },
});
