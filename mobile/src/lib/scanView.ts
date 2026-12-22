// The camera's header (board 22) and the question of board 100, pure parts with no imports so
// `deno test` runs them. The slot is
// the one the server chooses for a photo (rules.md, chooseSlot), so the header and the advice
// agree; Today's `next` is the next planned meal, which can be hours away (D1 of f64).
type Next = { slot: string; budget: number } | null;

export function scanSlot<S extends string>(menuSlot: S | undefined, today: { next: Next; entrySlot?: S } | undefined) {
  const slot = menuSlot ?? today?.entrySlot ?? (today?.next?.slot as S | undefined) ?? ('snack' as S);
  return { slot, budget: today?.next?.slot === slot ? today.next.budget : undefined };
}

type Question = { key: string; text: string; options: string[] };

/** Board 100: the model asks at most one question (D138), so the screen shows the first. */
export const questionOf = <Q extends Question>(questions: readonly Q[] | undefined): Q | null => questions?.[0] ?? null;

/** A tap on an option is the whole answer and shows the advice at once (D139). */
export const answerOf = (question: Question, option: string): Record<string, string> => ({ [question.key]: option });
