import { StyleSheet, View } from 'react-native';

import { colors, radius, size } from '@/theme/tokens';

type StepProgressProps = {
  /** 0 to 1: the sign-up boards go 11 %, 22 % … 100 % (board 19: 94 %). */
  value: number;
  accessibilityLabel?: string;
};

/** The 4-point bar beside the back button on the sign-up boards (02 to 10, 19); it fills its row. */
export function StepProgress({ value, accessibilityLabel }: StepProgressProps) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <View
      style={styles.track}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
    >
      <View style={[styles.fill, { width: `${percent}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexGrow: 1, height: size.progress, borderRadius: radius.pill, backgroundColor: colors.line },
  fill: { height: size.progress, borderRadius: radius.pill, backgroundColor: colors.accent },
});
