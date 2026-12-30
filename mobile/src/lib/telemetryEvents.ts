// What may go to analytics (D157 (1)): screens and actions only, never health data. Pure, so
// `deno test` checks it; telemetry.ts sends only what passes here.

/** The only event names the app sends. */
export const EVENTS = ['scan_started', 'meal_logged', 'weigh_in_saved', 'menu_changed', 'chat_sent', 'paywall_shown', 'purchase_started'] as const;
export type EventName = (typeof EVENTS)[number];

/** The only parameter keys: how an action was done, never what it was about. */
export const PARAM_KEYS = ['source', 'slot', 'method', 'result'] as const;
export type ParamKey = (typeof PARAM_KEYS)[number];
export type EventParams = Partial<Record<ParamKey, string | boolean>>;

/** A value is a short code (`camera`, `lunch`) or a yes/no: no numbers (a weight or kcal would fit
 * one), no free text, no names. */
const CODE = /^[a-z0-9_]{1,40}$/;

const isEvent = (x: string): x is EventName => EVENTS.some((e) => e === x);
const isKey = (x: string): x is ParamKey => PARAM_KEYS.some((k) => k === x);

/** The event as it may be sent, or null when its name is not listed. Keys and values that are not
 * allowed are dropped. */
export function cleanEvent(name: string, params: Record<string, unknown>): { name: EventName; params: EventParams } | null {
  if (!isEvent(name)) return null;
  const clean: EventParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (isKey(key) && (typeof value === 'boolean' || (typeof value === 'string' && CODE.test(value)))) clean[key] = value;
  }
  return { name, params: clean };
}

/** A route segment as Expo Router names it: a group `(tabs)`, a parameter `[id]` or a plain name. */
const SEGMENT = /^(\([a-z-]+\)|\[[a-zA-Z]+\]|\+?[a-z][a-z-]*)$/;

/** The screen's name for analytics: the route pattern from useSegments(), with any segment that is
 * a value rather than a route name masked. */
export const screenName = (segments: string[]) => `/${segments.map((s) => (SEGMENT.test(s) ? s : '[value]')).join('/')}`;
