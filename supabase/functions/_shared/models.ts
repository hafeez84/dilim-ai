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

export type Route = "plate" | "text" | "label" | "chat" | "menu" | "review";

const HAIKU = { model: "claude-haiku-5-5" } as const;
const SONNET = {
  model: "claude-sonnet-5-5",
  fallbacks: "default",
  betas: ["server-side-fallback-2026-07-01"],
} as const;

export interface RouteConfig {
  model: string;
  effort: "low" | "medium" | "high" | "xhigh" | "max";
  /** Streamed requests are read with `finalMessage()`. */
  stream: boolean;
  max_tokens: number;
  fallbacks?: "default";
  betas?: readonly string[];
}

export const ROUTES: Readonly<Record<Route, RouteConfig>> = {
  plate: { ...HAIKU, effort: "low", stream: false, max_tokens: 16_000 },
  text: { ...HAIKU, effort: "low", stream: false, max_tokens: 16_000 },
  label: { ...HAIKU, effort: "low", stream: false, max_tokens: 16_000 },
  chat: { ...HAIKU, effort: "low", stream: true, max_tokens: 16_000 },
  menu: { ...SONNET, effort: "medium", stream: true, max_tokens: 32_000 },
  review: { ...SONNET, effort: "medium", stream: false, max_tokens: 16_000 },
};
