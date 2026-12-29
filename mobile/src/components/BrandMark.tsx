import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme/tokens';

/** The Dilim AI mark from board 00: a slice of an apple (skin, flesh, two seeds, stem). Do not
 * recolour it, except `onAccent`: the skin and stem dark on a lime tile, as the app icon in a
 * notification (board 15). */
export function BrandMark({ size, onAccent = false }: { size: number; onAccent?: boolean }) {
  const skin = onAccent ? colors.onAccent : colors.markSkin;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none" accessible={false}>
      <Path d="M24 13C20 8.5 8.5 9 7 20.5C5.6 31.5 13 44 19.2 44C21.6 44 22.4 43 24 43C25.6 43 26.4 44 28.8 44C35 44 42.4 31.5 41 20.5C39.5 9 28 8.5 24 13Z" fill={skin} />
      <Path d="M24 17.5C21 14 12.5 14.2 11.3 22C10.2 29.8 15.6 39.5 19.8 39.5C21.6 39.5 22.6 38.7 24 38.7C25.4 38.7 26.4 39.5 28.2 39.5C32.4 39.5 37.8 29.8 36.7 22C35.5 14.2 27 14 24 17.5Z" fill={colors.markFlesh} />
      <Path d="M21.2 24C19.4 26.4 19.6 29.4 21.4 30.4C22.6 28.6 22.6 26 21.2 24Z" fill={colors.markSeed} />
      <Path d="M26.8 24C28.6 26.4 28.4 29.4 26.6 30.4C25.4 28.6 25.4 26 26.8 24Z" fill={colors.markSeed} />
      <Path d="M24 12.5C24 9 25 6.5 27.5 4.5" stroke={skin} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}
