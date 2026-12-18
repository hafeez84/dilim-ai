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
  /** List rows that open another screen (board 26). */
  chevronRight: 'M9 6l6 6-6 6',
  /** The chat's send button (board 25). */
  send: 'M12 19V5M6 11l6-6 6 6',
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
  /** Voice logging (board 51). */
  mic: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM6 11a6 6 0 0 0 12 0M12 17v4',
  dumbbell: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10',
  drop: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z',
  /** Food without a photo (board 49). */
  bowl: 'M3 11h18a9 9 0 0 1-18 0zM8 7c0-1.5 1-1.5 1-3M12 7c0-1.5 1-1.5 1-3M16 7c0-1.5 1-1.5 1-3',
  /** Streak pill (boards 21, 27). */
  flame: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z',
  /** The weather in Today's date line: snow (board 21), rain (28), clouds (30); sun is `sun`. */
  snowflake:'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9',
  cloudRain: 'M7 15a4 4 0 0 1 .5-8 5 5 0 0 1 9.6 1.3A3.5 3.5 0 0 1 17 15zM9 18l-1 3M13 18l-1 3M17 18l-1 3',
  cloud: 'M7 18a4 4 0 0 1 .5-8 5 5 0 0 1 9.6 1.3A3.5 3.5 0 0 1 17 18z',
  /** Notices and the under-18 stop (boards 84, 86, 88). */
  info: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 11v5M12 8h.01',
  /** No weight-loss plan (boards 85, 86). */
  heart: 'M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7C19.5 15.9 12 20.5 12 20.5z',
  /** The keep-the-weight plan's list (board 89). */
  checkCircle: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8.5 12.5l2.5 2.5 4.5-5',
  /** Scan failed (board 41). */
  cameraAlert: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10v4M12 16.5h.1',
  /** Daily limit reached (board 90). */
  clock: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7v5l3 2',
  /** No connection (board 83). */
  wifiOff: 'M3 9a13 13 0 0 1 18 0M6.5 12.5a8 8 0 0 1 11 0M10 16a3 3 0 0 1 4 0M12 19.5h.1M4 4l16 16',
  /** Scan tips (board 40). */
  phone: 'M9 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM11 18h2',
  sun: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4',
  target: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
  /** "Değiştir" on the weekly menu (boards 32, 91). */
  refresh: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5',
  /** What a chatbot does not do (board 103). */
  minusCircle: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8 12h8',
  /** The result guarantee (boards 20, 109). */
  shield: 'M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6zM9 12l2 2 4-4',
  /** A guarantee condition below its target (boards 112, 115). */
  alert: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 8v5M12 16.5v.5',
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
