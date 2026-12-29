import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Pressable } from '@/components/Motion';
import { colors, radius, size, space, typography } from '@/theme/tokens';

type IconButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** `primary`: the accent (boards 169, 174 "Yedim"); `secondary`: a white card (169 "Galeriden
   * seç", 177 "Yeni liste yükle"); `dark`: text-coloured (174 "Tabağı çek"). */
  variant?: 'primary' | 'secondary' | 'dark';
  /** 52 by default; 48 inside a card (board 174). */
  height?: number;
  loading?: boolean;
  disabled?: boolean;
  /** The icon's colour when it differs from the label's (board 177: the accent ink). */
  iconColor?: string;
};

/** A button with an icon before its label, as the list's boards draw them. */
export function IconButton({ icon, label, onPress, variant = 'primary', height = size.button, loading = false, disabled = false, iconColor }: IconButtonProps) {
  const color = variant === 'primary' ? colors.onAccent : variant === 'dark' ? colors.card : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={[styles.base, { minHeight: height }, styles[variant], disabled && styles.disabled]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          <Icon name={icon} color={iconColor ?? color} size={size.iconSmall} />
          <Text style={[typography.button, { color }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: space.xxl, borderRadius: radius.control },
  primary: { backgroundColor: colors.accent },
  secondary: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  dark: { backgroundColor: colors.text },
  disabled: { opacity: 0.5 },
});
