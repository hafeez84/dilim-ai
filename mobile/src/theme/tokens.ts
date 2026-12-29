// Design tokens from board 00 (design/screens/Marka.html) and the values the other boards repeat.
// Plain values, no React Native imports: app.config.ts reads the canvas colour from here.

export const colors = {
  canvas: '#F6F7F5',
  card: '#FFFFFF',
  line: '#E6E8E4',
  /** Unselected radio ring, sheet grabber, dashed border. */
  lineStrong: '#C9CDC8',
  text: '#111412',
  textMuted: '#6B716D',
  /** Secondary body copy on the canvas (welcome note, plan card text). */
  textSoft: '#3F4541',
  /** Long reading text (guarantee terms, reviews). */
  textReading: '#2A2F2C',
  /** The brand lime: primary buttons, selection, progress. Text on it is `onAccent`. */
  accent: '#A3E635',
  onAccent: '#111412',
  /** Lime's meaning as text, icon or tick on the light canvas or a card (lime itself fails contrast there). */
  accentInk: '#4D7C0F',
  /** Border of a selected option, tile or card. */
  selectedLine: '#84CC16',
  /** Background of a selected option (with a 1.5 px `accent` border). */
  selected: 'rgba(163, 230, 53, 0.18)',
  /** Text on the `selected` tint (WCAG AA, build-state/light-palette.md corrections): lime's
   * meaning as text, and the grey second line. */
  accentInkOnSelected: '#3F6212',
  textMutedOnSelected: '#3F4541',
  /** Muted text on a `line`-coloured chip (time chips, the disabled "Gönder" of board 151). */
  textOnChip: '#3F4541',
  /** Backdrop behind sheets and dialogs. */
  scrim: 'rgba(17, 20, 18, 0.4)',
  /** System-style alert box. */
  dialog: '#FFFFFF',
  dialogLine: '#E6E8E4',
  dialogText: '#3F4541',
  protein: '#3B82F6',
  carbs: '#F59E0B',
  fat: '#EC4899',
  /** The macro colours as text or an icon on white: darker, WCAG AA (also the pills' text). */
  proteinInk: '#1D4ED8',
  carbsInk: '#B45309',
  fatInk: '#BE185D',
  /** Tints for notice boxes and pills: the hue at 14 % behind, 35 % for a border. */
  accentTint: 'rgba(163, 230, 53, 0.14)',
  accentTintLine: 'rgba(132, 204, 22, 0.45)',
  carbsTint: 'rgba(245, 158, 11, 0.12)',
  carbsTintLine: 'rgba(245, 158, 11, 0.4)',
  proteinTint: 'rgba(59, 130, 246, 0.12)',
  proteinTintLine: 'rgba(59, 130, 246, 0.35)',
  fatTint: 'rgba(236, 72, 153, 0.14)',
  /** Text of a disabled button. */
  disabledText: '#8A908B',
  /** The camera view stays dark on every theme. */
  cameraView: '#0F1110',
  onCamera: '#F4F5F4',
  /** The mark's skin: lime in both looks (D148), never `accent`. */
  markSkin: '#A3E635',
  /** The mark's flesh and its seeds, eyes and smile on the light canvas (board 00, D144). */
  markFlesh: '#F4F5F4',
  markSeed: '#111412',
  /** Fibre bars (day detail). */
  fibre: '#7C3AED',
  /** The season themes of Today (boards 21, 28 to 30): the date line in the season's colour. */
  season: {
    spring: '#BE185D',
    summer: '#A16207',
    autumn: '#C2410C',
    winter: '#0369A1',
  },
  /** The calorie card's border under each season theme. */
  seasonLine: {
    spring: 'rgba(219, 39, 119, 0.3)',
    summer: 'rgba(202, 138, 4, 0.3)',
    autumn: 'rgba(234, 88, 12, 0.3)',
    winter: 'rgba(2, 132, 199, 0.3)',
  },
} as const;

/** Plate verdict pills ("Tamamı", "Yarısı", "Bırak") and other tinted pills: darker text on a 14 % tint. */
export const pills = {
  all: { color: colors.accentInk, background: colors.accentTint },
  // Darker than carbsInk: AA on the tint (light-palette.md corrections).
  half: { color: '#92400E', background: 'rgba(245, 158, 11, 0.14)' },
  leave: { color: colors.fatInk, background: colors.fatTint },
  info: { color: colors.proteinInk, background: 'rgba(59, 130, 246, 0.14)' },
} as const;

/** The accent set (D148, build-state/light-palette.md "Pink look"): lime for everyone, pink by
 * default when board 02 is "Kadın"; fat moves to violet in the pink look so the two never mean
 * the same. The lime values repeat `colors` above, which the app config also reads. */
export type Accent = 'lime' | 'pink';

export const accents = {
  lime: {
    accent: '#A3E635',
    accentInk: '#4D7C0F',
    accentInkOnSelected: '#3F6212',
    selected: 'rgba(163, 230, 53, 0.18)',
    selectedLine: '#84CC16',
    accentTint: 'rgba(163, 230, 53, 0.14)',
    accentTintLine: 'rgba(132, 204, 22, 0.45)',
    fat: '#EC4899',
    fatInk: '#BE185D',
    fatTint: 'rgba(236, 72, 153, 0.14)',
  },
  pink: {
    accent: '#F472B6',
    accentInk: '#BE185D',
    accentInkOnSelected: '#BE185D',
    selected: 'rgba(244, 114, 182, 0.18)',
    selectedLine: '#EC4899',
    accentTint: 'rgba(244, 114, 182, 0.14)',
    accentTintLine: 'rgba(236, 72, 153, 0.45)',
    fat: '#8B5CF6',
    fatInk: '#6D28D9',
    fatTint: 'rgba(139, 92, 246, 0.14)',
  },
} as const satisfies Record<Accent, Partial<Record<keyof typeof colors, string>>>;

/** The theme screen's choice wins; without one, board 02's answer decides. */
export const accentFor = (sex: string | null | undefined, choice: Accent | null | undefined): Accent =>
  choice ?? (sex === 'female' ? 'pink' : 'lime');

/** Writes the accent set into `colors` and `pills`. Screens read both when their modules load, so
 * this runs before any screen (index.ts) and a change reloads the app (src/theme/accent.ts). */
export function applyAccent(accent: Accent) {
  const set = accents[accent];
  Object.assign(colors, set);
  Object.assign(pills.all, { color: set.accentInk, background: set.accentTint });
  Object.assign(pills.leave, { color: set.fatInk, background: set.fatTint });
}

/** Card shadow (0 1px 3px rgba(17,20,18,.06)): iOS shadow plus Android elevation. */
export const cardShadow = {
  shadowColor: '#111412',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.06,
  shadowRadius: 3,
  elevation: 1,
} as const;

/**
 * React Native does not synthesise weights from one family name, so every weight is its own
 * family. These are the names `useFonts` registers in app/_layout.tsx. Never set `fontWeight`.
 */
export const fontFamily = {
  400: 'Inter_400Regular',
  500: 'Inter_500Medium',
  600: 'Inter_600SemiBold',
  700: 'Inter_700Bold',
} as const;

type Weight = keyof typeof fontFamily;

// Boards give line height as a multiple and letter spacing in em; React Native wants pixels.
const text = (fontSize: number, lineHeight: number, weight: Weight, letterSpacingEm = 0) => ({
  fontFamily: fontFamily[weight],
  fontSize,
  lineHeight: Math.round(fontSize * lineHeight * 100) / 100,
  letterSpacing: Math.round(fontSize * letterSpacingEm * 100) / 100,
});

export const typography = {
  /** Welcome headline. */
  display: text(36, 1.1, 700, -0.03),
  /** Big number in the calorie ring. */
  number: text(40, 1, 700, -0.03),
  /** Screen title (board 00: Title 28 / 700). */
  title: text(28, 1.15, 700, -0.02),
  /** Large figure in a card ("168 gün"). */
  figure: text(26, 1.1, 700, -0.02),
  /** Greeting on the Today screen. */
  greeting: text(24, 1.1, 700, -0.02),
  /** Price or headline inside a card. */
  cardTitle: text(22, 1.2, 700, -0.01),
  /** Lockup name next to the 28 px mark. */
  lockup: text(22, 1.2, 700, -0.02),
  /** Title in a header row beside the back button. */
  header: text(20, 1.2, 700, -0.01),
  /** Stat value ("1.280"). */
  stat: text(20, 1.2, 700),
  /** Option or section heading inside a card ("Dengeli"). */
  heading: text(18, 1.2, 700),
  /** Primary button and option rows (500, 600 when selected). */
  button: text(16, 1.3, 600),
  option: text(16, 1.3, 500),
  optionSelected: text(16, 1.3, 600),
  /** Body (board 00: Body 15 / 400). */
  body: text(15, 1.45, 400),
  bodyStrong: text(15, 1.4, 500),
  /** Secondary button and list rows. */
  buttonSecondary: text(15, 1.3, 600),
  row: text(15, 1.3, 500),
  bodySmall: text(14, 1.45, 400),
  bodySmallStrong: text(14, 1.45, 500),
  itemTitle: text(14, 1.4, 600),
  note: text(13, 1.45, 400),
  noteStrong: text(13, 1.4, 600),
  /** Pills and labels (board 00: Label 12 / 600). */
  label: text(12, 1.4, 600),
  /** Unit or caption under a figure ("kcal kaldı"). */
  caption: text(12, 1.3, 500),
  /** Disclaimers and footnotes. */
  fine: text(12, 1.5, 400),
  /** Tab bar label (500, 600 for the current tab). */
  tab: text(11, 1.2, 500),
  tabCurrent: text(11, 1.2, 600),
} as const;

/** Gaps and paddings, smallest to largest, as the boards use them. */
export const space = {
  hair: 1,
  xxs: 2,
  xs: 4,
  sm: 6,
  md: 8,
  ml: 10,
  lg: 12,
  xl: 14,
  xxl: 16,
  x3: 20,
  x4: 24,
  x5: 28,
} as const;

export const radius = {
  /** Pills, round buttons, progress bars, the tab bar. */
  pill: 999,
  /** Sheets (top corners) and camera frames. */
  sheet: 28,
  card: 24,
  /** Plan options and info boxes. */
  panel: 20,
  /** List tiles (search results, priced options). */
  tile: 18,
  /** Buttons, option rows, text fields. */
  control: 16,
  /** Small buttons inside cards, stat boxes. */
  controlSmall: 14,
  /** Food thumbnails and square icon buttons. */
  thumb: 12,
} as const;

export const size = {
  /** Phone padding on most boards: 16 top, 20 sides, 24 bottom. */
  screenTop: 16,
  screenSide: 20,
  screenBottom: 24,
  /** Welcome screen: 28 top, 24 sides. */
  screenTopWide: 28,
  screenSideWide: 24,
  button: 52,
  /** Back button, round icon buttons and the minimum touch target. */
  touch: 44,
  optionMinHeight: 60,
  /** A row in a grouped list card. */
  listRow: 54,
  tabBar: 64,
  progress: 4,
  macroBar: 6,
  radio: 22,
  icon: 20,
  iconSmall: 18,
  /** Width of a selected border; unselected borders are 1. */
  borderSelected: 1.5,
} as const;
