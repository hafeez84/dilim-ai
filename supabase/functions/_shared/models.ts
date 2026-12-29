// Which model answers each route, with every request parameter that depends on the model
// (contracts/agent.md, Model configuration; defaults provisional per decisions.md D3).
// To move a route to another model, change its `...HAIKU` or `...SONNET`: one line.
//
// Checked in the API reference (claude-api skill, model-migration.md, 2026-12-17):
// - Both models take `output_config.effort` (low to max); Haiku 5.5 defaults to medium and
//   Sonnet 5.5 to high, so it is always set.
// - Both run adaptive thinking when `thinking` is omitted, which is what we want: it is left out.
// - Both take structured outputs (`output_config.format`).
// - Server-side fallback (`fallbacks: "default"` with the beta header
//   server-side-fallback-2026-07-01) exists for Sonnet 5.5 on the Claude API. Haiku 5.5 has no
//   server-side fallback: a declined request stays declined, so it is left out there.
//
// Two tiers and two ways to reach the model (decisions.md D119):
// - `AI_TIER` is `free` when unset, empty or `free`, `paid` when `paid`; any other value is an
//   error at the first model call (tierOf). Free: every route uses FREE_MODEL, a
//   `:free` id, and the request carries no fallback list, no beta and no `provider` field, so
//   OpenRouter cannot route it to a paid model.
// - `paid` (the production project only): D3's routes, with OpenRouter's zero-data-retention
//   routing required when the call goes through OpenRouter (OPENROUTER_API_KEY set), else the
//   bare Anthropic ids with the fallback above. OpenRouter's Messages endpoint rejects
//   `fallbacks: "default"` (it takes a list of models), so no fallback goes through it.
// - The free model is reached only through OpenRouter and was tried on 2026-12-20 (build-state/
//   f53-openrouter.md): it takes `output_config.effort`, `output_config.format`, strict tools,
//   `tool_choice`, `cache_control` and thinking blocks with an empty signature; it refuses
//   `provider.zdr` (no free endpoint is zero-retention), so ZDR is a paid-tier field only.

/** `list` reads a dietitian's list from a photo (D152). */
export type Route = "plate" | "text" | "label" | "chat" | "menu" | "review" | "list";

/** The one model of the free tier; a route can move to another `:free` id in one line below. */
export const FREE_MODEL = "nvidia/nemotron-3.5-super-vl:free";

export interface RouteConfig {
  model: string;
  effort: "low" | "medium" | "high" | "xhigh" | "max";
  /** Streamed requests are read with `finalMessage()`. */
  stream: boolean;
  max_tokens: number;
  fallbacks?: "default";
  betas?: readonly string[];
  /** OpenRouter's provider routing: only zero-data-retention endpoints. */
  provider?: { zdr: true };
}

type Shape = Pick<RouteConfig, "effort" | "stream" | "max_tokens">;
const HAIKU_ROUTE: Shape = { effort: "low", stream: false, max_tokens: 16_000 };
const CHAT_ROUTE: Shape = { effort: "low", stream: true, max_tokens: 16_000 };
const MENU_ROUTE: Shape = { effort: "medium", stream: true, max_tokens: 32_000 };
const REVIEW_ROUTE: Shape = { effort: "medium", stream: false, max_tokens: 16_000 };

/** The routes of a tier. `openrouter` is true when the call goes through OpenRouter. */
export function routesFor(
  tier: "free" | "paid",
  openrouter: boolean,
): Record<Route, RouteConfig> {
  const model = (anthropicId: string): Partial<RouteConfig> =>
    tier === "free"
      ? { model: FREE_MODEL }
      : openrouter
      ? { model: `anthropic/${anthropicId.replace(/-5-5$/, "-5.5")}`, provider: { zdr: true } }
      : { model: anthropicId };
  const sonnet = (): Partial<RouteConfig> =>
    tier === "paid" && !openrouter
      ? {
        ...model("claude-sonnet-5-5"),
        fallbacks: "default",
        betas: ["server-side-fallback-2026-07-01"],
      }
      : model("claude-sonnet-5-5");
  const haiku = () => model("claude-haiku-5-5");
  return {
    plate: { ...HAIKU_ROUTE, ...haiku() },
    text: { ...HAIKU_ROUTE, ...haiku() },
    label: { ...HAIKU_ROUTE, ...haiku() },
    chat: { ...CHAT_ROUTE, ...haiku() },
    menu: { ...MENU_ROUTE, ...sonnet() },
    review: { ...REVIEW_ROUTE, ...sonnet() },
    list: { ...HAIKU_ROUTE, ...haiku() },
  } as Record<Route, RouteConfig>;
}

/**
 * The tier of a value of AI_TIER: unset, empty or `free` is free, `paid` is paid, anything else
 * (`Paid`, `prod`, a trailing space) throws: a typo on the production project must not send real
 * users' health data to free providers (decisions.md D125).
 */
export const tierOf = (value: string | undefined): "free" | "paid" => {
  if (!value || value === "free") return "free";
  if (value === "paid") return "paid";
  throw new Error(
    `AI_TIER is ${JSON.stringify(value)}: set it to "free" or "paid", or leave it unset`,
  );
};
// ROUTES is built when this file loads, which must not fail: a wrong value gives the free routes
// here and the error at the first model call (claude.ts routeConfig) and in the runner.
export const TIER = Deno.env.get("AI_TIER") === "paid" ? "paid" : "free";

/** True when model calls go through OpenRouter. */
export const OPENROUTER = Boolean(Deno.env.get("OPENROUTER_API_KEY"));

export const ROUTES: Readonly<Record<Route, RouteConfig>> = routesFor(TIER, OPENROUTER);

/**
 * The route's configuration when the table ai_models (decisions.md D120) names a model for it:
 * `row` is that model id, or null/undefined without a row or when it could not be read, which
 * keeps `base`, the code's default for the tier. The guard is here and not in the table: unless
 * the tier is `paid` an id that does not end in `:free` is refused. In the paid tier `provider/id`
 * goes through OpenRouter with zero data retention (a `:free` id would find no such endpoint), a
 * bare `claude-...` id straight to Anthropic when `anthropicKey` is true. A refused id returns
 * `base` and a `refused` text for the log. Effort, max_tokens and streaming are `base`'s.
 */
export function chooseRoute(
  route: Route,
  base: RouteConfig,
  row: string | null | undefined,
  tier: "free" | "paid",
  anthropicKey: boolean,
): { config: RouteConfig; refused?: string } {
  const id = row?.trim();
  if (!id || id === base.model) return { config: base };
  const { fallbacks: _f, betas: _b, provider: _p, ...plain } = base;
  const refuse = (why: string) => ({ config: base, refused: `${route}: ${id} ${why}` });
  if (tier === "free") {
    return id.endsWith(":free")
      ? { config: { ...plain, model: id } }
      : refuse("is not a free model and the tier is free");
  }
  if (id.includes("/")) {
    return id.endsWith(":free")
      ? refuse("is a free model and the tier is paid (no zero-data-retention endpoint)")
      : { config: { ...plain, model: id, provider: { zdr: true } } };
  }
  if (!id.startsWith("claude-")) return refuse("is neither provider/model nor claude-...");
  if (!anthropicKey) return refuse("needs ANTHROPIC_API_KEY, which is not set");
  return {
    config: id.startsWith("claude-sonnet-")
      ? { ...plain, model: id, fallbacks: "default", betas: ["server-side-fallback-2026-07-01"] }
      : { ...plain, model: id },
  };
}

/** The two model columns of an ai_models row (D120, D122); null means the tier's default. */
export interface ModelRow {
  model?: string | null;
  model_unpaid?: string | null;
}

/**
 * The route's configuration for one user (decisions.md D122). `paying` is `subscription_access`
 * being active or grace. A paying user gets the row's `model`, anyone else its `model_unpaid`;
 * both go through `chooseRoute`'s guard. In the paid tier a non-paying user's default is Claude
 * Haiku 5.5 (the route's own effort, tokens and streaming, no fallback); in the free tier it is
 * the free model, as for everyone.
 */
export function forUser(
  route: Route,
  base: RouteConfig,
  row: ModelRow | null | undefined,
  paying: boolean,
  tier: "free" | "paid",
  openrouter: boolean,
  anthropicKey: boolean,
): { config: RouteConfig; refused?: string } {
  let start = base;
  if (tier === "paid" && !paying) {
    const { fallbacks: _f, betas: _b, provider: _p, model: _m, ...shape } = base;
    const { model, provider } = routesFor(tier, openrouter).plate; // a Haiku route
    start = { ...shape, model, ...(provider ? { provider } : {}) };
  }
  return chooseRoute(route, start, paying ? row?.model : row?.model_unpaid, tier, anthropicKey);
}
