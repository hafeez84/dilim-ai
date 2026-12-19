// What every server function shares (contracts/api.md, Common rules): who is calling, the checks
// before an AI call, the error codes and the response helpers. A function file is one call:
//
//   Deno.serve(handle({ auth: "user", body: Body, ai: "plate" }, async (ctx) => json(...)));

import { timingSafeEqual } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { corsHeaders } from "@supabase/supabase-js/cors";
import { z } from "zod";
import { config, env } from "./config.ts";
import type { Route } from "./models.ts";

// Errors -------------------------------------------------------------------------------------

/** The codes of api.md, plus `unauthorized` (no valid session or secret), `not_found`
 * (barcode) and `internal` (anything unexpected; the message never carries details). */
const STATUS = {
  not_food: 422,
  unreadable: 422,
  ai_unavailable: 503,
  daily_limit: 429,
  subscription_required: 402,
  consent_required: 403,
  no_changes_left: 409,
  invalid: 400,
  unauthorized: 401,
  not_found: 404,
  internal: 500,
} as const;

export type ErrorCode = keyof typeof STATUS;

/** Thrown anywhere in a function; `handle` turns it into the error response. `extra` is added to
 * the error object, for example `{ renews_on }` with `no_changes_left`. */
export class HttpError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

/** A JSON response with the CORS headers the Expo app (and Expo web) needs. Without a body (204)
 * there is no content type either: supabase-js parses an application/json answer as JSON and
 * fails on an empty one. */
export function json(body: unknown, status = 200): Response {
  if (body === undefined) return new Response(null, { status, headers: corsHeaders });
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** `{ "error": { "code", "message" } }` with the status of the code. */
export function errorResponse(
  code: ErrorCode,
  message: string,
  extra: Record<string, unknown> = {},
): Response {
  return json({ error: { code, message, ...extra } }, STATUS[code]);
}

// Callers ------------------------------------------------------------------------------------

let adminClient: SupabaseClient | undefined;

/** The service-role client: bypasses row-level security, so only for server checks and writes. */
export function admin(): SupabaseClient {
  return adminClient ??= createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function bearer(req: Request): string {
  return req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
}

/** The user id of the session token in `Authorization: Bearer <token>`. */
export async function userFromRequest(req: Request): Promise<string> {
  const token = bearer(req);
  if (!token) throw new HttpError("unauthorized", "no session token");
  const { data, error } = await admin().auth.getClaims(token);
  const sub = data?.claims.sub;
  if (error || !sub || data.claims.role !== "authenticated") {
    throw new HttpError("unauthorized", "invalid session token");
  }
  return sub;
}

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

/** True when the request carries `Authorization: Bearer <secret>`. The digests are compared in
 * constant time, so neither the content nor the length of the secret leaks through timing. With
 * the secret missing or empty no request has it: a missing secret never opens the door. */
export async function hasSecret(
  req: Request,
  name: "CRON_SECRET" | "STORE_WEBHOOK_SECRET",
): Promise<boolean> {
  const secret = Deno.env.get(name);
  if (!secret) return false;
  const [given, expected] = await Promise.all([sha256(bearer(req)), sha256(secret)]);
  return timingSafeEqual(given, expected);
}

/** Today's date ("YYYY-MM-DD") in the user's time zone, from the server's clock and
 * profiles.timezone, so that a client cannot move its daily cap to another day. */
export async function localDateOf(userId: string, now = new Date()): Promise<string> {
  const { data, error } = await admin().from("profiles").select("timezone").eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  const date = (timeZone: string) => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const part = (type: string) => parts.find((p) => p.type === type)?.value;
    return `${part("year")}-${part("month")}-${part("day")}`;
  };
  try {
    return date(data?.timezone ?? "Europe/Istanbul");
  } catch { // a time zone the engine does not know
    return date("Europe/Istanbul");
  }
}

// Checks before an AI call, in the order of api.md ------------------------------------------

/** 403 `consent_required` unless the newest health_data consent is granted. */
export async function checkConsent(userId: string): Promise<void> {
  const { data, error } = await admin().from("consents").select("granted")
    .eq("user_id", userId).eq("kind", "health_data")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  if (data?.granted !== true) {
    throw new HttpError("consent_required", "health-data consent not granted");
  }
}

/** What a user's trial or subscription allows (the database's subscription_access, 0007): the
 * paid features need `active` or `grace`. */
export type Access = "active" | "grace" | "claimed" | "none";

/** 402 `subscription_required` unless a trial or subscription gives access: until `expires_at`,
 * also when cancelled; with renewal on, for the 72 grace hours (config.subscriptionGraceHours)
 * after the later of `expires_at` and `verified_at` while the store has not confirmed the
 * renewal or the end (FR-166); never after a guarantee claim (FR-185). One rule for the server,
 * the cron job menus and the app: subscription_access in the database. */
export async function checkSubscription(userId: string, now = new Date()): Promise<void> {
  const { data, error } = await admin().rpc("subscription_access", {
    p_user_id: userId,
    p_now: now.toISOString(),
  });
  if (error) throw error;
  if (data !== "active" && data !== "grace") {
    throw new HttpError("subscription_required", `no active trial or subscription (${data})`);
  }
}

/** 429 `daily_limit` once the route has had `cap` requests in the last 24 hours (`cap`, by default
 * config.dailyCaps; none: no check); the error carries the cap as `limit`, which the app shows
 * (board 90). Every accepted check is one request, kept for 24 hours (reserve_ai_call, 0016):
 * whatever the request then does (cache hit, several model calls) it counts once, and parallel
 * calls cannot pass the cap. The window is a rolling 24 hours of the server's clock: the user's
 * time zone, which the user may change, plays no part. */
export async function checkDailyCap(
  userId: string,
  route: Route,
  cap: number | undefined = config.dailyCaps[route],
) {
  if (cap === undefined) return;
  const { data, error } = await admin().rpc("reserve_ai_call", {
    p_user_id: userId,
    p_route: route,
    p_cap: cap,
  });
  if (error) throw error;
  if (data !== true) {
    throw new HttpError("daily_limit", `${route}: ${cap} calls a day`, { limit: cap });
  }
}

/** 429 `daily_limit` (with `limit`) once the user has used the action's slot cap in the last 24
 * hours (config.rateLimits). The slot is taken before the work (take_rate_slot, 0014). */
export async function checkRateLimit(userId: string, action: keyof typeof config.rateLimits) {
  const cap = config.rateLimits[action];
  const { data, error } = await admin().rpc("take_rate_slot", {
    p_user_id: userId,
    p_action: action,
    p_cap: cap,
  });
  if (error) throw error;
  if (data !== true) {
    throw new HttpError("daily_limit", `${action}: ${cap} calls a day`, { limit: cap });
  }
}

/** FR-162: true while the account's first plate advice is still free (free_advice_used false). */
async function freeAdviceLeft(userId: string): Promise<boolean> {
  const { data, error } = await admin().from("profiles").select("free_advice_used")
    .eq("id", userId).maybeSingle();
  if (error) throw error;
  return data?.free_advice_used === false;
}

/** The checks of api.md in their order. A `plate` call skips the subscription check while the
 * first plate advice of the account is free; `free` then tells the handler to call
 * spendFreeAdvice once that advice is returned (not an error, not questions). Without a
 * subscription those calls are capped at config.freePlateCalls a day, so that unreadable photos
 * cannot be sent for ever without the free advice being spent. */
export async function checkBeforeAi(
  userId: string,
  route: Route,
): Promise<{ free: boolean }> {
  await checkConsent(userId);
  const free = route === "plate" && await freeAdviceLeft(userId);
  let cap = config.dailyCaps[route];
  if (free) {
    try {
      await checkSubscription(userId);
    } catch (err) {
      if (!(err instanceof HttpError && err.code === "subscription_required")) throw err;
      cap = config.freePlateCalls;
    }
  } else {
    await checkSubscription(userId);
  }
  await checkDailyCap(userId, route, cap);
  return { free };
}

/** Uses up the free first plate advice (data-model.md, State changes). */
export async function spendFreeAdvice(userId: string): Promise<void> {
  const { error } = await admin().from("profiles").update({ free_advice_used: true })
    .eq("id", userId);
  if (error) throw error;
}

// The wrapper --------------------------------------------------------------------------------

/** Who may call: a signed-in user, cron (CRON_SECRET), the store webhook (STORE_WEBHOOK_SECRET),
 * or a user or cron. Every mode but `user` needs `verify_jwt = false` for its function. */
export type Auth = "user" | "cron" | "webhook" | "user_or_cron";

/** What a handler knows about the caller, by auth mode. */
interface Callers {
  user: { userId: string; localDate: string };
  user_or_cron: { userId: string | null; localDate: string | null };
  cron: { userId: null; localDate: null };
  webhook: { userId: null; localDate: null };
}

export type Context<S extends z.ZodType, A extends Auth> = {
  req: Request;
  body: z.output<S>;
  /** This call is the account's free first plate advice (checkBeforeAi). */
  free: boolean;
} & Callers[A];

async function authenticate(req: Request, auth: Auth): Promise<Callers["user_or_cron"]> {
  const none = { userId: null, localDate: null };
  if (auth === "webhook") {
    if (await hasSecret(req, "STORE_WEBHOOK_SECRET")) return none;
    throw new HttpError("unauthorized", "wrong or missing secret");
  }
  if (auth !== "user" && await hasSecret(req, "CRON_SECRET")) return none;
  if (auth === "cron") throw new HttpError("unauthorized", "wrong or missing secret");
  const userId = await userFromRequest(req);
  return { userId, localDate: await localDateOf(userId) };
}

/**
 * Wraps a function's handler: answers the CORS preflight, authenticates the caller, parses the
 * JSON body with `body` (an empty body is `null`; a mismatch is 400 `invalid`), runs the checks
 * before an AI call when `ai` names a route, or returns one for this body, and a user is calling
 * (for cron, the function checks the user it works for), and turns a thrown HttpError into its
 * response and anything else into a 500 without details.
 */
export function handle<S extends z.ZodType, A extends Auth>(
  options: { auth: A; body: S; ai?: Route | ((body: z.output<S>) => Route | null) },
  handler: (ctx: Context<S, A>) => Promise<Response>,
): (req: Request) => Promise<Response> {
  return async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    try {
      const caller = await authenticate(req, options.auth);
      const text = await req.text();
      let raw: unknown = null;
      if (text) {
        try {
          raw = JSON.parse(text);
        } catch {
          throw new HttpError("invalid", "body is not JSON");
        }
      }
      const body = options.body.safeParse(raw);
      if (!body.success) throw new HttpError("invalid", z.prettifyError(body.error));
      const route = typeof options.ai === "function" ? options.ai(body.data) : options.ai;
      let free = false;
      if (route && caller.userId) {
        ({ free } = await checkBeforeAi(caller.userId, route));
      }
      // authenticate returns the caller A allows; TypeScript cannot relate that to Callers[A].
      const ctx = { req, body: body.data, free, ...caller } as unknown as Context<S, A>;
      return await handler(ctx);
    } catch (err) {
      if (err instanceof HttpError) return errorResponse(err.code, err.message, err.extra);
      console.error(err);
      return errorResponse("internal", "internal error");
    }
  };
}
