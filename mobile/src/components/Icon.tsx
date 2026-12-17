import Svg, { Path } from 'react-native-svg';

// Stroke icons copied from the boards' inline SVGs (viewBox 0 0 24 24, round caps and joins).
// A board's <circle> or <rect> is rewritten here as path arcs so that every icon is one path.
const paths = {
  /** Back button on every screen with a header. */
  back: 'M15 5l-7 7 7 7',
  /** Selected option (board 02), checkbox, toast (board 49). */
  check: 'M5 12l5 5 9-10',
  /** Steppers (boards 05, 06). */
  minus: 'M5 12h14',
  /** Steppers, the tab bar's add button (board 21), quick-add rows (board 39). */
  plus: 'M12 5v14M5 12h14',
  /** Sheet close button (board 39). */
  close: 'M6 6l12 12M18 6L6 18',
  /** Time picker (board 77). */
  chevronUp: 'M6 15l6-6 6 6',
  chevronDown: 'M6 9l6 6 6-6',
  /** Tab bar (board 21). */
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  calendar: 'M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M8 3v4M16 3v4',
  chart: 'M4 20V4M4 20h16M8 16l4-5 3 3 5-7',
  chat: 'M5 5h14v11h-9l-5 4z',
  /** Plate photo (boards 18, 21, 39). */
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM8.5 13a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0',
  /** Add sheet tiles (board 39). */
  barcode: 'M5 6v12M8 6v12M11 6v12M14 6v12M17 6v12M19 6v12',
  search: 'M5 11a6 6 0 1 0 12 0a6 6 0 1 0-12 0M20 20l-4.5-4.5',
  dumbbell: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10',
  drop: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z',
  /** Food without a photo (board 49). */
  bowl: 'M3 11h18a9 9 0 0 1-18 0zM8 7c0-1.5 1-1.5 1-3M12 7c0-1.5 1-1.5 1-3M16 7c0-1.5 1-1.5 1-3',
  /** Winter date line (board 21). */
  snowflake: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9',
  /** Notices and the under-18 stop (boards 84, 86, 88). */
  info: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 11v5M12 8h.01',
  /** No weight-loss plan (boards 85, 86). */
  heart: 'M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7C19.5 15.9 12 20.5 12 20.5z',
  /** The keep-the-weight plan's list (board 89). */
  checkCircle: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8.5 12.5l2.5 2.5 4.5-5',
} as const;

export type IconName = keyof typeof paths;

type IconProps = {
  name: IconName;
  color: string;
  size?: number;
  /** The boards use 2, and 2.5 or 3 for small checks, chevrons and plus signs. */
  strokeWidth?: number;
};

/** Decorative: the element around it carries the accessible label. */
export function Icon({ name, color, size = 20, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}>
      <Path d={paths[name]} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
