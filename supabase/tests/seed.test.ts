// The food list in the database (T041): `supabase db reset` loads supabase/seed/foods.sql, which
// `python3 data/foods/build_foods.py` writes from the same recipes as data/foods/foods_tr.csv, so
// the shared rows of `foods` must equal that CSV.
//
//   supabase db reset && deno test -A --config supabase/functions/deno.json supabase/tests/

import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { admin } from "./fixtures/reference.ts";

type Row = Record<string, unknown>;

const SUPABASE = new URL("..", import.meta.url).pathname;
const SEED = new URL("../seed/foods.sql", import.meta.url).pathname;
const CSV = new URL("../../data/foods/foods_tr.csv", import.meta.url);
const NUMBERS = [
  "portion_g",
  "kcal",
  "protein_g",
  "carbs_g",
  "fat_g",
  "fiber_g",
  "sugar_g",
  "sodium_mg",
];
const LANGUAGES = ["tr", "en", "de"];

/** The CSV's foods as `foods` rows: space-separated lists become arrays, no season is null. */
function csvFoods(): Row[] {
  const [header, ...lines] = Deno.readTextFileSync(CSV).trimEnd().split("\n");
  const columns = header!.split(";").filter((c) => c !== "recipe");
  return lines.map((line) => {
    const cells = line.split(";");
    return Object.fromEntries(columns.map((column, i) => {
      const cell = cells[i]!;
      if (NUMBERS.includes(column)) return [column, Number(cell)];
      if (column === "in_season") return [column, cell ? cell.split(" ").map(Number) : null];
      if (column === "menu_slots" || column === "contains") {
        return [column, cell ? cell.split(" ") : []];
      }
      return [column, cell];
    }));
  });
}

const CSV_FOODS = csvFoods();
const COLUMNS = Object.keys(CSV_FOODS[0]!);
const bySlug = (a: Row, b: Row) => String(a.slug).localeCompare(String(b.slug));

async function sharedFoods(): Promise<Row[]> {
  // The seeded list: shared rows with a slug (barcode products are shared rows without one).
  const { data, error } = await admin.from("foods").select(`id, ${COLUMNS.join(", ")}`)
    .is("owner_id", null).not("slug", "is", null);
  if (error) throw error;
  return (data as unknown as Row[]).sort(bySlug);
}

const withoutId = ({ id: _, ...row }: Row) => row;

Deno.test("seed: the 305 foods of the CSV as shared rows", async () => {
  const rows = await sharedFoods();
  assertEquals(rows.length, 305);
  for (const row of rows) {
    for (const lang of LANGUAGES) {
      assert(row[`name_${lang}`], `${row.slug}: name_${lang}`);
      assert(row[`portion_label_${lang}`], `${row.slug}: portion_label_${lang}`);
    }
  }
  const find = (foods: Row[], slug: string) => foods.find((f) => f.slug === slug);
  for (const slug of ["mercimek_corbasi", "adana_kebap", "fistikli_baklava"]) {
    assertEquals(withoutId(find(rows, slug)!), find(CSV_FOODS, slug), slug);
  }
  assertEquals(rows.map(withoutId), [...CSV_FOODS].sort(bySlug));
});

Deno.test("seed: a trigram search finds the lentil soup in each language", async () => {
  for (const word of ["mercimek", "lentil", "Linsen"]) {
    const { data, error } = await admin.from("foods").select("slug")
      .or(LANGUAGES.map((lang) => `name_${lang}.ilike.%${word}%`).join(","));
    if (error) throw error;
    assert(data.some((f) => f.slug === "mercimek_corbasi"), word);
  }
});

Deno.test("seed: running it again updates the rows and adds none", async () => {
  const before = await sharedFoods();
  await admin.from("foods").update({ kcal: 1 }).eq("slug", "mercimek_corbasi").is("owner_id", null);
  const run = await new Deno.Command("supabase", {
    args: ["db", "query", "-f", SEED],
    cwd: SUPABASE,
    stdout: "null",
    stderr: "piped",
  }).output();
  assert(run.success, new TextDecoder().decode(run.stderr));
  const after = await sharedFoods();
  assertEquals(after.map((f) => f.id), before.map((f) => f.id), "the same rows");
  assertEquals(after.map(withoutId), [...CSV_FOODS].sort(bySlug), "the values of the CSV");
});
