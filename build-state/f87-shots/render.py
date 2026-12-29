import json, pathlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
D = pathlib.Path("design"); CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
FLOW=["Main","Cinsiyet","Spor","Dogum","Kaynak","DigerUygulama","AraTakip","Boy","Kilo","Uzman","Hedef","HedefKilo","SaglikDurumu","AraPlan","Plan","AraKolay","Engel","Beslenme","Amac","Ogunler","AraPotansiyel","Tesekkur","YakilanKalori","Saglik","Bildirim","DavetKodu","HazirHepsi","Hazirlaniyor","PlanHazir","Hesap","IzinSaglik","IzinBildirim","Deneme"]
want = sys.argv[1:] or FLOW
B = {b["file"]: b for b in json.loads((D / "boards.json").read_text())["boards"]}
def one(f):
    b = B[f]; t = D / "png" / f"{b['no']}-{f}.png"
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--virtual-time-budget=3000", f"--user-data-dir=/private/tmp/claude-501/-Users-hafizullahqasemi-apps-dilim-ai/965c6adc-78f2-4d1c-b0ee-4fc83a5756f8/scratchpad/chr/{f}",
        f"--window-size={b['w']},{b['h']}", f"--screenshot={t}", (D / "screens" / f"{f}.html").resolve().as_uri()], capture_output=True, timeout=60)
    return t
print(len([one(f) for f in want]), "rendered")
