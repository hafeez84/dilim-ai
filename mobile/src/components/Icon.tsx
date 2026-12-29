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
  // The onboarding's option icons (boards 02 to 13, 141 to 153, D141).
  male: 'M4 15a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12.6 11.4L19 5M14.5 5H19v4.5',
  female: 'M7 9a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12 14v7M9 18h6',
  person: 'M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0M5 21a7 7 0 0 1 14 0',
  walk: 'M12 4.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M13 8l-2 6 3 3v4M11 14l-2.5 7M12.5 9l3 2.5 3-.5M12.5 9L9 11l-1 3',
  run: 'M15 4.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M14 8l-3 4.5 4 3-1 5.5M11 12.5l-1.5 3H5M14 8l3.5 3 3.5-1M14 8l-4.5.5L7 11',
  turtle: 'M4 16a8 7 0 0 1 16 0zM20 14.5h.5a1.5 1.5 0 0 0 0-3H19M7 16v2.5M17 16v2.5M9 12l3-3 3 3',
  image: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM4 16l5-5 4 4 2-2 5 5M15 8.5h.01',
  music: 'M9 18V5l10-2v13M6 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0M16 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  video: 'M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM10 9.5v5l4.5-2.5z',
  bag: 'M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2',
  people: 'M5 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M2 20a6 6 0 0 1 12 0M15 5.2a3 3 0 0 1 0 5.6M17 14.3a6 6 0 0 1 5 5.7',
  tv: 'M4 7h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM8 3l4 4 4-4',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  thumbUp: 'M7 11v9H4v-9zM7 11l4-7c1.4 0 2.4 1.1 2.1 2.5L12.6 10H18a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7',
  thumbDown: 'M7 13V4H4v9zM7 13l4 7c1.4 0 2.4-1.1 2.1-2.5L12.6 14H18a2 2 0 0 0 2-2.3l-1.2-6A2 2 0 0 0 16.8 4H7',
  arrowDown: 'M12 5v14M6 13l6 6 6-6',
  arrowUp: 'M12 19V5M6 11l6-6 6 6',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  pulse: 'M3 12h4l2-5 4 10 2-5h6',
  pill: 'M10.5 20.5l-7-7a4.95 4.95 0 0 1 7-7l7 7a4.95 4.95 0 0 1-7 7zM7 10l7 7',
  pregnant: 'M10 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M9 21v-4c-1.5-1-2-2.5-2-4a5 5 0 0 1 9-3M16 10a3 3 0 0 1 0 6M9 21h6',
  cutlery: 'M5 3v5a2 2 0 0 0 4 0V3M7 10v11M17 21V3c-2.2 1.5-3 4.5-3 9h3',
  cake: 'M4 21h16M5 21v-8h14v8M5 16.5c2.3 1.6 4.7 1.6 7 0s4.7-1.6 7 0M9 13v-3M15 13v-3M9 6.5v.5M15 6.5v.5',
  pot: 'M3 10h18M5 10v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8M9 6c0-1.2 1-1.2 1-2.5M14 6c0-1.2 1-1.2 1-2.5',
  meat: 'M4 13c0-5 5-9 11-9 3.5 0 5 2 5 5 0 6-6 11-12 11-2.5 0-4-2.5-4-7zM13.5 10.5a1.5 1.5 0 1 0 0.01 0',
  fish: 'M3 12c3.5-5 10-6 14 0-4 6-10.5 5-14 0zM17 12l4-3.5v7zM8.5 11.5h.01',
  wheat: 'M12 21V9M12 9c-2.2-1-3.2-3-3-6 2.2 1 3.2 3 3 6zm0 0c2.2-1 3.2-3 3-6-2.2 1-3.2 3-3 6zM12 14c-2-2-4.2-2.2-6-1.6 1 2 3.5 2.6 6 1.6zm0 0c2-2 4.2-2.2 6-1.6-1 2-3.5 2.6-6 1.6zM12 18.5c-2-2-4.2-2.2-6-1.6 1 2 3.5 2.6 6 1.6zm0 0c2-2 4.2-2.2 6-1.6-1 2-3.5 2.6-6 1.6z',
  milk: 'M9 3h6M10 3v3L8 9.5V20a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V9.5L14 6V3M8 13h8',
  nut: 'M5 10h14c0 5.5-3 10-7 10s-7-4.5-7-10zM5 10c0-3 3-4.5 7-4.5s7 1.5 7 4.5M12 5.5V3',
  leaf: 'M5 19C5 10 11 5 20 4c0 9-5 15-15 15zM5 19l8-8',
  smile: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8.5 14.5c2 2 5 2 7 0M9 9.5h.01M15 9.5h.01',
  pencil: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M9.5 20l.5-3h4l.5 3',
  /** The dietitian's list (boards 168 to 179). */
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  star: 'M12 3l2.2 5.3L20 9l-4.4 3.8L17 19l-5-3-5 3 1.4-6.2L4 9l5.8-.7z',
  frame: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3',
  flat: 'M3 17h18M6 17l2-8h8l2 8',
  light: 'M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
  write: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
  swap: 'M7 7h11l-3-3M17 17H6l3 3',
  guard: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  document: 'M7 3h7l5 5v13H7zM14 3v5h5M10 12h6M10 16h6',
  soup: 'M4 11h16a8 8 0 0 1-16 0zM9 7.500c0-1 1-1.500 1-2.500M14 7.500c0-1 1-1.500 1-2.500',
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
