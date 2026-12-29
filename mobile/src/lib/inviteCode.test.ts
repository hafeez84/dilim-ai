// Run from the project root: deno test -A mobile/src/
// Board 151 (D142): a wrong or unknown invite code never stops sign-up. The screen cannot be
// rendered by Deno, so this reads its source, as the other onboarding tests do; the server's side
// (an unknown or malformed code still saves the plan, 200, not linked) is the invite step of
// supabase/tests/functions/onboarding-complete.test.ts.
import { equal, match, ok } from 'node:assert/strict';

import { codeFrom } from './invite.ts';

const source = (await Deno.readTextFile(new URL('../../app/(onboarding)/invite-code.tsx', import.meta.url)))
  .split('\n')
  .filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line))
  .join('\n');

Deno.test('"Geç" always goes on, with no condition', () => {
  match(source, /footer=\{<Button label=\{t\('invite\.skip'\)\} onPress=\{\(\) => advance\(\{\}\)\} \/>\}/);
});

Deno.test('a malformed code shows the note and is not kept; only a well-formed code is sent', () => {
  for (const typed of ['ABCD12*!', 'İSTANBUL', 'AB-12345']) equal(codeFrom(typed), null, typed);
  match(source, /const code = codeFrom\(text\);\n\s*if \(!code\) return setWrong\(true\);\n\s*advance\(\{ inviteCode: code \}\);/);
  // Typing again clears the note; nothing on the screen waits for the server.
  match(source, /setWrong\(false\);/);
  ok(!/completeOnboarding|callFunction|supabase/.test(source));
});
