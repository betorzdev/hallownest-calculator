"""tools/site-card.py, the picture a link to the site shows in a chat or a post (og:image): the
Knight resting on Dirtmouth's bench (as Your game draws him: js/app-home.js, benchHtml) over the
Map with everything on it, and the site's name, one per language. Brought from the sister site's
(its design/03-redesign.md, step 1k), where it was chosen over a shot of Your game and the Map in a
window because the name still reads at a chat's size. The Map is the site's own, opened in Free
mode with the whole map and what you have on (no save: the same for everyone), without the areas'
names (they half show behind the marks), so run it again when the Map changes. It writes
assets/site/card.jpg and card-es.jpg (1200x630): a new name is the way to make the apps that cached
the old picture fetch it. Needs Pillow and Chrome.

    python3 tools/site-card.py          (npm run site-card)
"""
import os, re, shutil, subprocess, tempfile
from PIL import Image

ROOT = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SIZE = (1200, 630)
# The name as the header writes it (js/i18n.js, title), its size so that it fits, and what the site does.
TEXT = {
    "en": ("Hallownest Calculator", 74, "Your Hollow Knight save on the game's own map"),
    "es": ("Calculadora de Hallownest", 64, "Tu partida de Hollow Knight en el mapa del propio juego"),
}
BENCH = "town-bench"          # Dirtmouth's (js/benches.js, SCENES.Town)
SEAT_Y = 32                   # where the game sits him on it there
GROW = 1.7                    # the bench and the Knight, over the game's pixels
SCALE = 2                     # the shot's pixels per CSS pixel, then shrunk: sharper marks
# What of the site shows: the Map's rooms and marks, nothing of the page around them.
HIDE = (".pgm-names, .pgm-zoom, .pgm-search, .pgm-results, .pgm-filter, .pgm-bar { visibility: hidden !important; }"
        " body { background: transparent !important; }")


def bench():
    """The bench and the Knight on it, the site's own markup and css (.hmC-bench), centred."""
    text = open(os.path.join(ROOT, "js", "benches.js"), encoding="utf-8").read()
    w, h, x = map(int, re.search(r'"%s": \[(\d+), (\d+), (\d+)\]' % BENCH, text).groups())
    style = "--bw: %d; --bh: %d; --bx: %d; --by: %d; --kn-bench: %.0fpx; --kn-bench-max: 999px;" % (w, h, x, SEAT_Y, 140 * GROW)
    return ('<div class="hmC-bench" style="%s"><img class="hmC-seat" src="assets/benches/%s.png" alt=""><span class="hmC-kn"></span></div>'
            % (style, BENCH))


def page(lang):
    name, size, line = TEXT[lang]
    return f"""<!DOCTYPE html><html lang="{lang}"><meta charset="utf-8"><base href="file://{ROOT}/">
<link rel="stylesheet" href="css/tokens.css"><link rel="stylesheet" href="css/app.css"><style>
html, body {{ margin: 0; }}
body {{ width: {SIZE[0]}px; height: {SIZE[1]}px; overflow: hidden; position: relative; background: var(--bg); --area-l: var(--area-dirtmouth-light); }}
body > * {{ position: absolute; }}
iframe {{ border: 0; left: 0; top: 0; width: 1440px; height: 1400px; transform-origin: 0 0; opacity: 0; }}
body.ready iframe {{ opacity: 1; }}
.veil {{ inset: 0; background: radial-gradient(330px 250px at 50% 44%, rgba(0,0,0,.88) 30%, transparent), linear-gradient(to top, var(--bg) 22%, rgba(6,8,13,.85) 34%, transparent 62%); }}
.rest {{ left: 0; right: 0; top: 70px; display: flex; justify-content: center; }}
.rest .hmC-bench {{ margin: 0; }}
.words {{ inset: auto 0 40px; display: grid; justify-items: center; gap: 14px; white-space: nowrap; color: var(--ink); }}
.words b {{ font: 900 {size}px/1 var(--font-display); letter-spacing: var(--track-title); color: var(--ink-strong); }}
.words span {{ font-size: 32px; }}
</style>
<iframe src="index.html#view=map"></iframe><div class="veil"></div><div class="rest">{bench()}</div>
<div class="words"><b>{name}</b><span>{line}</span></div>
<script>
try {{ localStorage.clear(); localStorage.setItem('hollow.prefs', JSON.stringify({{ lang: '{lang}', langChosen: true, view: 'map', pgMapWhole: true, pgMapFound: true }})); }} catch (e) {{}}
const f = document.querySelector('iframe');
f.onload = () => setTimeout(() => {{
  const d = f.contentDocument, s = d.createElement('style');
  s.textContent = {HIDE!r};
  d.head.append(s);
  // The Map's own box, made {SIZE[0] + 20} px wide and lifted so the kingdom's top fills the card.
  const r = d.querySelector('.pgm-svg').getBoundingClientRect();
  const k = {SIZE[0] + 20} / r.width;
  f.style.transform = `translate(${{-10 - r.left * k}}px, ${{-40 - r.top * k}}px) scale(${{k}})`;
  document.body.classList.add('ready');
}}, 4000);
</script></html>"""


def main():
    chrome = next(filter(None, map(shutil.which, ("google-chrome", "chromium", "chromium-browser"))), None)
    if not chrome:
        raise SystemExit("no google-chrome or chromium on the PATH")
    with tempfile.TemporaryDirectory() as tmp:
        for lang in TEXT:
            html, png = (os.path.join(tmp, lang + x) for x in (".html", ".png"))
            with open(html, "w", encoding="utf-8") as f:
                f.write(page(lang))
            subprocess.run([chrome, "--headless", "--user-data-dir=" + os.path.join(tmp, "profile"), "--hide-scrollbars",
                            "--allow-file-access-from-files", "--force-device-scale-factor=%d" % SCALE,
                            "--virtual-time-budget=12000", "--window-size=%d,%d" % (SIZE[0], SIZE[1] + 88),
                            "--screenshot=" + png, "file://" + html],
                           check=True, stderr=subprocess.DEVNULL, timeout=120)
            out = os.path.join(ROOT, "assets", "site", "card.jpg" if lang == "en" else f"card-{lang}.jpg")
            shot = Image.open(png).convert("RGB").crop((0, 0, SIZE[0] * SCALE, SIZE[1] * SCALE))
            shot.resize(SIZE, Image.LANCZOS).save(out, quality=88, optimize=True, progressive=True)
            print(os.path.relpath(out, ROOT), os.path.getsize(out))


main()
