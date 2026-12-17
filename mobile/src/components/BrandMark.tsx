import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme/tokens';

/** The Dilim AI mark from board 00: a plate with one portion set aside. Do not recolour it, except
 * `onAccent`: the plate dark on a lime tile, as the app icon in a notification (board 15). */
export function BrandMark({ size, onAccent = false }: { size: number; onAccent?: boolean }) {
  const plate = onAccent ? colors.onAccent : colors.accent;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none" accessible={false}>
      <Path d="M22 26V7A19 19 0 1 0 41 26Z" fill={plate} stroke={plate} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M26 22V3A19 19 0 0 1 45 22Z" fill={colors.text} stroke={colors.text} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}
