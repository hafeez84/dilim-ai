import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, space } from '@/theme/tokens';

type CardProps = {
  children: ReactNode;
  /**
   * The boards vary padding (14 to 20), radius (16, 20, 24), gap and, inside sheets, the
   * background (canvas instead of card); pass those here with the tokens.
   */
  style?: StyleProp<ViewStyle>;
  /** Makes the whole card a button, like the calorie card on board 21. */
  onPress?: () => void;
  accessibilityLabel?: string;
};

/** The bordered surface of the boards: card colour, 1 px line border, radius 24, padding 16. */
export function Card({ children, style, onPress, accessibilityLabel }: CardProps) {
  if (!onPress) return <View style={[styles.card, style]}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.card, style, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  pressed: { opacity: 0.8 },
});
