// Autumn (board 30 BugunSonbahar, the tile of board 31): falling leaves in three oranges.
import { Path } from 'react-native-svg';

import { colors } from '@/theme/tokens';

import { Art, type LayerProps } from './Art';

const LEAF = 'M0 0c5-7 15-7 20 0-5 7-15 7-20 0z';
const AMBER = '#FBBF24';
const DEEP = '#F97316';

/** [fill, opacity, x, y, rotation]: `translate(x y) rotate(rotation)` as the boards draw them. */
type Leaf = readonly [string, number, number, number, number];

const leaves: Record<LayerProps['part'], readonly Leaf[]> = {
  top: [
    [colors.season.autumn, 0.6, 22, 10, 25],
    [AMBER, 0.5, 84, 22, -30],
    [DEEP, 0.5, 150, 8, 60],
    [colors.season.autumn, 0.45, 212, 24, -15],
    [AMBER, 0.5, 272, 8, 40],
    [DEEP, 0.5, 336, 18, -45],
    [colors.season.autumn, 0.4, 376, 62, 70],
    [AMBER, 0.35, 2, 96, -20],
  ],
  card: [
    [colors.season.autumn, 0.5, 14, 14, 30],
    [AMBER, 0.4, 48, 40, -40],
    [DEEP, 0.5, 300, 18, -20],
    [colors.season.autumn, 0.4, 322, 40, 50],
    [AMBER, 0.35, 270, 8, 75],
  ],
  thumb: [
    [colors.season.autumn, 1, 22, 20, 25],
    [AMBER, 1, 66, 50, -35],
    [DEEP, 1, 108, 16, 60],
    [colors.season.autumn, 1, 132, 58, -10],
    [AMBER, 1, 36, 62, 80],
    [DEEP, 1, 146, 30, -60],
  ],
};

export function Autumn(props: LayerProps) {
  return (
    <Art {...props} fall={11}>
      {leaves[props.part].map(([fill, opacity, x, y, angle]) => (
        <Path key={`${x},${y}`} d={LEAF} fill={fill} opacity={opacity} transform={`translate(${x} ${y}) rotate(${angle})`} />
      ))}
    </Art>
  );
}
