// The reference user of spec.md ("Reference profile"): Deniz, male, born 14 March 1996, 178 cm,
// 92.0 kg to 80.0 kg, 0-2 workouts, the balanced plan started on 17 December 2026, and the six
// weigh-ins of board 38 up to the story day (90.9 kg on 28 December 2026). Written into the local
// stack with the service role; every plan number comes from rules.ts.
//
//   deno run -A supabase/tests/fixtures/reference.ts     # prints an e-mail address and a code
//
// Tests import createReference and removeUser. Later stories add the meals of the story day to
// createReference.
//
// Reads SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY, or `supabase status` when
// they are not set, and sets them in the environment so the server code under test finds them.

import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { config } from "../../functions/_shared/config.ts";
import { energyNeed, macros, paceOptions, type Profile } from "../../functions/_shared/rules.ts";

const NEEDED = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];
if (NEEDED.some((name) => !Deno.env.get(name))) {
  const out = new Deno.Command("supabase", {
    args: ["status", "-o", "json"],
    cwd: new URL(".", import.meta.url).pathname,
    stderr: "null",
  }).outputSync();
  if (!out.success) throw new Error("local stack not running: run `supabase start`");
  const status = JSON.parse(new TextDecoder().decode(out.stdout));
  Deno.env.set("SUPABASE_URL", status.API_URL);
  Deno.env.set("SUPABASE_ANON_KEY", status.ANON_KEY);
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", status.SERVICE_ROLE_KEY);
}

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const url = Deno.env.get("SUPABASE_URL")!;

/** The service-role client: bypasses row-level security. */
export const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, options);

export const REFERENCE = {
  email: "deniz@example.com",
  profile: {
    display_name: "Deniz",
    sex: "male",
    birth_date: "1996-03-14",
    height_cm: 178,
    workouts: "0-2",
    goal: "lose",
    target_weight_kg: 80.0,
    obstacles: ["portions"],
    exclusions: ["seafood"],
  },
  startDate: "2026-12-17",
  pace: "balanced",
  /** Board 38 (Kilo geçmişi); the first is the start weight. */
  weighIns: [
    { local_date: "2026-12-17", weight_kg: 92.0 },
    { local_date: "2026-12-19", weight_kg: 91.9 },
    { local_date: "2026-12-21", weight_kg: 91.5 },
    { local_date: "2026-12-24", weight_kg: 91.4 },
    { local_date: "2026-12-26", weight_kg: 91.0 },
    { local_date: "2026-12-28", weight_kg: 90.9 },
  ],
} as const;

/** The reference plan as a `plans` row, computed by rules.ts. */
export function referencePlan() {
  const p = REFERENCE.profile;
  const profile: Profile = {
    sex: p.sex,
    birthDate: p.birth_date,
    heightCm: p.height_cm,
    workouts: p.workouts,
    goal: p.goal,
    healthConditions: [],
  };
  const weightKg10 = Math.round(REFERENCE.weighIns[0].weight_kg * 10);
  const targetKg10 = Math.round(p.target_weight_kg * 10);
  const start = REFERENCE.startDate;
  const option = paceOptions(profile, weightKg10, targetKg10, start)
    .find((o) => o.pace === REFERENCE.pace);
  if (!option) throw new Error(`rules.ts offers no ${REFERENCE.pace} pace for the reference user`);
  const grams = macros(option.kcal, targetKg10 / 10);
  return {
    start_date: start,
    start_weight_kg: weightKg10 / 10,
    target_weight_kg: targetKg10 / 10,
    energy_need_kcal: energyNeed(profile, weightKg10, start),
    deficit_kcal: option.deficitKcal,
    target_kcal: option.kcal,
    protein_g: grams.protein,
    carbs_g: grams.carbs,
    fat_g: grams.fat,
    target_date: option.targetDate,
  };
}

async function insert(table: string, rows: object | object[]) {
  const { error } = await admin.from(table).insert(rows);
  if (error) throw error;
}

/** Deletes the user of this e-mail address, if there is one, and with it all of their rows. */
export async function removeUser(email: string): Promise<void> {
  // The admin API has no lookup by e-mail; generateLink returns the address's user, creating an
  // unconfirmed one when there is none.
  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw link.error;
  const { error } = await admin.auth.admin.deleteUser(link.data.user.id);
  if (error) throw error;
}

/** Creates the reference user under `email`, replacing an earlier one, and returns its id. */
export async function createReference(email: string = REFERENCE.email): Promise<string> {
  await removeUser(email);
  const created = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  await insert("profiles", { id, ...REFERENCE.profile });
  await insert(
    "consents",
    (["terms", "health_data"] as const).map((kind) => ({
      user_id: id,
      kind,
      granted: true,
      text_version: config.consentTextVersions[kind],
    })),
  );
  await insert("plans", { user_id: id, ...referencePlan() });
  await insert(
    "weigh_ins",
    REFERENCE.weighIns.map((w) => ({ user_id: id, source: "manual", ...w })),
  );
  return id;
}

/** A six-digit code that signs `email` in, as the sign-in e-mail carries it. */
export async function signInCode(email: string): Promise<string> {
  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw link.error;
  return link.data.properties.email_otp;
}

/** A session token for `email`, signed in with the e-mail code as the app does. */
export async function signIn(email: string): Promise<string> {
  const client = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, options);
  const { data, error } = await client.auth.verifyOtp({
    email,
    token: await signInCode(email),
    type: "email",
  });
  if (error || !data.session) throw error ?? new Error("no session");
  return data.session.access_token;
}

if (import.meta.main) {
  await createReference();
  console.log(`e-mail: ${REFERENCE.email}`);
  console.log(`code:   ${await signInCode(REFERENCE.email)}`);
}
