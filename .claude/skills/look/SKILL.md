---
name: look
description: Look at the hallownest-calculator page with headless Chrome — the smoke test, screenshots at any width, the mouse path, animations, the debug-*.html harnesses — with the quirks of this machine that otherwise look like app bugs. Use to verify any visible change, run the smoke test, or take screenshots.
---

# Looking at the page headless

`google-chrome` is at `/usr/bin/google-chrome`. Every harness lives in the project folder and
needs `--allow-file-access-from-files` (without it the first `f.contentDocument` throws and the
harness dies silently, leaving its placeholder). Screenshots go to the scratchpad; read the PNG
to actually look at it.

## With a real save: `npm run drive`

For a screen with a save loaded (or Free mode), full-height, console errors counted, no
`debug.html` iframe and no `--allow-file-access-from-files` (it runs over `file://` and crops
nothing, phones included):

```
npm run drive -- --save "<folder>/user4.dat" --view home,map,inventory --width 1440,390 \
  --lang en --port 9453 --out <scratchpad>
```

One line per screen (`view width lang errors screenshot`), exit 1 on a console error or a screen
that isn't the one asked for. Views: home, inventory, progress, map, journal, godhome, charms,
fight, saves. `--prev <older .dat>` fills "Since last time"; `--slot <json>` seeds an old slot's
keys; `--eval <js>` runs a click before the shot; `--verbose` prints the errors. Give each agent
its own `--port` (never 9333). It kills its Chrome at the end. The real saves are in
`~/Downloads/112_GM_qofom/` (`112% (GM)/<n> - <bench>/user4.dat`).

## Smoke test

```
google-chrome --headless --allow-file-access-from-files --virtual-time-budget=90000 \
  --dump-dom "file://$PWD/debug-smoke.html"
```

With a smaller budget the output never arrives. **Known FAILs at HEAD, not regressions:** the
3 `[held]` checks (Inventory inert, Progress lead, Journal howto), «Purity's plate warns that it
rules out Happy Couple» (seen 16 Oct 2026) and «the Knight moved along the bar…» / «the Knight
is on the bar…» (flaky, about 1 run in 3). Anything else that fails is
yours: compare with `git stash` if unsure.

## Screenshots

`debug.html` sets the prefs and opens the site in an iframe of the asked width; its header
comment lists the parameters (`w`, `h`, `top`, `lang`, `view`, `tab`, `foe`, `hash`, `ls`…).

```
google-chrome --headless --hide-scrollbars --allow-file-access-from-files \
  --virtual-time-budget=6000 --window-size=1440,988 --screenshot=<scratchpad>/x.png \
  "file://$PWD/debug.html?w=1440&h=900&view=..."
```

- **The bottom ~88 px of `--window-size` are always black**: add 88 to the height you need.
- **Below 500 px wide** the capture crops instead of reflowing: only through `debug.html?w=390`, never `--window-size=390,…`.
- **Tall iframes (≳2500 px) go black past the fold**: shift with `top=` (negative `marginTop`), `scrollTo` doesn't repaint.
- **`&ls=` breaks through Chrome's command line** on this machine: the build's `%26` arrives as `&` and breaks the JSON. Load the save from a `.js` harness, or use `npm run drive`.
- The README builds and their parameters: memory `readme-screenshots`.

## Mouse vs touch

Headless reports a coarse pointer, so the site takes its touch path. For hover, add
`--blink-settings=primaryHoverType=2,primaryPointerType=4,availableHoverTypes=2,availablePointerTypes=4`
(needed by `debug-hover.html` and `debug.html?hover=`).

## Animations

Under `--virtual-time-budget` neither `requestAnimationFrame` nor CSS/Web Animations advance;
`setTimeout` does. To check an animation (the Knight's walk, a transition) drive Chrome in real
time over CDP (`--remote-debugging-port`, Node's WebSocket), modelled on `tools/trailer/render.js`.

## Other harnesses

`debug-overflow.html` (what spills past the width), `debug-benches.html` (`?seat=1`),
`debug-since.html`, `debug-walk.html`, `debug-map.html` (lock/sketch/unlock rooms),
`debug-marks.html` (how every mark of the Map is placed; `?keep=1` on a run before a change and
the same `--user-data-dir` on the run after show what moved),
`debug-hover.html` (with the mouse flags). See CLAUDE.md, "When you finish".

## Writing a harness

- Stub `prompt` in the iframe (`w.prompt = () => null`): it hangs `--dump-dom` forever.
- No top-level `const top`, `name`, `status`, `parent`, `self`, `length`: they collide with `window` and kill the script silently.
- Keep it inside the project folder: from outside, errors arrive as opaque «Script error.».

## In a git worktree

`kb/data/all_text.json` is git-ignored, so a new worktree hasn't got it and `npm test` fails
(`test/savefile.test.js`, `test/achievements.test.js`): symlink it from the main tree. The
game extractors run in a `uv venv` with UnityPy; `tools/extract-scenes.py` also needs
`TypeTreeGeneratorAPI` (`ImportError: TypeTreeGeneratorAPI isn't installed!` otherwise). A PlayMakerFSM's
typetree doesn't parse (`read_str out of bounds`): read its raw data's length-prefixed strings
(`tools/extract-scenes.py pd_bool`), and its GameObject's path id from bytes 4–12.
