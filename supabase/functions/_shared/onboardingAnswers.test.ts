// D142: the answers of boards 141, 142, 144 and 147 (profiles.onboarding_answers) are kept for the
// owner's statistics and never reach the model. This reads every function's source: only the
// function that stores them names the column, and no function reads a whole profile row (which
// would carry the column along into a prompt).

import { assert, assertEquals } from "jsr:@std/assert@1.0.19";

const root = new URL("../", import.meta.url);

async function* sources(dir: URL): AsyncGenerator<URL> {
  for await (const entry of Deno.readDir(dir)) {
    const url = new URL(entry.name + (entry.isDirectory ? "/" : ""), dir);
    if (entry.isDirectory) yield* sources(url);
    else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")) yield url;
  }
}

Deno.test("onboarding answers: only onboarding-complete names them, no profile is read whole", async () => {
  const naming: string[] = [];
  const whole: string[] = [];
  for await (const file of sources(root)) {
    const name = file.pathname.slice(root.pathname.length);
    const text = await Deno.readTextFile(file);
    if (/onboarding_answers|other_apps|accomplish/.test(text)) naming.push(name);
    // .from("profiles").select() or .select("*") on the profile table.
    for (const read of text.matchAll(/from\("profiles"\)\s*\.select\(([^)]*)\)/g)) {
      const columns = (read[1] ?? "").trim();
      if (columns === "" || columns.includes("*")) whole.push(name);
    }
  }
  assertEquals(naming, ["onboarding-complete/handler.ts"]);
  assertEquals(whole, []);
  // The prompt builders and the context they are given (context.ts) are among the files read.
  const prompts = await Array.fromAsync(Deno.readDir(new URL("prompts/", import.meta.url)));
  assert(prompts.some((e) => e.name.endsWith(".ts")));
});
