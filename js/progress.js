/* js/progress.js — what a game has beyond the Knight's numbers: a slot's hollow.progress.
   Pure: no DOM and no language. The build, the charms found, the Journal, the Hall and the door
   have their own keys; this one keeps the rest, as the game's playerData says it:
     ids     what you have or have done, only those: equipment and key items, the Dreamers, the
             Colosseum's trials, the pantheons cleared… (IDS, each with where the save says it)
     counts  what you carry, numbers: geo, essence, the loose mask shards and vessel fragments,
             pale ore, rancid eggs, simple keys, the four relics and the geo in Millibelle's bank
     found   the collectibles you have (js/collectibles.js): each grub, shard, relic, root…
     bench   the room of the bench you'd wake up at (its area: js/rooms.js)
     away    yes when that place isn't a bench: the save wakes you where a dreamer lay (see fromSave)
     shade   where your shade waits and the geo it carries, or null: its room, its place in the
             room's scene (sx, sy: shadePositionX/Y) and x, y on the game's map (shadeMapPos,
             which the game sets to the room's middle: GameMap.PositionCompass)
     gate    where your Dreamgate is, or null: its room, sx, sy (dreamGateX/Y) and x, y on the map
             (dreamgateMapPos, the room's middle too)
     statues the Hall of Gods' statues unlocked (statueState<X>.isUnlocked: the boss beaten in the
             kingdom), or null when it isn't known (no save): then none is shown locked
     markers the markers you've placed on the game's map (placedMarkers_r/b/y/w: its Shell,
             Scarab, Token and Gleaming markers), each with its colour and x, y on the map
     alts    the map's rooms whose second drawing the world already shows (ALTS)
     mapped  the rooms you know: the ones you've been to (scenesVisited) and the ones the Quill
             has drawn (scenesMapped). The map draws them whole; the game only would with the
             area's map bought, but the site's map is for seeing where you've been
   Everything is marked by hand as well, like the Journal; a save linked to the game overwrites
   it on every bench. bench and shade only come from a save. The 112% is counted in
   js/completion.js. */
(() => {
  'use strict';
  const HK = globalThis.HK || (globalThis.HK = {});
  const CO = HK.collectibles || require('./collectibles.js');
  const SO = HK.sceneObjects || require('./scene-objects.js');
  const PE = HK.people || require('./people.js');
  /* What the Map follows of the rooms (js/scene-objects.js), as "scene|name": what breaks and
     stays broken and the geo chests (opened), and the geo rocks (rocks). Not a mask the save
     forgets (its keep is 0: it covers again once you step out); a passage broken from its other
     room is opened by its playerData bool (its keep), as its own bool never turns true. */
  const keysOf = (list, at) => Object.entries(list).flatMap(([sc, rows]) => rows.map((r) => sc + '|' + r[at]));
  const SECRETS_KEPT = Object.fromEntries(Object.entries(SO.SECRETS).map(([sc, rows]) => [sc, rows.filter((r) => r[4] !== 0)]));
  const OPENED = [...keysOf(SECRETS_KEPT, 1), ...keysOf(SO.CHESTS, 0)], OPENED_SET = new Set(OPENED);
  const OPENED_BY = Object.fromEntries(Object.entries(SO.SECRETS).flatMap(([sc, rows]) => rows
    .filter((r) => typeof r[4] === 'string').map((r) => [sc + '|' + r[1], r[4]])));
  const ROCKS = keysOf(SO.ROCKS, 0), ROCKS_SET = new Set(ROCKS);
  const FOUND = CO.ITEMS.map((it) => it.id);

  const doorDone = (n) => (pd) => {
    const st = pd['bossDoorStateTier' + n];
    return !!st && typeof st === 'object' && !!st.completed;
  };
  // A fragile charm given to the Divine and not yet back unbreakable: it's gone meanwhile.
  const withDivine = (gave, unbreakable) => (pd) => !!pd[gave] && !pd[unbreakable];
  // One broken by dying with it on (brokenCharm_<n>): you have it, but it can't be worn until
  // Leg Eater repairs it (wiki, "Fragile Heart"). An unbreakable one never is.
  const broken = (n, unbreakable) => (pd) => !!pd['brokenCharm_' + n] && !pd[unbreakable];

  /* id → the playerData bool that says it, or a test. The order is the one they're shown in. */
  const IDS = Object.freeze({
    // Equipment (the 112%'s, two points each) and the rest of the inventory's abilities.
    'mantis-claw': 'hasWalljump', 'monarch-wings': 'hasDoubleJump', 'crystal-heart': 'hasSuperDash',
    'isma-tear': 'hasAcidArmour', 'kings-brand': 'hasKingsBrand', 'dreamgate': 'hasDreamGate',
    'lumafly-lantern': 'hasLantern',
    // Key items. A key stays found once used.
    'city-crest': (pd) => !!pd.hasCityKey || !!pd.openedCityGate, 'shopkeepers-key': (pd) => !!pd.hasSlykey || !!pd.gaveSlykey,
    'elegant-key': (pd) => !!pd.hasWhiteKey || !!pd.usedWhiteKey, 'love-key': (pd) => !!pd.hasLoveKey || !!pd.openedLoveDoor,
    'tram-pass': 'hasTramPass',
    // Picked up, and only on the Map: the Collector's Map puts the grubs' pins on the game's map.
    'collectors-map': 'hasPinGrub', 'hunters-journal': 'hasJournal',
    // The Dream Nail's two steps after finding it.
    'dream-awakened': 'dreamNailUpgraded', 'seer-ascended': 'mothDeparted',
    // Bosses the Journal can't tell apart: it has one Hornet for her two fights.
    'hornet-sentinel': 'hornetOutskirtsDefeated',
    // Three dream bosses with no Journal entry of their own: only the game's flag says they fell.
    'failed-champion': 'falseKnightDreamDefeated', 'soul-tyrant': 'mageLordDreamDefeated',
    'lost-kin': 'infectedKnightDreamDefeated',
    'monomon': 'monomonDefeated', 'lurien': 'lurienDefeated', 'herrah': 'hegemolDefeated',
    'trial-warrior': 'colosseumBronzeCompleted', 'trial-conqueror': 'colosseumSilverCompleted',
    'trial-fool': 'colosseumGoldCompleted',
    'banishment': 'destroyedNightmareLantern',
    'godtuner': 'hasGodfinder',
    // The door keeps the bindings (hollow.bindings); whether a pantheon was cleared at all, here.
    'pantheon-master': doorDone(1), 'pantheon-artist': doorDone(2), 'pantheon-sage': doorDone(3),
    'pantheon-knight': doorDone(4), 'pantheon-hallownest': doorDone(5),
    'divine-heart': withDivine('gaveFragileHeart', 'fragileHealth_unbreakable'),
    'divine-greed': withDivine('gaveFragileGreed', 'fragileGreed_unbreakable'),
    'divine-strength': withDivine('gaveFragileStrength', 'fragileStrength_unbreakable'),
    'broken-heart': broken(23, 'fragileHealth_unbreakable'), 'broken-greed': broken(24, 'fragileGreed_unbreakable'),
    'broken-strength': broken(25, 'fragileStrength_unbreakable'),
    // The tram lines, open once you've gone through their doors with the Tram Pass: the stations
    // of each line are shown open on the map.
    'tram-upper': (pd) => !!pd.openedTramRestingGrounds || !!pd.tramOpenedCrossroads,
    'tram-lower': (pd) => !!pd.openedTramLower || !!pd.tramOpenedDeepnest,
    // Kingsoul's two halves (the White Fragments), each where it's picked up: the left from the
    // White Lady, the right from the Pale King's body. Kept once they've joined (royalCharmState 3).
    'queen-fragment': 'gotQueenFragment', 'king-fragment': 'gotKingFragment',
    // What only the achievements read (js/achievements.js): the characters' endings, and the game's.
    'salubra-blessing': 'salubraBlessing', 'zote-dead': 'zoteDead', 'nailsmith-slain': 'nailsmithKilled',
    'nailsmith-spared': 'nailsmithSpared', 'quirrel-farewell': 'quirrelEpilogueCompleted', 'mourner-flower': 'xunRewardGiven',
    // Mister Mushroom met in his seven places: his state goes from 1 (none yet) to 8.
    'mushroom-seven': (pd) => int(pd.mrMushroomState) >= 8,
    // The Hollow Knight fallen (the first two endings, and the third's first half) and the Radiance.
    'ending-vessel': 'killedHollowKnight', 'ending-radiance': 'killedFinalBoss',
  });
  const ID_LIST = Object.keys(IDS);

  /* id → [the playerData int, the most there can be]. The shards and fragments are the loose
     ones: the fourth shard makes a mask and the third fragment a vessel, and they go back to 0.
     The relics' maximum is how many there are in the kingdom, the eggs' what the wiki counts
     ("Rancid Egg": 80 from Tuk and 21 elsewhere). */
  const COUNTS = Object.freeze({
    geo: ['geo', 9999999], essence: ['dreamOrbs', 9999],
    shards: ['heartPieces', 3], fragments: ['vesselFragments', 2],
    'pale-ore': ['ore', 6], 'rancid-egg': ['rancidEggs', 101], 'simple-key': ['simpleKeys', 4],
    'wanderers-journal': ['trinket1', 14], 'hallownest-seal': ['trinket2', 17],
    'kings-idol': ['trinket3', 8], 'arcane-egg': ['trinket4', 4],
    bank: ['bankerBalance', 9999999],
  });
  const COUNT_LIST = Object.keys(COUNTS);

  const int = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 0);
  const clamp = (id, v) => Math.max(0, Math.min(COUNTS[id][1], int(v)));
  const SCENE = /^[A-Za-z0-9_]{1,64}$/;
  const scene = (s) => (typeof s === 'string' && SCENE.test(s) && s !== 'None' ? s : '');

  const EMPTY = Object.freeze({ ids: [], counts: {}, found: [], bench: '', away: false, shade: null, gate: null, statues: null, mapped: [], markers: [], alts: [],
    opened: [], rocks: [], met: [] });
  /* The map's rooms with a second drawing (js/map.js, a room's alt), and when the game swaps it
     in (its FSM map_altsprite): Dirtmouth's lift to Crystal Peak once you've been there, and
     three ways in Deepnest and Kingdom's Edge once they're open. (pd, sceneData's picked set) → yes. */
  const ALTS = Object.freeze({
    Town: (pd) => !!pd.visitedMines10,
    Deepnest_East_01: (pd) => Array.isArray(pd.scenesVisited) && pd.scenesVisited.includes('Hive_03_c'),
    Deepnest_01: (pd) => !!pd.deepnestBridgeCollapsed,
    Deepnest_03: (pd, picked) => picked.has('Deepnest_03|Breakable Wall'),
  });
  // The game's four markers, by the letter of their playerData list, six of each at most.
  const MARKERS = ['r', 'b', 'y', 'w'];
  // A point on the game's map, in its units (js/map.js), or null.
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1000 ? Math.round(v * 1000) / 1000 : null);
  const point = (o) => { const x = num(o && o.x), y = num(o && o.y); return x === null || y === null ? null : { x, y }; };
  // A place in a scene, in its own units (sx, sy), or nothing.
  const inScene = (x, y) => { const sx = num(x), sy = num(y); return sx === null || sy === null ? {} : { sx, sy }; };

  /* Anything → a valid progress: the known ids once each in IDS's order, the known counts
     clamped (a 0 isn't kept), the known collectibles in the catalogue's order, a room name for
     the bench, and the shade with its room and geo. */
  function normalize(raw) {
    const o = raw && typeof raw === 'object' ? raw : {};
    const ids = Array.isArray(o.ids) ? ID_LIST.filter((id) => o.ids.includes(id)) : [];
    const found = Array.isArray(o.found) ? FOUND.filter((id) => o.found.includes(id)) : [];
    const counts = {};
    const c = o.counts && typeof o.counts === 'object' ? o.counts : {};
    for (const id of COUNT_LIST) { const v = clamp(id, c[id]); if (v) counts[id] = v; }
    const s = o.shade && typeof o.shade === 'object' ? o.shade : null;
    const shade = s && scene(s.scene) ? { scene: scene(s.scene), geo: Math.max(0, int(s.geo)), ...point(s), ...inScene(s.sx, s.sy) } : null;
    const g = o.gate && typeof o.gate === 'object' ? o.gate : null;
    const gp = g && point(g);
    const gate = g && scene(g.scene) && gp ? { scene: scene(g.scene), ...gp, ...inScene(g.sx, g.sy) } : null;
    const mapped = Array.isArray(o.mapped) ? [...new Set(o.mapped.map(scene).filter(Boolean))].slice(0, 800) : [];
    const statues = Array.isArray(o.statues) ? [...new Set(o.statues.filter((x) => typeof x === 'string' && /^[a-z0-9-]{1,40}$/.test(x)))] : null;
    const markers = Array.isArray(o.markers)
      ? o.markers.map((m) => (m && MARKERS.includes(m.c) && point(m) ? { c: m.c, ...point(m) } : null)).filter(Boolean).slice(0, 24) : [];
    const alts = Array.isArray(o.alts) ? Object.keys(ALTS).filter((k) => o.alts.includes(k)) : [];
    // The rooms' state and the characters met: only what's known, each once.
    const known = (list, set) => (Array.isArray(list) ? [...new Set(list.filter((k) => set.has(k)))] : []);
    const opened = known(o.opened, OPENED_SET), rocks = known(o.rocks, ROCKS_SET), met = known(o.met, new Set(PE.FLAGS));
    const bench = scene(o.bench);
    return { ids, counts, found, bench, away: !!(bench && o.away), shade, gate, statues, mapped, markers, alts, opened, rocks, met };
  }

  /* Which collectibles a save says you have (js/collectibles.js, `how`). sd is the save's
     sceneData: a thing picked up from the floor is its room's object, activated. */
  // sceneData's objects taken or broken, as "scene|object".
  function pickedOf(sd) {
    const picked = new Set();
    const items = sd && Array.isArray(sd.persistentBoolItems) ? sd.persistentBoolItems : [];
    for (const x of items) if (x && x.activated && typeof x.sceneName === 'string' && typeof x.id === 'string') picked.add(x.sceneName + '|' + x.id);
    return picked;
  }
  function detect(pd, sd) {
    const picked = pickedOf(sd);
    const list = (k) => (Array.isArray(pd[k]) ? pd[k] : []);
    const flames = list('scenesFlameCollected'), roots = list('scenesEncounteredDreamPlantC');
    /* Once the Troupe's ritual is over, every flame was taken, whatever the lists say now. Not once
       it's banished (grimmChildLevel 5): the flames left then were never taken. */
    const ritualDone = int(pd.grimmChildLevel) === 4 || !!pd.killedNightmareGrimm;
    const has = (it) => {
      const [t, a, b] = it.how;
      if (t === 'o') return picked.has((b || it.scene) + '|' + a);   // b: the room the save keeps it under
      if (t === 'pd') return !!pd[a];
      if (t === 'seer') return !!pd['dreamReward' + a];
      if (t === 'grubs') return picked.has('Crossroads_38|Reward ' + a) || int(pd.grubRewards) >= a;
      if (t === 'root') return picked.has(it.scene + '|Dream Plant') || roots.includes(it.scene);
      if (t === 'flame') return ritualDone || flames.includes(it.scene);
      return false;
    };
    return CO.ITEMS.filter(has).map((it) => it.id);
  }

  // playerData (and its sceneData) → progress. The statues come from js/savefile.js, which knows their fields.
  function fromSave(pd, sd, statues = null) {
    const list = (k) => (Array.isArray(pd[k]) ? pd[k] : []);
    const ids = ID_LIST.filter((id) => (typeof IDS[id] === 'function' ? IDS[id](pd) : !!pd[IDS[id]]));
    const counts = {};
    for (const id of COUNT_LIST) counts[id] = pd[COUNTS[id][0]];
    const shade = scene(pd.shadeScene) ? { scene: pd.shadeScene, geo: pd.geoPool, ...point(pd.shadeMapPos), sx: pd.shadePositionX, sy: pd.shadePositionY } : null;
    const gate = pd.hasDreamGate && scene(pd.dreamGateScene) ? { scene: pd.dreamGateScene, ...point(pd.dreamgateMapPos), sx: pd.dreamGateX, sy: pd.dreamGateY } : null;
    const mapped = [...list('scenesVisited'), ...list('scenesMapped')];
    // Placed in the map's own frame, as the shade's (MapMarkerMenu.PlaceMarker: the map's local position).
    const markers = MARKERS.flatMap((c) => list('placedMarkers_' + c).map((m) => ({ c, ...point(m) })));
    const picked = pickedOf(sd);
    const alts = Object.keys(ALTS).filter((k) => ALTS[k](pd, picked));
    // What's broken or opened, of what the Map follows; a geo rock with no hits left; the meetings had.
    const opened = OPENED.filter((k) => picked.has(k) || (OPENED_BY[k] && pd[OPENED_BY[k]] === true));
    const rocks = (sd && Array.isArray(sd.geoRocks) ? sd.geoRocks : [])
      .filter((r) => r && typeof r.sceneName === 'string' && typeof r.id === 'string' && int(r.hitsLeft) <= 0)
      .map((r) => r.sceneName + '|' + r.id);
    const met = PE.met(pd);
    /* Where you'll wake: the save's respawnScene, a bench's room once you rest (respawnType 1, with
       its RestBench, BoneBench… marker). Dreaming of a dreamer moves it to the dreamer's body
       (its room's FSM "Set Death Respawn": HeroController.SetBenchRespawn with a "Death Respawn
       Marker"), and the save keeps that until you rest again: away, not a bench. */
    const away = (typeof pd.respawnType === 'number' && pd.respawnType !== 1) || /^Death Respawn Marker/.test(String(pd.respawnMarkerName || ''));
    return normalize({ ids, counts, found: detect(pd, sd), bench: pd.respawnScene, away, shade, gate, statues, mapped, markers, alts, opened, rocks, met });
  }

  const isEmpty = (p) => {
    const n = normalize(p);
    return !n.ids.length && !Object.keys(n.counts).length && !n.found.length && !n.bench && !n.shade && !n.gate
      && !(n.statues && n.statues.length) && !n.mapped.length && !n.markers.length;
  };

  /* Marking by hand, like the Journal's: they return a new progress without touching the one
     they receive. */
  function toggle(p, id, on) {
    const n = normalize(p);
    if (!IDS[id]) return n;
    const has = n.ids.includes(id);
    const want = on === undefined ? !has : !!on;
    return normalize({ ...n, ids: want ? [...n.ids, id] : n.ids.filter((x) => x !== id) });
  }
  function setCount(p, id, v) {
    const n = normalize(p);
    if (!COUNTS[id]) return n;
    return normalize({ ...n, counts: { ...n.counts, [id]: v } });
  }
  // A collectible found, by hand.
  function toggleFound(p, id, on) {
    const n = normalize(p);
    if (!FOUND.includes(id)) return n;
    const had = n.found.includes(id);
    const want = on === undefined ? !had : !!on;
    return normalize({ ...n, found: want ? [...n.found, id] : n.found.filter((x) => x !== id) });
  }
  const has = (p, id) => normalize(p).ids.includes(id);
  const hasFound = (p, id) => normalize(p).found.includes(id);
  const count = (p, id) => normalize(p).counts[id] || 0;

  HK.progress = { MARKERS, ALTS, IDS, ID_LIST, COUNTS, COUNT_LIST, OPENED, ROCKS, EMPTY, normalize, detect, fromSave, isEmpty, toggle, toggleFound, setCount, has, hasFound, count };
  if (typeof module !== 'undefined' && module.exports) module.exports = HK.progress;
})();
