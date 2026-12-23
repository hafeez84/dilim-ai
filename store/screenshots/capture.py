"""Raw captures of the app for the store pictures (package f69). Needs Metro on 8081, the app open
on the device, signed in as the reference user.
  python3 store/screenshots/capture.py PLATFORM LANG [SHOT ...]    PLATFORM: ios | android
  python3 store/screenshots/capture.py PLATFORM plan tr en de     (the plan screen, signed out; do it last)
Shots are the names in SHOTS. Environment: IOS_UDID and IOS_NAME (default: simulator "Dilim store 6.3"),
SHOTSET (the folder under raw/, default "ios"; "ios-6.9" for the 6.9-inch set), PHONE_EMAIL (the user the
app is signed in as, for the chat's reset).
Package f83: the plate goes through the real flow (the stub answers in the app's language), the chat shows
board 137 (water chip and the proposal card), and the group's own texts are put in the language of the run."""
import base64, io, json, os, pathlib, subprocess, sys, time

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = pathlib.Path(__file__).parent / "raw"
IOS_UDID = os.environ.get("IOS_UDID", "742D570B-300A-4ACD-9767-1D623BBF74FF")
IOS_NAME = os.environ.get("IOS_NAME", "Dilim store 6.3")
SHOTSET = os.environ.get("SHOTSET", "ios")
ADB = os.path.expanduser("~/Library/Android/sdk/platform-tools/adb")
NOW = "now=2026-12-28T19:34"
ROUTER = 'mod("expo-router/build/imperative-api.js").router'


def node():
    found = sorted(pathlib.Path.home().glob(".nvm/versions/node/v24*/bin/node"))
    return str(found[-1])


def ev(platform, js):
    name = IOS_NAME if platform == "ios" else "sdk_gphone64_arm64 - 16 - API 36"
    out = subprocess.run([node(), str(ROOT / "scripts/app-eval.mjs"), js], capture_output=True, text=True, env={**os.environ, "DILIM_SIM": name})
    if out.returncode or out.stdout.startswith("ERROR"):
        sys.exit(out.stderr.strip() or out.stdout.strip())
    return out.stdout.strip()


def go(platform, route, wait=4):
    ev(platform, f'Promise.resolve({ROUTER}.replace("{route}"))')
    time.sleep(wait)


def snap(platform, out):
    """One screenshot; retaken while Metro's blue "Refreshing..." bar is on the top left corner."""
    from PIL import Image
    out.parent.mkdir(parents=True, exist_ok=True)
    for _ in range(8):
        if platform == "ios":
            subprocess.run(["xcrun", "simctl", "io", IOS_UDID, "screenshot", str(out)], check=True, capture_output=True)
        else:
            out.write_bytes(subprocess.run([ADB, "exec-out", "screencap", "-p"], check=True, capture_output=True).stdout)
        r, g, b = Image.open(out).convert("RGB").getpixel((8, 8))
        if b < 100 or b - r < 60:  # the canvas is near black; the bar is blue
            return
        time.sleep(3)
    sys.exit(f"{out}: Metro's refresh bar stayed on the screen")


def set_lang(platform, lang):
    ev(platform, f'(async () => {{ await mod("src/lib/i18n.ts").changeLanguage("{lang}"); const s = await mod("src/lib/supabase.ts").supabase.auth.getSession(); await mod("src/lib/profile.ts").saveSettings(s.data.session.user.id, {{ language: "{lang}" }}); return "ok"; }})()')


def psql(sql):
    return subprocess.run(["docker", "exec", "supabase_db_dilim-ai", "psql", "-U", "postgres", "-d", "postgres", "-Atc", sql], capture_output=True, text=True).stdout.strip()


# Board 137's apple sentence (the stub's chat case `plain` acts on it, in each language): the proposal card
# under the day's pill, with the dietitian's own pre-meal message after it. The water sentence of the board
# would push the pill out of the screen.
SENTENCES = {
    "tr": ["Az önce bir elma yedim."],
    "en": ["I just ate an apple."],
    "de": ["Ich habe gerade einen Apfel gegessen."],
}
# The fixture group's own texts (a group's name and its members' posts are what people wrote), per language.
GROUP = {
    "tr": ("Haftada yarım kilo", "yavaş plan yapanlar", ["Bu sabah menemeni az yağla yaptım, 280 kcal çıktı. Diyetisyen tamamını ye dedi.", "Üçüncü haftam bitti, 1,6 kg verdim. Dışarıda yerken pilavı yarım istemek işe yarıyor."]),
    "en": ("Half a kilo a week", "people on the slow plan", ["I made menemen with less oil this morning, 280 kcal. The dietitian said to eat all of it.", "Third week done, 1.6 kg down. Asking for half the rice when I eat out is working."]),
    "de": ("Ein halbes Kilo pro Woche", "alle im langsamen Plan", ["Heute Morgen Menemen mit weniger Öl gemacht, 280 kcal. Die Diätberaterin sagte, ich soll alles essen.", "Dritte Woche geschafft, 1,6 kg weniger. Beim Essengehen den Reis halb bestellen funktioniert."]),
}
# The story day's menu titles (the menu model writes them in the user's language; the fixture's are Turkish).
MENU = {
    "tr": ["Menemen, beyaz peynir, ekmek", "Mercimek çorbası, ızgara tavuk", "Yoğurt, ceviz", "Izgara köfte, taze fasulye, cacık", "Kefir, mandalina"],
    "en": ["Menemen, white cheese, bread", "Lentil soup, grilled chicken, bulgur", "Yogurt, walnuts", "Grilled kofte, green beans, cacik", "Kefir, tangerine"],
    "de": ["Menemen, Weißkäse, Brot", "Linsensuppe, Hähnchen, Bulgur", "Joghurt, Walnüsse", "Gegrillte Köfte, Bohnen, Cacık", "Kefir, Mandarine"],
}
SLOTS = ["breakfast", "lunch", "snack", "dinner", "evening_snack"]
# name -> (route, wait seconds); the chat and the widget need extra steps (see run)
SHOTS = {
    "plate": ("/scan/analysing", 12),  # the real flow with a photo; see plate_photo
    "plan": ("/(onboarding)/plan-ready", 5),
    "menu": ("/(tabs)/menu", 5),
    "chat": ("/(tabs)/dietitian", 6),
    "progress": ("/(tabs)/progress", 6),
    "widget": ("/profile/widgets", 4),
    "guarantee": ("/guarantee", 5),
    "groups": ("/groups/GROUP", 6),
}
ORDER = list(SHOTS)


def plate_photo():
    """The development plate photo, small (the stub does not look at it)."""
    from PIL import Image
    im = Image.open(ROOT / "mobile/assets/dev/reference.jpg")
    im.thumbnail((900, 900))
    out = io.BytesIO()
    im.save(out, "JPEG", quality=70)
    return base64.b64encode(out.getvalue()).decode()


def localise_group(lang):
    """Put the fixture group's name and posts in the language of the run (restores Turkish for tr)."""
    name, about, posts = GROUP[lang]
    q = lambda t: t.replace("'", "''")
    group = psql(f"select id from groups where name in ({', '.join(repr(g[0]) for g in GROUP.values())})")
    psql(f"update groups set name='{q(name)}', description='{q(about)}' where id='{group}'")
    for offset, body in enumerate(posts):  # newest first: Elif's post, then Murat's
        psql(f"update posts set body='{q(body)}' where id=(select id from posts where group_id='{group}' order by created_at desc limit 1 offset {offset})")
    return group


def localise_menu(lang, email):
    for slot, title in zip(SLOTS, MENU[lang]):
        psql(f"update menu_meals set title='{title}' where day='2026-12-28' and slot='{slot}' and user_id=(select id from auth.users where email='{email}')")


def run(platform, lang, names):
    ev(platform, 'Promise.resolve(mod("react-native/index.js").LogBox.ignoreAllLogs(true))')
    go(platform, "/(tabs)?" + NOW, 4)
    set_lang(platform, lang)
    email = ev(platform, 'mod("src/lib/supabase.ts").supabase.auth.getSession().then((r) => r.data.session.user.email)')
    raw = RAW / (SHOTSET if platform == "ios" else platform) / lang
    for name in [n for n in names if n != "plan"]:
        route, wait = SHOTS[name]
        if name == "menu":
            localise_menu(lang, email)
        if name == "groups":
            route = route.replace("GROUP", localise_group(lang))
        if name == "chat":
            psql(f"delete from chat_messages where user_id=(select id from auth.users where email='{email}')")
            psql(f"delete from meal_proposals where user_id=(select id from auth.users where email='{email}')")
            for sentence in SENTENCES[lang]:
                send = f'(async () => {{ const c = mod("src/lib/chat.ts"); c.setStubCase("plain"); const r = await c.sendMessage({json.dumps(sentence)}, () => {{}}); return String(r.ok); }})()'
                print(ev(platform, send))
        if name == "plate":
            psql(f"delete from scan_cache where user_id=(select id from auth.users where email='{email}')")  # the same photo would answer in the earlier language
            ev(platform, f'Promise.resolve(mod("src/lib/scanFlow.ts").startScan("{plate_photo()}", "reference"))')
        if name == "widget" and platform == "android":  # the real home screen with the widgets
            go(platform, "/(tabs)?" + NOW, 8)  # Today writes the widget's data
            subprocess.run([ADB, "shell", "am", "start", "-a", "android.intent.action.MAIN", "-c", "android.intent.category.HOME"], check=True, capture_output=True)
            time.sleep(4)
        else:
            go(platform, route, wait)
        snap(platform, raw / f"{ORDER.index(name) + 1:02d}-{name}.png")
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
        snap(platform, RAW / (SHOTSET if platform == "ios" else platform) / lang / "02-plan.png")
        print(platform, lang, "plan")


if __name__ == "__main__":
    plat, lang, *names = sys.argv[1:]
    if lang == "plan":  # python3 capture.py ios plan tr en de
        run_plan(plat, names)
    else:
        run(plat, lang, names or [n for n in ORDER if n != "plan"])
