"""Open a route in the running app on the simulator and save a screenshot of it.

  python3 scripts/shot.py ROUTE OUT.png [--wait SECONDS]
  python3 scripts/shot.py --signin EMAIL CODE | --signout | --session

ROUTE is an Expo Router path, for example "/dev/components?show=base". Needs Metro running
(`npx expo start` in mobile/) and the app open on the simulator: "iPhone 17e", or the one named in
the environment variable DILIM_SIM. Builders may share a simulator, so the whole step runs under
a lock; if the picture shows an error from a file that is
not yours, another builder is mid-change: wait a minute and try again.
"""
import fcntl, json, os, pathlib, subprocess, sys, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEVICE = os.environ.get("DILIM_SIM", "iPhone 17e")  # a second builder gets its own simulator, e.g. DILIM_SIM="iPhone 17e B"
SUPABASE = 'mod("src/lib/supabase.ts").supabase'


def node():
    nvm = pathlib.Path.home() / ".nvm/versions/node"  # the app's Node (mobile/.nvmrc), not the machine's default
    want = (ROOT / "mobile/.nvmrc").read_text().strip().lstrip("v")
    found = sorted(nvm.glob(f"v{want}*/bin/node")) if nvm.exists() else []
    return str(found[-1]) if found else "node"


def evaluate(expression):
    out = subprocess.run([node(), str(ROOT / "scripts/app-eval.mjs"), expression], capture_output=True, text=True)
    if out.returncode or out.stdout.startswith("ERROR"):
        sys.exit(out.stderr.strip() or out.stdout.strip())
    return out.stdout.strip()


if __name__ == "__main__":
    args = sys.argv[1:]
    with open(f"/tmp/dilim-ai-{DEVICE.replace(' ', '-')}.lock", "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if args[0] == "--signin":
            print(evaluate(f"{SUPABASE}.auth.verifyOtp({{ email: {json.dumps(args[1])}, token: {json.dumps(args[2])}, type: 'email' }}).then((r) => JSON.stringify({{ error: r.error && r.error.message, user: r.data.user && r.data.user.email }}))"))
        elif args[0] == "--signout":
            print(evaluate(f"{SUPABASE}.auth.signOut().then((r) => JSON.stringify({{ error: r.error && r.error.message }}))"))
        elif args[0] == "--session":
            print(evaluate(f"{SUPABASE}.auth.getSession().then((r) => JSON.stringify({{ user: r.data.session && r.data.session.user.email }}))"))
        else:
            route, out = args[0], pathlib.Path(args[1]).resolve()
            wait = float(args[args.index("--wait") + 1]) if "--wait" in args else 1.5
            evaluate(f'Promise.resolve(mod("expo-router/build/imperative-api.js").router.replace({json.dumps(route)}))')
            time.sleep(wait)
            out.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(["xcrun", "simctl", "io", DEVICE, "screenshot", str(out)], check=True, capture_output=True)
            print(out)
