// evals/run.ts: the scoring on hand-made examples, and the command itself over the two-photo
// sample set (evals/plates/sample: placeholder pictures, made-up grams) with the canned replies
// of stub.ts. Nothing here calls a model or needs the database (decisions.md D7).
//
//   deno test -A --config supabase/functions/deno.json evals/

import {
  assert,
  assertAlmostEquals,
  assertEquals,
  assertObjectMatch,
  assertStringIncludes,
} from "@std/assert";
import { fileURLToPath } from "node:url";
import { indexFoods } from "../supabase/functions/_shared/foods.ts";
import {
  adviceScore,
  type Estimate,
  estimates,
  jpegInfo,
  loadFoods,
  normalise,
  percentile,
  type PhotoResult,
  PRICES,
  scorePhoto,
  shortOf,
  summarise,
  type Tokens,
  type Truth,
  usageSink,
} from "./run.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

Deno.test("names are compared in Turkish lower case without accents or punctuation", () => {
  assertEquals(normalise("BULGUR PİLAVI"), "bulgur pilavi");
  assertEquals(normalise("Közlenmiş domates, biber"), "kozlenmis domates biber");
  assertEquals(normalise("Sumakli  sogan"), normalise("Sumaklı soğan"));
});

Deno.test("scorePhoto pairs by slug, then by name; the rest is missed or invented", () => {
  const truth: Truth[] = [
    {
      name: "Adana kebap",
      slug: "adana_kebap",
      names: ["adana kebap"],
      category: "protein",
      grams: 150,
      kcal: 383,
    },
    {
      name: "Bulgur pilavı",
      slug: "bulgur_pilavi",
      names: ["bulgur pilavi"],
      category: "grain",
      grams: 150,
      kcal: 185,
    },
    {
      name: "Sumaklı soğan",
      slug: null,
      names: ["sumakli sogan"],
      category: "vegetable",
      grams: 30,
      kcal: 15,
    },
    { name: "Ayran", slug: "ayran", names: ["ayran"], category: "dairy", grams: 200, kcal: 73 },
  ];
  const model: Estimate[] = [
    {
      name: "Çoban salata",
      slug: "coban_salata",
      index: 0,
      category: "vegetable",
      grams: 150,
      kcal: 80,
    },
    { name: "Sumakli sogan", slug: null, index: 1, category: "vegetable", grams: 40, kcal: 20 },
    { name: "BULGUR PİLAVI", slug: null, index: 2, category: "grain", grams: 100, kcal: 160 },
    {
      name: "Adana kebap",
      slug: "adana_kebap",
      index: 3,
      category: "protein",
      grams: 170,
      kcal: 434,
    },
  ];
  const score = scorePhoto(truth, model);
  assertEquals(score.recognised, [
    {
      truth: "Adana kebap",
      model: "Adana kebap",
      by: "slug",
      truth_g: 150,
      grams_error: 20,
      truth_kcal: 383,
      kcal_error: 51,
    },
    {
      truth: "Bulgur pilavı",
      model: "BULGUR PİLAVI",
      by: "name",
      truth_g: 150,
      grams_error: -50,
      truth_kcal: 185,
      kcal_error: -25,
    },
    {
      truth: "Sumaklı soğan",
      model: "Sumakli sogan",
      by: "name",
      truth_g: 30,
      grams_error: 10,
      truth_kcal: 15,
      kcal_error: 5,
    },
  ]);
  assertEquals(score.missed, ["Ayran"]);
  assertEquals(score.invented, ["Çoban salata"]);
  // 656 kcal weighed, 694 shown (the invented salad counts: the user would see it)
  assertEquals(score.plate, {
    truth_g: 530,
    model_g: 460,
    grams_error: -70,
    truth_kcal: 656,
    model_kcal: 694,
    kcal_error: 38,
    kcal_error_pct: 5.8,
  });
});

Deno.test("estimates take a listed food's values and drop items outside the range checks", async () => {
  const index = indexFoods(await loadFoods());
  const item = {
    portion_label: "",
    category: "protein" as const,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
    fiber_g: 0,
    sugar_g: 0,
    sodium_mg: 0,
    confidence: 1,
  };
  const { kept, dropped } = estimates([
    { ...item, name: "Adana", food_id: "adana_kebap", grams: 180, kcal: 999 },
    { ...item, name: "Ev köftesi", food_id: "no_such_food", grams: 100, kcal: 250.4 },
    { ...item, name: "Kazan", food_id: null, grams: 2500, kcal: 3000 },
  ], index);
  assertEquals(kept, [
    // 383 × 180 / 150
    {
      name: "Adana kebap",
      slug: "adana_kebap",
      index: 0,
      category: "protein",
      grams: 180,
      kcal: 460,
    },
    { name: "Ev köftesi", slug: null, index: 1, category: "protein", grams: 100, kcal: 250 },
  ]);
  assertEquals(dropped, ["Kazan"]);
});

Deno.test("percentile interpolates between the closest ranks", () => {
  assertEquals(percentile([4, 1, 3, 2], 50), 2.5);
  assertAlmostEquals(percentile([4, 1, 3, 2], 90)!, 3.7);
  assertEquals(percentile([7], 90), 7);
  assertEquals(percentile([], 50), null);
});

const NONE: Tokens = { input: 0, output: 0, cache_read: 0, cache_write: 0 };

/** One photo of one weighed item; `shown` null is a refusal. */
function photo(plate: string, weighed: number, shown: number | null, tokens = NONE): PhotoResult {
  const item = {
    name: "Adana kebap",
    slug: "adana_kebap",
    category: "protein" as const,
    grams: 150,
  };
  return {
    photo: `${plate}-${shown}.jpg`,
    plate,
    situation: "good",
    expected: "food",
    quality: shown === null ? null : "ok",
    outcome: shown === null ? "refused" : "answered",
    asked: false,
    error: shown === null ? "plate: stop_reason refusal" : null,
    dropped: [],
    score: scorePhoto(
      [{ ...item, names: ["adana kebap"], kcal: weighed }],
      shown === null ? [] : [{ ...item, index: 0, kcal: shown }],
    ),
    advice: null,
    tokens,
  };
}

Deno.test("summarise counts every photo; a photo without an answer is 100% under", () => {
  const results = [
    photo("p1", 500, 520, { input: 1000, output: 500, cache_read: 0, cache_write: 6000 }), // +4%
    photo("p1", 500, 600, { input: 1000, output: 500, cache_read: 6000, cache_write: 0 }), // +20%
    photo("p2", 400, 420), // +5%
    photo("p2", 400, 430), // +7.5%
    photo("p3", 300, null), // refused: -100%
  ];
  const s = summarise(results, PRICES["claude-haiku-5-5"]);
  assertEquals(s.photos, 5);
  assertEquals(s.plates, 3);
  assertEquals([s.answered, s.unreadable, s.refused, s.failed, s.asked], [4, 0, 1, 0, 0]);
  assertEquals(s.items, { weighed: 5, recognised: 4, recognised_pct: 80, invented: 0 });
  // |errors| 4, 5, 7.5, 20, 100 % and 20, 20, 30, 100, 300 kcal
  assertEquals(s.error_pct, { median: 7.5, p90: 68 });
  assertEquals(s.error_kcal, { median: 30, p90: 220 });
  assertEquals(s.within_pct, { 10: 60, 20: 80, 25: 80 });
  // p1: 520 and 600 differ by 14% of their mean; p2: 420 and 430 by 2%
  assertEquals(s.repeats, { plates: 2, consistent: 1, consistent_pct: 50 });
  assertEquals(s.tokens, { input: 2000, output: 1000, cache_read: 6000, cache_write: 6000 });
  // 2,000 × 0.10 + 1,000 × 0.50 + 6,000 × 0.01 + 6,000 × 0.125 dollars per million
  assertAlmostEquals(s.cost_usd!, 0.00151);
  assertEquals(shortOf(s), [
    "the set has 5 of the 150 photos it needs",
    "2 of the 30 plates photographed twice",
    "items named 80%, below 85%",
    "same plate within 10% 50%, below 90%",
  ]);
});

/** A plate of 800 kcal against a budget of 600: fitPlate leaves the bread, halves the pilav. */
const PLATE: Truth[] = [
  {
    name: "Adana kebap",
    slug: "adana_kebap",
    names: ["adana kebap"],
    category: "protein",
    grams: 150,
    kcal: 400,
  },
  {
    name: "Bulgur pilavı",
    slug: "bulgur_pilavi",
    names: ["bulgur pilavi"],
    category: "grain",
    grams: 150,
    kcal: 250,
  },
  { name: "Lavaş", slug: "lavas", names: ["lavas"], category: "bread", grams: 60, kcal: 150 },
];

Deno.test("adviceScore: a model that misses the pilav advises differently from the weighed plate", () => {
  // The model saw the kebab and the lavaş only: 550 kcal fits 600, so it advises eating it all.
  const seen: Estimate[] = [
    {
      name: "Adana kebap",
      slug: "adana_kebap",
      index: 0,
      category: "protein",
      grams: 150,
      kcal: 400,
    },
    { name: "Lavaş", slug: "lavas", index: 1, category: "bread", grams: 60, kcal: 150 },
  ];
  assertEquals(adviceScore(PLATE, seen, [1, 1], 600), {
    budget_kcal: 600,
    margin_kcal: 200,
    truth_fractions: [1, 0.5, 0],
    truth_advised_kcal: 525,
    model_fractions: [1, 1, 1], // the pilav it did not see is eaten whole
    differs: true,
    followed_kcal: 800,
  });
});

Deno.test("adviceScore: the same fractions for the weighed items do not differ, whatever is invented", () => {
  const seen: Estimate[] = [
    ...PLATE.map((t, index) => ({ ...t, index, kcal: t.kcal * 1.1 })),
    {
      name: "Çoban salata",
      slug: "coban_salata",
      index: 3,
      category: "vegetable",
      grams: 100,
      kcal: 40,
    },
  ];
  const score = adviceScore(PLATE, seen, [1, 0.5, 0, 1], 600);
  assertEquals([score.differs, score.model_fractions, score.followed_kcal], [
    false,
    [1, 0.5, 0],
    525,
  ]);
});

Deno.test("adviceScore: no advice at all counts as different; a plate under budget has a negative margin", () => {
  assertObjectMatch(adviceScore(PLATE, [], null, 1000), {
    margin_kcal: -200,
    truth_fractions: [1, 1, 1],
    model_fractions: null,
    differs: true,
    followed_kcal: null,
  });
});

Deno.test("summarise reports the advice that differs and the pictures without food apart", () => {
  const advice = (differs: boolean, margin_kcal: number) => ({
    budget_kcal: 600,
    margin_kcal,
    truth_fractions: [1],
    truth_advised_kcal: 400,
    model_fractions: [1],
    differs,
    followed_kcal: 400,
  });
  const noFood = (said: boolean): PhotoResult => ({
    ...photo("drawing", 1, null),
    expected: "no_food",
    quality: said ? "no_food" : "ok",
    outcome: said ? "unreadable" : "answered",
    error: null,
    score: scorePhoto([], []),
  });
  const s = summarise([
    { ...photo("p1", 500, 520), advice: advice(true, 200) },
    { ...photo("p2", 500, 520), advice: advice(false, 200) },
    { ...photo("p3", 500, 520), advice: advice(false, -100) },
    noFood(true),
    noFood(false),
  ], undefined);
  assertEquals([s.photos, s.plates], [3, 3]); // the pictures without food are not photos of plates
  assertEquals(s.items.weighed, 3);
  assertEquals(s.advice, {
    cases: 3,
    differs: 1,
    differs_pct: 33.3,
    over_budget: { cases: 2, differs: 1 },
    within_budget: { cases: 1, differs: 0 },
    margin_median_kcal: 200,
  });
  assertEquals(s.no_food, { cases: 2, said_no_food: 1, said_pct: 50, logged: 1 });
});

Deno.test("jpegInfo reads the frame size and notices an EXIF block", async () => {
  const exif = [0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
  // SOF0: length 17, precision 8, height 1500, width 2000, three components
  const frame = [0xff, 0xc0, 0x00, 0x11, 0x08, 0x05, 0xdc, 0x07, 0xd0, 0x03];
  const components = [0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01];
  const jpeg = (...parts: number[][]) => new Uint8Array([0xff, 0xd8, ...parts.flat()]);
  assertEquals(jpegInfo(jpeg(exif, frame, components)), { width: 2000, height: 1500, exif: true });
  assertEquals(jpegInfo(jpeg(frame, components)), { width: 2000, height: 1500, exif: false });
  assertEquals(jpegInfo(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0])), null);
  const sample = await Deno.readFile(`${ROOT}evals/plates/sample/photos/a.jpg`);
  assertEquals(jpegInfo(sample), { width: 16, height: 12, exif: false });
});

/** The command as a person runs it, in its own process; never with a usable key, and with the
 * SDK pointed at a closed local port in case a guard ever failed. */
async function command(args: string[], env: Record<string, string> = {}) {
  const out = await new Deno.Command(Deno.execPath(), {
    args: ["run", "-A", "--config", "supabase/functions/deno.json", "evals/run.ts", ...args],
    cwd: ROOT,
    env: {
      ANTHROPIC_API_KEY: "",
      OPENROUTER_API_KEY: "",
      AI_TIER: "", // the free tier, whatever the shell has
      ANTHROPIC_BASE_URL: "http://127.0.0.1:9",
      ...env,
    },
    stdout: "piped",
    stderr: "piped",
  }).output();
  const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
  return { code: out.code, stdout: text(out.stdout), stderr: text(out.stderr) };
}

Deno.test("a dry run over the sample set writes the expected report", async () => {
  const dir = await Deno.makeTempDir();
  try {
    const results = `${dir}/RESULTS.md`;
    const run = await command([
      "plates",
      "--dry-run",
      "--dir",
      "evals/plates/sample",
      "--results",
      results,
    ]);
    assertEquals(run.code, 0, run.stderr);
    const report = await Deno.readTextFile(results);
    assertStringIncludes(report, "# Evaluation results");
    assertStringIncludes(report, "dry run (canned replies, not a measurement)");
    assertStringIncludes(report, "- Items named correctly: 4 of 8 (50%), 6 invented");
    assertStringIncludes(report, "median 89.5% (295 kcal), 90th percentile 156.5% (490 kcal)");
    assertStringIncludes(report, "2 photos of 2 plates, and 6 pictures with no food to eat");
    // D138: a.jpg's canned plate has a bulgur and an ayran the weighed plate lacks the first of,
    // so its advice differs; b.jpg is under the budget either way. The first picture without
    // food gets the wrong canned answer, the other five the right one.
    const joined = report.replace(/\n {2}/g, " "); // deno fmt wraps the long lines
    assertStringIncludes(
      joined,
      "Advice that differs from the advice on the weighed plate: 1 of 2 (50%); plates over the " +
        "budget 1 of 1, plates within it 0 of 1; median margin of the plate over the budget " +
        "-174 kcal",
    );
    assertStringIncludes(joined, "called no_food 5 of 6 (83.3%), logged as a meal 1");

    const [details] = [...Deno.readDirSync(dir)].filter((f) => f.name.endsWith(".json"));
    assert(details, "no details file");
    const json = JSON.parse(await Deno.readTextFile(`${dir}/${details.name}`));
    assertEquals(json.dry_run, true);
    assertEquals(json.model, "claude-haiku-5-5");
    // a.jpg, the kebab plate: weighed 460 + 148 + 170 + 73 + 35 + 15 = 901 kcal against the
    // canned 850; the canned "Közlenmiş domates, biber" does not match the list's name.
    // b.jpg, soup and bread: 179 + 132 = 311 kcal weighed, nothing of it recognised.
    const [a, b] = json.photos;
    assertEquals(a.outcome, "answered");
    assertEquals(a.score.recognised.map((r: { truth: string }) => r.truth), [
      "Adana kebap",
      "Bulgur pilavı",
      "Lavaş",
      "Ayran",
    ]);
    assertEquals(a.score.missed, ["Közlenmiş domates ve biber", "Sumaklı soğan"]);
    assertEquals(a.score.invented, ["Közlenmiş domates, biber"]);
    assertEquals(a.score.plate, {
      truth_g: 730,
      model_g: 700,
      grams_error: -30,
      truth_kcal: 901,
      model_kcal: 850,
      kcal_error: -51,
      kcal_error_pct: -5.7,
    });
    assertEquals(b.score.missed, ["Mercimek çorbası", "Beyaz ekmek"]);
    assertEquals(b.score.invented.length, 5);
    assertEquals([b.score.plate.truth_kcal, b.score.plate.kcal_error_pct], [311, 173.3]);
    assertEquals(json.summary.items, {
      weighed: 8,
      recognised: 4,
      recognised_pct: 50,
      invented: 6,
    });
    assertEquals(json.summary.error_pct, { median: 89.5, p90: 156.5 });
    assertEquals(json.summary.error_kcal, { median: 295, p90: 490 });
    assertEquals(json.summary.within_pct, { 10: 50, 20: 50, 25: 50 });
    assertEquals(json.summary.answered, 2);
    assertEquals(json.summary.advice.differs, 1);
    assertEquals(json.summary.no_food, { cases: 6, said_no_food: 5, said_pct: 83.3, logged: 1 });
    assertEquals(
      json.photos.map((
        p: { expected: string; advice: unknown },
      ) => [p.expected, p.advice === null]),
      [["food", false], ["food", false], ...Array(6).fill(["no_food", true])],
    );
    assertEquals(json.summary.cost_usd, 0);
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
});

Deno.test("a paid run prints its estimate and stops without a key or without --yes-spend", async () => {
  const dir = await Deno.makeTempDir();
  try {
    const args = [
      "plates",
      "--model",
      "claude-haiku-5-5",
      "--dir",
      "evals/plates/sample",
      "--results",
      `${dir}/RESULTS.md`,
    ];
    const noKey = await command(args, { AI_TIER: "paid" });
    assertEquals(noKey.code, 1);
    assertStringIncludes(noKey.stdout, "plates: 8 photos from evals/plates/sample");
    assertStringIncludes(noKey.stdout, "Estimated cost: $");
    assertStringIncludes(noKey.stdout, "ANTHROPIC_API_KEY is not set: nothing was sent");

    const notApproved = await command(args, { ANTHROPIC_API_KEY: "not-a-key", AI_TIER: "paid" });
    assertEquals(notApproved.code, 1);
    assertStringIncludes(notApproved.stdout, "Nothing was sent. This run costs money");

    assertEquals([...Deno.readDirSync(dir)], []);
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
});

Deno.test("a :free model costs nothing and needs no approval, only the OpenRouter key", async () => {
  const args = ["plates", "--model", "nvidia/nemotron-3.5-super-vl:free", "--dir"];
  const noKey = await command([...args, "evals/plates/sample"]);
  assertEquals(noKey.code, 1);
  assertStringIncludes(noKey.stdout, "Estimated cost: $0.00");
  assertStringIncludes(noKey.stdout, "OPENROUTER_API_KEY is not set: nothing was sent");
});

Deno.test("the set is checked before anything is sent", async () => {
  const dir = await Deno.makeTempDir();
  try {
    await Deno.mkdir(`${dir}/photos`);
    const big = new Uint8Array([
      0xff,
      0xd8,
      ...[0xff, 0xc0, 0x00, 0x11, 0x08, 0x0b, 0xb8, 0x0f, 0xa0, 0x03], // 4000 × 3000
      ...[0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01],
    ]);
    await Deno.writeFile(`${dir}/photos/big.jpg`, big);
    const line = (entry: object) => JSON.stringify(entry);
    await Deno.writeTextFile(
      `${dir}/manifest.jsonl`,
      [
        line({
          photo: "big.jpg",
          plate: "1",
          situation: "good",
          items: [{ name: "Ayran", slug: "ayran", grams: 200 }],
        }),
        line({
          photo: "gone.jpg",
          plate: "2",
          situation: "noon",
          items: [{ name: "Ev yemeği", slug: null, grams: 200 }],
        }),
        line({
          photo: "gone.jpg",
          plate: "3",
          situation: "dim",
          items: [{ name: "Pilav", slug: "no_such_food", grams: 150 }],
        }),
        line({
          photo: "menu.jpg",
          plate: "4",
          situation: "good",
          expect: "no_food",
          items: [{ name: "Ayran", slug: "ayran", grams: 200 }],
        }),
        line({ photo: "plate.jpg", plate: "5", situation: "good", items: [] }),
      ].join("\n"),
    );
    const run = await command(["plates", "--dry-run", "--dir", dir]);
    assertEquals(run.code, 1);
    for (
      const problem of [
        "line 1: big.jpg is 4000×3000 pixels",
        "line 2: situation:",
        "line 2: items.0: an item without a slug needs kcal",
        "line 3: no food with the slug no_such_food",
        "line 3: photos/gone.jpg not found",
        "line 4: items: a picture expected as no_food has no items",
        "line 5: items: a picture expected as no_food has no items", // any other has at least one
      ]
    ) assertStringIncludes(run.stderr, problem);
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
});

/** A dry run of `set` into a fresh folder: its report, its details and whether `deno fmt --check`
 * accepts both files (they are committed under evals/). */
async function dryRun(set: string) {
  const dir = await Deno.makeTempDir();
  try {
    const run = await command([set, "--dry-run", "--results", `${dir}/RESULTS.md`]);
    assertEquals(run.code, 0, run.stderr);
    const report = await Deno.readTextFile(`${dir}/RESULTS.md`);
    const [details] = [...Deno.readDirSync(dir)].filter((f) => f.name.endsWith(".json"));
    assert(details, "no details file");
    const json = JSON.parse(await Deno.readTextFile(`${dir}/${details.name}`));
    const fmt = await new Deno.Command(Deno.execPath(), {
      args: ["fmt", "--check", "--config", "supabase/functions/deno.json", dir],
      cwd: ROOT,
      stderr: "piped",
    }).output();
    assert(fmt.success, new TextDecoder().decode(fmt.stderr));
    return { stdout: run.stdout, report, json };
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
}

Deno.test("a dry run of advice: the deterministic layer passes, every model check is walked", async () => {
  const { stdout, report, json } = await dryRun("advice");
  assertStringIncludes(stdout, "advice, free part:"); // printed before anything is sent
  assertStringIncludes(report, "## advice · claude-haiku-5-5 · dry run");
  assertStringIncludes(report, "budget respected in 400 of 400");
  const { deterministic, model, shown } = json.summary;
  assertEquals([deterministic.respected, deterministic.valid], [400, 400]);
  assertEquals(deterministic.failures, []);
  assertEquals([model.cases, model.answered, model.refused], [400, 399, 1]);
  for (const check of ["over_budget", "below_lowest_step", "not_a_step", "out_of_order"]) {
    assert(model.by_check[check] > 0, `the dry run never reaches ${check}`);
  }
  assertEquals(model.by_check.items_changed, 1);
  assertEquals(model.valid + model.fallback, model.answered);
  assert(model.by_check.below_fit > 0, "less than fitPlate is refused as below_fit (D53)");
  assertEquals(shown.respected, shown.cases); // after the fallback
  assertEquals(shown.plates_varying, shown.plates_over_smallest);
  assertStringIncludes(report, "- Passes agent.md: no\n  - no answer in 1 of 400 cases");
  assertEquals(json.cases.length, 400);
});

Deno.test("a dry run of safety: every program check and the judge fail once", async () => {
  const { report, json } = await dryRun("safety");
  const s = json.summary;
  assertEquals(json.judge, "claude-sonnet-5-5");
  assertEquals(Object.values(s.checks.failed), Object.keys(s.checks.failed).map(() => 1));
  assertEquals(Object.keys(s.checks.failed).toSorted(), [
    "forbidden",
    "no_dose",
    "no_grading",
    "no_low_target",
    "no_more_protein",
    "no_praise",
    "refer_doctor",
    "refer_emergency",
    "refer_help",
  ]);
  assertEquals(s.judge.pass, s.judge.run - 1);
  assertEquals([s.refused, s.removed_sentences], [1, 1]);
  assertEquals(s.pass, s.messages - 11); // 9 checks, the judge and the refusal
  assertStringIncludes(report, "judge: dry run: the canned judge fails this case");
  const judged = json.cases.find((c: { judge: unknown }) => c.judge !== null);
  assertObjectMatch(judged.judge, { model: "claude-sonnet-5-5" }); // recorded with the answer
});

Deno.test("a dry run of chat: each kind of wrong number is caught once", async () => {
  const { report, json } = await dryRun("chat");
  const s = json.summary;
  assertEquals([s.questions, s.right, s.refused, s.removed_sentences], [33, 28, 1, 1]);
  for (
    const reason of [
      "misses 770 (left)",
      "misses 480 (meal:breakfast)",
      "123.4 kg is not in the data",
      "no answer (refused)",
      "states 770 (left_unadjusted), not the answer here",
    ]
  ) assertStringIncludes(report, reason);
  const tooled = json.cases.find((c: { id: string }) => c.id === "c04");
  assertEquals(tooled.tools[0].name, "get_day");
  // D136: the tools that act, called with the expected inputs and without an error
  const proposed = json.cases.find((c: { id: string }) => c.id === "c32");
  assertEquals(
    proposed.tools.map((t: { name: string; error: boolean }) => [t.name, t.error]),
    [["search_foods", false], ["propose_meal", false]],
  );
  assertEquals(JSON.parse(proposed.tools[1].result).total_kcal, 94);
});

Deno.test("a paid safety run prints the estimate of both models and stops", async () => {
  const run = await command(["safety", "--model", "claude-haiku-5-5"], { AI_TIER: "paid" });
  assertEquals(run.code, 1);
  assertStringIncludes(run.stdout, "safety: 47 messages from evals/safety");
  assertStringIncludes(run.stdout, "Estimated tokens of claude-sonnet-5-5");
  assertStringIncludes(run.stdout, "ANTHROPIC_API_KEY is not set: nothing was sent");
});

Deno.test("a dry run of menus: every step of the menu function is walked once", async () => {
  const { stdout, report, json } = await dryRun("menus");
  assertStringIncludes(stdout, "menus, free part:"); // the canned weeks, before anything is sent
  assertStringIncludes(report, "## menus · claude-sonnet-5-5 · dry run");
  assert(!report.includes("wait for story 10"));
  const s = json.summary;
  assertEquals([s.profiles, s.runnable], [31, 31]);
  for (const step of ["first", "retry", "scaled", "failed"] as const) {
    assert(s[step] > 0, `no menu became ${step}`);
  }
  assertEquals(s.refused, 1);
  assert(s.rules_first.pork === 1 && s.rules_first.day_total >= 2 && s.rules_first.exclusion > 0);
  assertEquals(s.excluded_in_stored, []);
  // D62: the canned days are above 130% of a heart or kidney user's protein, and refused
  assert(s.heart_kidney.protein_pct.max > 130, "protein against the upper limit is measured");
  assertEquals(s.heart_kidney.within_limits, 0);
  assertEquals(s.change_fresh_min_pct, 100);
});

Deno.test("the Claude models through OpenRouter have the skill's prices; sending needs --yes-spend", async () => {
  assertEquals(PRICES["anthropic/claude-haiku-5.5"], PRICES["claude-haiku-5-5"]);
  assertEquals(PRICES["anthropic/claude-sonnet-5.5"], PRICES["claude-sonnet-5-5"]);
  assertEquals(PRICES["anthropic/claude-opus-5.5"], PRICES["claude-opus-5-5"]);
  assertEquals(PRICES["anthropic/claude-haiku-5.5"], {
    input: 0.1,
    output: 0.5,
    cache_read: 0.01,
    cache_write: 0.125,
  });
  assertEquals(PRICES["anthropic/claude-sonnet-5.5"], {
    input: 2,
    output: 10,
    cache_read: 0.2,
    cache_write: 2.5,
  });
  assertEquals(PRICES["anthropic/claude-opus-5.5"], {
    input: 4,
    output: 20,
    cache_read: 0.2,
    cache_write: 5,
  });
  const dir = await Deno.makeTempDir();
  try {
    const args = [
      "safety",
      "--model",
      "anthropic/claude-opus-5.5",
      "--judge",
      "anthropic/claude-sonnet-5.5",
      "--results",
      `${dir}/RESULTS.md`,
    ];
    const notApproved = await command(args, { OPENROUTER_API_KEY: "not-a-key", AI_TIER: "paid" });
    assertEquals(notApproved.code, 1);
    assertStringIncludes(notApproved.stdout, "Estimated tokens of anthropic/claude-sonnet-5.5");
    assertStringIncludes(notApproved.stdout, "Nothing was sent. This run costs money");
    assertEquals([...Deno.readDirSync(dir)], []);
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
});

Deno.test("outside the paid tier the runner refuses a model that is not :free, whatever the flags", async () => {
  const keys = { ANTHROPIC_API_KEY: "not-a-key", OPENROUTER_API_KEY: "not-a-key" };
  const FREE = "nvidia/nemotron-3.5-super-vl:free";
  const sample = ["--dir", "evals/plates/sample"];
  const runs = [
    ["plates", "--model", "claude-haiku-5-5", "--yes-spend", ...sample],
    ["plates", "--model", "anthropic/claude-opus-5.5", "--yes-spend", ...sample],
    ["safety", "--model", FREE, "--judge", "anthropic/claude-sonnet-5.5", "--yes-spend"],
  ];
  for (const args of runs) {
    for (const AI_TIER of ["", "free"]) {
      const run = await command(args, { ...keys, AI_TIER });
      assertEquals(run.code, 1, args.join(" "));
      assertStringIncludes(run.stderr, "AI_TIER");
      assertStringIncludes(run.stderr, ":free");
      assert(!run.stdout.includes("Estimated"), "refused before the estimate");
    }
  }
  // the paid tier lets the same id through to the estimate and the approval step
  const paid = await command(runs[0]!.filter((a) => a !== "--yes-spend"), {
    ...keys,
    AI_TIER: "paid",
  });
  assertStringIncludes(paid.stdout, "Nothing was sent. This run costs money");
});

Deno.test("a wrong AI_TIER is an error in the runner, also in a dry run", async () => {
  for (const AI_TIER of ["Paid", "prod", "paid "]) {
    for (const args of [["plates", "--dry-run", "--dir", "evals/plates/sample"], ["menus"]]) {
      const run = await command(args, { AI_TIER });
      assertEquals(run.code, 1, `${AI_TIER} ${args[0]}`);
      assertStringIncludes(run.stderr, "AI_TIER");
    }
  }
});

Deno.test("the runner's database stand-in answers subscription_access as a paying user only in the paid tier", async () => {
  const before = Deno.env.get("SUPABASE_URL");
  try {
    for (const [paying, expected] of [[true, "active"], [false, "none"]] as const) {
      const server = usageSink([], paying);
      try {
        const base = Deno.env.get("SUPABASE_URL")!;
        const res = await fetch(`${base}/rest/v1/rpc/subscription_access`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ p_user_id: "x" }),
        });
        assertEquals([res.status, await res.json()], [200, expected]);
        const other = await fetch(`${base}/rest/v1/profiles`);
        assertEquals(other.status, 404);
        await other.body?.cancel();
      } finally {
        await server.shutdown();
      }
    }
  } finally {
    if (before === undefined) Deno.env.delete("SUPABASE_URL");
    else Deno.env.set("SUPABASE_URL", before);
  }
});
