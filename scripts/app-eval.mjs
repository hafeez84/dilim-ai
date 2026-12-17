// Evaluates an async JavaScript expression inside the running app through Metro's debugger
// endpoint (development builds only). Usage: node scripts/app-eval.mjs '<expression returning a promise>'
// Inside the expression, mod("src/lib/supabase.ts") returns a loaded module by the end of its path.
// The simulator is "iPhone 17e" unless the environment variable DILIM_SIM names another one.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WebSocket = createRequire(fileURLToPath(new URL('../mobile/package.json', import.meta.url)))('ws');
const [expression] = process.argv.slice(2);
const targets = await (await fetch('http://localhost:8081/json/list')).json();
const device = process.env.DILIM_SIM || 'iPhone 17e';
const target = targets.find((t) => t.appId === 'com.dilimai.app' && t.deviceName === device);
if (!target) throw new Error(`the app on "${device}" is not connected to Metro: start Metro with \`npx expo start\` in mobile/ and launch the app on that simulator`);
const ws = new WebSocket(target.webSocketDebuggerUrl, { origin: 'http://localhost:8081' });
await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
let id = 0;
const evaluate = (expr) => new Promise((ok) => {
  const my = ++id;
  ws.onmessage = (m) => { const d = JSON.parse(String(m.data)); if (d.id === my) ok(d.result?.result?.value); };
  ws.send(JSON.stringify({ id: my, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
});
const MOD = 'const mod = (end) => { const all = __r.getModules(); for (const [k, m] of (all instanceof Map ? all : Object.entries(all))) if (m && m.verboseName && m.verboseName.endsWith(end)) return __r(Number(k)); throw new Error("no module " + end); };';
// Hermes does not await promises for us: park the result in a global and poll it.
await evaluate(`globalThis.__ev = undefined; (async () => { ${MOD} return await (${expression}); })().then((v) => { globalThis.__ev = v === undefined ? null : v; }, (e) => { globalThis.__ev = 'ERROR ' + e; }); 0`);
let value;
for (let i = 0; i < 50 && value === undefined; i++) {
  await new Promise((r) => setTimeout(r, 200));
  value = await evaluate('globalThis.__ev');
}
console.log(value);
ws.close();
