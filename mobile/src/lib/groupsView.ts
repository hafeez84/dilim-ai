// The pure parts of the groups screens (user story 12, boards 67, 68, 69, 82, 96 and 98): the age
// of a post or comment, the avatar letter, the invite link, the member line and the limits the
// database checks. No imports, so `deno test` runs it as it is; groups.ts reads and writes the data.
//
// The number and date text is repeated from format.ts (decisions.md D15: our own tables, no Intl
// formatting). This file imports nothing: Deno needs a `.ts` extension on a relative import and
// `tsc` refuses one without `allowImportingTsExtensions`, which the app's tsconfig does not set.
// The same reason progressView.ts repeats rules.ts's `addDays`. Intl is used only to read the
// calendar date in a time zone, as day.ts does; nothing shown is formatted by it.

export type Lang = 'tr' | 'en' | 'de';

const months: Record<Lang, readonly string[]> = {
  tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
};

const marks: Record<Lang, string> = { tr: '.', en: ',', de: '.' };

/** A whole number as format.ts writes it: 1600 → "1.600" (tr, de) or "1,600" (en). */
function formatCount(value: number, lang: Lang): string {
  const whole = Math.abs(Math.trunc(value)).toString();
  return whole.replace(/\B(?=(\d{3})+$)/g, marks[lang]);
}

/** "16 Aralık", "16 December", "16. Dezember" from a calendar date "YYYY-MM-DD". */
function dayMonth(iso: string, lang: Lang): string {
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  return `${day}${lang === 'de' ? '.' : ''} ${months[lang][month - 1] ?? ''}`;
}

/** An instant as the board writes it, and the clock to compare it with: ISO strings or Dates. */
export type Instant = string | Date;

const toDate = (at: Instant): Date => {
  const date = at instanceof Date ? at : new Date(at);
  if (Number.isNaN(date.getTime())) throw new Error(`Not a date: ${String(at)}`);
  return date;
};

const DAY_MS = 86_400_000;

/** The calendar date "YYYY-MM-DD" of an instant in `timeZone` (the profile's zone), as day.ts's
 * wallClock reads it: Intl splits the instant into numbers, it formats nothing shown. */
function calendarDay(at: Date, timeZone: string): string {
  const parts: Record<string, string> = {};
  const format = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  for (const part of format.formatToParts(at)) parts[part.type] = part.value;
  return `${parts.year}-${parts.month}-${parts.day}`;
}

const dayNumber = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / DAY_MS;

const nowText: Record<Lang, string> = { tr: 'şimdi', en: 'now', de: 'jetzt' };
const yesterdayText: Record<Lang, string> = { tr: 'Dün', en: 'Yesterday', de: 'Gestern' };

function minutesText(minutes: number, lang: Lang): string {
  if (lang === 'tr') return `${minutes} dakika önce`;
  if (lang === 'en') return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  return `vor ${minutes} Minute${minutes === 1 ? '' : 'n'}`;
}

function hoursText(hours: number, lang: Lang): string {
  if (lang === 'tr') return `${hours} saat önce`;
  if (lang === 'en') return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  return `vor ${hours} Stunde${hours === 1 ? '' : 'n'}`;
}

/**
 * The short age of a post or comment as the boards write it. `createdAt` and `now` are ISO strings
 * or Dates; `timeZone` is the profile's zone, so "Dün" is the previous calendar day there (not 24
 * hours). Under a minute is now, under an hour is minutes, the same calendar day is hours, the
 * previous calendar day is yesterday, older is the day and month. A future instant is now.
 */
export function ago(createdAt: Instant, now: Instant, lang: Lang, timeZone: string): string {
  const created = toDate(createdAt);
  const current = toDate(now);
  const days = dayNumber(calendarDay(current, timeZone)) - dayNumber(calendarDay(created, timeZone));
  if (days === 1) return yesterdayText[lang];
  if (days > 1) return dayMonth(calendarDay(created, timeZone), lang);
  if (days < 0) return nowText[lang];
  const elapsed = Math.max(0, current.getTime() - created.getTime());
  if (elapsed < 60_000) return nowText[lang];
  if (elapsed < 3_600_000) return minutesText(Math.floor(elapsed / 60_000), lang);
  return hoursText(Math.floor(elapsed / 3_600_000), lang);
}

/** The letter in the avatar circle: the first letter of the display name in upper case, with the
 * Turkish i and ı by hand (no toLocaleUpperCase); "?" for a name that is null or empty. */
export function initial(name: string | null): string {
  const first = name === null ? undefined : [...name.trim()][0];
  if (first === undefined) return '?';
  if (first === 'i') return 'İ';
  if (first === 'ı') return 'I';
  return first.toUpperCase();
}

/** Turkish vowels read by hand in both cases (D15: no locale functions): upper-case I is ı and
 * İ is i. Each maps to its lower-case vowel. */
const vowels: Record<string, string> = { a: 'a', e: 'e', ı: 'ı', i: 'i', o: 'o', ö: 'ö', u: 'u', ü: 'ü', A: 'a', E: 'e', I: 'ı', İ: 'i', O: 'o', Ö: 'ö', U: 'u', Ü: 'ü' };

/** The suffix vowel after the last vowel's harmony: a, ı → ı; e, i → i; o, u → u; ö, ü → ü. */
const harmony: Record<string, string> = { a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' };

/** The last vowel of a name as a lower-case vowel, or null when it has none. */
function lastVowel(name: string): string | null {
  for (let i = name.length - 1; i >= 0; i -= 1) {
    const letter = name[i];
    const vowel = letter === undefined ? undefined : vowels[letter];
    if (vowel !== undefined) return vowel;
  }
  return null;
}

/** The harmony vowel of a name; a name without a vowel takes the i form. */
const suffixOf = (name: string): string => harmony[lastVowel(name) ?? 'i'] ?? 'i';

/** Whether the name ends in a vowel, which takes a buffer letter before the suffix. */
function endsWithVowel(name: string): boolean {
  const last = name[name.length - 1];
  return last !== undefined && vowels[last] !== undefined;
}

/** "Elif'in", "Ayşe'nin": the genitive of a person's name, for the boards' sentences (board 95). */
export const genitive = (name: string) => `${name}'${endsWithVowel(name) ? 'n' : ''}${suffixOf(name)}n`;

/** "Elif'i", "Ayşe'yi": the accusative of a person's name (board 95). */
export const accusative = (name: string) => `${name}'${endsWithVowel(name) ? 'y' : ''}${suffixOf(name)}`;

/** The invite link a private group's member shares (board 69). */
export const inviteLink = (token: string) => `dilimai://groups/join?token=${token}`;

const TOKEN = /^[0-9a-f]{32}$/;
/** The link, with the host (`//groups/join`) or without it (`///groups/join`, some clients). */
const INVITE = /^dilimai:\/\/(?:groups\/join|\/groups\/join)(?:\?([^#]*))?(?:#.*)?$/;

/** The token of an invite link, or null for another path, a missing token, or a token that is not
 * exactly 32 lower-case hex characters. */
export function tokenFrom(url: string): string | null {
  const match = INVITE.exec(url);
  if (!match) return null;
  for (const pair of (match[1] ?? '').split('&')) {
    const [key, value = ''] = pair.split('=');
    if (key === 'token') return TOKEN.test(value) ? value : null;
  }
  return null;
}

const memberWord = (count: number, lang: Lang): string => {
  if (lang === 'tr') return 'üye';
  if (lang === 'en') return count === 1 ? 'member' : 'members';
  return count === 1 ? 'Mitglied' : 'Mitglieder';
};

/** The line under a group's name on the list: "128 üye · ilk haftalar, ilk sorular", or just the
 * count without a description. */
export function memberLine(count: number, description: string | null, lang: Lang): string {
  const line = `${formatCount(count, lang)} ${memberWord(count, lang)}`;
  const text = description?.trim();
  return text ? `${line} · ${text}` : line;
}

/** A row of a group's own menu (board 125): share its invite link, leave it, or delete it. */
export type GroupMenuRow = 'share' | 'leave' | 'delete';

/**
 * Board 125's rows in order, from the group and the signed-in user: share comes first and only
 * for a private group (its invite link); then delete when the user owns the group, else leave.
 */
export function groupMenuRows(group: { is_private: boolean; owner_id: string | null }, userId: string | undefined): GroupMenuRow[] {
  const rows: GroupMenuRow[] = group.is_private ? ['share'] : [];
  rows.push(group.owner_id === userId ? 'delete' : 'leave');
  return rows;
}

/** Board 96's five reasons, in its order, as reports.reason stores them. */
export const REPORT_REASONS = ['harmful_advice', 'harassment', 'spam', 'inappropriate', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** Characters as Postgres `char_length` counts them: code points, not UTF-16 units. */
const codePoints = (text: string) => [...text].length;

/** groups.name: 1 to 40 characters after trimming. */
export function validGroupName(text: string): boolean {
  const length = codePoints(text.trim());
  return length >= 1 && length <= 40;
}

/** groups.description: empty (stored as null), or 1 to 100 characters after trimming. */
export function validDescription(text: string): boolean {
  const length = codePoints(text.trim());
  return length === 0 || length <= 100;
}

/** posts.body: 1 to 500 characters of the text as sent, which is trimmed. */
export function validPost(text: string): boolean {
  const length = codePoints(text.trim());
  return length >= 1 && length <= 500;
}

/** comments.body: 1 to 300 characters of the text as sent, which is trimmed. */
export function validComment(text: string): boolean {
  const length = codePoints(text.trim());
  return length >= 1 && length <= 300;
}
