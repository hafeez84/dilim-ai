// How the weekly review turns the model's notes into dietitian_notes rows (contracts/agent.md,
// WeekReview and Memory; FR-044, FR-045). The model only chooses which statistics matter and
// words them; every note is checked here against the statistics sheet computed in code: a key
// that is not in the sheet with a count of 3 or more, or that names an everyday food group, is
// dropped, the evidence is copied from the sheet, a key the user deleted in the last 30 days is
// not recreated, a note with the same key is updated instead of duplicated, and a note whose
// pattern has left the sheet is retired. The review's own texts (went_well, struggled, goal;
// FR-063) are checked by `usableReview`. Pure: the review function reads the rows and writes what
// `planNotes` returns.

import type { WeekReview } from "./schemas.ts";
import type { Evidence, StatsSheet } from "./stats.ts";
import { usableExplanation } from "./templates.ts";

/** A note is stored only when its pattern happened at least this often (agent.md, WeekReview). */
export const MIN_COUNT = 3;
/** A key the user deleted is not recreated for this many days (FR-045). */
export const DELETED_DAYS = 30;
/** Active pattern and action notes kept; beyond that the oldest are retired (agent.md). */
export const MAX_NOTES = 8;

const ACTION = "action_";

/** The groups of an ordinary Turkish day: eating them on most days is no habit worth a note ("you
 * prefer grain"), so these lines never reach the model or a note. Their avoids_ lines do ("you
 * rarely eat vegetables"), as do prefers_fruit, prefers_sweet and prefers_sugary_drink. */
const EVERYDAY = new Set(
  ["protein", "grain", "bread", "dairy", "vegetable", "fat"].map((group) => `prefers_${group}`),
);

/** The key a note is stored under. dietitian_notes holds one active note per key, and a pattern
 * and what the dietitian does because of it (board 26: "Fark ettiklerim", "Buna göre
 * yaptıklarım") share their pattern key, so an action is stored as `action_<key>`; no pattern key
 * starts with "action_" (schemas.ts PatternKey). */
export function storedKey(note: { key: string; kind: "pattern" | "action" }): string {
  return note.kind === "action" ? ACTION + note.key : note.key;
}

/** The pattern a stored key is about. */
function patternOf(key: string): string {
  return key.startsWith(ACTION) ? key.slice(ACTION.length) : key;
}

/** The sheet the model sees: without the keys the user deleted in the last 30 days and without
 * the everyday groups. */
export function sheetForModel(sheet: StatsSheet, deleted: ReadonlySet<string>): StatsSheet {
  return Object.fromEntries(
    Object.entries(sheet).filter(([key]) => !deleted.has(key) && !EVERYDAY.has(key)),
  );
}

/** An active (not deleted) note of the user, of any kind. */
export interface ActiveNote {
  id: string;
  kind: "pattern" | "action" | "preference";
  /** Required for pattern and action; a preference may have none. */
  key: string | null;
  created_at: string;
}

/** A dietitian_notes row the review writes. */
export interface NoteRow {
  kind: "pattern" | "action";
  key: string;
  text: string;
  evidence: Evidence;
  effect: WeekReview["notes"][number]["effect"];
}

/** What the review writes: new notes, changed notes by id, and the ids of retired notes. */
export interface NotePlan {
  insert: NoteRow[];
  update: { id: string; fields: Partial<NoteRow> }[];
  retire: string[];
}

/** Whether the model's text may be shown: not empty and no grading word (usableExplanation). A
 * pattern holds no number either, because the screen shows its count and period from the
 * evidence; an action may name what it does ("Akşam yemeğinden 15 dakika önce hatırlatıyorum."). */
function usableText(note: WeekReview["notes"][number]): boolean {
  return usableExplanation(note.kind === "action" ? note.text.replace(/\d/g, "") : note.text, []);
}

/**
 * The rows one review writes. `sheet` is the whole statistics sheet, `deleted` the keys of the
 * notes the user deleted in the last 30 days, `active` every active note of the user, `notes`
 * the model's notes in its order. Preference notes are the user's own: never changed or retired,
 * and their keys are not taken over. Notes the model did not write again stay while their
 * pattern is in the sheet, with the sheet's new evidence, newest first while there is room.
 */
export function planNotes(
  sheet: StatsSheet,
  deleted: ReadonlySet<string>,
  active: readonly ActiveNote[],
  notes: WeekReview["notes"],
): NotePlan {
  const evidenceOf = (key: string): Evidence | null => {
    const pattern = patternOf(key);
    const line = sheet[pattern];
    if (
      !line || line.count < MIN_COUNT || EVERYDAY.has(pattern) || deleted.has(pattern) ||
      deleted.has(key)
    ) return null;
    return { count: line.count, period_days: line.period_days };
  };

  const preferences = new Set(active.filter((n) => n.kind === "preference").map((n) => n.key));
  const accepted = new Map<string, NoteRow>();
  for (const note of notes) {
    if (accepted.size === MAX_NOTES) break;
    const key = storedKey(note);
    const evidence = evidenceOf(key);
    if (!evidence || preferences.has(key) || accepted.has(key) || !usableText(note)) continue;
    accepted.set(key, {
      kind: note.kind,
      key,
      text: note.text.trim(),
      evidence,
      effect: note.effect,
    });
  }

  const plan: NotePlan = { insert: [], update: [], retire: [] };
  const own = new Map<string, ActiveNote>();
  for (const n of active) if (n.kind !== "preference" && n.key) own.set(n.key, n);
  for (const row of accepted.values()) {
    const old = own.get(row.key);
    if (old) {
      plan.update.push({
        id: old.id,
        fields: { text: row.text, evidence: row.evidence, effect: row.effect },
      });
    } else plan.insert.push(row);
  }
  const others = [...own].filter(([key]) => !accepted.has(key))
    .sort(([, a], [, b]) => b.created_at.localeCompare(a.created_at));
  let room = MAX_NOTES - accepted.size;
  for (const [key, note] of others) {
    const evidence = evidenceOf(key);
    if (evidence && room > 0) {
      room -= 1;
      plan.update.push({ id: note.id, fields: { evidence } });
    } else plan.retire.push(note.id);
  }
  return plan;
}

// The review's own texts --------------------------------------------------------------------

/** The longest line of went_well or struggled: one short sentence, like a note. */
export const MAX_REVIEW_LINE = 160;

/** The figures of the week reviewed (Monday to Sunday), computed in code: the model's <week> and
 * the numbers of the weekly_reviews row. */
export interface WeekFigures {
  start: string;
  end: string;
  /** Null without two weigh-ins. */
  weight_change_kg: number | null;
  /** Null without a logged day. */
  avg_kcal: number | null;
  meals_on_plan: number;
  meals_planned: number;
  logged_days: number;
  over_budget_by_slot: Readonly<Record<string, number | undefined>>;
}

/** A number reduced to its digits, as a text in any of the app's languages may write it: 2010 and
 * "2.010" or "2,010" → "2010"; 0.6 and "0,6" → "06". */
const digits = (text: string) => text.replace(/\D/g, "");

/** The numbers a review text may contain: the week's figures and the counts of the statistics the
 * model saw. A weight change may also be written with its decimal ("1,0 kg"). */
export function allowedNumbers(week: WeekFigures, sheet: StatsSheet): Set<string> {
  const counts = [
    week.avg_kcal,
    week.meals_on_plan,
    week.meals_planned,
    week.logged_days,
    ...Object.values(week.over_budget_by_slot),
    ...Object.values(sheet).flatMap((line) => [line.count, line.period_days]),
  ].flatMap((n) => n === null || n === undefined ? [] : [String(n)]);
  const change = week.weight_change_kg === null ? null : Math.abs(week.weight_change_kg);
  const kg = change === null ? [] : [String(change), change.toFixed(1)];
  return new Set([...counts, ...kg].map(digits));
}

/** Exactly one sentence: no sentence end before the last (as weekly_reviews checks it); a dot
 * inside a number ("2.010") is none. */
const oneSentence = (text: string) =>
  text.trim().split(/[.!?…]+(?:\s+|$)/).filter(Boolean).length === 1;

/** Whether the review's texts may be shown (agent.md, Hard limits; data-model.md,
 * weekly_reviews): every line not empty and at most MAX_REVIEW_LINE characters, without a grading
 * word and without a number that is not in `allowed`, and the goal one sentence. The numbers of
 * the screen come from code; a number in the text could only contradict them. */
export function usableReview(
  review: Pick<WeekReview, "went_well" | "struggled" | "goal">,
  allowed: ReadonlySet<string>,
): boolean {
  const usable = (text: string) =>
    text.length <= MAX_REVIEW_LINE &&
    (text.match(/\d+(?:[.,]\d+)*/g) ?? []).every((n) => allowed.has(digits(n))) &&
    usableExplanation(text.replace(/\d/g, ""), []);
  return [...review.went_well, ...review.struggled, review.goal].every(usable) &&
    oneSentence(review.goal);
}
