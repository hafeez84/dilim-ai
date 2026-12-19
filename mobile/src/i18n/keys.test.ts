// Every translation file exists in every language with the same keys and placeholders (FR-186).
// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal, fail, ok } from "node:assert/strict";

const langs = ["tr", "en", "de"] as const; // tr is the source
const dir = (lang: string) => new URL(`./${lang}/`, import.meta.url);

function namespaces(lang: string): string[] {
  return [...Deno.readDirSync(dir(lang))]
    .filter((e) => e.isFile && e.name.endsWith(".json"))
    .map((e) => e.name.slice(0, -".json".length))
    .sort();
}

/** { a: { b: 'x' } } → { 'a.b': 'x' }; a leaf that is not a string fails. */
function flatten(value: unknown, file: string, prefix = "", out: Record<string, string> = {}) {
  if (typeof value === "string") {
    out[prefix] = value;
  } else if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) {
      flatten(v, file, prefix ? `${prefix}.${k}` : k, out);
    }
  } else {
    fail(`${file}: ${prefix} is not a string`);
  }
  return out;
}

function read(lang: string, ns: string) {
  const file = `${lang}/${ns}.json`;
  return flatten(JSON.parse(Deno.readTextFileSync(new URL(`${ns}.json`, dir(lang)))), file);
}

const placeholders = (s: string) =>
  [...new Set([...s.matchAll(/\{\{\s*([^}\s,]+)[^}]*\}\}/g)].map((m) => m[1]))].sort();

const all = [...new Set(langs.flatMap(namespaces))].sort();

Deno.test("there is at least one namespace", () => {
  ok(all.length > 0);
});

Deno.test("every namespace exists in every language", () => {
  for (const lang of langs) deepEqual(namespaces(lang), all, `namespaces of ${lang}/`);
});

Deno.test("every namespace has the same keys in every language", () => {
  for (const ns of all) {
    const source = Object.keys(read("tr", ns)).sort();
    for (const lang of langs) {
      deepEqual(Object.keys(read(lang, ns)).sort(), source, `keys of ${lang}/${ns}.json`);
    }
  }
});

Deno.test("no value is empty", () => {
  for (const ns of all) {
    for (const lang of langs) {
      for (const [key, value] of Object.entries(read(lang, ns))) {
        ok(value.trim() !== "", `${lang}/${ns}.json: ${key} is empty`);
      }
    }
  }
});

Deno.test("every key has the same placeholders in every language", () => {
  for (const ns of all) {
    const source = read("tr", ns);
    for (const lang of langs) {
      const target = read(lang, ns);
      for (const key of Object.keys(source)) {
        deepEqual(
          placeholders(target[key] ?? ""),
          placeholders(source[key] ?? ""),
          `${lang}/${ns}.json: placeholders of ${key}`,
        );
      }
    }
  }
});

// ---------------------------------------------------------------------------
// Every translation key the app uses exists.
//
// The test above only compares the three languages with each other, so a key
// that a screen reads as a text but that a later change turned into an
// object (decision D85) was invisible: i18next then returns the object
// instead of the text, so the screen showed the object's content.
// This test reads every .ts and .tsx file under mobile/app/ and mobile/src/
// (not test files, not node_modules) and checks every key the file asks
// for: the namespaces of useTranslation(...) calls, the default
// namespace of the i18next setup, and every call of the translation
// function with a literal key: t('key'), t('a.b'), t('ns:key'), also
// when the function has another name bound from useTranslation or is
// i18n.t.
// ---------------------------------------------------------------------------

/** A key a translation function was called with, plus the options it was called with. */
interface KeyUse {
  kind: "key" | "prefix";
  file: string;
  line: number;
  key: string | null;
  prefix: string | null;
  /** Candidate namespaces: the namespaces of the useTranslation call in scope. */
  namespaces: string[];
  /** The namespace given in the options: t('k', { ns: 'x' }). */
  ns?: string;
  /** The key prefix given in the options: t('k', { keyPrefix: 'a' }). */
  keyPrefix?: string;
  count: boolean;
  returnObjects: boolean;
}

interface Issue {
  file: string;
  line: number;
  key: string;
  message: string;
}

const mobileDir = new URL("../../", import.meta.url);

/** The default namespace the i18next setup declares (src/lib/i18n.ts: defaultNS). */
function defaultNamespace(): string {
  for (const rel of ["../lib/i18n.ts", "index.ts", "../index.ts"]) {
    try {
      const text = Deno.readTextFileSync(new URL(rel, import.meta.url));
      const match = /defaultNS:\s*'([^']+)'/.exec(text);
      if (match) return match[1];
    } catch {
      // try the next candidate
    }
  }
  return "common";
}

function isTestFileName(name: string): boolean {
  return /\.test\.|\.spec\./.test(name);
}

/** Every .ts and .tsx file under mobile/app/ and mobile/src/ except test files. */
function collectSourceFiles(): { path: string; text: string }[] {
  const out: { path: string; text: string }[] = [];
  const walk = (dir: URL, rel: string) => {
    for (const entry of Deno.readDirSync(dir)) {
      if (entry.isFile) {
        if (!/\.(ts|tsx)$/.test(entry.name) || isTestFileName(entry.name)) continue;
        out.push({ path: rel + entry.name, text: Deno.readTextFileSync(new URL(entry.name, dir)) });
      } else if (entry.isDirectory) {
        walk(new URL(`${entry.name}/`, dir), `${rel}${entry.name}/`);
      }
    }
  };
  walk(new URL("app/", mobileDir), "app/");
  walk(new URL("src/", mobileDir), "src/");
  return out;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function skipWhitespace(source: string, i: number): number {
  while (i < source.length && /\s/.test(source[i] ?? "")) i++;
  return i;
}

function readStringLiteral(source: string, i: number): { value: string; end: number } {
  const quote = source[i] ?? "'";
  let j = i + 1;
  let value = "";
  while (j < source.length) {
    const c = source[j] ?? "";
    if (c === "\\") {
      value += source[j + 1] ?? "";
      j += 2;
      continue;
    }
    if (c === quote) return { value, end: j + 1 };
    value += c;
    j++;
  }
  throw new Error(`unterminated string literal at ${i}`);
}

/** Index of the ')' matching the '(' at openIdx, or -1. */
function matchCallParen(source: string, openIdx: number): number {
  let depth = 0;
  let j = openIdx;
  while (j < source.length) {
    const c = source[j] ?? "";
    if (c === "'" || c === '"') {
      const r = readStringLiteral(source, j);
      j = r.end;
      continue;
    }
    if (c === "`") {
      let k = j + 1;
      while (k < source.length) {
        if (source[k] === "\\") {
          k += 2;
          continue;
        }
        if (source[k] === "`") break;
        if (source[k] === "$" && source[k + 1] === "{") {
          let d = 1;
          k += 2;
          while (k < source.length && d > 0) {
            if (source[k] === "{") d++;
            else if (source[k] === "}") d--;
            k++;
          }
          continue;
        }
        k++;
      }
      j = k + 1;
      continue;
    }
    if (c === "(") {
      depth++;
      j++;
      continue;
    }
    if (c === ")") {
      depth--;
      if (depth === 0) return j;
      j++;
      continue;
    }
    j++;
  }
  return -1;
}

interface FirstArg {
  kind: "string" | "prefix" | "expr";
  value?: string;
  text?: string;
}

/** Index just after the closing backtick of the template that starts at start (just after its opening backtick). */
function templateEnd(source: string, start: number): number {
  let i = start;
  while (i < source.length) {
    const c = source[i] ?? "";
    if (c === "\\") {
      i += 2;
      continue;
    }
    if (c === "`") return i + 1;
    if (c === "$" && source[i + 1] === "{") {
      let d = 1;
      i += 2;
      while (i < source.length && d > 0) {
        if (source[i] === "{") d++;
        else if (source[i] === "}") d--;
        i++;
      }
      continue;
    }
    i++;
  }
  return -1;
}

/** The options object text of a call, when the first argument is followed by `, { ... }`. */
function callOptionsText(source: string, i: number): string {
  let j = skipWhitespace(source, i);
  if (source[j] !== ",") return "";
  j = skipWhitespace(source, j + 1);
  if (source[j] !== "{") return "";
  let depth = 0;
  let k = j;
  while (k < source.length) {
    const c = source[k] ?? "";
    if (c === "'" || c === '"') {
      const r = readStringLiteral(source, k);
      k = r.end;
      continue;
    }
    if (c === "`") {
      k = templateEnd(source, k + 1);
      continue;
    }
    if (c === "{") {
      depth++;
      k++;
      continue;
    }
    if (c === "}") {
      depth--;
      if (depth === 0) break;
      k++;
      continue;
    }
    k++;
  }
  return source.slice(j, k + 1);
}

/** The value of `option: '...'` at the top level of the options object text. */
function topLevelOptionValue(text: string, option: string): string | undefined {
  let depth = 0;
  let i = 0;
  while (i < text.length) {
    const c = text[i] ?? "";
    if (c === "'" || c === '"') {
      const r = readStringLiteral(text, i);
      i = r.end;
      continue;
    }
    if (c === "`") {
      i = templateEnd(text, i + 1);
      continue;
    }
    if (c === "{" || c === "[" || c === "(") {
      depth++;
      i++;
      continue;
    }
    if (c === "}" || c === "]" || c === ")") {
      depth--;
      i++;
      continue;
    }
    if (depth === 1 && text.startsWith(`${option}:`, i)) {
      let j = i + option.length + 1;
      while (j < text.length && /\s/.test(text[j] ?? "")) j++;
      if (text[j] === "'") {
        const r = readStringLiteral(text, j);
        return r.value;
      }
    }
    i++;
  }
  return undefined;
}

/** The first argument of a call whose '(' is just before i. */
function readFirstArg(source: string, i: number): { arg: FirstArg; end: number } {
  i = skipWhitespace(source, i);
  const c = source[i];
  if (c === "'" || c === '"') {
    const r = readStringLiteral(source, i ?? "");
    return { arg: { kind: "string", value: r.value }, end: r.end };
  }
  if (c === "`") {
    const start = i + 1;
    const hole = source.indexOf("${", start);
    if (hole < 0) {
      const close = source.indexOf("`", start);
      return { arg: { kind: "string", value: source.slice(start, close) }, end: close + 1 };
    }
    return {
      arg: { kind: "prefix", value: source.slice(start, hole) },
      end: templateEnd(source, start),
    };
  }
  let depth = 0;
  let j = i;
  while (j < source.length) {
    const ch = source[j] ?? "";
    if (ch === "'" || ch === '"') {
      const r = readStringLiteral(source, j);
      j = r.end;
      continue;
    }
    if (ch === "`") {
      let k = j + 1;
      while (k < source.length && source[k] !== "`") {
        if (source[k] === "\\") k++;
        k++;
      }
      j = k + 1;
      continue;
    }
    if (ch === "(" || ch === "[" || ch === "{") {
      depth++;
      j++;
      continue;
    }
    if (ch === ")" || ch === "]" || ch === "}") {
      if (depth === 0) break;
      depth--;
      j++;
      continue;
    }
    if (ch === "," && depth === 0) break;
    j++;
  }
  return { arg: { kind: "expr", text: source.slice(i, j).trim() }, end: j };
}

function stringLiterals(text: string): string[] {
  const out: string[] = [];
  const re = /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) out.push(match[1] ?? match[2] ?? "");
  return out;
}

interface DestructureEntry {
  base: string;
  alias: string;
}

function parseDestructure(text: string): DestructureEntry[] {
  const out: DestructureEntry[] = [];
  for (const part of text.split(",")) {
    const entry = part.trim();
    if (entry === "") continue;
    const renamed = /^([A-Za-z_$][\w$]*)\s*:\s*([A-Za-z_$][\w$]*)$/.exec(entry);
    if (renamed) {
      out.push({ base: renamed[1] ?? "", alias: renamed[2] ?? "" });
      continue;
    }
    if (/^[A-Za-z_$][\w$]*$/.test(entry)) out.push({ base: entry, alias: entry });
  }
  return out;
}

function parseNamespaceArgs(argsText: string, defaultNs: string): string[] {
  const text = argsText.trim();
  if (text === "") return [defaultNs];
  if (text.startsWith("[")) return stringLiterals(text);
  if (text.startsWith("'") || text.startsWith('"')) {
    const r = readStringLiteral(text, 0);
    return [r.value];
  }
  return [defaultNs];
}

function extractUses(path: string, source: string, defaultNs: string): KeyUse[] {
  // alias -> the useTranslation calls that bound it (index and namespaces)
  const aliasBindings = new Map<string, { index: number; nsList: string[] }[]>();
  const i18nAliases = new Set<string>();

  // const { t, t: tp, i18n } = useTranslation('ns' | ['a', 'b'] | ())
  const destRe = /const\s*\{([^}]*)\}\s*=\s*useTranslation\s*\(/g;
  let match: RegExpExecArray | null;
  while ((match = destRe.exec(source)) !== null) {
    const openIdx = match.index + match[0].length - 1;
    const closeIdx = matchCallParen(source, openIdx);
    if (closeIdx < 0) continue;
    const nsList = parseNamespaceArgs(source.slice(openIdx + 1, closeIdx), defaultNs);
    for (const entry of parseDestructure(match[1] ?? "")) {
      if (entry.base === "t") {
        const list = aliasBindings.get(entry.alias) ?? [];
        list.push({ index: match.index, nsList });
        aliasBindings.set(entry.alias, list);
      } else if (entry.base === "i18n") {
        i18nAliases.add(entry.alias);
      }
    }
  }

  // The namespaces a call may resolve in: the namespaces of the useTranslation
  // call that bound that function before the call (its scope).
  const nsListFor = (fn: string, index: number): string[] => {
    let best: { index: number; nsList: string[] } | null = null;
    for (const binding of aliasBindings.get(fn) ?? []) {
      if (binding.index < index && (best === null || binding.index > best.index)) best = binding;
    }
    return best?.nsList ?? [defaultNs];
  };

  const uses: KeyUse[] = [];

  const addCall = (openIdx: number, nsList: string[], count: boolean, returnObjects: boolean) => {
    const line = source.slice(0, openIdx).split("\n").length;
    const first = readFirstArg(source, openIdx + 1);
    const optionsText = callOptionsText(source, first.end);
    const nsOpt = topLevelOptionValue(optionsText, "ns");
    const keyPrefixOpt = topLevelOptionValue(optionsText, "keyPrefix");
    if (first.arg.kind === "string") {
      const key = first.arg.value as string;
      uses.push({
        kind: "key",
        file: path,
        line,
        key,
        prefix: null,
        namespaces: nsList,
        ns: nsOpt,
        keyPrefix: keyPrefixOpt,
        count,
        returnObjects,
      });
    } else if (first.arg.kind === "prefix") {
      const prefix = first.arg.value as string;
      if (prefix !== "") {
        uses.push({
          kind: "prefix",
          file: path,
          line,
          key: null,
          prefix,
          namespaces: nsList,
          ns: nsOpt,
          keyPrefix: keyPrefixOpt,
          count: false,
          returnObjects: false,
        });
      }
    } else {
      const text = first.arg.text as string;
      for (const literal of ternaryBranchLiterals(text)) {
        uses.push({
          kind: "key",
          file: path,
          line,
          key: literal,
          prefix: null,
          namespaces: nsList,
          ns: nsOpt,
          keyPrefix: keyPrefixOpt,
          count,
          returnObjects,
        });
      }
    }
  };

  for (const fn of aliasBindings.keys()) {
    const re = new RegExp("\\b" + escapeRegExp(fn) + "\\s*\\(", "g");
    let call: RegExpExecArray | null;
    while ((call = re.exec(source)) !== null) {
      const openIdx = call.index + call[0].length - 1;
      const nsList = nsListFor(fn, call.index);
      const closeIdx = matchCallParen(source, openIdx);
      const optionsText = closeIdx >= 0 ? source.slice(openIdx + 1, closeIdx) : "";
      addCall(
        openIdx,
        nsList,
        /\bcount\s*:/.test(optionsText),
        /\breturnObjects\s*:/.test(optionsText),
      );
    }
  }
  for (const fn of i18nAliases) {
    const re = new RegExp("\\b" + escapeRegExp(fn) + "\\.t\\s*\\(", "g");
    let call: RegExpExecArray | null;
    while ((call = re.exec(source)) !== null) {
      const openIdx = call.index + call[0].length - 1;
      const closeIdx = matchCallParen(source, openIdx);
      const optionsText = closeIdx >= 0 ? source.slice(openIdx + 1, closeIdx) : "";
      addCall(
        openIdx,
        [defaultNs],
        /\bcount\s*:/.test(optionsText),
        /\breturnObjects\s*:/.test(optionsText),
      );
    }
  }

  return uses;
}

// ---------------------------------------------------------------------------
// The check itself: a key must resolve to a text in the Turkish files.
// ---------------------------------------------------------------------------

type JsonObject = Record<string, unknown>;

function loadTurkish(): Record<string, JsonObject> {
  const tr: Record<string, JsonObject> = {};
  const dir = new URL("./tr/", import.meta.url);
  for (const entry of Deno.readDirSync(dir)) {
    if (entry.isFile && entry.name.endsWith(".json")) {
      const ns = entry.name.slice(0, -".json".length);
      tr[ns] = JSON.parse(Deno.readTextFileSync(new URL(entry.name, dir))) as JsonObject;
    }
  }
  return tr;
}

function lookupPath(obj: JsonObject, path: string[]): { found: boolean; value: unknown } {
  let cur: unknown = obj;
  for (const seg of path) {
    if (cur === null || typeof cur !== "object" || Array.isArray(cur)) {
      return { found: false, value: undefined };
    }
    const record = cur as JsonObject;
    if (!Object.prototype.hasOwnProperty.call(record, seg)) {
      return { found: false, value: undefined };
    }
    cur = record[seg];
  }
  return { found: true, value: cur };
}

function checkKey(
  nsData: JsonObject,
  key: string,
  count: boolean,
  returnObjects: boolean,
): string | null {
  const path = key.split(".");
  const res = lookupPath(nsData, path);
  if (!res.found) return `missing key '${key}'`;
  const value = res.value;
  if (returnObjects) {
    if (value !== null && typeof value === "object" && !Array.isArray(value)) return null;
    return `'${key}' does not resolve to an object`;
  }
  if (typeof value === "string") return null;
  if (count) {
    const last = path[path.length - 1] ?? "";
    for (const suffix of ["_one", "_other"]) {
      const p = lookupPath(nsData, [...path.slice(0, -1), `${last}${suffix}`]);
      if (p.found && typeof p.value === "string") return null;
    }
    return `count key '${key}' has no plural form (key_one/key_other)`;
  }
  return `'${key}' resolves to an object, not a text`;
}

function hasTextDescendant(value: unknown): boolean {
  if (typeof value === "string") return true;
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  for (const child of Object.values(value as JsonObject)) {
    if (hasTextDescendant(child)) return true;
  }
  return false;
}

/** Does the dotted `prefix` exist as an object with at least one text under it? */
function prefixHasText(nsData: JsonObject, prefix: string): boolean {
  const segments = prefix.split(".").filter((s) => s !== "");
  let cur: unknown = nsData;
  for (const seg of segments) {
    if (cur === null || typeof cur !== "object" || Array.isArray(cur)) return false;
    cur = (cur as JsonObject)[seg];
  }
  if (cur === null || typeof cur !== "object" || Array.isArray(cur)) return false;
  return hasTextDescendant(cur);
}

/** One namespace and one dotted path a call may resolve in. */
interface Target {
  ns: string;
  path: string;
  count: boolean;
  returnObjects: boolean;
  prefix: boolean;
}

function targetsFor(use: KeyUse): Target[] {
  if (use.kind === "key") {
    let key = use.key as string;
    let ns = use.ns;
    const colon = key.indexOf(":");
    if (colon >= 0) {
      if (ns === undefined) ns = key.slice(0, colon);
      key = key.slice(colon + 1);
    }
    if (use.keyPrefix) key = `${use.keyPrefix}.${key}`;
    if (ns !== undefined) {
      return [{ ns, path: key, count: use.count, returnObjects: use.returnObjects, prefix: false }];
    }
    return use.namespaces.map((n) => ({
      ns: n,
      path: key,
      count: use.count,
      returnObjects: use.returnObjects,
      prefix: false,
    }));
  }
  // kind 'prefix'
  let prefix = use.prefix as string;
  let ns = use.ns;
  const colon = prefix.indexOf(":");
  if (colon >= 0) {
    if (ns === undefined) ns = prefix.slice(0, colon);
    prefix = prefix.slice(colon + 1);
  }
  // A prefix that does not end with '.' has an incomplete last segment
  // (for example `imperial.ways${n}`): only the closed part is guaranteed.
  const segments = prefix.split(".").filter((s) => s !== "");
  if (!prefix.endsWith(".") && segments.length > 0) segments.pop();
  const path = segments.join(".");
  if (ns !== undefined) {
    return [{ ns, path, count: false, returnObjects: false, prefix: true }];
  }
  return use.namespaces.map((n) => ({
    ns: n,
    path,
    count: false,
    returnObjects: false,
    prefix: true,
  }));
}

function checkUse(use: KeyUse, tr: Record<string, JsonObject>): string | null {
  let firstIssue: string | null = null;
  for (const target of targetsFor(use)) {
    if (!(target.ns in tr)) {
      if (firstIssue === null) firstIssue = `unknown namespace '${target.ns}'`;
      continue;
    }
    const data = tr[target.ns] as JsonObject;
    if (target.prefix) {
      if (prefixHasText(data, target.path)) return null;
      if (firstIssue === null) {
        firstIssue = `fixed prefix '${target.path}' is not an object with a text`;
      }
    } else {
      const issue = checkKey(data, target.path, target.count, target.returnObjects);
      if (issue === null) return null;
      if (firstIssue === null) firstIssue = issue;
    }
  }
  return firstIssue;
}

// KNOWN FAILURES (the architect decides; the suite stays green while the list is visible).
// Each entry: "<file>:<line>: <key>".
// The list is empty: the current scan finds no missing or object-valued keys.
const KNOWN_FAILURES: string[] = [];

Deno.test("every translation key the app uses exists", () => {
  const defaultNs = defaultNamespace();
  const files = collectSourceFiles();
  const tr = loadTurkish();
  const uses: KeyUse[] = [];
  for (const file of files) {
    uses.push(...extractUses(file.path, file.text, defaultNs));
  }
  const issues: Issue[] = [];
  let literalKeys = 0;
  let prefixes = 0;
  const checkedFiles = new Set<string>();
  for (const use of uses) {
    if (use.kind === "key") literalKeys++;
    else prefixes++;
    checkedFiles.add(use.file);
    const message = checkUse(use, tr);
    if (message !== null) {
      const key = use.kind === "key" ? (use.key ?? "") : (use.prefix ?? "");
      issues.push({ file: use.file, line: use.line, key, message });
    }
  }
  for (const issue of issues) {
    const id = `${issue.file}:${issue.line}: ${issue.key}`;
    ok(KNOWN_FAILURES.includes(id), `unexpected failure: ${id}: ${issue.message}`);
  }
  for (const issue of issues) {
    console.log(`failure: ${issue.file}:${issue.line}: ${issue.key}: ${issue.message}`);
  }
  console.log(
    `checked ${literalKeys} literal keys and ${prefixes} prefixes in ${checkedFiles.size} files`,
  );
});

Deno.test("extraction: a key that a later change turned into an object (D85)", () => {
  const source = "const { t } = useTranslation('groups');\nconst label = t('join');\n";
  const uses = extractUses("app/scratch.tsx", source, "common");
  equal(uses.length, 1);
  const use = uses[0];
  if (use.kind !== "key") throw new Error("expected a key use");
  equal(use.key, "join");
  equal(use.namespaces[0], "groups");
  // The scratch JSON models the D85 mistake: "join" is an object, so the check must fail.
  const tr: Record<string, Record<string, unknown>> = { groups: { join: { title: "Katıl" } } };
  const message = checkUse(use, tr);
  ok(message !== null);
  equal(message?.includes("'join' resolves to an object"), true);
});

Deno.test("extraction: a missing literal key fails", () => {
  const source = "const { t } = useTranslation('groups');\nconst label = t('invite.missing');\n";
  const uses = extractUses("app/scratch.tsx", source, "common");
  const use = uses[0];
  if (use.kind !== "key") throw new Error("expected a key use");
  const tr: Record<string, Record<string, unknown>> = { groups: { invite: { title: "Gruplar" } } };
  const message = checkUse(use, tr);
  ok(message !== null);
  equal(message?.includes("missing key 'invite.missing'"), true);
});

Deno.test("extraction: a key built at run time is checked by its fixed prefix", () => {
  const source = [
    "const { t } = useTranslation('groups');",
    "const row = t(`group.${id}`);",
  ].join("\n");
  const uses = extractUses("app/scratch.tsx", source, "common");
  equal(uses.length, 1);
  const use = uses[0];
  if (use.kind !== "prefix") throw new Error("expected a prefix use");
  equal(use.prefix, "group.");
  // The prefix "group." exists as an object with a text under it.
  const tr: Record<string, Record<string, unknown>> = { groups: { group: { title: "Grup" } } };
  ok(checkUse(use, tr) === null);
  // The prefix is missing.
  const tr2: Record<string, Record<string, unknown>> = { groups: { other: { title: "Grup" } } };
  ok(checkUse(use, tr2) !== null);
});

// The string literals that are the branches of a top-level ternary, e.g.
// 'a' and 'b' in `x ? 'a' : 'b'`. String literals in comparisons
// (`x === 'y' ? 'a' : 'b'`) are not keys.
function stripLiterals(text: string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const c = text[i] ?? "";
    if (c === "'" || c === '"') {
      let j = i + 1;
      while (j < text.length) {
        if (text[j] === "\\") {
          j += 2;
          continue;
        }
        if (text[j] === c) break;
        j++;
      }
      const end = Math.min(j, text.length - 1);
      out += " ".repeat(end - i + 1);
      i = end + 1;
      continue;
    }
    if (c === "`") {
      let j = i + 1;
      while (j < text.length) {
        if (text[j] === "\\") {
          j += 2;
          continue;
        }
        if (text[j] === "`") break;
        j++;
      }
      const end = Math.min(j, text.length - 1);
      out += " ".repeat(end - i + 1);
      i = end + 1;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

function findTopLevelChar(skeleton: string, target: string, from = 0): number {
  let depth = 0;
  for (let i = from; i < skeleton.length; i++) {
    const c = skeleton[i] ?? "";
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") depth--;
    else if (depth === 0 && c === target) return i;
  }
  return -1;
}

/** The string literals that are the branches of a top-level ternary. */
function ternaryBranchLiterals(text: string): string[] {
  const skeleton = stripLiterals(text);
  const qIdx = findTopLevelChar(skeleton, "?");
  if (qIdx < 0) return [];
  const colonIdx = findTopLevelChar(skeleton, ":", qIdx + 1);
  if (colonIdx < 0) return [];
  const consequent = text.slice(qIdx + 1, colonIdx);
  const alternate = text.slice(colonIdx + 1);
  return [...stringLiterals(consequent), ...stringLiterals(alternate)];
}
