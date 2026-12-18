// Spring (board 28 BugunIlkbahar, the tile of board 31): rain streaks and pink petals.
import { Ellipse, G, Path } from 'react-native-svg';

import { colors } from '@/theme/tokens';

import { Art, type LayerProps } from './Art';

const RAIN = '#93C5FD';

/** [cx, cy, rx, ry, rotation] as the boards draw them. */
type Petal = readonly [number, number, number, number, number];

const drawings: Record<LayerProps['part'], { rain: string; rainWidth: number; rainOpacity: number; petals: readonly Petal[]; petalOpacity: number }> = {
  top: {
    rain: 'M26 8l-3 9M60 18l-3 9M96 6l-3 9M132 18l-3 9M168 8l-3 9M204 18l-3 9M240 6l-3 9M276 18l-3 9M312 8l-3 9M348 18l-3 9M380 6l-3 9M10 56l-3 9M384 60l-3 9M8 100l-3 9M384 108l-3 9',
    rainWidth: 1.5,
    rainOpacity: 0.55,
    petals: [[44, 14, 4.5, 2.5, -30], [152, 10, 4.5, 2.5, 35], [258, 16, 4.5, 2.5, -50], [364, 12, 4.5, 2.5, 20]],
    petalOpacity: 0.8,
  },
  card: {
    rain: 'M20 12l-3 9M44 28l-3 9M70 10l-3 9M28 48l-3 9M332 12l-3 9M308 28l-3 9M282 10l-3 9M326 48l-3 9',
    rainWidth: 1.5,
    rainOpacity: 0.45,
    petals: [[58, 44, 4.5, 2.5, -30], [294, 46, 4.5, 2.5, 40]],
    petalOpacity: 0.7,
  },
  thumb: {
    rain: 'M24 14l-3 9M52 30l-3 9M80 12l-3 9M108 34l-3 9M136 16l-3 9M40 58l-3 9M96 62l-3 9M150 52l-3 9',
    rainWidth: 2,
    rainOpacity: 0.75,
    petals: [[66, 50, 6, 3.5, -30], [124, 62, 6, 3.5, 40], [18, 44, 5, 3, 20], [150, 24, 5, 3, -50]],
    petalOpacity: 1,
  },
};

export function Spring(props: LayerProps) {
  const d = drawings[props.part];
  return (
    <Art {...props} fall={2.5}>
      <Path d={d.rain} stroke={RAIN} strokeWidth={d.rainWidth} strokeLinecap="round" opacity={d.rainOpacity} />
      <G fill={colors.season.spring} opacity={d.petalOpacity}>
        {d.petals.map(([cx, cy, rx, ry, angle]) => (
          <Ellipse key={`${cx},${cy}`} cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${angle} ${cx} ${cy})`} />
        ))}
      </G>
    </Art>
  );
}
