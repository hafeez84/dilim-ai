// Run from the project root: deno test -A mobile/src/
// D133: "Başla" on the welcome screen always opens question 1, whatever is stored; and a signed-out
// user lands on Welcome, so nothing of ours redirects past it. onboardingFlow.ts cannot be imported
// by Deno (see onboardingFlow.test.ts), so these tests read the sources. The behaviour of
// resumeStep with empty, partial and complete answers was run once with
// `deno test -A --sloppy-imports` (see build-state/f73-welcome-start.md).
import { equal, match, ok } from 'node:assert/strict';

const read = (path: string) => Deno.readTextFile(new URL(path, import.meta.url));
const code = (source: string) => source.split('\n').filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line)).join('\n');

const welcome = code(await read('../../app/index.tsx'));
const store = code(await read('./onboardingStore.tsx'));
const flow = await read('./onboardingFlow.ts');

Deno.test('Başla opens question 1, never the furthest step', () => {
  match(welcome, /<Button label=\{t\('start'\)\} onPress=\{\(\) => router\.push\(hrefOf\('sex'\)\)\} \/>/);
  ok(!welcome.includes('resumeHref') && !welcome.includes('resumeStep') && !welcome.includes('useOnboarding'));
  match(flow, /export const QUESTIONS = \[\n  'sex',/);
});

Deno.test('"Giriş yap" opens sign-in (board 01 since D141: "Hesabın var mı? Giriş yap")', () => {
  match(welcome, /accessibilityRole="link" onPress=\{\(\) => router\.push\('\/\(auth\)\/sign-in'\)\}/);
  equal((welcome.match(/<Button /g) ?? []).length, 1);
});

Deno.test('only the signed-in "no plan yet" path and the completeness flag still resume', async () => {
  const users: string[] = [];
  for await (const dir of ['../../app', '../../src']) {
    for await (const file of walk(new URL(dir + '/', import.meta.url))) {
      if (/\.test\.tsx?$/.test(file.pathname)) continue;
      if (/resumeHref|resumeStep/.test(code(await Deno.readTextFile(file)))) users.push(file.pathname.split('/mobile/')[1] ?? '');
    }
  }
  equal(users.sort().join(), 'app/(auth)/sign-up.tsx,src/lib/onboardingFlow.ts,src/lib/onboardingStore.tsx');
  ok(store.includes('complete: resumeStep('));
});

async function* walk(dir: URL): AsyncGenerator<URL> {
  for await (const entry of Deno.readDir(dir)) {
    const url = new URL(entry.name + (entry.isDirectory ? '/' : ''), dir);
    if (entry.isDirectory) yield* walk(url);
    else if (/\.tsx?$/.test(entry.name)) yield url;
  }
}
