/* js/saves.js — the save slots: four, like the game's profile screen, and free mode.
   Pure over a Storage-like object (getItem, setItem, removeItem): no DOM and no language.
   A slot is everything that describes one game —the build, the charms found, the Hunter's
   Journal, the Hall's marks, the lifeblood door, the rest of the 112% (js/completion.js), a
   half-done pantheon, the pinned build and the achievements marked by hand—;
   the preferences (language, screen, enemy) belong to whoever plays, not to the game, and
   aren't in it.
   Free mode (slot 0, FREE) is what shows while no save has been selected: the everything-unlocked
   sheet, to try builds, which is nobody's game. It's where the site starts, and it's where the
   data from before slots existed stays. It can be entered and left like a save, but not cleared.
   A save only comes from the game's file (importTo): an empty slot isn't entered, since a save
   is read on the site and never made or changed by hand (App.saveLock, js/app.js).
   The live keys (the ones every screen already reads and writes) always hold the ACTIVE slot,
   so nothing else has to know that slots exist. The inactive ones wait in SAVES_KEY as copies
   of those keys, raw strings copied as they were:
     { active: 2, slots: { "0": { "hollow.build": "v=1&nail=4…" }, "3": { "hollow.owned": "[…]" } } } */
(() => {
  'use strict';
  const HK = globalThis.HK || (globalThis.HK = {});

  const COUNT = 4;
  const FREE = 0;
  const SAVES_KEY = 'hollow.saves';
  const KEYS = Object.freeze(['hollow.build', 'hollow.owned', 'hollow.journal', 'hollow.hall',
    'hollow.bindings', 'hollow.progress', 'hollow.run', 'hollow.baseline', 'hollow.meta', 'hollow.prev', 'hollow.feats']);
  const SLOT_IDS = Array.from({ length: COUNT }, (_, i) => i + 1);
  const ALL_IDS = [FREE, ...SLOT_IDS];

  const get = (store, k) => { try { return store.getItem(k); } catch (e) { return null; } };
  const put = (store, k, v) => { try { if (v == null) store.removeItem(k); else store.setItem(k, v); } catch (e) { /* no storage */ } };

  // Any value → a snapshot: only the slot's keys, only strings.
  function cleanSnap(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const k of KEYS) if (typeof raw[k] === 'string') out[k] = raw[k];
    return out;
  }

  /* What's saved, valid: the active slot between 0 (free mode) and 4, and no copy of the active one.
     The text carries every other slot's game whole, and the screens ask which slot is active many
     times a render (App.saveLock), so it's parsed again only when it changes (as
     pharloom-calculator found, its #267). Each caller gets its own copy, to change as it likes. */
  let last = { text: null, active: FREE, slots: {} };
  function read(store) {
    const text = get(store, SAVES_KEY);
    if (text !== last.text) {
      let raw = null;
      try { raw = JSON.parse(text || 'null'); } catch (e) { raw = null; }
      const active = raw && ALL_IDS.includes(raw.active) ? raw.active : FREE;
      const slots = {};
      const from = raw && raw.slots && typeof raw.slots === 'object' ? raw.slots : {};
      for (const n of ALL_IDS) if (n !== active && from[n]) slots[n] = cleanSnap(from[n]);
      last = { text, active, slots };
    }
    const slots = {};
    for (const n of Object.keys(last.slots)) slots[n] = { ...last.slots[n] };
    return { active: last.active, slots };
  }
  const write = (store, saves) => put(store, SAVES_KEY,
    saves.active === FREE && !Object.keys(saves.slots).length ? null : JSON.stringify(saves));

  // The live keys, as a snapshot.
  function snapshot(store) {
    const out = {};
    for (const k of KEYS) { const v = get(store, k); if (v != null) out[k] = v; }
    return out;
  }
  // The live keys take the snapshot's values; those it doesn't carry are removed.
  function restore(store, snap) {
    for (const k of KEYS) put(store, k, Object.prototype.hasOwnProperty.call(snap, k) ? snap[k] : null);
  }

  /* Free mode and the four slots, each with its snapshot (the active one read from the live
     keys), or null if it's empty. Free mode is never empty: with no copy, it's the defaults. */
  function list(store) {
    const saves = read(store);
    return ALL_IDS.map((n) => ({ n, active: n === saves.active,
      snap: n === saves.active ? snapshot(store) : saves.slots[n] || (n === FREE ? {} : null) }));
  }

  /* Changes the active slot. The one you leave is copied out, the one you enter is copied in;
     free mode with nothing saved comes in with the defaults (everything unlocked). An empty slot
     isn't entered: a save only comes from the game's file (importTo). Returns whether anything
     changed. */
  function select(store, n) {
    const saves = read(store);
    if (!ALL_IDS.includes(n) || n === saves.active) return false;
    if (n !== FREE && !saves.slots[n]) return false;
    const next = saves.slots[n] || {};
    saves.slots[saves.active] = snapshot(store);
    delete saves.slots[n];
    saves.active = n;
    restore(store, next);
    write(store, saves);
    return true;
  }

  /* Clear Save, as in the game: the slot is left empty. The active one can't be empty, because
     it's the one the site is showing, so clearing it leaves you in free mode (with what free mode
     had). Free mode isn't a game: it's not cleared (Your game's two starting points already
     reset it). */
  function clear(store, n) {
    const saves = read(store);
    if (!SLOT_IDS.includes(n)) return false;
    if (n === saves.active) {
      restore(store, saves.slots[FREE] || {});
      delete saves.slots[FREE];
      saves.active = FREE;
    } else {
      if (!saves.slots[n]) return false;
      delete saves.slots[n];
    }
    write(store, saves);
    return true;
  }

  /* A game imported from the real one (js/savefile.js) goes into a slot, replacing whatever it
     held: into the live keys if it's the active one, into its copy if not. Not into free mode,
     which is nobody's game. */
  function importTo(store, n, snap) {
    if (!SLOT_IDS.includes(n)) return false;
    const saves = read(store);
    if (n === saves.active) restore(store, cleanSnap(snap));
    else { saves.slots[n] = cleanSnap(snap); write(store, saves); }
    return true;
  }

  /* The same game, read again because the real one saved (js/live.js): it replaces what the slot
     holds but the site's own keys, which a real save doesn't carry (a half-done pantheon and the
     pinned build). When the game itself changed, what it was is kept in hollow.prev (the game's
     keys and when that save was made, from hollow.meta), for "Since last time"
     (js/changes.js); a save that only moved the clock (a bench sat at with nothing new) keeps the
     previous one. Returns 'game' when the game changed, 'meta' when only the time, the geo or the
     save's moment did, and false when nothing did. The achievements marked by hand
     (hollow.feats, js/achievements.js) are the site's too: they're what the save can't tell. */
  const SITE_ONLY = Object.freeze(['hollow.run', 'hollow.baseline', 'hollow.feats']);
  const OWN = Object.freeze(['hollow.meta', 'hollow.prev']);
  const GAME = Object.freeze(KEYS.filter((k) => !SITE_ONLY.includes(k) && !OWN.includes(k)));
  const same = (a, b, k) => (a[k] == null ? null : a[k]) === (b[k] == null ? null : b[k]);
  function prevOf(was) {
    const snap = {};
    for (const k of GAME) if (was[k] != null) snap[k] = was[k];
    let saved = null;
    try { saved = (JSON.parse(was['hollow.meta'] || 'null') || {}).saved || null; } catch (e) { saved = null; }
    return JSON.stringify({ snap, saved });
  }
  function sync(store, n, snap) {
    if (!SLOT_IDS.includes(n)) return false;
    const saves = read(store);
    const was = n === saves.active ? snapshot(store) : saves.slots[n] || {};
    const next = cleanSnap(snap);
    for (const k of SITE_ONLY) { if (was[k] != null) next[k] = was[k]; else delete next[k]; }
    const game = !GAME.every((k) => same(was, next, k));
    if (!game && same(was, next, 'hollow.meta')) return false;
    if (game) next['hollow.prev'] = prevOf(was);
    else if (was['hollow.prev'] != null) next['hollow.prev'] = was['hollow.prev'];
    else delete next['hollow.prev'];
    if (n === saves.active) restore(store, next);
    else { saves.slots[n] = next; write(store, saves); }
    return game ? 'game' : 'meta';
  }

  /* The same save read again by today's code, from the copy the slot keeps (js/live.js games):
     a mark, a check or a count the site learned after the import shows as the game has it. Not a
     new save, so nothing is "since last time": the game's keys and hollow.meta are replaced, the
     site's own are kept, and hollow.prev is replaced only by its own save read again (prevSnap,
     the same moment as the one kept), else kept as it was. Only when the copy is the save the slot
     holds (the same moment and play time in hollow.meta). Returns whether anything changed.
     Ported from the sister site (its #67). */
  const parseObj = (v) => { try { const o = JSON.parse(v || 'null'); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } };
  const momentOf = (v) => { const m = parseObj(v) || {}; return JSON.stringify([m.saved ?? null, m.time ?? null]); };
  const prevMoment = (v) => { const p = parseObj(v) || {}; return p.saved ?? null; };
  function refresh(store, n, snap, prevSnap = null) {
    if (!SLOT_IDS.includes(n)) return false;
    const saves = read(store);
    const was = n === saves.active ? snapshot(store) : saves.slots[n];
    const next = cleanSnap(snap);
    if (!was || !was['hollow.meta'] || momentOf(was['hollow.meta']) !== momentOf(next['hollow.meta'])) return false;
    for (const k of SITE_ONLY) { if (was[k] != null) next[k] = was[k]; else delete next[k]; }
    delete next['hollow.prev'];
    if (was['hollow.prev'] != null) {
      const again = prevSnap ? prevOf(cleanSnap(prevSnap)) : null;
      next['hollow.prev'] = again && prevMoment(again) != null && prevMoment(again) === prevMoment(was['hollow.prev']) ? again : was['hollow.prev'];
    }
    if (KEYS.every((k) => same(was, next, k))) return false;
    if (n === saves.active) restore(store, next);
    else { saves.slots[n] = next; write(store, saves); }
    return true;
  }

  HK.saves = { COUNT, FREE, SAVES_KEY, KEYS, SITE_ONLY, GAME, SLOT_IDS, ALL_IDS, read, snapshot, list, select, clear, importTo, sync, refresh };
  if (typeof module !== 'undefined' && module.exports) module.exports = HK.saves;
})();
