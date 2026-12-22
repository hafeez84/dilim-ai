// The camera's header (board 22), a pure part with no imports so `deno test` runs it. The slot is
// the one the server chooses for a photo (rules.md, chooseSlot), so the header and the advice
// agree; Today's `next` is the next planned meal, which can be hours away (D1 of f64).
type Next = { slot: string; budget: number } | null;

export function scanSlot<S extends string>(menuSlot: S | undefined, today: { next: Next; entrySlot?: S } | undefined) {
  const slot = menuSlot ?? today?.entrySlot ?? (today?.next?.slot as S | undefined) ?? ('snack' as S);
  return { slot, budget: today?.next?.slot === slot ? today.next.budget : undefined };
}
