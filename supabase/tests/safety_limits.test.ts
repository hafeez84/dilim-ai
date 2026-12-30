// The database half of package f111 (D161, f107 2 and 3f, migration 0027): day_target never goes
// under min(plan, minimum intake) after adjustments, and exercise entries are limited. The numbers
// come from rules.ts PARAMS, so a change there that the migration does not follow fails here.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/safety_limits.test.ts

import { assertEquals } from "jsr:@std/assert@1.0.19";
import { PARAMS } from "../functions/_shared/rules.ts";
import { admin, createReference, removeUser } from "./fixtures/reference.ts";

const DAY = "2026-12-29";
const CHECK = "23514";

Deno.test("safety limits in the database (f111)", async (t) => {
  const email = `f111-${crypto.randomUUID().slice(0, 8)}@example.com`;
  try {
    const id = await createReference(email);
    const meal = await admin.from("meals").select("id").eq("user_id", id).limit(1).single();
    if (meal.error) throw meal.error;
    const target = async () => {
      const { data, error } = await admin.rpc("day_target", { p_date: DAY, p_user_id: id })
        .single<{ target_kcal: number; adjustment_kcal: number }>();
      if (error) throw error;
      return [data.target_kcal, data.adjustment_kcal];
    };
    const setUp = async (sex: string, planKcal: number, deficit = 550) => {
      const p = await admin.from("profiles").update({ sex }).eq("id", id);
      const q = await admin.from("plans").update({
        target_kcal: planKcal,
        energy_need_kcal: planKcal + deficit,
        deficit_kcal: deficit,
      }).eq("user_id", id);
      if (p.error || q.error) throw p.error ?? q.error;
    };

    await t.step("day_target: stacked reductions stop at the minimum intake", async () => {
      await setUp("female", 1350);
      const cut = { user_id: id, local_date: DAY, delta_kcal: -135, source_meal_id: meal.data.id };
      const added = await admin.from("day_adjustments").insert([cut, cut]);
      if (added.error) throw added.error;
      const min = PARAMS.minIntakeKcal;
      assertEquals(await target(), [min.female, min.female - 1350]); // 1,200, not 1,080
      await setUp("male", 2050);
      assertEquals(await target(), [2050 - 270, -270]);
      await setUp("male", 1600);
      assertEquals(await target(), [min.male, min.male - 1600]);
      // a plan under the minimum (keeping the weight) is not reduced at all
      await setUp("unspecified", 1350, 0);
      assertEquals(await target(), [1350, 0]);
    });

    await t.step("exercise_logs: 240 minutes an entry, 180 intense, 360 a day", async () => {
      const max = PARAMS.exerciseMaxMinutes;
      const entry = (minutes: number, intensity = "moderate") => ({
        user_id: id,
        local_date: DAY,
        kind: "walk",
        minutes,
        intensity,
        kcal: 0,
      });
      const add = async (row: object) =>
        (await admin.from("exercise_logs").insert(row)).error?.code;
      assertEquals(await add(entry(max.moderate + 1)), CHECK);
      assertEquals(await add(entry(max.intense + 1, "intense")), CHECK);
      assertEquals(await add(entry(max.intense, "intense")), undefined);
      assertEquals(await add(entry(PARAMS.exerciseMaxDayMinutes - max.intense)), undefined);
      assertEquals(await add(entry(1, "light")), CHECK, "the 361st minute of the day");
      assertEquals(await add({ ...entry(60), local_date: "2026-12-30" }), undefined);
    });
  } finally {
    await removeUser(email);
  }
});
