import { Pressable, StyleSheet, Text } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { colors, fontFamily, radius, size } from '@/theme/tokens';

/** The "?" of board 22, 18/600. */
const mark = { fontFamily: fontFamily[600], fontSize: 18, lineHeight: 22 };

type RoundButtonProps = {
  /** Read by screen readers: "Kapat", "Geri", "Tarama ipuçları". */
  label: string;
  onPress: () => void;
  icon?: IconName;
  /** A character instead of an icon ("?"). */
  text?: string;
};

/** The 44-point round card button of the header rows with a centred title (boards 22, 23, 24). */
export function RoundButton({ label, onPress, icon, text }: RoundButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      {icon ? <Icon name={icon} color={colors.text} size={size.icon} /> : <Text style={styles.text}>{text}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: size.touch,
    height: size.touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  pressed: { opacity: 0.8 },
  text: { ...mark, color: colors.text },
});
