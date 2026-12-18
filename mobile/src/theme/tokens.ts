// Design tokens from board 00 (design/screens/Marka.html) and the values the other boards repeat.
// Plain values, no React Native imports: app.config.ts reads the canvas colour from here.

export const colors = {
  canvas: '#0F1110',
  card: '#181D1B',
  line: '#2A302D',
  /** Unselected radio ring, sheet grabber, dashed border. */
  lineStrong: '#4B5350',
  text: '#F4F5F4',
  textMuted: '#9CA3A0',
  /** Secondary body copy on the canvas (welcome note, plan card text). */
  textSoft: '#D4D8D6',
  /** Long reading text (guarantee terms, reviews). */
  textReading: '#E5E8E6',
  /** The brand lime: primary buttons, selection, progress. Text on it is `onAccent`. */
  accent: '#A3E635',
  onAccent: '#0F1110',
  /** Background of a selected option (with a 1.5 px `accent` border). */
  selected: 'rgba(163, 230, 53, 0.1)',
  /** Backdrop behind sheets and dialogs. */
  scrim: '#070908',
  /** System-style alert box. */
  dialog: '#232A27',
  dialogLine: '#3A423F',
  dialogText: '#C5CAC8',
  protein: '#60A5FA',
  carbs: '#FBBF24',
  fat: '#F472B6',
  /** The season themes of Today (boards 21, 28 to 30): the date line in the season's colour. */
  season: {
    spring: '#F9A8D4',
    summer: '#FDE047',
    autumn: '#FB923C',
    winter: '#BAE6FD',
  },
  /** The calorie card's border under each season theme. */
  seasonLine: {
    spring: 'rgba(249, 168, 212, 0.35)',
    summer: 'rgba(253, 224, 71, 0.35)',
    autumn: 'rgba(251, 146, 60, 0.4)',
    winter: 'rgba(186, 230, 253, 0.35)',
  },
} as const;

/** Plate verdict pills ("Tamamı", "Yarısı", "Bırak") and other tinted pills: text colour on a 16 % tint. */
export const pills = {
  all: { color: colors.accent, background: 'rgba(163, 230, 53, 0.16)' },
  half: { color: colors.carbs, background: 'rgba(251, 191, 36, 0.16)' },
  leave: { color: colors.fat, background: 'rgba(244, 114, 182, 0.16)' },
  info: { color: colors.protein, background: 'rgba(96, 165, 250, 0.16)' },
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
