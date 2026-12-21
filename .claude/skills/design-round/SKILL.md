---
name: design-round
description: Run one round of a design decision on this site - look at the screen as it is and at the sibling's, draw the options in a design/NN-*.html page, and let Albert pick with the option selector. Use when asked to redesign, rethink or retouch a screen or a piece of the page, or to "draw options".
---

# A design round

The knowledge is in `design/00-system.md` (the system and the plan), `design/01-web.md` (the
rules), `design/02-hollow-knight.md` (the game's measured visual language) and the earlier
decisions in `design/README.md`'s table. Read what bears on the screen first; a decision already
taken there is carried over, not reopened.

1. **Look at the site as it is.** Screenshots at 1440 and 390 px, headless Chrome (the `look`
   skill has the quirks: `debug.html?w=390` for phones, the bottom 88 px black). With a real
   save, console errors counted and full-height shots:
   `npm run drive -- --save <user#.dat> --view <v> --width 1440,390 --out <scratchpad>`
   (`tools/drive.js`). Read the code behind it (`css/`, `js/app-<screen>.js`).
2. **Think it through** against `design/01-web.md` and `design/02-hollow-knight.md`: the game's
   own screen for the same thing, the measured palettes, the accent rule (it doesn't decorate
   data; numbers never in Cinzel).
3. **Look at the sibling**, `../pharloom-calculator/`, in **both states**: with a save loaded and
   in Free mode (its screens are editable there, and that look counts), plus its `design/` rounds.
4. **Draw the options** in `design/NN-<name>.html`, NN the next free number (from the names cited
   in `design/README.md` and `design/*.md`, not from `ls`; with parallel agents, the orchestrator
   hands out the numbers). Copy the frame of the latest variants page (`<base href="../">`,
   `css/tokens.css` + the real CSS, the real engine and sprites). Real data from a save, not
   invented; every value from the tokens. **In English**: the site captured with `--lang en`, the
   bar's rows, labels and notes in English. The bottom bar:
   - one numbered row per open decision (1, 2, 3...), one lettered button per option (A, B,
     C...), the recommended one marked ★, every decision switchable live, not only the layout;
   - rows that only change the preview (save, width, tab) carry no number or letter;
   - the choice in the URL (`?v=b&w=390`).
   A threads or forks drawing is measured from real rows and checked aligned at 1440 and 390.
   Screenshot every option at 1440 and 390 (headless, mind the phone crop) and fix what's broken
   before reporting.
5. **Propose with the option selector**, never plan mode (it blocks every running agent, and
   leaving it asks Albert for permission). Open the page in the browser (`xdg-open <path>`), name
   its file in the question, and start each question with one line on what is being chosen.
   Options keep the page's letters, recommended first. If Albert likes none, draw a second round
   (`NNb`) with what he did pick fixed in place. Every design decision goes through a page, even a
   "fix" that changes a look; only purely technical choices may be asked without one.
6. **Build what was decided.** Then add the decision to `design/README.md`'s table (options,
   choice, date). Don't commit a variants page unless it records a decision; otherwise delete it
   once built. Close with `/finish`.
