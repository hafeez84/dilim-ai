// The tiers of models.ts (decisions.md D119): no database, no network.
//
//   deno test -A _shared/models.test.ts

import { assert, assertEquals, assertThrows } from "@std/assert";
import { chooseRoute, forUser, FREE_MODEL, type Route, routesFor, tierOf } from "./models.ts";

const ROUTE_NAMES: Route[] = ["plate", "text", "label", "chat", "menu", "review", "list"];

Deno.test("the tier is free when AI_TIER is unset, empty or free, paid when paid, else an error", () => {
  for (const value of [undefined, "", "free"]) assertEquals(tierOf(value), "free", String(value));
  assertEquals(tierOf("paid"), "paid");
  // a typo must not send real users' health data to free providers
  for (const value of ["Paid", "paid ", " paid", "FREE", "1", "prod", "production"]) {
    assertThrows(() => tierOf(value), Error, "AI_TIER", JSON.stringify(value));
  }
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

Deno.test("the model by the user's plan (D122)", () => {
  const rows = { model: "anthropic/claude-sonnet-5.5", model_unpaid: null };
  const menu = routesFor("paid", true).menu;
  // Every state of subscription_access that is not active or grace is a non-paying user.
  for (const access of ["active", "grace", "none", "claimed", null, undefined]) {
    const paying = access === "active" || access === "grace";
    const { config, refused } = forUser("menu", menu, rows, paying, "paid", true, false);
    assertEquals(refused, undefined, String(access));
    assertEquals(config.model, paying ? menu.model : "anthropic/claude-haiku-5.5", String(access));
    assertEquals(config.provider, { zdr: true });
    assertEquals(config.effort, menu.effort);
    assertEquals(config.max_tokens, menu.max_tokens);
    assert(!("fallbacks" in config) || paying);
  }
  // No row: paying users keep the route's default, the others Haiku.
  assertEquals(forUser("menu", menu, null, true, "paid", true, false).config, menu);
  assertEquals(
    forUser("menu", menu, null, false, "paid", true, false).config.model,
    "anthropic/claude-haiku-5.5",
  );
  // Direct Anthropic: bare Haiku id, no ZDR field, no fallback.
  const direct = routesFor("paid", false).menu;
  const unpaid = forUser("menu", direct, null, false, "paid", false, true).config;
  assertEquals(unpaid.model, "claude-haiku-5-5");
  assert(!("provider" in unpaid) && !("fallbacks" in unpaid));
  // The non-paying column is used for non-paying users, the other column for paying ones.
  const both = { model: "anthropic/claude-opus-5.5", model_unpaid: "anthropic/claude-sonnet-5.5" };
  assertEquals(
    forUser("menu", menu, both, false, "paid", true, false).config.model,
    "anthropic/claude-sonnet-5.5",
  );
  assertEquals(
    forUser("menu", menu, both, true, "paid", true, false).config.model,
    "anthropic/claude-opus-5.5",
  );
  // Free tier: the free model for everyone; a Claude id in either column is refused.
  const free = routesFor("free", true).plate;
  for (const paying of [true, false]) {
    assertEquals(forUser("plate", free, null, paying, "free", true, true).config, free);
    for (const column of ["model", "model_unpaid"] as const) {
      const row = { model: null, model_unpaid: null, [column]: "anthropic/claude-haiku-5.5" };
      const r = forUser("plate", free, row, paying, "free", true, true);
      // Only the column that applies to this user is read.
      const applies = (column === "model") === paying;
      assertEquals(r.config, free);
      assertEquals(r.refused !== undefined, applies, `${column} paying=${paying}`);
    }
  }
  const other = "meta-llama/llama-4-vision:free";
  assertEquals(
    forUser("plate", free, { model: null, model_unpaid: other }, false, "free", true, false).config
      .model,
    other,
  );
});
