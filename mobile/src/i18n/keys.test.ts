// Every translation file exists in every language with the same keys and placeholders (FR-186).
// Run from the project root: deno test -A mobile/src/
import { deepEqual, fail, ok } from 'node:assert/strict';

const langs = ['tr', 'en', 'de'] as const; // tr is the source
const dir = (lang: string) => new URL(`./${lang}/`, import.meta.url);

function namespaces(lang: string): string[] {
  return [...Deno.readDirSync(dir(lang))]
    .filter((e) => e.isFile && e.name.endsWith('.json'))
    .map((e) => e.name.slice(0, -'.json'.length))
    .sort();
}

/** { a: { b: 'x' } } → { 'a.b': 'x' }; a leaf that is not a string fails. */
function flatten(value: unknown, file: string, prefix = '', out: Record<string, string> = {}) {
  if (typeof value === 'string') {
    out[prefix] = value;
  } else if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) flatten(v, file, prefix ? `${prefix}.${k}` : k, out);
  } else {
    fail(`${file}: ${prefix} is not a string`);
  }
  return out;
}

function read(lang: string, ns: string) {
  const file = `${lang}/${ns}.json`;
  return flatten(JSON.parse(Deno.readTextFileSync(new URL(`${ns}.json`, dir(lang)))), file);
}

const placeholders = (s: string) => [...new Set([...s.matchAll(/\{\{\s*([^}\s,]+)[^}]*\}\}/g)].map((m) => m[1]))].sort();

const all = [...new Set(langs.flatMap(namespaces))].sort();

Deno.test('there is at least one namespace', () => {
  ok(all.length > 0);
});

Deno.test('every namespace exists in every language', () => {
  for (const lang of langs) deepEqual(namespaces(lang), all, `namespaces of ${lang}/`);
});

Deno.test('every namespace has the same keys in every language', () => {
  for (const ns of all) {
    const source = Object.keys(read('tr', ns)).sort();
    for (const lang of langs) deepEqual(Object.keys(read(lang, ns)).sort(), source, `keys of ${lang}/${ns}.json`);
  }
});

Deno.test('no value is empty', () => {
  for (const ns of all) {
    for (const lang of langs) {
      for (const [key, value] of Object.entries(read(lang, ns))) ok(value.trim() !== '', `${lang}/${ns}.json: ${key} is empty`);
    }
  }
});

Deno.test('every key has the same placeholders in every language', () => {
  for (const ns of all) {
    const source = read('tr', ns);
    for (const lang of langs) {
      const target = read(lang, ns);
      for (const key of Object.keys(source)) {
        deepEqual(placeholders(target[key] ?? ''), placeholders(source[key] ?? ''), `${lang}/${ns}.json: placeholders of ${key}`);
      }
    }
  }
});
