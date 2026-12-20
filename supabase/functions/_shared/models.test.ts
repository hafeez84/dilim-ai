// The tiers of models.ts (decisions.md D119): no database, no network.
//
//   deno test -A _shared/models.test.ts

import { assert, assertEquals } from "@std/assert";
import { chooseRoute, FREE_MODEL, type Route, routesFor, tierOf } from "./models.ts";

const ROUTE_NAMES: Route[] = ["plate", "text", "label", "chat", "menu", "review"];

Deno.test("the tier is free unless AI_TIER is exactly paid", () => {
  for (const value of [undefined, "", "free", "Paid", "paid ", "1", "production"]) {
    assertEquals(tierOf(value), "free", String(value));
  }
  assertEquals(tierOf("paid"), "paid");
});

Deno.test("free: only the free model, nothing that lets OpenRouter pick a paid one", () => {
  for (const openrouter of [true, false]) {
    const routes = routesFor("free", openrouter);
    for (const name of ROUTE_NAMES) {
      const route = routes[name];
      assertEquals(route.model, FREE_MODEL, name);
      assert(route.model.endsWith(":free"), name);
      for (const field of ["fallbacks", "betas", "provider"]) {
        assert(!(field in route), `${name} has ${field}`);
      }
    }
  }
});

Deno.test("paid through OpenRouter: D3's routes with zero data retention, no fallback field", () => {
  const routes = routesFor("paid", true);
  for (const name of ROUTE_NAMES) {
    const route = routes[name];
    const sonnet = name === "menu" || name === "review";
    assertEquals(
      route.model,
      sonnet ? "anthropic/claude-sonnet-5.5" : "anthropic/claude-haiku-5.5",
    );
    assertEquals(route.provider, { zdr: true }, name);
    assert(!("fallbacks" in route) && !("betas" in route), name);
  }
});

Deno.test("paid straight to Anthropic: the bare ids, Sonnet with its server-side fallback", () => {
  const routes = routesFor("paid", false);
  assertEquals(routes.plate.model, "claude-haiku-5-5");
  assertEquals(routes.menu.model, "claude-sonnet-5-5");
  assertEquals(routes.menu.fallbacks, "default");
  assertEquals(routes.menu.betas, ["server-side-fallback-2026-07-01"]);
  assert(!("fallbacks" in routes.plate) && !("provider" in routes.plate));
});

Deno.test("the ai_models row: present, missing, a non-free id in the free tier, the paid tier", () => {
  const free = routesFor("free", true).plate;
  const other = "meta-llama/llama-4-vision:free";
  // No row, a failed read, an empty id, the default itself: the code's default.
  for (const row of [undefined, null, "", "  ", FREE_MODEL]) {
    assertEquals(chooseRoute("plate", free, row, "free", false), { config: free });
  }
  // Another free id replaces the model and nothing else.
  assertEquals(chooseRoute("plate", free, other, "free", false), {
    config: { ...free, model: other },
  });
  // A paid id in the free tier is refused, in any spelling.
  for (const id of ["anthropic/claude-haiku-5.5", "claude-haiku-5-5", "x/y:free-not"]) {
    const refused = chooseRoute("plate", free, id, "free", true);
    assertEquals(refused.config, free);
    assert(refused.refused?.startsWith(`plate: ${id}`), id);
  }
  // Paid tier: provider/model through OpenRouter with ZDR, bare claude-... straight to Anthropic.
  const paid = routesFor("paid", true).menu;
  const viaRouter = chooseRoute("menu", paid, "anthropic/claude-opus-5.5", "paid", false);
  assertEquals(viaRouter.config.provider, { zdr: true });
  assertEquals(viaRouter.config.model, "anthropic/claude-opus-5.5");
  assert(!("fallbacks" in viaRouter.config));
  const direct = chooseRoute("menu", paid, "claude-sonnet-5-5", "paid", true);
  assertEquals(direct.config.model, "claude-sonnet-5-5");
  assertEquals(direct.config.fallbacks, "default");
  assert(!("provider" in direct.config));
  assert(chooseRoute("menu", paid, "claude-sonnet-5-5", "paid", false).refused);
  assert(chooseRoute("menu", paid, other, "paid", true).refused);
  assert(chooseRoute("menu", paid, "gpt-5", "paid", true).refused);
});
