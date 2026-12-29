// Which wording a reminder speaks in (D147, specs/001-ai-dietitian-app/copy/notifications.md): the
// women's or the men's line from board 02's answer when the user keeps "Bana göre" (board 58),
// otherwise the neutral line. No imports, so `deno test` runs it as it is.

/** The `sex` type of 0001_core.sql; "unspecified" is "Belirtmek istemiyorum". */
export type Sex = 'male' | 'female' | 'unspecified';
/** profiles.notification_tone: "Bana göre" or "Nötr". */
export type ToneSetting = 'personal' | 'neutral';
export type Tone = 'female' | 'male' | 'neutral';

/** The tones exist in Turkish only: English and German keep the neutral line for every user
 * until a native reader writes theirs (copy deck). */
export function notificationTone(sex: Sex, setting: ToneSetting, language: string): Tone {
  if (setting === 'neutral' || language !== 'tr' || sex === 'unspecified') return 'neutral';
  return sex;
}

/** The reminder's key in reminders.json: `notification.<kind>[.<slot>]` for the neutral line,
 * `tones.<tone>.<kind>[.<slot>]` for a tone. */
export function notificationKey(kind: string, slot: string | undefined, tone: Tone): string {
  const path = slot ? `${kind}.${slot}` : kind;
  return tone === 'neutral' ? `notification.${path}` : `tones.${tone}.${path}`;
}
