// Server configuration: the only place these values live on the server (the app has its own copy
// in mobile/src/lib/config.ts). Values that are rules (grace hours, guarantee period) are read
// from rules.ts so that they exist once.

import type { Route } from "./models.ts";
import { PARAMS } from "./rules.ts";

export const config = {
  productName: "Dilim AI",
  /** The AI's title (D159): a beslenme koçu, never a diyetisyen (a protected title, Law 1219). */
  personaTitle: "Beslenme koçu",
  /** Provisional (decisions.md D4). */
  trialDays: 7,
  guaranteeDays: PARAMS.guarantee.days,
  /** Version of each consent text, stored with every consents row; the same as the app's
   * (mobile/src/lib/config.ts, D160 (4)). */
  consentTextVersions: {
    terms: "2026-12-30",
    health_data: "2026-12-30",
    marketing: "2026-12-17",
    analytics: "2026-12-30",
  },
  /** Requests per user in a rolling 24 hours (agent.md, Limits per user per day), counted in
   * ai_reservations: a chat message with tools or a menu that is asked twice is one request, not
   * the several model calls (ai_calls rows) it makes (D109). `review` is started by cron or once
   * a week by the user. `list`: photos of a dietitian's list read (D154 (3)). */
  dailyCaps: { plate: 30, text: 30, label: 20, chat: 100, menu: 5, review: 5, list: 5 } as Partial<
    Record<Route, number>
  >,
  /** Calls per user in a rolling 24 hours of the actions that send mail or ask an outside
   * service (D105; take_rate_slot, 0014). */
  rateLimits: { export: 3, support: 5, barcode: 200 },
  /** Plate calls a day for a user without a subscription who still has the free first advice
   * (D101; provisional, the owner's AI cost decision). */
  freePlateCalls: 3,
  menuChangesPerWeek: 3,
  /** Access continues this long after the store last confirmed a subscription (FR-166). The
   * database's subscription_access (0007_guarantee) holds the same 72 hours. */
  subscriptionGraceHours: PARAMS.unverifiedAccessHours,
  /** The one subscription in its two periods (decided 17 December 2026) by the store's product
   * id: the first charge after the trial, which the trial-ending reminder names (FR-083), and
   * what the development purchase writes (D66). Provisional ids until the store accounts exist;
   * the stores' product data is what the user is finally shown and charged. */
  products: {
    dilim_ai_yearly: { plan: "yearly", amount: 849.99, months: 12 },
    dilim_ai_monthly: { plan: "monthly", amount: 149.99, months: 1 },
  },
  currency: "TRY",
  /** D160 (1), legal/tr/subscription-terms.md 4: a yearly subscriber is reminded this many days
   * before the renewal, and a renewal not confirmed is refunded in full when asked within
   * `renewalRefundDays` of the payment (the app's config has the same values). */
  renewalReminderDays: [30, 7],
  renewalRefundDays: 30,
  /** Where support messages and guarantee claims are e-mailed (FR-180, FR-185): the owner's
   * contact address, null until the owner gives one; nothing is mailed meanwhile. */
  supportEmail: null as string | null,
  /** How long an export link works and its file is kept (contracts/api.md, account). */
  exportDays: 7,
} as const;

export type ProductId = keyof typeof config.products;

/** The variables of supabase/functions/.env.example, and those the platform sets itself. */
export type EnvName =
  | "ANTHROPIC_API_KEY"
  | "OPENROUTER_API_KEY"
  | "AI_TIER"
  | "EXPO_ACCESS_TOKEN"
  | "CRON_SECRET"
  | "STORE_WEBHOOK_SECRET"
  | "EMAIL_API_KEY"
  | "SUPABASE_URL"
  | "SUPABASE_SERVICE_ROLE_KEY";

/** Reads a variable when it is needed, so that importing a module never requires a key. */
export function env(name: EnvName): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`environment variable ${name} is not set`);
  return value;
}
