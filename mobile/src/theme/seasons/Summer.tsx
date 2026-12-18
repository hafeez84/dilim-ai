// Summer (board 29 BugunYaz, the tile of board 31): the sun in the corner. It does not move: the
// switch of board 31 moves snow and rain.
import { Circle, Path } from 'react-native-svg';

import { colors } from '@/theme/tokens';

import { Art, type LayerProps } from './Art';

const SUN = colors.season.summer;

export function Summer(props: LayerProps) {
  return (
    <Art {...props}>
      {props.part === 'top' && (
        <>
          <Circle cx={292} cy={-16} r={46} fill={SUN} opacity={0.3} />
          <Path d="M243 7l-9 4M261 27l-6 8M341 7l9 4M323 27l6 8" stroke={SUN} strokeWidth={2} strokeLinecap="round" opacity={0.45} />
        </>
      )}
      {props.part === 'card' && (
        <>
          <Circle cx={326} cy={4} r={64} fill={SUN} opacity={0.14} />
          <Circle cx={326} cy={4} r={38} fill={SUN} opacity={0.14} />
        </>
      )}
      {props.part === 'thumb' && (
        <>
          <Circle cx={140} cy={18} r={34} fill={SUN} opacity={0.9} />
          <Path d="M98 18H88M103.5 39l-8.7 5M119 54.5l-5 8.7M140 60v10" stroke={SUN} strokeWidth={3} strokeLinecap="round" opacity={0.7} />
        </>
      )}
    </Art>
  );
}
