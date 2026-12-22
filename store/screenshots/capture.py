"""Raw captures of the app for the store pictures (package f69). Needs Metro on 8081, the app open
on the device, signed in as the reference user.
  python3 store/screenshots/capture.py PLATFORM LANG [SHOT ...]    PLATFORM: ios | android
  python3 store/screenshots/capture.py PLATFORM plan tr en de     (the plan screen, signed out; do it last)
Shots are the names in SHOTS. Environment: IOS_UDID (default: simulator "Dilim store 6.3")."""
import json, os, pathlib, subprocess, sys, time

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = pathlib.Path(__file__).parent / "raw"
IOS_UDID = os.environ.get("IOS_UDID", "742D570B-300A-4ACD-9767-1D623BBF74FF")
ADB = os.path.expanduser("~/Library/Android/sdk/platform-tools/adb")
NOW = "now=2026-12-28T19:34"
ROUTER = 'mod("expo-router/build/imperative-api.js").router'


def node():
    found = sorted(pathlib.Path.home().glob(".nvm/versions/node/v24*/bin/node"))
    return str(found[-1])


def ev(platform, js):
    name = "Dilim store 6.3" if platform == "ios" else "sdk_gphone64_arm64 - 16 - API 36"
    out = subprocess.run([node(), str(ROOT / "scripts/app-eval.mjs"), js], capture_output=True, text=True, env={**os.environ, "DILIM_SIM": name})
    if out.returncode or out.stdout.startswith("ERROR"):
        sys.exit(out.stderr.strip() or out.stdout.strip())
    return out.stdout.strip()


def go(platform, route, wait=4):
    ev(platform, f'Promise.resolve({ROUTER}.replace("{route}"))')
    time.sleep(wait)


def snap(platform, out):
    out.parent.mkdir(parents=True, exist_ok=True)
    if platform == "ios":
        subprocess.run(["xcrun", "simctl", "io", IOS_UDID, "screenshot", str(out)], check=True, capture_output=True)
    else:
        out.write_bytes(subprocess.run([ADB, "exec-out", "screencap", "-p"], check=True, capture_output=True).stdout)


def set_lang(platform, lang):
    ev(platform, f'(async () => {{ await mod("src/lib/i18n.ts").changeLanguage("{lang}"); const s = await mod("src/lib/supabase.ts").supabase.auth.getSession(); await mod("src/lib/profile.ts").saveSettings(s.data.session.user.id, {{ language: "{lang}" }}); return "ok"; }})()')


def psql(sql):
    return subprocess.run(["docker", "exec", "supabase_db_dilim-ai", "psql", "-U", "postgres", "-d", "postgres", "-Atc", sql], capture_output=True, text=True).stdout.strip()


QUESTION = {"tr": "Akşam dışarıdayım, kebapçıya gidiyoruz.", "en": "I'm eating out tonight, we're going to a kebab place.", "de": "Heute Abend bin ich auswärts, wir gehen zum Kebab."}
# name -> (route, wait seconds); the chat and the widget need extra steps (see run)
SHOTS = {
    "plate": ("/scan/advice?preset=board&" + NOW, 6),
    "plan": ("/(onboarding)/plan-ready", 5),
    "menu": ("/(tabs)/menu", 5),
    "chat": ("/(tabs)/dietitian", 6),
    "progress": ("/(tabs)/progress", 6),
    "widget": ("/profile/widgets", 4),
    "guarantee": ("/guarantee", 5),
    "groups": ("/groups/GROUP", 6),
}
ORDER = list(SHOTS)


def run(platform, lang, names):
    ev(platform, 'Promise.resolve(mod("react-native/index.js").LogBox.ignoreAllLogs(true))')
    go(platform, "/?" + NOW, 4)
    set_lang(platform, lang)
    email = "deniz-store@example.com" if platform == "android" else "deniz-store-i@example.com"
    for name in [n for n in names if n != "plan"]:
        route, wait = SHOTS[name]
        if name == "groups":
            route = route.replace("GROUP", psql("select id from groups where name='Haftada yarım kilo'"))
        if name == "chat":
            psql(f"delete from chat_messages where user_id=(select id from auth.users where email='{email}')")
            send = f'(async () => {{ const c = mod("src/lib/chat.ts"); c.setStubCase("plain"); const r = await c.sendMessage({json.dumps(QUESTION[lang])}, () => {{}}); return String(r.ok); }})()'
            ev(platform, send)
        if name == "widget" and platform == "android":  # the real home screen with the widgets
            go(platform, "/?" + NOW, 8)  # Today writes the widget's data
            subprocess.run([ADB, "shell", "am", "start", "-a", "android.intent.action.MAIN", "-c", "android.intent.category.HOME"], check=True, capture_output=True)
            time.sleep(4)
        else:
            go(platform, route, wait)
        snap(platform, RAW / platform / lang / f"{ORDER.index(name) + 1:02d}-{name}.png")
        if name == "widget" and platform == "android":  # back into the app (the debugger link drops in the background)
            subprocess.run([ADB, "shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", "dilimai://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081"], check=True, capture_output=True)
            time.sleep(12)
        print(platform, lang, name)


def run_plan(platform, langs):
    """The plan screen exists only signed out (onboarding is guarded): sign out, show Deniz's answers
    through the development preset, take it in every language. Leaves the device signed out."""
    ev(platform, 'Promise.resolve(mod("react-native/index.js").LogBox.ignoreAllLogs(true))')
    ev(platform, 'mod("src/lib/supabase.ts").supabase.auth.signOut().then(() => "ok")')
    time.sleep(3)
    for lang in langs:
        ev(platform, f'mod("src/lib/i18n.ts").changeLanguage("{lang}").then(() => "ok")')
        go(platform, "/(onboarding)/plan-ready?preset=reference&today=2026-12-28", 5)
        snap(platform, RAW / platform / lang / "02-plan.png")
        print(platform, lang, "plan")


if __name__ == "__main__":
    plat, lang, *names = sys.argv[1:]
    if lang == "plan":  # python3 capture.py ios plan tr en de
        run_plan(plat, names)
    else:
        run(plat, lang, names or [n for n in ORDER if n != "plan"])
