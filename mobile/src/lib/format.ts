// Numbers, dates and units for the three app languages, from our own tables (decisions.md D15):
// no Intl, so a phone and the test runner give the same text. Pure: no React Native imports.

export const languages = ['tr', 'en', 'de'] as const;
export type Lang = (typeof languages)[number];

/** The app's language: the profile's once signed in (board 60, FR-093), otherwise the phone's when
 * the app has it, otherwise Turkish. */
export function appLanguage(profile: string | null | undefined, phone: string | null | undefined): Lang {
  return languages.find((l) => l === profile) ?? languages.find((l) => l === phone) ?? 'tr';
}

const marks: Record<Lang, { group: string; decimal: string }> = {
  tr: { group: '.', decimal: ',' },
  en: { group: ',', decimal: '.' },
  de: { group: '.', decimal: ',' },
};

const months: Record<Lang, readonly string[]> = {
  tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
};

const shortMonths: Record<Lang, readonly string[]> = {
  tr: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  de: ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'],
};

// Sunday first, as Date.getUTCDay counts.
const weekdays: Record<Lang, readonly string[]> = {
  tr: ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  de: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
};

/** 1600 → "1.600" (tr, de) or "1,600" (en); 92 with 1 decimal → "92,0" or "92.0". */
export function formatNumber(value: number, lang: Lang, decimals = 0): string {
  const fixed = Math.abs(value).toFixed(decimals);
  const [whole = '', fraction] = fixed.split('.');
  const sign = value < 0 && /[1-9]/.test(fixed) ? '-' : '';
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, marks[lang].group);
  return sign + grouped + (fraction ? marks[lang].decimal + fraction : '');
}

/** A calendar date "YYYY-MM-DD"; no time and no time zone are involved. */
function parseDate(iso: string): { day: number; month: number; weekday: number; year: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new Error(`Not a YYYY-MM-DD date: ${iso}`);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  // UTC only, so the device's time zone cannot shift the day.
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) throw new Error(`No such date: ${iso}`);
  return { day, month: month - 1, weekday: date.getUTCDay(), year };
}

const dayMark = (lang: Lang) => (lang === 'de' ? '.' : '');

/** "3 Haziran 2027", "3 June 2027", "3. Juni 2027". */
export function formatLongDate(iso: string, lang: Lang): string {
  const d = parseDate(iso);
  return `${d.day}${dayMark(lang)} ${months[lang][d.month]} ${d.year}`;
}

/** "Pazartesi, 28 Aralık", "Monday, 28 December", "Montag, 28. Dezember". */
export function formatWeekdayDate(iso: string, lang: Lang): string {
  const d = parseDate(iso);
  return `${weekdays[lang][d.weekday]}, ${d.day}${dayMark(lang)} ${months[lang][d.month]}`;
}

/** "28 Ara", "28 Dec", "28. Dez." */
export function formatShortDate(iso: string, lang: Lang): string {
  const d = parseDate(iso);
  return `${d.day}${dayMark(lang)} ${shortMonths[lang][d.month]}`;
}

const KG_PER_LB = 0.45359237;
const CM_PER_INCH = 2.54;
const oneDecimal = (x: number) => Math.round(x * 10) / 10;

/** Weight to one decimal, as scales show it. */
export const kgToLb = (kg: number) => oneDecimal(kg / KG_PER_LB);
export const lbToKg = (lb: number) => oneDecimal(lb * KG_PER_LB);

/** Height to the whole inch: 178 cm → 5 ft 10 in. */
export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const total = Math.round(cm / CM_PER_INCH);
  return { feet: Math.floor(total / 12), inches: total % 12 };
}

/** Height to the whole centimetre: 5 ft 10 in → 178 cm. */
export const feetInchesToCm = (feet: number, inches: number) => Math.round((feet * 12 + inches) * CM_PER_INCH);

// ------------------------------------------------------------------------------ the user's units

/** profiles.units (FR-092). Weights are stored in tenths of a kilogram, heights in whole
 * centimetres; only what is shown and typed changes. */
export type Units = 'metric' | 'imperial';

/** "kg" or "lb": the same symbol in the three languages. */
export const weightUnit = (units: Units) => (units === 'imperial' ? 'lb' : 'kg');

/** A stored weight (tenths of a kilogram) as the user reads it, to one decimal: 909 → 90.9 kg or
 * 200.4 lb. Differences convert the same way. */
export const shownWeight = (kg10: number, units: Units) => (units === 'imperial' ? kgToLb(kg10 / 10) : kg10 / 10);

/** A weight the user typed or stepped to (kg or lb) as the tenths of a kilogram stored
 * (weigh_ins.weight_kg is numeric(4,1)). A shown value always comes back as the same tenths:
 * 0.1 lb is finer than 0.1 kg, so no two stored weights share a shown one. */
export const storedWeight = (value: number, units: Units) => Math.round((units === 'imperial' ? lbToKg(value) : value) * 10);

/** "90,9" or "200,4"; `trim` drops a needless decimal ("80", "12"). */
export function weightNumber(kg10: number, units: Units, lang: Lang, trim = false): string {
  const value = shownWeight(kg10, units);
  return formatNumber(value, lang, trim && Number.isInteger(value) ? 0 : 1);
}

/** "90,9 kg" or "200,4 lb", the unit kept on the number's line. */
export const formatWeight = (kg10: number, units: Units, lang: Lang, trim = false) => `${weightNumber(kg10, units, lang, trim)} ${weightUnit(units)}`;

/** "178 cm" or "5 ft 10 in". */
export function formatHeight(cm: number, units: Units): string {
  if (units === 'metric') return `${cm} cm`;
  const { feet, inches } = cmToFeetInches(cm);
  return `${feet} ft ${inches} in`;
}
