// Winter (board 21 Bugun2, the tile of board 31): snow dots and two flakes.
import { Circle, G, Path } from 'react-native-svg';

import { Art, type LayerProps } from './Art';

const SNOW = '#E0F2FE';

/** [cx, cy, r, opacity] as the boards draw them. */
type Dot = readonly [number, number, number, number];

const dots: Record<LayerProps['part'], readonly Dot[]> = {
  top: [
    [24, 14, 2, 0.7], [62, 24, 1.5, 0.5], [98, 12, 2.5, 0.6], [150, 22, 1.5, 0.5], [186, 10, 2, 0.7],
    [226, 24, 1.5, 0.5], [262, 12, 2.5, 0.6], [300, 22, 1.5, 0.5], [342, 10, 2, 0.6], [374, 24, 1.5, 0.5],
    [8, 58, 1.5, 0.4], [382, 64, 2, 0.5], [10, 104, 2, 0.35], [380, 112, 1.5, 0.35],
  ],
  card: [
    [18, 16, 2, 0.55], [42, 34, 1.5, 0.4], [72, 14, 1.5, 0.45], [26, 58, 1.5, 0.3],
    [330, 18, 2, 0.55], [304, 32, 1.5, 0.4], [278, 12, 1.5, 0.45], [322, 56, 1.5, 0.3],
  ],
  thumb: [
    [20, 16, 2.5, 1], [48, 40, 2, 1], [76, 14, 3, 1], [104, 46, 2, 1], [128, 20, 2.5, 1],
    [152, 52, 2, 1], [34, 68, 2, 1], [90, 72, 2.5, 1], [144, 78, 2, 1], [60, 26, 1.5, 1],
  ],
};

const flakes: Record<LayerProps['part'], { d: string; width: number; opacity: number }> = {
  top: { d: 'M124 8v12M118.8 11l10.4 6M118.8 17l10.4-6M318 6v10M313.7 8.5l8.6 5M313.7 13.5l8.6-5', width: 1.2, opacity: 0.6 },
  card: { d: 'M56 40v12M50.8 43l10.4 6M50.8 49l10.4-6M296 42v10M291.7 44.5l8.6 5M291.7 49.5l8.6-5', width: 1.2, opacity: 0.4 },
  thumb: { d: 'M112 58v16M105.1 62l13.8 8M105.1 70l13.8-8', width: 1.5, opacity: 1 },
};

export function Winter(props: LayerProps) {
  const flake = flakes[props.part];
  return (
    <Art {...props} fall={9}>
      <G fill={SNOW}>
        {dots[props.part].map(([cx, cy, r, opacity]) => (
          <Circle key={`${cx},${cy}`} cx={cx} cy={cy} r={r} opacity={opacity} />
        ))}
      </G>
      <Path d={flake.d} stroke={SNOW} strokeWidth={flake.width} strokeLinecap="round" opacity={flake.opacity} />
    </Art>
  );
}
