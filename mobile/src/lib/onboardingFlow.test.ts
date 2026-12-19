// Run from the project root: deno test -A mobile/src/
// onboardingFlow.ts imports the app's own modules without file extensions, which the app's
// bundler and tsc resolve but Deno resolves only with --sloppy-imports, and the check command
// does not pass it. So this test does not import it: it reads the source and pins the one rule
// the invite code must obey - it is a stored answer and nothing that decides the flow reads it
// (the step to resume at, the progress and "the sign-up is complete"). A behavioural version of
// this test (answers with and without a code give the same flow) was run once with
// `deno test -A --sloppy-imports mobile/src/lib/onboardingFlow.test.ts` and passed.
import { equal, ok } from 'node:assert/strict';

const source = await Deno.readTextFile(new URL('./onboardingFlow.ts', import.meta.url));
const code = source
  .split('\n')
  .filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line)) // comments may name it
  .filter((line) => line.includes('inviteCode'));

Deno.test('the invite code is a stored answer only: no flow decision reads it', () => {
  equal(code.length, 1);
  ok(code[0]?.trim().startsWith('inviteCode?: string;'));
});
