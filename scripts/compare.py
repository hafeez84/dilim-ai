"""Put screenshots of the running app next to their boards, to compare by eye.

  python3 scripts/compare.py OUT.png Board=shot.png [Board=shot.png ...]

Board is a file name in design/screens/ without .html (for example Cinsiyet); shot.png is a
screenshot of the simulator. Each pair is drawn at the board's width, board on the left.
Two pairs per row. Needs Google Chrome.
"""
import json, pathlib, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

if __name__ == "__main__":
    out, pairs = pathlib.Path(sys.argv[1]).resolve(), [a.split("=", 1) for a in sys.argv[2:]]
    boards = {b["file"]: b for b in json.loads((ROOT / "design/boards.json").read_text())["boards"]}
    cells = []
    for name, shot in pairs:
        b = boards[name]  # an unknown board name is a mistake worth a traceback
        png = ROOT / "design/png" / f"{b['no']}-{name}.png"
        assert png.exists() and pathlib.Path(shot).exists(), (png, shot)
        img = f'<img src="{{}}" style="width:{b["w"]}px;display:block">'
        cells.append(f'<div><div style="font:13px Arial;color:#fff;padding:4px 0">{b["no"]} {name}: board, app</div>'
                     f'<div style="display:flex;gap:6px">{img.format(png.as_uri())}{img.format(pathlib.Path(shot).resolve().as_uri())}</div></div>')
    per_row = 2
    rows = -(-len(cells) // per_row)
    page = pathlib.Path(tempfile.mkdtemp()) / "compare.html"
    page.write_text(f'<!doctype html><meta charset="utf-8"><body style="margin:0;padding:12px;background:#333;display:grid;'
                    f'grid-template-columns:repeat({per_row},max-content);gap:16px">{"".join(cells)}</body>')
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
                    f"--window-size={per_row * 802 + 24},{rows * 900 + 24}", f"--screenshot={out}", page.as_uri()], check=True, capture_output=True)
    print(out)
