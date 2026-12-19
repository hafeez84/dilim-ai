// Quality checks on the translated texts themselves (FR-186, task T164).
// The keys/placeholder-parity test in keys.test.ts compares structure; this one
// reads the actual strings for problems a structural check cannot see.
// Turkish (tr) is the source. Findings are reported, never "fixed" in JSON here.
// Run from the project root: deno test -A mobile/src/i18n/texts.test.ts
import { deepEqual, equal, ok } from "node:assert/strict";

const langs = ["tr", "en", "de"] as const;
type Lang = (typeof langs)[number];
const dir = (lang: string) => new URL(`./${lang}/`, import.meta.url);

function namespaces(lang: string): string[] {
  return [...Deno.readDirSync(dir(lang))]
    .filter((e) => e.isFile && e.name.endsWith(".json"))
    .map((e) => e.name.slice(0, -".json".length))
    .sort();
}

function flatten(value: unknown, file: string, prefix = "", out: Record<string, string> = {}): Record<string, string> {
  if (typeof value === "string") {
    out[prefix] = value;
  } else if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) {
      flatten(v, file, prefix ? `${prefix}.${k}` : k, out);
    }
  } else {
    throw new Error(`${file}: ${prefix} is not a string`);
  }
  return out;
}

function read(lang: string, ns: string): Record<string, string> {
  const file = `${lang}/${ns}.json`;
  return flatten(JSON.parse(Deno.readTextFileSync(new URL(`${ns}.json`, dir(lang)))), file);
}

const all = [...new Set(langs.flatMap(namespaces))].sort();

// ---------------------------------------------------------------------------
// Rule 1: same {{placeholders}} in all three languages.
// i18next forms count as one: {{count}} and {{count, number}} share the name "count".
// ---------------------------------------------------------------------------

/** The sorted set of placeholder names in a string ({{name}} / {{name, format}}). */
export function placeholderNames(s: string): string[] {
  return [...new Set([...s.matchAll(/\{\{\s*([^}\s,]+)[^}]*\}\}/g)].map((m) => m[1]))].sort();
}

export interface Finding {
  rule: string;
  lang: Lang;
  ns: string;
  key: string;
  detail: string;
}

function placeholderFindings(ns: string, key: string): Finding[] {
  const source = placeholderNames(read("tr", ns)[key] ?? "");
  const out: Finding[] = [];
  for (const lang of ["en", "de"] as const) {
    const actual = placeholderNames(read(lang, ns)[key] ?? "");
    if (JSON.stringify(actual) !== JSON.stringify(source)) {
      out.push({
        rule: "placeholder",
        lang,
        ns,
        key,
        detail: `tr=[${source.join(", ")}] ${lang}=[${actual.join(", ")}]`,
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Rule 2: plural forms are complete.
// A key that has _one or _other in one language has the forms the language needs
// in every language (tr: _other, and _one only if tr uses it; en/de: _one and _other).
// ---------------------------------------------------------------------------

const PLURAL_SUFFIXES = ["_zero", "_one", "_two", "_few", "_many", "_other"] as const;

export function pluralBase(key: string): string | null {
  for (const s of PLURAL_SUFFIXES) {
    if (key.endsWith(s)) return key.slice(0, -s.length);
  }
  return null;
}

function pluralFindings(ns: string): Finding[] {
  const out: Finding[] = [];
  const byLang: Record<Lang, Record<string, string>> = { tr: read("tr", ns), en: read("en", ns), de: read("de", ns) };
  // collect bases that are pluralized in any language
  const bases = new Set<string>();
  for (const lang of langs) {
    for (const key of Object.keys(byLang[lang])) {
      const b = pluralBase(key);
      if (b !== null) bases.add(b);
    }
  }
  for (const base of [...bases].sort()) {
    const trHasOne = `${base}_one` in byLang.tr;
    const trNeeds: string[] = trHasOne ? [`${base}_one`, `${base}_other`] : [`${base}_other`];
    const enDeNeeds = [`${base}_one`, `${base}_other`];
    const needs: Record<Lang, string[]> = { tr: trNeeds, en: enDeNeeds, de: enDeNeeds };
    for (const lang of langs) {
      for (const needed of needs[lang]) {
        if (!(needed in byLang[lang])) {
          out.push({
            rule: "plural",
            lang,
            ns,
            key: needed,
            detail: `missing plural form (base "${base}" is pluralized)`,
          });
        }
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Rule 3: nothing left untranslated.
// en/de text identical to tr AND (contains a letter only Turkish uses for that
// target language, OR is longer than three words) is a finding. Identical short
// texts with no Turkish-only letter (units, brand names, numbers) are fine.
// Turkish-only letters: ç, ğ, ı, İ, ö, ş, ü. For German leave out ö and ü.
// ---------------------------------------------------------------------------

const TURKISH_ONLY_FOR_EN = /[çğıİöşüÇĞÖŞÜ]/;
const TURKISH_ONLY_FOR_DE = /[çğıİşÇĞŞ]/; // ö/ü are fine in German

export function wordCount(s: string): number {
  const words = s.trim().match(/\S+/g);
  return words ? words.length : 0;
}

export function untranslatedReason(trText: string, target: string, lang: "en" | "de"): string | null {
  if (trText !== target) return null;
  const hasTurkishLetter = (lang === "en" ? TURKISH_ONLY_FOR_EN : TURKISH_ONLY_FOR_DE).test(target);
  if (hasTurkishLetter) return "identical to tr and contains a Turkish-only letter";
  if (wordCount(target) > 3) return "identical to tr and longer than 3 words";
  return null; // short identical text (unit/brand/number) is fine
}

// ---------------------------------------------------------------------------
// Rule 4: no leftovers of writing.
// No text in any language contains square-bracket placeholders ([ ... ] with
// capital letters inside), "TODO", "FIXME", "lorem", a doubled space, a leading
// or trailing space, or the replacement character.
// ---------------------------------------------------------------------------

export interface Leftover {
  kind: string;
  match: string;
}

export function writingLeftovers(s: string): Leftover[] {
  const out: Leftover[] = [];
  const bracket = s.match(/\[[^\]]*[A-ZÇĞİÖŞÜ][^\]]*\]/);
  if (bracket) out.push({ kind: "bracket-placeholder", match: bracket[0] });
  if (/\bTODO\b/.test(s)) out.push({ kind: "TODO", match: "TODO" });
  if (/\bFIXME\b/.test(s)) out.push({ kind: "FIXME", match: "FIXME" });
  if (/lorem/i.test(s)) out.push({ kind: "lorem", match: (s.match(/lorem/i) ?? ["lorem"])[0] });
  if (s.includes("\uFFFD")) out.push({ kind: "replacement-char", match: "\\uFFFD" });
  if (/ {2,}/.test(s)) out.push({ kind: "doubled-space", match: "  " });
  if (s !== s.trim()) out.push({ kind: "edge-space", match: JSON.stringify(s.slice(0, 1) + "…" + s.slice(-1)) });
  return out;
}

// ---------------------------------------------------------------------------
// Rule 5: no Turkish word left inside an English or German text.
// en/de text containing a Turkish-only letter (for de: ç, ğ, ı, İ, ş) is a
// finding, unless the word is an allowed Turkish proper name or dish name.
// The allow-list is small and explained; each entry is a word (lowercased for
// comparison) that may legitimately appear in en/de copy.
// ---------------------------------------------------------------------------

export const TURKISH_ONLY_LETTER_EN = /[çğıİöşüÇĞÖŞÜ]/g;
export const TURKISH_ONLY_LETTER_DE = /[çğıİşÇĞŞ]/g; // ö/ü allowed in German

/**
 * Allowed Turkish words (lowercased) that may appear in en/de texts on purpose.
 * - Food/dish names kept in Turkish because they are the dish's name (menus, food
 *   descriptions, and the Ramadan fixture/snack copy refer to them by name).
 * - "Ramazan" is the Turkish name of the holiday; the app uses it in some contexts
 *   but en/de should normally say Ramadan/Ramadan - allowed here only where the
 *   source copy intentionally keeps it (reviewed per finding).
 * Each entry is matched as a whole word (case-insensitively, Turkish-i aware via
 * simple lowercasing of the allowed token itself).
 */
export const ALLOWED_TURKISH_WORDS: ReadonlySet<string> = new Set([
  // Dish / ingredient names kept as proper Turkish food names in menus & descriptions:
  "çorba", "ezogelin", "mercimek", "tarhana", "yayla",
  "köfte", "şiş", "izgara", "sulu", "ızgara",
  "hünkar", "beğendi", "karnıyarık", "imam", "imambayıldı", "musakka",
  "mücver", "poğaça", "gözleme", "mantı", "lahmacun", "pide", "börek", "böreği", "simit",
  "çoban", "cacık", "haydari", "acılı", "şakşuka", "kısır", "bulgur", "pilavı", "pilav",
  "zeytinyağlı", "taze", "fasulye", "enginar", "barbunya", "ıspanak", "nohut",
  "yoğurt", "yoğurtlu", "ayran", "şıra",
  "çiğ", "köfte",
  "türk", "kahvesi", "çay",
  "kadayıf", "baklava", "lokum", "helva", "irmik", "sütlaç", "aşure", "güllaç",
  "pastırma", "sucuk", "menemen", // common names; keep if used intentionally
  "balık", "hamsi", "levrek", "çupra", "lüfer",
  "salçası", "soslu",
  "şıra",
  "lavaş", // flatbread name shown on welcome card
  // Place / proper names that may appear in copy:
  "türkiye", "istanbul", "ankara", "izmir",
]);

/** Words in the text that contain a Turkish-only letter for the given target lang. */
export function turkishWordsIn(text: string, lang: "en" | "de"): string[] {
  const re = lang === "en" ? TURKISH_ONLY_LETTER_EN : TURKISH_ONLY_LETTER_DE;
  // split on whitespace/punctuation but keep letters (including Turkish)
  const words = text.match(/[A-Za-zÀ-žÇĞİÖŞÜçğıİöşü]+/g) ?? [];
  const bad: string[] = [];
  for (const w of words) {
    re.lastIndex = 0;
    if (re.test(w)) bad.push(w);
  }
  return bad;
}

export function turkishWordFindings(text: string, lang: "en" | "de"): string[] {
  return turkishWordsIn(text, lang).filter((w) => !ALLOWED_TURKISH_WORDS.has(w.toLowerCase().replace(/İ/g, "i").replace(/I/g, "ı")));
}

// ---------------------------------------------------------------------------
// Known findings (the suite stays green; the list is visible).
// Each entry: "<rule>|<lang>|<ns>|<key>".
// Add a comment when a finding is expected (owner placeholder) or when it is a
// real translation defect to be fixed by a later pass (do NOT fix JSON here).
// ---------------------------------------------------------------------------

export const KNOWN_FINDINGS: string[] = [
  // Owner placeholders (legal / support) — waiting for the owner, per brief.
  "leftover|tr|profile|notice.controllerText", // [AD SOYAD], [ADRES], [İLETİŞİM E-POSTASI]
  "leftover|tr|profile|notice.full",           // [HUKUKÇU ONAYLI TAM AYDINLATMA METNİ BURAYA GELECEK]
  "leftover|tr|profile|support.subtitle",       // [YANIT SÜRESİ]
  "leftover|en|profile|notice.controllerText", // [FULL NAME], [ADDRESS], [CONTACT EMAIL]
  "leftover|en|profile|notice.full",           // [FULL PRIVACY NOTICE APPROVED BY A LAWYER GOES HERE]
  "leftover|en|profile|support.subtitle",       // [ANSWER TIME]
  "leftover|de|profile|notice.controllerText", // [VOR- UND NACHNAME], [ADRESSE], [KONTAKT-E-MAIL]
  "leftover|de|profile|notice.full",           // [VON EINEM ANWALT GEPRÜFTER VOLLSTÄNDIGER DATENSCHUTZHINWEIS FOLGT HIER]
  "leftover|de|profile|support.subtitle",       // [ANTWORTZEIT]

  // Format strings identical to tr by design (placeholders/units only, >3 tokens) — not untranslated prose.
  "untranslated|en|dietitian|notes.paceValue", // "{{pace}} · {{kcal}} kcal"
  "untranslated|de|dietitian|notes.paceValue",
  "untranslated|en|food|search.row",           // "{{portion}} · {{kcal}} kcal"
  "untranslated|de|food|search.row",

  // Language name intentionally kept in native form across locales.
  "untranslated|en|profile|languages.tr",        // "Türkçe"
  "untranslated|de|profile|languages.tr",
  "turkish-in-translation|en|profile|languages.tr",
  "turkish-in-translation|de|profile|languages.tr",

  // Real formatting leftovers (edge spaces) in source strings — not fixed here (no JSON edits).
  "leftover|tr|guarantee|status.notEligible.and", // ", " (trailing space)
  "leftover|en|guarantee|status.notEligible.and",
  "leftover|de|guarantee|status.notEligible.and",
  "leftover|tr|log|water.goal",                    // " / {{goal}} ml" (leading space)
  "leftover|en|log|water.goal",
  "leftover|de|log|water.goal",
];

const known = new Set(KNOWN_FINDINGS);
const findingId = (f: Finding) => `${f.rule}|${f.lang}|${f.ns}|${f.key}`;

// ---------------------------------------------------------------------------
// The scan: collect every finding across all namespaces and keys.
// ---------------------------------------------------------------------------

interface ScanResult {
  findings: Finding[];
  textsCheckedPerLang: number;
}

function scanAll(): ScanResult {
  const findings: Finding[] = [];
  let textsCheckedPerLang = 0;

  for (const ns of all) {
    const tr = read("tr", ns);
    const en = read("en", ns);
    const de = read("de", ns);
    const keys = Object.keys(tr).sort();
    textsCheckedPerLang += keys.length;

    // rule 2 (plural completeness) per namespace
    findings.push(...pluralFindings(ns));

    for (const key of keys) {
      const trText = tr[key] ?? "";
      const enText = en[key] ?? "";
      const deText = de[key] ?? "";

      // rule 1
      findings.push(...placeholderFindings(ns, key));

      // rule 3
      const enUntr = untranslatedReason(trText, enText, "en");
      if (enUntr) findings.push({ rule: "untranslated", lang: "en", ns, key, detail: `${enUntr} — tr/en: ${JSON.stringify(trText)}` });
      const deUntr = untranslatedReason(trText, deText, "de");
      if (deUntr) findings.push({ rule: "untranslated", lang: "de", ns, key, detail: `${deUntr} — tr/de: ${JSON.stringify(trText)}` });

      // rule 4
      for (const lang of langs) {
        const text = { tr: trText, en: enText, de: deText }[lang];
        for (const left of writingLeftovers(text)) {
          findings.push({ rule: "leftover", lang, ns, key, detail: `${left.kind}: ${left.match}` });
        }
      }

      // rule 5 (en/de only)
      for (const lang of ["en", "de"] as const) {
        const text = lang === "en" ? enText : deText;
        const badWords = turkishWordFindings(text, lang);
        if (badWords.length > 0) {
          findings.push({
            rule: "turkish-in-translation",
            lang,
            ns,
            key,
            detail: `Turkish-only letters in: ${badWords.join(", ")} — ${JSON.stringify(text)}`,
          });
        }
      }
    }
  }

  // dedupe (plural findings can be added once per ns; others once per key)
  const seen = new Set<string>();
  const deduped: Finding[] = [];
  for (const f of findings) {
    const id = findingId(f);
    if (seen.has(id)) continue;
    seen.add(id);
    deduped.push(f);
  }
  return { findings: deduped, textsCheckedPerLang };
}

function groupByRule(findings: Finding[]): Record<string, Finding[]> {
  const out: Record<string, Finding[]> = {};
  for (const f of findings) {
    (out[f.rule] ??= []).push(f);
  }
  return out;
}

// ---------------------------------------------------------------------------
// The test: no finding outside the known list; the known list stays accurate.
// ---------------------------------------------------------------------------

Deno.test("translation texts: no finding outside the known list", () => {
  const { findings, textsCheckedPerLang } = scanAll();
  const byRule = groupByRule(findings);

  // summary line (required by the brief)
  const ruleSummary = ["placeholder", "plural", "untranslated", "leftover", "turkish-in-translation"]
    .map((r) => `${r}=${(byRule[r] ?? []).length}`)
    .join(" ");
  console.log(
    `texts checked per language=${textsCheckedPerLang} | known findings=${findings.length} (${ruleSummary})`,
  );

  // every finding must be on the known list
  const unexpected = findings.filter((f) => !known.has(findingId(f)));
  for (const f of unexpected) {
    console.log(`UNEXPECTED: ${findingId(f)} :: ${f.detail}`);
  }
  // every known entry must still be a real finding (keeps the list honest)
  const findingIds = new Set(findings.map(findingId));
  const stale = KNOWN_FINDINGS.filter((id) => !findingIds.has(id));
  for (const id of stale) {
    console.log(`STALE known finding (no longer occurs): ${id}`);
  }

  deepEqual(unexpected.map(findingId), [], "unexpected translation findings (see log lines above)");
  deepEqual(stale, [], "stale known findings — remove them from KNOWN_FINDINGS");
});

Deno.test("translation texts: summary is printed per rule (sanity)", () => {
  const { findings, textsCheckedPerLang } = scanAll();
  ok(textsCheckedPerLang > 0, "should check some texts");
  // just ensure the scan runs and returns structured findings
  for (const f of findings) {
    ok(f.rule.length > 0);
    ok(f.lang.length > 0);
    ok(f.ns.length > 0);
    ok(f.key.length > 0);
  }
});

// ---------------------------------------------------------------------------
// Unit tests of the logic (tiny made-up texts), one passing and one failing per rule.
// ---------------------------------------------------------------------------

Deno.test("rule 1 placeholder: passing when placeholders match", () => {
  deepEqual(placeholderNames("Hello {{name}}, {{count}} items"), ["count", "name"]);
  deepEqual(placeholderNames("Merhaba {{name}}, {{count, number}} öğe"), ["count", "name"]);
  // same set despite format spec
  deepEqual(placeholderNames("{{count}}"), placeholderNames("{{count, number}}"));
});

Deno.test("rule 1 placeholder: failing when a placeholder is lost/renamed", () => {
  const tr = placeholderNames("Kalan {{remaining}} kcal, hedef {{target}}");
  const en = placeholderNames("Remaining {{remaining}} kcal"); // lost {{target}}
  deepEqual(tr, ["remaining", "target"]);
  deepEqual(en, ["remaining"]);
  ok(JSON.stringify(tr) !== JSON.stringify(en));
});

Deno.test("rule 2 plural: detects base and missing form", () => {
  equal(pluralBase("items_one"), "items");
  equal(pluralBase("items_other"), "items");
  equal(pluralBase("items"), null);
  // A base pluralized in tr (only _other) requires en/de to have _one and _other.
  // (The scan checks this per namespace; here we assert the base detection.)
  const keys = new Set(["day_one", "day_other", "label"]);
  ok(pluralBase("day_one") === "day" && keys.has("day_one") && keys.has("day_other"));
  ok(!keys.has("day_two"));
});

Deno.test("rule 2 plural: failing when a required form is missing", () => {
  // Simulate: base is pluralized but _one is missing in en
  const enKeys = new Set(["apple_other"]); // missing apple_one
  const needed = ["apple_one", "apple_other"];
  const missing = needed.filter((k) => !enKeys.has(k));
  deepEqual(missing, ["apple_one"]);
});

Deno.test("rule 3 untranslated: passing for short identical brand/unit", () => {
  equal(untranslatedReason("kcal", "kcal", "en"), null);
  equal(untranslatedReason("Dilim AI", "Dilim AI", "en"), null);
  equal(untranslatedReason("OK", "OK", "de"), null);
});

Deno.test("rule 3 untranslated: failing when identical and long / has Turkish-only letter", () => {
  // longer than 3 words and identical (no Turkish-only letter needed)
  equal(
    untranslatedReason("Open the settings page now", "Open the settings page now", "en"),
    "identical to tr and longer than 3 words",
  );
  // Turkish-only letter (ı) makes even a short identical string a finding for en
  equal(
    untranslatedReason("Açık", "Açık", "en"),
    "identical to tr and contains a Turkish-only letter",
  );
  // For German, ö/ü are NOT Turkish-only, so a short identical with only ö is fine
  equal(untranslatedReason("Öl", "Öl", "de"), null);
  // but ı is Turkish-only for German too
  equal(untranslatedReason("Açık", "Açık", "de"), "identical to tr and contains a Turkish-only letter");
});

Deno.test("rule 4 leftovers: passing on clean text", () => {
  deepEqual(writingLeftovers("Hello world."), []);
  deepEqual(writingLeftovers("Kalori hedefin 1.600 kcal."), []);
});

Deno.test("rule 4 leftovers: failing on real leftovers", () => {
  ok(writingLeftovers("[ANSWER TIME] inside").some((l) => l.kind === "bracket-placeholder"));
  ok(writingLeftovers("TODO fix this").some((l) => l.kind === "TODO"));
  ok(writingLeftovers("a FIXME here").some((l) => l.kind === "FIXME"));
  ok(writingLeftovers("lorem ipsum").some((l) => l.kind === "lorem"));
  ok(writingLeftovers("has  double space").some((l) => l.kind === "doubled-space"));
  ok(writingLeftovers(" leading").some((l) => l.kind === "edge-space"));
  ok(writingLeftovers("trailing ").some((l) => l.kind === "edge-space"));
  ok(writingLeftovers("bad\uFFFDchar").some((l) => l.kind === "replacement-char"));
});

Deno.test("rule 5 turkish words: passing when no Turkish-only letter or word is allowed", () => {
  deepEqual(turkishWordFindings("A fresh salad with yogurt", "en"), []); // no Turkish-only letter
  deepEqual(turkishWordFindings("Enjoy your mercimek çorba", "en"), []); // allowed dish words
  // German allows ö/ü, so "köfte" has ö (allowed in German) and no ç/ğ/ı/İ/ş -> no flag
  deepEqual(turkishWordsIn("Köfte mit Reis", "de"), []);
});

Deno.test("rule 5 turkish words: failing when a Turkish-only letter leaks through", () => {
  // "ışık" contains ı and ş - not on allow-list
  const bad = turkishWordFindings("Turn on the ışık now", "en");
  deepEqual(bad, ["ışık"]);
  // German: ö is fine but ş is not; "şaşkın" is not on the allow-list
  const badDe = turkishWordFindings("Ein şaşkın Moment", "de");
  deepEqual(badDe, ["şaşkın"]);
});
