// menu (contracts/api.md, POST menu; contracts/agent.md, WeekMenu) against the local stack: the
// handler is called directly with a real session (D24) and a stubbed model (D7: the real SDK with
// a `fetch` that answers like the API). The work after the 202 answer is collected instead of
// handed to EdgeRuntime.waitUntil, so each step can wait for it. The user's clock is moved to the
// story week; the daily cap and `updated_at` follow the server's clock. The users made here are
// deleted at the end, and their rows with them.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/functions/menu.test.ts

import { assert, assertEquals, assertNotEquals } from "jsr:@std/assert@1.0.19";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import {
  mainDish,
  MENU_RULES,
  type MenuFoods,
  menuFoods,
  type MenuMeal,
  type MenuRequest,
  normalize,
  violations,
} from "../../functions/_shared/menuCheck.ts";
import { type MenuPrompt, promptOf } from "../../functions/_shared/prompts/menu.ts";
import {
  addDays,
  dayPlan,
  macros,
  mealBudget,
  type MealSlot,
  mondayOf,
  PARAMS,
  RAMADAN_DAY,
} from "../../functions/_shared/rules.ts";
import type { WeekMenu } from "../../functions/_shared/schemas.ts";
import { cannedMenu, fakeClient, type Sent, stubFoods } from "../../functions/_shared/stub.ts";
import { localDateOf } from "../../functions/_shared/guard.ts";
import { createHandler, menuFoodList, promptFor, settle } from "../../functions/menu/handler.ts";
import { admin, createReference, RAMADAN_DATE, removeUser, signIn } from "../fixtures/reference.ts";

const SECRET = "cron-secret-for-tests";
Deno.env.set("CRON_SECRET", SECRET);

/** The story week (boards 32 and 91) and the next one. */
const WEEK = "2026-12-28";
const NEXT = "2027-01-04";
const SLOTS: MealSlot[] = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];
/** Istanbul is UTC+3 all year. */
const istanbul = (local: string) => new Date(`${local}:00+03:00`);

type Fn = (req: Request) => Promise<Response>;

/** The canned stub's answer to whatever was asked, as menuStubFor gives it. */
const canned = (sent: Sent): WeekMenu =>
  cannedMenu(promptOf(sent.messages[0]!)!, stubFoods(sent.system[1]!.text));

/**
 * A handler at the user's wall-clock time `clock.at` whose model answers with `reply(sent, n)` (n
 * counts this handler's model calls); `settle()` waits for the work started after each 202.
 */
function withModel(reply: (sent: Sent, n: number) => unknown = canned) {
  const sent: Sent[] = [];
  const pending: Promise<void>[] = [];
  const clock = { at: istanbul(`${WEEK}T07:00`) };
  const client = fakeClient((s) => {
    sent.push(s);
    return reply(s, sent.length - 1);
  }, "claude-sonnet-5-5");
  const fn = createHandler({
    clientFor: () => client,
    now: () => clock.at,
    defer: (work) => pending.push(work),
  });
  const settle = async () => {
    while (pending.length) await pending.shift();
  };
  return { sent, fn, clock, settle };
}

async function post(fn: Fn, auth: string | null, body: unknown) {
  const res = await fn(
    new Request("http://localhost/functions/v1/menu", {
      method: "POST",
      headers: auth ? { Authorization: `Bearer ${auth}` } : {},
      body: JSON.stringify(body),
    }),
  );
  const json = await res.json();
  return { status: res.status, body: json, code: json?.error?.code as string | undefined };
}

function throwIf(error: unknown) {
  if (error) throw error;
}

interface Row {
  id: string;
  day: string;
  slot: MealSlot;
  title: string;
  items: MenuMeal["items"];
  kcal: number;
  note: string | null;
}

/** The user's menu of a week and its meals in day and slot order. */
async function menuOf(userId: string, weekStart = WEEK) {
  const menu = await admin.from("weekly_menus")
    .select("id, target_kcal, changes_used, status, updated_at").eq("user_id", userId)
    .eq("week_start", weekStart).maybeSingle();
  throwIf(menu.error);
  if (!menu.data) return null;
  const meals = await admin.from("menu_meals").select("id, day, slot, title, items, kcal, note")
    .eq("menu_id", menu.data.id);
  throwIf(meals.error);
  const rows = (meals.data as Row[]).sort((a, b) =>
    a.day.localeCompare(b.day) || SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot)
  );
  return { ...menu.data, meals: rows };
}

const asMeal = (r: Row): MenuMeal => ({
  date: r.day,
  slot: r.slot,
  title: r.title,
  note: r.note ?? "",
  items: r.items,
  kcal: r.kcal,
});

async function menuCalls(userId: string) {
  const { data, error } = await admin.from("ai_calls").select("route, model, ok")
    .eq("user_id", userId).eq("route", "menu");
  throwIf(error);
  return data!;
}

/** Every day of the menu checked as one request: 2,050 kcal within 5%, 90% of 140 g protein, no
 * seafood, the repetition limit. */
function check(rows: Row[], foods: MenuFoods, over: Partial<MenuRequest> = {}): string[] {
  const plan = dayPlan(2050, false);
  const req: MenuRequest = {
    kind: "week",
    targetKcal: 2050,
    proteinG: 140,
    fill: rows.map((r) => ({ date: r.day, slot: r.slot, kcal: plan[r.slot]! })),
    kept: [],
    previousMains: [],
    exclusions: ["seafood"],
    avoid: [],
    ...over,
  };
  return violations(rows.map(asMeal), req, foods);
}

/** The prompt request of a model call. */
const promptIn = (sent: Sent): MenuPrompt => promptOf(sent.messages[0]!)!;

/** A ready menu of week A written straight into the tables (no model call), as the stub would
 * have answered for the whole week. */
async function seedMenu(userId: string, foods: MenuFoods, changesUsed = 0) {
  const plan = dayPlan(2050, false);
  const fill = Array.from({ length: 7 }, (_, d) => addDays(WEEK, d))
    .flatMap((date) => SLOTS.map((slot) => ({ date, slot, kcal: plan[slot]! })));
  const req: MenuRequest = {
    kind: "week",
    targetKcal: 2050,
    proteinG: 140,
    fill,
    kept: [],
    previousMains: [],
    exclusions: ["seafood"],
    avoid: [],
  };
  const prompt: MenuPrompt = {
    kind: "week",
    month: 12,
    protein_g: 140,
    meals_to_fill: fill,
    kept: [],
    previous_main_dishes: [],
    exclusions: ["seafood"],
    avoid: [],
    notes: [],
  };
  const meals = normalize(cannedMenu(prompt), req, foods, "tr");
  assertEquals(violations(meals, req, foods), []);
  const menu = await admin.from("weekly_menus").insert({
    user_id: userId,
    week_start: WEEK,
    target_kcal: 2050,
    changes_used: changesUsed,
    status: "ready",
  }).select("id").single();
  throwIf(menu.error);
  const { error } = await admin.from("menu_meals").insert(meals.map((m) => ({
    user_id: userId,
    menu_id: menu.data!.id,
    day: m.date,
    slot: m.slot,
    title: m.title,
    items: m.items,
    kcal: m.kcal,
    note: m.note || null,
  })));
  throwIf(error);
}

/** The app's "Menüdeki gibi yedim": a meal written from a menu meal, linked to it. */
async function logFromMenu(userId: string, row: Row) {
  const { error } = await admin.from("meals").insert({
    user_id: userId,
    local_date: row.day,
    eaten_at: `${row.day}T08:30:00+03:00`,
    slot: row.slot,
    source: "menu",
    title: row.title,
    menu_meal_id: row.id,
  });
  throwIf(error);
}

const SEAFOOD = new Set(["seafood"]);

Deno.test("menu", async (t) => {
  const emails: string[] = [];
  const reference = async (storyDay = false, history = false) => {
    const email = `menu-${crypto.randomUUID()}@example.com`;
    emails.push(email);
    const id = await createReference(email, { storyDay, history });
    return { id, token: await signIn(email) };
  };
  const foods = menuFoods(await menuFoodList());

  try {
    await t.step(
      "the app's first generate writes the exclusions and a ready menu (D46)",
      async () => {
        const deniz = await reference(true);
        throwIf((await admin.from("profiles").update({ exclusions: [] }).eq("id", deniz.id)).error);
        const { fn, clock, settle, sent } = withModel();
        clock.at = istanbul(`${WEEK}T17:00`); // the story day: breakfast, lunch and snack logged
        const res = await post(fn, deniz.token, { action: "generate", exclusions: ["seafood"] });
        assertEquals(res.status, 202);
        assertEquals(res.body, { status: "preparing", changes_left: 3 });
        const profile = await admin.from("profiles").select("exclusions").eq("id", deniz.id)
          .single();
        assertEquals(profile.data!.exclusions, ["seafood"], "written before the menu is built");
        assertEquals((await menuOf(deniz.id))!.status, "preparing", "the row exists at once");
        await settle();

        const menu = (await menuOf(deniz.id))!;
        assertEquals(menu.status, "ready");
        assertEquals(menu.target_kcal, 2050);
        assertEquals(menu.changes_used, 0);
        // Today only the meals still to come (dinner, evening snack), then six whole days.
        assertEquals(menu.meals.filter((m) => m.day === WEEK).map((m) => m.slot), [
          "dinner",
          "evening_snack",
        ]);
        assertEquals(menu.meals.length, 2 + 6 * 5);
        const days = menu.meals.filter((m) => m.day !== WEEK);
        assertEquals(check(days, foods), [], "the six whole days pass menuCheck");
        // Today's two meals fill what the three logged meals left of the day.
        const prompt = promptIn(sent[0]!);
        assertEquals(prompt.exclusions, ["seafood"]);
        assertEquals(prompt.kind, "week");
        assertEquals(
          prompt.meals_to_fill.filter((m) => m.date === WEEK).map((m) => m.slot),
          ["dinner", "evening_snack"],
        );
        assertEquals((await menuCalls(deniz.id)).map((c) => c.ok), [true]);

        // A second first menu: refused, and the exclusions stay as they are.
        const again = await post(fn, deniz.token, { action: "generate", exclusions: ["gluten"] });
        assertEquals([again.status, again.code], [400, "invalid"]);
        const after = await admin.from("profiles").select("exclusions").eq("id", deniz.id).single();
        assertEquals(after.data!.exclusions, ["seafood"]);
        assertEquals(sent.length, 1, "no model call");
      },
    );

    await t.step(
      "a first menu on days already partly eaten, seafood and nuts excluded: ready (the walk of 18 December)",
      async () => {
        // The history fixture logs every day from 18 to 27 December; on Friday 18 December at
        // 09:00 only the snacks are left of Friday to Sunday, some with small budgets.
        const deniz = await reference(false, true);
        const { fn, clock, settle, sent } = withModel();
        clock.at = istanbul("2026-12-18T09:00");
        const res = await post(fn, deniz.token, {
          action: "generate",
          exclusions: ["seafood", "nuts"],
        });
        assertEquals(res.status, 202);
        await settle();
        const menu = (await menuOf(deniz.id, "2026-12-14"))!;
        assertEquals(menu.status, "ready", "a partly eaten week is not a failure");
        const asked = promptIn(sent[0]!).meals_to_fill;
        assertEquals(
          menu.meals.map((m) => `${m.day}/${m.slot}`),
          asked.map((t) => `${t.date}/${t.slot}`),
        );
        assert(asked.every((t) => t.kcal > 0), "no meal is asked for when nothing is left for it");
        assertEquals(sent.length, 1, "valid at the first answer");
      },
    );

    await t.step(
      "heart_kidney (D62): the prompt states the protein range; a week above it is refused",
      async () => {
        const deniz = await reference();
        const protein = macros(2050, 80, ["heart_kidney"]).protein;
        throwIf(
          (await admin.from("profiles").update({ health_conditions: ["heart_kidney"] })
            .eq("id", deniz.id)).error,
        );
        throwIf(
          (await admin.from("plans").update({ protein_g: protein }).eq("user_id", deniz.id))
            .error,
        );
        const { fn, settle, sent } = withModel(); // the canned week: about 140 g a day
        assertEquals((await post(fn, deniz.token, { action: "generate" })).status, 202);
        await settle();
        const prompt = promptIn(sent[0]!);
        assertEquals(prompt.protein_g, protein);
        assertEquals(prompt.protein_max_g, protein * MENU_RULES.maxProteinPercentHeartKidney / 100);
        assertEquals(sent.length, 2, "one retry");
        const retry = String(sent[1]!.messages[0]!.content);
        assert(retry.includes("too much protein"), "the violations say which way");
        const menu = (await menuOf(deniz.id, "2026-12-28"))!;
        assertEquals([menu.status, menu.meals.length], ["failed", 0]);
        // A user without the condition gets no upper limit in the prompt.
        const other = await reference();
        const plain = withModel();
        assertEquals((await post(plain.fn, other.token, { action: "generate" })).status, 202);
        await plain.settle();
        assertEquals(promptIn(plain.sent[0]!).protein_max_g, undefined);
      },
    );

    await t.step("cron generate: the row at once, a ready week that passes menuCheck", async () => {
      const deniz = await reference();
      const { fn, clock, settle, sent } = withModel();
      // The first menu (the app's, on the Thursday before), then the weekly job on Sunday night.
      clock.at = istanbul("2026-12-24T09:00");
      assertEquals((await post(fn, deniz.token, { action: "generate" })).status, 202);
      await settle();
      const first = (await menuOf(deniz.id, "2026-12-21"))!;
      assertEquals(first.status, "ready");

      clock.at = istanbul("2026-12-27T23:30");
      const res = await post(fn, SECRET, {
        action: "generate",
        user_id: deniz.id,
        week_start: WEEK,
      });
      assertEquals(res.status, 202);
      assertEquals(res.body, { status: "preparing", changes_left: 3 });
      assertEquals((await menuOf(deniz.id))!.status, "preparing", "written before the long work");
      await settle();
      const menu = (await menuOf(deniz.id))!;
      assertEquals(menu.status, "ready");
      assertEquals(menu.meals.length, 35);
      assertEquals(check(menu.meals, foods), []);
      // Last week's main dishes are named, so the new week moves away from them.
      const previous = promptIn(sent[1]!).previous_main_dishes;
      assert(previous.length > 0);
      const mains = menu.meals.filter((m) => PARAMS.mainMeals.includes(m.slot))
        .map((m) => mainDish(asMeal(m), foods).key);
      assertEquals(mains.filter((k) => previous.includes(k)), []);

      // The job's second call for a user with a menu, and a week that does not start on Monday.
      const twice = await post(fn, SECRET, {
        action: "generate",
        user_id: deniz.id,
        week_start: WEEK,
      });
      assertEquals([twice.status, twice.code], [400, "invalid"]);
      const tuesday = await post(fn, SECRET, {
        action: "generate",
        user_id: deniz.id,
        week_start: "2026-12-29",
      });
      assertEquals([tuesday.status, tuesday.code], [400, "invalid"]);
      assertEquals(sent.length, 2);
    });

    await t.step("cron generate waits for the app's first menu (D46)", async () => {
      const deniz = await reference();
      const { fn, sent } = withModel();
      const res = await post(fn, SECRET, {
        action: "generate",
        user_id: deniz.id,
        week_start: WEEK,
      });
      assertEquals([res.status, res.code], [400, "invalid"]);
      assertEquals(await menuOf(deniz.id), null);
      assertEquals(sent.length, 0);
    });

    await t.step(
      "three changes keep the logged meals and count; the fourth is no_changes_left; a rebuild is free",
      async () => {
        const deniz = await reference();
        await seedMenu(deniz.id, foods);
        const before = (await menuOf(deniz.id))!;
        const breakfast = before.meals.find((m) => m.day === WEEK && m.slot === "breakfast")!;
        await logFromMenu(deniz.id, breakfast);

        const { fn, clock, settle, sent } = withModel();
        clock.at = istanbul(`${WEEK}T11:00`);
        let menu = before;
        for (const left of [2, 1, 0]) {
          const res = await post(fn, deniz.token, { action: "change" });
          assertEquals([res.status, res.body], [202, { status: "preparing", changes_left: left }]);
          assertEquals((await menuOf(deniz.id))!.status, "preparing", "board 92 while it works");
          await settle();
          const next = (await menuOf(deniz.id))!;
          assertEquals(next.status, "ready");
          assertEquals(next.changes_used, 3 - left);
          // The logged breakfast stays exactly as it was; everything after it is new.
          const kept = next.meals.find((m) => m.id === breakfast.id)!;
          assertEquals([kept.title, kept.items, kept.kcal], [
            breakfast.title,
            breakfast.items,
            breakfast.kcal,
          ]);
          assertEquals(next.meals.length, 35);
          const replaced = (rows: Row[]) =>
            rows.filter((m) => m.id !== breakfast.id && PARAMS.mainMeals.includes(m.slot))
              .map((m) => mainDish(asMeal(m), foods).key);
          const old = new Set(replaced(menu.meals));
          const fresh = replaced(next.meals);
          assert(
            fresh.filter((k) => !old.has(k)).length >= 0.7 * fresh.length,
            "most main dishes differ",
          );
          const prompt = promptIn(sent.at(-1)!);
          assertEquals(prompt.kind, "change");
          assertEquals(prompt.kept.map((k) => `${k.date}/${k.slot}`), [`${WEEK}/breakfast`]);
          // Whole days pass; today with the kept breakfast.
          assertEquals(
            check(next.meals.filter((m) => m.day !== WEEK), foods),
            [],
          );
          assertEquals(
            check(next.meals.filter((m) => m.day === WEEK && m.id !== breakfast.id), foods, {
              kept: [asMeal(kept)],
            }),
            [],
          );
          menu = next;
        }

        // A rebuild from another function (the weigh-in) is not counted (FR-056).
        const rebuild = await post(fn, SECRET, { action: "rebuild", user_id: deniz.id });
        assertEquals([rebuild.status, rebuild.body], [202, {
          status: "preparing",
          changes_left: 0,
        }]);
        await settle();
        const rebuilt = (await menuOf(deniz.id))!;
        assertEquals([rebuilt.status, rebuilt.changes_used], ["ready", 3]);
        assertEquals(promptIn(sent.at(-1)!).kind, "rebuild");
        assert(rebuilt.meals.some((m) => m.id === breakfast.id), "the logged breakfast stays");
        assertEquals((await menuCalls(deniz.id)).length, 4);

        // The fourth change makes no model call, so it is refused as such even at the daily cap.
        throwIf(
          (await admin.from("ai_calls").insert({
            user_id: deniz.id,
            route: "menu",
            model: "claude-sonnet-5-5",
            ok: true,
            latency_ms: 1,
            local_date: await localDateOf(deniz.id),
          })).error,
        );
        const fourth = await post(fn, deniz.token, { action: "change" });
        assertEquals(fourth.status, 409);
        assertEquals(fourth.code, "no_changes_left");
        assertEquals(fourth.body.error.renews_on, NEXT);
        assertEquals((await menuOf(deniz.id))!.status, "ready");
        assertEquals(sent.length, 4, "no model call for the fourth");
      },
    );

    await t.step("an invalid reply is retried once with its violations", async () => {
      const deniz = await reference();
      await seedMenu(deniz.id, foods);
      // First a week with every portion halved (days far under the target), then a valid one.
      const halved = (menu: WeekMenu): WeekMenu => ({
        days: menu.days.map((d) => ({
          ...d,
          meals: d.meals.map((m) => ({
            ...m,
            items: m.items.map((i) => ({ ...i, grams: i.grams / 2 })),
          })),
        })),
      });
      const { fn, settle, sent } = withModel((s, n) => n === 0 ? halved(canned(s)) : canned(s));
      assertEquals((await post(fn, deniz.token, { action: "change" })).status, 202);
      await settle();
      assertEquals(sent.length, 2);
      const second = String(sent[1]!.messages[0]!.content);
      assert(second.includes("<violations>") && second.includes("kcal"), "the violations are sent");
      const menu = (await menuOf(deniz.id))!;
      assertEquals([menu.status, menu.changes_used], ["ready", 1]);
      assertEquals(check(menu.meals, foods), []);
    });

    await t.step(
      "a reply that stays a little off is scaled, every number from the list",
      async () => {
        const deniz = await reference();
        await seedMenu(deniz.id, foods);
        const small = (menu: WeekMenu): WeekMenu => ({
          days: menu.days.map((d) => ({
            ...d,
            meals: d.meals.map((m) => ({
              ...m,
              items: m.items.map((i) => ({ ...i, grams: Math.round(i.grams * 0.88) })),
            })),
          })),
        });
        const { fn, settle, sent } = withModel((s) => small(canned(s)));
        assertEquals((await post(fn, deniz.token, { action: "change" })).status, 202);
        await settle();
        assertEquals(sent.length, 2, "one retry before scaling");
        const menu = (await menuOf(deniz.id))!;
        assertEquals([menu.status, menu.changes_used], ["ready", 1]);
        assertEquals(check(menu.meals, foods), []);
        for (const meal of menu.meals) {
          assertEquals(meal.kcal, meal.items.reduce((s, i) => s + i.kcal, 0));
          for (const item of meal.items) {
            const food = foods.get(item.food_id!)!;
            const k = item.grams / Number(food.portion_g);
            assertEquals(item.kcal, Math.round(food.kcal * k), "the list's calories for the grams");
          }
        }
      },
    );

    await t.step(
      "a menu that stays invalid fails: the old menu stays, no change is counted, no seafood stored",
      async () => {
        const deniz = await reference();
        await seedMenu(deniz.id, foods, 1);
        const before = (await menuOf(deniz.id))!;
        // Both answers put sea bass on every dinner; the user excludes seafood.
        const fish = (menu: WeekMenu): WeekMenu => ({
          days: menu.days.map((d) => ({
            ...d,
            meals: d.meals.map((m) =>
              m.slot === "dinner"
                ? {
                  ...m,
                  items: [
                    { ...m.items[0]!, food_id: "izgara_levrek", grams: 180 },
                    ...m.items.slice(1),
                  ],
                }
                : m
            ),
          })),
        });
        const { fn, settle, sent } = withModel((s) => fish(canned(s)));
        assertEquals((await post(fn, deniz.token, { action: "change" })).status, 202);
        await settle();
        assertEquals(sent.length, 2);
        const after = (await menuOf(deniz.id))!;
        assertEquals(after.status, "failed");
        assertEquals(after.changes_used, 1, "a failed change is not counted");
        assertEquals(after.meals, before.meals, "the old menu stays in place");
        for (const meal of after.meals) {
          for (const item of meal.items) {
            const food = item.food_id ? foods.get(item.food_id) : undefined;
            assert(!food?.contains.some((c) => SEAFOOD.has(c)), `${item.name} is seafood`);
          }
        }
        // The app shows the old menu; a new change may start from failed.
        const retry = withModel();
        assertEquals((await post(retry.fn, deniz.token, { action: "change" })).status, 202);
        await retry.settle();
        assertEquals((await menuOf(deniz.id))!.status, "ready");
      },
    );

    await t.step(
      "dislike replaces one meal, writes the note, is not counted, and the dish stays away",
      async () => {
        const deniz = await reference();
        await seedMenu(deniz.id, foods);
        const before = (await menuOf(deniz.id))!;
        const tuesday = before.meals.find((m) => m.day === "2026-12-29" && m.slot === "dinner")!;
        const disliked = mainDish(asMeal(tuesday), foods).key;
        const { fn, settle, sent } = withModel();

        const res = await post(fn, deniz.token, { action: "dislike", menu_meal_id: tuesday.id });
        assertEquals([res.status, res.body], [202, { status: "preparing", changes_left: 3 }]);
        const notes = await admin.from("dietitian_notes").select("kind, key, text, effect")
          .eq("user_id", deniz.id).is("deleted_at", null);
        assertEquals(notes.data!.length, 1);
        const note = notes.data![0]!;
        assertEquals([note.kind, note.key, note.effect], [
          "preference",
          `menu_avoid_${disliked}`,
          { menu_avoid: [disliked] },
        ]);
        assert(note.text.length > 0 && note.text.length <= 160);
        await settle();

        const after = (await menuOf(deniz.id))!;
        assertEquals([after.status, after.changes_used], ["ready", 0]);
        const replaced = after.meals.find((m) => m.id === tuesday.id)!;
        assertNotEquals(mainDish(asMeal(replaced), foods).key, disliked);
        assert(Math.abs(replaced.kcal - tuesday.kcal) <= 2050 * 0.05, "about the same calories");
        assertEquals(
          after.meals.filter((m) => m.id !== tuesday.id),
          before.meals.filter((m) => m.id !== tuesday.id),
          "only that meal changes",
        );
        const prompt = promptIn(sent[0]!);
        assertEquals([prompt.kind, prompt.meals_to_fill.length], ["dislike", 1]);
        assertEquals(prompt.meals_to_fill[0]!.kcal, tuesday.kcal, "the same calories");
        assert(prompt.avoid.includes(disliked));

        // The next change: the disliked dish appears nowhere, and the model was told.
        assertEquals((await post(fn, deniz.token, { action: "change" })).status, 202);
        await settle();
        const changed = (await menuOf(deniz.id))!;
        assertEquals(changed.status, "ready");
        const everywhere = changed.meals.flatMap((m) => m.items)
          .map((i) => i.food_id && foods.get(i.food_id)?.slug);
        assert(!everywhere.includes(disliked), `${disliked} came back`);
        assert(promptIn(sent.at(-1)!).avoid.includes(disliked));

        // The user sees the note and deletes it: it is no longer used (FR-045).
        const own = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_ANON_KEY")!,
          {
            global: { headers: { Authorization: `Bearer ${deniz.token}` } },
            auth: { persistSession: false },
          },
        );
        const seen = await own.from("dietitian_notes").select("id, key").is("deleted_at", null);
        assertEquals(seen.data!.map((n) => n.key), [`menu_avoid_${disliked}`]);
        throwIf(
          (await own.from("dietitian_notes").update({ deleted_at: new Date().toISOString() })
            .eq("id", seen.data![0]!.id)).error,
        );
        const other = after.meals.find((m) => m.day === "2026-12-30" && m.slot === "lunch")!;
        assertEquals(
          (await post(fn, deniz.token, { action: "dislike", menu_meal_id: other.id })).status,
          202,
        );
        await settle();
        assert(!promptIn(sent.at(-1)!).avoid.includes(disliked), "a deleted note is not used");
      },
    );

    await t.step(
      "dislike refused by the daily cap writes no avoid note (D94)",
      async () => {
        const deniz = await reference();
        await seedMenu(deniz.id, foods);
        const before = (await menuOf(deniz.id))!;
        const tuesday = before.meals.find((m) => m.day === "2026-12-29" && m.slot === "dinner")!;
        const { fn, settle, sent } = withModel();

        // Fill the menu route's daily cap (config.dailyCaps.menu = 5) for the user's local day.
        const localDate = await localDateOf(deniz.id);
        const rows = Array.from({ length: 5 }, () => ({
          user_id: deniz.id,
          route: "menu",
          model: "claude-sonnet-5-5",
          ok: true,
          latency_ms: 1,
          local_date: localDate,
        }));
        throwIf((await admin.from("ai_calls").insert(rows)).error);

        const res = await post(fn, deniz.token, { action: "dislike", menu_meal_id: tuesday.id });
        assertEquals([res.status, res.code], [429, "daily_limit"]);

        const notes = await admin.from("dietitian_notes").select("key")
          .eq("user_id", deniz.id).is("deleted_at", null).like("key", "menu_avoid_%");
        throwIf(notes.error);
        assertEquals(notes.data, [], "a refused dislike must not leave an avoid note behind");
        assertEquals(sent.length, 0, "no model call");
        await settle();
      },
    );

    await t.step("a menu stuck in preparing counts as failed after the time limit", async () => {
      const deniz = await reference();
      await seedMenu(deniz.id, foods);
      const { fn, settle } = withModel();
      const stuck = (minutes: number) =>
        admin.from("weekly_menus").update({
          status: "preparing",
          updated_at: new Date(Date.now() - minutes * 60_000).toISOString(),
        }).eq("user_id", deniz.id);
      throwIf((await stuck(1)).error);
      const busy = await post(fn, deniz.token, { action: "change" });
      assertEquals([busy.status, busy.code], [400, "invalid"], "a menu being prepared");
      throwIf((await stuck(30)).error);
      assertEquals((await post(fn, deniz.token, { action: "change" })).status, 202);
      await settle();
      const menu = (await menuOf(deniz.id))!;
      assertEquals([menu.status, menu.changes_used], ["ready", 1]);
      assert(Date.now() - Date.parse(menu.updated_at) < 60_000, "updated_at is set on every write");
    });

    await t.step("settle reports the step it ended at: first, retry, scaled, failed", async () => {
      const plan = dayPlan(2050, false);
      const fill = SLOTS.map((slot) => ({ date: WEEK, slot, kcal: plan[slot]! }));
      const req: MenuRequest = {
        kind: "week",
        targetKcal: 2050,
        proteinG: 140,
        fill,
        kept: [],
        previousMains: [],
        exclusions: ["seafood"],
        avoid: [],
      };
      const prompt = promptFor(req, [], foods);
      const week = (grams = 1, fish = false): MenuMeal[] => {
        const menu = cannedMenu(prompt);
        for (const meal of menu.days[0]!.meals) {
          meal.items = meal.items.map((i, n) => ({
            ...i,
            food_id: fish && n === 0 && meal.slot === "dinner" ? "izgara_levrek" : i.food_id,
            grams: Math.round(i.grams * grams),
          }));
        }
        return normalize(menu, req, foods, "tr");
      };
      const answers = (...list: MenuMeal[][]) => () => Promise.resolve(list.shift()!);
      const steps = [
        await settle(answers(week()), req, foods, "tr"),
        await settle(answers(week(0.5), week()), req, foods, "tr"),
        await settle(answers(week(0.88), week(0.88)), req, foods, "tr"),
        await settle(answers(week(1, true), week(1, true)), req, foods, "tr"),
      ];
      assertEquals(steps.map((r) => r.step), ["first", "retry", "scaled", "failed"]);
      assertEquals(steps.map((r) => r.meals === null), [false, false, false, true]);
      assert(steps[3]!.problems.some((p) => p.includes("seafood")));
    });

    await t.step(
      "who may call what: the secret for cron and rebuild, a session for the rest",
      async () => {
        const deniz = await reference();
        const { fn, sent } = withModel();
        const cron = { action: "generate", user_id: deniz.id, week_start: WEEK };
        assertEquals((await post(fn, null, cron)).code, "unauthorized");
        assertEquals((await post(fn, "wrong-secret", cron)).code, "unauthorized");
        assertEquals(
          (await post(fn, null, { action: "rebuild", user_id: deniz.id })).code,
          "unauthorized",
        );
        assertEquals((await post(fn, deniz.token, cron)).code, "invalid", "a user names no user");
        assertEquals(
          (await post(fn, deniz.token, { action: "rebuild", user_id: deniz.id })).code,
          "invalid",
        );
        assertEquals((await post(fn, SECRET, { action: "change" })).code, "invalid", "no user");
        assertEquals((await post(fn, deniz.token, { action: "shuffle" })).code, "invalid");
        // The checks of guard.ts for the app's calls: consent first.
        throwIf(
          (await admin.from("consents").insert({
            user_id: deniz.id,
            kind: "health_data",
            granted: false,
            text_version: "2026-12-17",
          })).error,
        );
        const refused = await post(fn, deniz.token, { action: "generate", exclusions: ["nuts"] });
        assertEquals([refused.status, refused.code], [403, "consent_required"]);
        const profile = await admin.from("profiles").select("exclusions").eq("id", deniz.id)
          .single();
        assertEquals(profile.data!.exclusions, ["seafood"], "nothing written before the checks");
        await seedMenu(deniz.id, foods);
        assertEquals((await post(fn, deniz.token, { action: "change" })).code, "consent_required");
        const cronRefused = await post(fn, SECRET, { action: "rebuild", user_id: deniz.id });
        assertEquals([cronRefused.status, cronRefused.code], [403, "consent_required"]);
        assertEquals(sent.length, 0);
      },
    );
  } finally {
    for (const email of emails) await removeUser(email);
  }
});

Deno.test("menu in Ramadan mode: sahur, iftar and the evening snack; switching rebuilds (D78)", async () => {
  const email = `menu-${crypto.randomUUID()}@example.com`;
  const foods = menuFoods(await menuFoodList());
  const fasting = (rows: Row[]) =>
    rows.toSorted((a, b) =>
      a.day.localeCompare(b.day) ||
      RAMADAN_DAY.indexOf(a.slot as typeof RAMADAN_DAY[number]) -
        RAMADAN_DAY.indexOf(b.slot as typeof RAMADAN_DAY[number])
    );
  try {
    // Monday 15 February 2027 in İstanbul, the fixture's test times (imsak 06:14, iftar 18:16) and
    // its sahur of 800 kcal at 05:10.
    const id = await createReference(email, { ramadan: true, storyDay: false });
    const token = await signIn(email);
    const { fn, clock, settle, sent } = withModel();
    clock.at = istanbul(`${RAMADAN_DATE}T12:00`);

    // generate: today's iftar and evening snack, then six fasting days
    assertEquals(
      (await post(fn, token, { action: "generate", exclusions: ["seafood"] })).status,
      202,
    );
    await settle();
    let menu = (await menuOf(id, RAMADAN_DATE))!;
    assertEquals(menu.status, "ready");
    const rows = fasting(menu.meals);
    assertEquals(rows.filter((m) => m.day === RAMADAN_DATE).map((m) => m.slot), [
      "iftar",
      "evening_snack",
    ]);
    assertEquals(rows.length, 2 + 6 * 3);
    assert(rows.every((m) => RAMADAN_DAY.includes(m.slot as typeof RAMADAN_DAY[number])));
    const prompt = promptIn(sent[0]!);
    assertEquals(prompt.ramadan, true);
    const plan = dayPlan(2050, true);
    assertEquals(
      prompt.meals_to_fill.slice(0, 5).map((m) => [m.date, m.slot, m.kcal]),
      [
        [RAMADAN_DATE, "iftar", 900],
        [
          RAMADAN_DATE,
          "evening_snack",
          mealBudget(2050, 800, ["iftar", "evening_snack"], "evening_snack", true),
        ],
        [addDays(RAMADAN_DATE, 1), "sahur", plan.sahur],
        [addDays(RAMADAN_DATE, 1), "iftar", plan.iftar],
        [addDays(RAMADAN_DATE, 1), "evening_snack", plan.evening_snack],
      ],
    );
    assert(sent[0]!.system[1]!.text.includes("ramadan: present (true)"), "the task says so");
    const fill = (r: Row[]) => r.map((m) => ({ date: m.day, slot: m.slot, kcal: plan[m.slot]! }));
    const whole = rows.filter((m) => m.day !== RAMADAN_DATE);
    assertEquals(check(whole, foods, { ramadan: true, fill: fill(whole) }), []);

    // change: the rest of the week again as fasting days, every main dish new
    assertEquals((await post(fn, token, { action: "change" })).status, 202);
    await settle();
    menu = (await menuOf(id, RAMADAN_DATE))!;
    assertEquals([menu.status, menu.changes_used], ["ready", 1]);
    assertEquals(promptIn(sent[1]!).kind, "change");
    assertEquals(promptIn(sent[1]!).ramadan, true);
    assertEquals(menu.meals.length, 2 + 6 * 3);
    const changed = menu.meals.filter((m) => m.day !== RAMADAN_DATE);
    assertEquals(check(changed, foods, { ramadan: true, fill: fill(changed) }), []);

    // Switched off (plan-update writes the mode and asks for a rebuild): from 13:00 today the
    // normal day, and no iftar or sahur is left on the days rebuilt.
    throwIf((await admin.from("profiles").update({ ramadan_mode: false }).eq("id", id)).error);
    clock.at = istanbul(`${RAMADAN_DATE}T13:00`);
    assertEquals((await post(fn, SECRET, { action: "rebuild", user_id: id })).status, 202);
    await settle();
    menu = (await menuOf(id, RAMADAN_DATE))!;
    assertEquals(promptIn(sent[2]!).ramadan, undefined);
    assertEquals(menu.meals.filter((m) => m.day === RAMADAN_DATE).map((m) => m.slot), [
      "lunch",
      "snack",
      "dinner",
      "evening_snack",
    ]);
    assertEquals(menu.meals.length, 4 + 6 * 5);
    const normal = menu.meals.filter((m) => m.day !== RAMADAN_DATE);
    assertEquals(check(normal, foods), []);
    assertEquals(menu.changes_used, 1, "a rebuild is not a change");

    // And on again.
    throwIf((await admin.from("profiles").update({ ramadan_mode: true }).eq("id", id)).error);
    assertEquals((await post(fn, SECRET, { action: "rebuild", user_id: id })).status, 202);
    await settle();
    menu = (await menuOf(id, RAMADAN_DATE))!;
    assertEquals(menu.meals.length, 2 + 6 * 3);
    assert(menu.meals.every((m) => RAMADAN_DAY.includes(m.slot as typeof RAMADAN_DAY[number])));
  } finally {
    await removeUser(email);
  }
});

Deno.test("a first menu asked for in the afternoon of a day with nothing logged yet", async () => {
  // Today's passed meals are not part of the request: the day is held to the meals still to come,
  // as on a day partly eaten, instead of the whole target (which failed every such menu).
  const emails = [
    `menu-${crypto.randomUUID()}@example.com`,
    `menu-${crypto.randomUUID()}@example.com`,
  ];
  try {
    for (
      const [email, ramadan, at, slots] of [
        [emails[0]!, false, `${WEEK}T16:00`, ["snack", "dinner", "evening_snack"]],
        [emails[1]!, true, `${addDays(RAMADAN_DATE, 1)}T15:00`, ["iftar", "evening_snack"]],
      ] as const
    ) {
      const id = await createReference(email, { storyDay: false, ramadan });
      const token = await signIn(email);
      const { fn, clock, settle, sent } = withModel();
      clock.at = istanbul(at);
      assertEquals((await post(fn, token, { action: "generate" })).status, 202);
      await settle();
      const menu = (await menuOf(id, mondayOf(at.slice(0, 10))))!;
      assertEquals(menu.status, "ready", at);
      const today = menu.meals.filter((m) => m.day === at.slice(0, 10)).map((m) => m.slot);
      assertEquals(today.toSorted(), [...slots].toSorted());
      const fill = promptIn(sent[0]!).meals_to_fill.filter((m) => m.date === at.slice(0, 10));
      const plan = dayPlan(2050, ramadan);
      assertEquals(fill.map((m) => m.kcal), slots.map((s) => plan[s]!), "their shares of the day");
      assertEquals(sent.length, 1, "valid at the first answer");
    }
  } finally {
    for (const email of emails) await removeUser(email);
  }
});
