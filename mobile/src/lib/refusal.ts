// A refused AI call whose screen opens over Today (contracts/api.md, error table): the trial screen
// for `subscription_required` (board 20) and the privacy screen for `consent_required` (board 64).
// Every screen that can be refused this way returns to Today with the error (scanFlow.ts, foods.ts,
// menu.ts, the chat), so api.ts notes the refusal here and Today, once it is shown again, opens the
// screen over itself. No imports, so `deno test` runs it.

export const refusalRoutes = { subscription_required: '/paywall', consent_required: '/profile/privacy' } as const;

type Code = keyof typeof refusalRoutes;
export type RefusalRoute = (typeof refusalRoutes)[Code];

const isCode = (code: string): code is Code => Object.hasOwn(refusalRoutes, code);

let due: RefusalRoute | null = null;
const listeners = new Set<() => void>();
const set = (next: RefusalRoute | null) => {
  due = next;
  listeners.forEach((listener) => listener());
};

/** Notes a refused call; false for a code without a screen of its own over Today. */
export function noteRefusal(code: string): boolean {
  if (!isCode(code)) return false;
  set(refusalRoutes[code]);
  return true;
}

/** For Today: the screen a refused call waits for; `take` clears it. */
export const refusal = {
  due: () => due,
  take: () => set(null),
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
