# Hallownest Calculator — project instructions

A site for seeing **how each of the Knight's stats changes with each charm**. Spanish and English.
`README.md` is the short tour with screenshots; `docs/guide.md` explains everything on the page
(keep it up to date when the page changes); these are the rules for working on it.

## Where the knowledge is

Before touching anything, check whether it's already solved:

- **`design/`** — design. **`design/00-system.md` is the entry point**: the audit with the
  measured numbers, the proposed system and the plan by value/cost. Next to it, web best
  practices (`01-web.md`), the game's visual language with the measured palettes
  (`02-hollow-knight.md`) and the competition (`03-competition.md`). **Read it before any
  visual change.**
- **`kb/`** — combat: the 49 bosses, the health of 136 enemies, Godhome, the Colosseum and builds.
  Combat questions are answered from here, without going back to the wiki. **`js/enemies.js`
  comes from here**, and that one is part of the site: the combat simulator's 180 entries. If
  you correct a number in `kb/`, correct it there too. The same goes for `js/pantheons.js`, the
  five Pantheons room by room, and `js/hall.js`, the 44 statues of the Hall of Gods.
  `kb/achievements.md` is the study of the 63 achievements (what each needs, the exclusive and
  missable ones, each subject's page on the two wikis): `GUIDE` in `js/achievements.js` (each
  plate's Map pin) comes from it, and a fact corrected in one is corrected in the other.
  `js/journal.js` (the Hunter's Journal: the combat picker and your game's book) doesn't come
  from `kb/`: `npm run journal` generates it from the two wikis and the dump of the game's texts
  (for what the wikis don't carry cleanly), and it isn't edited by hand. Its marking rules are
  in `js/hunter.js`. The same goes for `js/rooms.js` (`npm run rooms`; its `DOORS`, the doors
  between rooms, are what the Knight walks on the map, `js/app-knight.js`) and `js/collectibles.js`
  (`npm run collectibles`): generated from the community's randomizer data and the game's
  texts, never edited by hand, and `js/requires.js` (`npm run requires`): what each place needs,
  the randomizer's logic solved for the plain game (its keys named in `js/needs.js`, by hand). And `js/map.js` with `assets/map/`: the game's own map, drawn
  from its files by `tools/extract-map.py` (Python + UnityPy, with the game installed; once per
  game patch). The same goes for `js/benches.js` with `assets/benches/`, each bench as the game
  draws it (`tools/extract-benches.py`), and `js/scene-objects.js` with `assets/world/`, what
  each room holds for the Map: enemies, secrets, geo, totems, tablets (`tools/extract-scenes.py`).
  And `js/map-walk.js` (`npm run walk`, `tools/extract-walk.js`, from `assets/map/rooms-full.png`):
  the ground each room's drawing covers and what crossing it costs, which `js/walk.js` walks
  (the Knight's way from bench to bench: corridors, doors, stags, trams and lifts).
  `js/achievements.js` with `assets/achievements/` too: the game's 63 achievements, their icons
  extracted by `tools/extract-achievements.py`, which also fails if the module's keys or hidden
  flags stop matching the game's list (its rules are written by hand, their thresholds read from
  the game's code). Its `STEAM` map (which bit of Steam's stats file is which achievement) is
  checked by `npm run check-steam` against the schema Steam writes on this PC; `js/steam.js`
  reads the account's file.
  `assets/hud/mask-pieces-*.png` and `vessel-pieces-*.png` too: the Inventory's mask and vessel
  with each count of shards and fragments in place, Progress's pips (`tools/extract-pieces.py`).
  `js/hornet-moves.js` with `assets/hornet/` too: Hornet's moves from Silksong's own sprites
  (`tools/extract-hornet.py`), for the sister site's link, `js/app-sister.js` (shown since the
  sister was published: `SISTER = true`).
  `js/people.js`, the characters' meetings, was read by hand from the game's scenes.
  **Every mark of the Map goes where the game would put it**: a point of a scene by the game's
  own rule (its compass's, `GameMap`: `js/walk.js mapPoint`, `BOXES` in `js/map.js`), on the
  mark's own object (`MARKS`, from `tools/extract-map.py`: the save's object for a collectible,
  the rest picked in its `HAND`, each with why), except what the game's map pins itself (grubs,
  roots, stations, flames, graves: its own pin, as many drawings aren't to their scene's
  scale). A mark in the wrong place is fixed there, by
  finding its object, not by moving the pin. `js/map-fixes.js` is for the rooms drawn too
  stylised for any scale (52 fixes, kept by Albert's choice on 15 Oct 2026): written by the Map's **admin mode** (`#view=map&admin=1`,
  dragging the pin; `npm run admin` serves the site and saves it, `tools/admin.js`), never by
  hand. `debug-marks.html` lists how every mark is placed and shows what a change moved.

Neither folder is part of the page: `index.html` doesn't load them.

## Hard constraints

- **No framework and no build.** `index.html` loads **forty-six classic scripts**, not modules.
  The page is `js/app.js` (the core) and one script per screen (`js/app-*.js`), sharing the
  `HK.app` object, and `js/app-boot.js` starts it; the rules for sharing are in `js/app.js`'s header.
  Plus Footworn's (`async`, external; github.com/betorzdev/footworn), the visit counter: the
  site has to work the same without it, so its events go through `track()` in `js/app.js`,
  which does nothing if it's missing.
- **Each script and stylesheet carries its version** (`?v=<hash>`, written by `npm run pages`,
  never by hand): GitHub Pages caches each file 10 minutes on its own, and without it a deploy
  could mix an old file with a new one. A new script goes into `index.html` without `?v=`.
  Each part `render()` paints, and each loader at boot, goes through `safely()` (`js/app.js`):
  one that throws mustn't leave the page without a screen.
- **The site has to work over `file://`** (opening `index.html` with a double click). Everything
  else follows from that: ES modules and `fetch()` are blocked by the opaque origin, so **data
  travels in `.js` files with an assignment, never in `.json`**. If `kb/data/hp.json` ever goes
  into the site, it goes in as `js/enemies.js`, not with a `fetch`.
- **`localStorage` always wrapped in `try/catch`**: over `file://` its behaviour is undefined and
  access can throw.
- **Every colour, typeface and spacing value comes from `css/tokens.css`.** No loose values.
- **Every visible string carries its `{ es, en }` pair**, and the engine receives the language:
  `compute(state, lang)`. The maths never depends on the language.
- **The numbers come from `hollowknight.wiki`**, with the game's rounding (half to the even
  integer). The rules are in `docs/guide.md` and the odd cases are noted where they're used.
- **The repo is written in English**: code, identifiers, comments, tests, docs (`design/`,
  `kb/`) and commit messages. Only the site's Spanish side is Spanish: the `es` of each
  `{ es, en }` pair and the Spanish texts the tests and the smoke test check.

## Translations

**Nothing is translated by hand.** Every visible string carries `{ es, en }` and comes from a
source, in this order. `npm run text -- "Shade Cloak"` searches the first one; `--key CHARM_NAME_`
lists by key; `--audit` cross-checks every game name the site carries against its text.
An element that shows only a game name carries `${NT}` (`translate="no"`), so a browser
translator leaves it as the game says it.

1. **The game's text**: the dump of its TextAssets, `kb/data/all_text.json` (downloaded the
   first time, pinned to patch 1.5.12620). Charms `CHARM_NAME_*`, items and abilities
   `INV_NAME_*`, Journal entries `NAME_*`, areas and boss titles `<X>_SUPER` + `<X>_MAIN`,
   charm screen labels `CHARM_TXT_*`, Godhome `GG_S_*`, `UI_CHALLENGE_*`, `UI_BINDING_*`,
   `CHALLENGE_UI_LEVEL*`, and the Hunter's Journal `ENCOUNTERED`, `KILL_COUNT_*`, `HUNTER_*`.
   **It's copied as is**: its capitalisation («Aguijón Onírico», «Escudo Onírico») and its
   typos («Guardian Furioso», «estas empezando»). Curly quotes become straight. **Leave the key
   in a comment next to the string** (`// CHARM_TXT_EQUIPPED`): `--audit` checks those.
2. **The English wiki**, the `ESname` in the page's `{{Localisation}}` block
   (`https://hollowknight.wiki/w/<Page>?action=raw`), for what the game doesn't name anywhere
   (Absolute Radiance, Brothers Oro & Mato, Godhome, Hall of Gods).
3. **The Spanish wiki** (`hollowknight.fandom.com/es`), only for what the game doesn't name:
   the bosses' attacks (in bold under «Comportamiento y tácticas») and the Zotelings of «La
   Eterna Disputa». They're fan names: the same attack on two bosses carries the same name,
   and a wiki typo does get corrected («Machaque de aguija» → «aguijón»).
4. **With no source**, it stays in English and that's noted in the comment.

What the site says and the game doesn't **is written for the context**, not word for word:
the two languages say the same thing in their own way («Golpes hasta morir» / "Hits until you
die", «ahora sí» / "now on"). A label that copies an element of the game carries its text
(«Equipado», «Sobrecarga», «Muescas», «Armonía»); in prose the adjective will do («te dejaría
sobrecargado»). A game name inside a sentence goes as in the game. Numbers: Spanish «50 %» and
«0,25 s»; English "50%" and "0.25 s", as the engine's `pct()` and `num()` do. The `{x}`
placeholders are the same in both languages. `npm test` catches Spanish accents or words in the
English and mismatched placeholders; `npm run text -- --audit`, a game name that doesn't say
what the game says.

## When you finish

`.claude/` carries this as skills: `/finish` runs what follows (and looks back on the session for
a new skill or hook), `look` drives headless Chrome, `orchestrate` hands several tasks to agents, `design-round` runs a design decision through a variants page, `strings` sources every visible string. A
hook refuses hand edits to the generated files and names the command that regenerates them.

- `npm test` — `node --test`, no dependencies. `test/i18n.test.js` fails if a Spanish accent
  slips into the English or a string is left untranslated. If you've touched game names,
  `npm run text -- --audit`.
- If you've touched `js/savefile.js` or `js/completion.js` and have a folder of real saves,
  `npm run check-pack -- <folder>`: the site's 112% must equal the game's in every one.
- If you've touched `index.html`, `tools/pages-text.js` or anything in `js/` or `css/`,
  `npm run pages`: the site's other pages (`es/`, one per search intent in each language: `map/`,
  `es/mapa/`… see `design/12-seo.md`) and `sitemap.xml` are generated from it, every page's
  scripts and stylesheets carry their content's version (`?v=`, so a deploy can't mix a cached
  file with a new one), and `test/pages.test.js` fails if one is behind.
- To see a screen with a real save (or Free mode) in headless Chrome, console errors counted and
  full-height screenshots taken:
  `npm run drive -- --save <user#.dat> --view home,map --width 1440,390 --out <dir>`
  (`tools/drive.js`; its header has the options: `--prev` for "Since last time", `--slot` for an
  old slot's keys, `--lang`, `--eval`, `--port`). It seeds the slot through the site's own code
  and exits 1 on a console error. Over `file://`, no flags needed.
- If the Map's sheets (`assets/map/`) change, `npm run clean-map` redraws `map/hallownest-map.png`,
  the whole Map as one picture with no marks (needs Chrome).
- To measure how long the page takes to load, to change tab or to move round the Map (headless
  Chrome, a desktop and a slowed phone, Free mode or real saves): `npm run perf` (`tools/perf.js`,
  its header has the options). A change made for speed carries its numbers, before and after.
- To look at the page: `debug-smoke.html` drives the site and writes the result; `debug.html`
  sets the preferences for screenshots; `debug-overflow.html` lists what spills past the width; `debug-benches.html` shows every bench
  of Your game with the Knight on it (`?seat=1` marks the seat);
  `debug-since.html` lists every row «Since last time» can show, which has no picture, and at
  which widths a name runs into its tag;
  `debug-walk.html` plays the Knight's walk between two benches you tap, with the way drawn;
  `debug-marks.html` lists every mark of the Map and how it's placed (its object, a game pin, a
  door, its room's middle, a hand fix) and, with *Keep as before* (or `?keep=1`) before a change,
  shows each mark that moved on the game's map, before and after;
  `debug-map.html` draws the whole Map and a click on a room locks, sketches or unlocks it (Shift:
  its second drawing), to check that every state fits its neighbours (no iframe: works over `file://`);
  `debug-hover.html` tests the mouse behaviour, and has to be run with
  `--blink-settings=primaryHoverType=2,primaryPointerType=4,availableHoverTypes=2,availablePointerTypes=4`
  (without it, headless Chrome behaves as touch).
  Headless Chrome crops below 500 px wide, so they run inside an iframe and need
  `--allow-file-access-from-files`.

## Things that are easy to get wrong without checking

Measured on the sprites in `assets/hud/` and on official screenshots:

- **The game's soul is white** (`soul.png` = `#ECECEC`, 0% saturation), not cyan.
- **The saturated cyan is lifeblood** (`mask-lb.png` = `#63BDD7`), and it already has its own token.
- **Geo isn't gold** (`#E2EBDE`) and **overcharm is purple** (`#BA7DAE`), not red.
- **The game's map screen isn't parchment**: it's black with each region in a pale, desaturated
  tint. It's a ready-made accent system, and it's above 12:1 contrast.

From the Hunter's Journal (the wiki's table, `js/hunter.js`):

- **The game's total isn't 164**: it starts at the **146** the Hunter's Mark requires and goes
  up with each optional entry you encounter, up to 164.
- **The entry is added with the first defeat**: encountered leaves K−1 at most, and the 45
  single-defeat ones are yes or no.
- **Flukemunga**: one is enough for the Mark (the wiki says so; not checked in the game).

- **A picture from the game is never drawn larger than its own pixels**, only at its size or
  smaller: a charm's sprite is 123 to 138 px wide and a Journal portrait 84, and a card that
  showed one at 260 would blur it. Size its box in CSS px from the file's width, not from the
  layout's room.

The accent is already decided (`design/00-system.md`, §3): **it doesn't decorate data**. The
figures go in bone and `--accent` only marks what responds to the finger. And **numbers don't go
in Cinzel**: it's a capital with no real lowercase, so they go in `--font-num` with tabular figures.
