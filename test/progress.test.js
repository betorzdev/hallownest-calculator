// js/progress.js: what a game has beyond the Knight's numbers (a slot's hollow.progress).
'use strict';
const test = require('node:test');
const assert = require('node:assert');

require('../js/data.js');
const P = require('../js/progress.js');
const F = require('../js/savefile.js');
const R = require('../js/rooms.js');

// The Knight of a new game, as playerData carries it.
const BASE = { charmSlots: 3, maxHealthBase: 5, MPReserveMax: 0, nailSmithUpgrades: 0, grimmChildLevel: 0,
  fireballLevel: 0, quakeLevel: 0, screamLevel: 0, royalCharmState: 0, equippedCharms: [] };

test('it keeps only what it knows: ids once and in order, counts clamped, rooms by name', () => {
  assert.deepEqual(P.normalize({ ids: ['lurien', 'nope', 'monomon', 'lurien'],
    counts: { shards: 7, geo: -3, 'pale-ore': 2.4, nope: 5 }, bench: 'Town', shade: { scene: 'Fungus3_02', geo: 120 } }),
  { ids: ['monomon', 'lurien'], counts: { shards: 3, 'pale-ore': 2 }, found: [], bench: 'Town', away: false, shade: { scene: 'Fungus3_02', geo: 120 }, gate: null, statues: null, mapped: [], markers: [], alts: [], opened: [], rocks: [], met: [] });
  assert.deepEqual(P.normalize(null), { ids: [], counts: {}, found: [], bench: '', away: false, shade: null, gate: null, statues: null, mapped: [], markers: [], alts: [], opened: [], rocks: [], met: [] });
  assert.deepEqual(P.normalize({ bench: '<b>', shade: { scene: 'None', geo: 5 } }), { ids: [], counts: {}, found: [], bench: '', away: false, shade: null, gate: null, statues: null, mapped: [], markers: [], alts: [], opened: [], rocks: [], met: [] });
  assert.deepEqual(P.normalize({ found: ['grub-crossroads-acid', 'nope', 'grub-crossroads-acid'] }).found, ['grub-crossroads-acid']);
});

test('where you wake: a bench, or where a dreamer lay (away) until you rest again', () => {
  const at = (respawnScene, respawnMarkerName, respawnType) => P.fromSave({ ...BASE, respawnScene, respawnMarkerName, respawnType });
  assert.deepEqual([at('Town', 'RestBench', 1).away, at('Crossroads_ShamanTemple', 'BoneBench', 1).away], [false, false]);
  // The dreamers' rooms set "Death Respawn Marker" (Herrah's in Beast's Den, which has a bench too).
  assert.equal(at('Fungus3_archive_02', 'Death Respawn Marker', 0).away, true);
  assert.equal(at('Deepnest_Spider_Town', 'Death Respawn Marker Hegemol', 1).away, true);
  assert.equal(at('Deepnest_Spider_Town', 'RestBench Return', 1).away, false);
  assert.equal(P.fromSave(BASE).away, false);   // nothing to tell: no bench either
  assert.equal(P.normalize({ bench: 'Fungus3_archive_02', away: true }).away, true);
  assert.equal(P.normalize({ away: true }).away, false);
});

test('what the Map follows of the rooms and the characters: broken, opened, met', () => {
  const sd = { persistentBoolItems: [{ sceneName: 'Crossroads_10', id: 'Chest', activated: true },
    { sceneName: 'Tutorial_01', id: 'Secret Mask', activated: true }, { sceneName: 'Tutorial_01', id: 'Nope', activated: true }],
  geoRocks: [{ sceneName: 'Tutorial_01', id: 'Geo Rock 4', hitsLeft: 0 }, { sceneName: 'Tutorial_01', id: 'Geo Rock 1', hitsLeft: 3 }] };
  const p = P.fromSave({ ...BASE, quirrelSlugShrine: true, notAFlag: true }, sd);
  assert.deepEqual(p.opened.sort(), ['Crossroads_10|Chest', 'Tutorial_01|Secret Mask']);
  assert.deepEqual(p.rocks, ['Tutorial_01|Geo Rock 4']);
  assert.deepEqual(p.met, ['quirrelSlugShrine']);
  // A passage broken from its other room: the wall here goes by the bool its FSM names. A mask
  // that covers again once you step out isn't followed, whatever its bool says.
  const sd2 = { persistentBoolItems: [{ sceneName: 'Fungus1_04', id: 'secret mask 2', activated: true }] };
  assert.deepEqual(P.fromSave({ ...BASE, deepnestWall: true }, sd2).opened.sort(), ['Deepnest_01|Breakable Wall', 'Fungus2_20|Breakable Wall Waterways']);
  // What it doesn't know isn't kept.
  assert.deepEqual(P.normalize({ opened: ['x|y'], rocks: ['Tutorial_01|Geo Rock 4', 'Tutorial_01|Geo Rock 4'], met: ['nope'] }).rocks, ['Tutorial_01|Geo Rock 4']);
});

test('a save brings its progress: equipment, keys, Dreamers, Colosseum, pantheons, the Divine', () => {
  const pd = { ...BASE, hasWalljump: true, hasDoubleJump: true, monomonDefeated: true, colosseumBronzeCompleted: true,
    hornetOutskirtsDefeated: true, dreamNailUpgraded: true, destroyedNightmareLantern: true, hasGodfinder: true,
    hasLantern: true, usedWhiteKey: true, bossDoorStateTier2: { completed: true }, bossDoorStateTier3: { completed: false },
    gaveFragileGreed: true, gaveFragileHeart: true, fragileHealth_unbreakable: true };
  assert.deepEqual(P.fromSave(pd).ids, ['mantis-claw', 'monarch-wings', 'lumafly-lantern', 'elegant-key', 'dream-awakened',
    'hornet-sentinel', 'monomon', 'trial-warrior', 'banishment', 'godtuner', 'pantheon-artist', 'divine-greed']);
});

test('the three dream bosses with no Journal entry come from their flags', () => {
  const pd = { ...BASE, falseKnightDreamDefeated: true, infectedKnightDreamDefeated: true, mageLordDreamDefeated: false,
    killedFalseKnight: true, killsFalseKnight: 0 };
  assert.deepEqual(P.fromSave(pd).ids, ['failed-champion', 'lost-kin']);
  // The Journal's False Knight says nothing of his dream.
  assert.deepEqual(P.fromSave({ ...BASE, killedFalseKnight: true, killsFalseKnight: 0 }).ids, []);
});

test("Kingsoul's halves, each on its own: the White Lady's and the Pale King's", () => {
  const halves = (pd) => P.fromSave({ ...BASE, ...pd }).ids.filter((x) => x.endsWith('-fragment'));
  assert.deepEqual(halves({}), []);
  // One half (royalCharmState 1): only that one, whichever came first.
  assert.deepEqual(halves({ royalCharmState: 1, gotQueenFragment: true }), ['queen-fragment']);
  assert.deepEqual(halves({ royalCharmState: 1, gotKingFragment: true }), ['king-fragment']);
  // Joined, and on to Void Heart: the flags stay.
  assert.deepEqual(halves({ royalCharmState: 4, gotQueenFragment: true, gotKingFragment: true }), ['queen-fragment', 'king-fragment']);
});

test('what you carry, your bench and your shade', () => {
  const pd = { ...BASE, geo: 2024, dreamOrbs: 2409, heartPieces: 2, vesselFragments: 1, ore: 1, rancidEggs: 3,
    simpleKeys: 0, trinket1: 4, trinket4: 1, bankerBalance: 500, respawnScene: 'GG_Atrium', shadeScene: 'Fungus3_02', geoPool: 750 };
  const p = P.fromSave(pd);
  assert.deepEqual(p.counts, { geo: 2024, essence: 2409, shards: 2, fragments: 1, 'pale-ore': 1, 'rancid-egg': 3,
    'wanderers-journal': 4, 'arcane-egg': 1, bank: 500 });
  assert.equal(p.bench, 'GG_Atrium');
  assert.deepEqual(p.shade, { scene: 'Fungus3_02', geo: 750 });
  // On the game's map (js/map.js): the shade's and the Dreamgate's points, and the rooms drawn.
  const q = P.fromSave({ ...pd, shadeMapPos: { x: -4.757, y: 2.672, z: 0 }, hasDreamGate: true, dreamGateScene: 'Mines_05',
    dreamgateMapPos: { x: 5.86, y: 7.281, z: 0 }, scenesVisited: ['Town', 'Crossroads_02'], scenesMapped: ['Town', 'Crossroads_01', '<x>'] }, null);
  assert.deepEqual(q.shade, { scene: 'Fungus3_02', geo: 750, x: -4.757, y: 2.672 });
  assert.deepEqual(q.gate, { scene: 'Mines_05', x: 5.86, y: 7.281 });
  // …which the game sets to the room's middle; and where they are in their scene (sx, sy).
  const e = P.fromSave({ ...pd, shadeMapPos: { x: -4.757, y: 2.672 }, shadePositionX: 31.25, shadePositionY: 8.5, hasDreamGate: true,
    dreamGateScene: 'Mines_05', dreamgateMapPos: { x: 5.86, y: 7.281 }, dreamGateX: 22.1699, dreamGateY: 6.408123 }, null);
  assert.deepEqual(e.shade, { scene: 'Fungus3_02', geo: 750, x: -4.757, y: 2.672, sx: 31.25, sy: 8.5 });
  assert.deepEqual(e.gate, { scene: 'Mines_05', x: 5.86, y: 7.281, sx: 22.17, sy: 6.408 });
  assert.deepEqual(P.normalize({ shade: { scene: 'Town', geo: 1, x: 0, y: 0, sx: 'a', sy: 2 } }).shade, { scene: 'Town', geo: 1, x: 0, y: 0 });
  assert.deepEqual(q.mapped, ['Town', 'Crossroads_02', 'Crossroads_01']);
  // The markers placed on the game's map, in its frame; a broken one is dropped.
  const m = P.fromSave({ ...pd, placedMarkers_r: [{ x: 1.5, y: -2, z: 0 }], placedMarkers_w: [{ x: 3, y: 4 }, { x: 'a' }] });
  assert.deepEqual(m.markers, [{ c: 'r', x: 1.5, y: -2 }, { c: 'w', x: 3, y: 4 }]);
  assert.deepEqual(P.normalize({ markers: [{ c: 'q', x: 1, y: 1 }] }).markers, []);
  // The map's second drawings, as the world shows them: Dirtmouth's lift once in Mines_10, a
  // Deepnest wall once broken (sceneData), the Hive's way once there.
  const w = P.fromSave({ ...pd, visitedMines10: true, scenesVisited: ['Hive_03_c'] },
    { persistentBoolItems: [{ sceneName: 'Deepnest_03', id: 'Breakable Wall', activated: true }] });
  assert.deepEqual(w.alts, ['Town', 'Deepnest_East_01', 'Deepnest_03']);
  assert.deepEqual(P.fromSave(pd).alts, []);
  // The tram lines, open as the save says (either door of each).
  assert.deepEqual(P.fromSave({ ...pd, openedTramLower: true }).ids.filter((x) => x.startsWith('tram-')), ['tram-lower']);
  assert.deepEqual(P.fromSave({ ...pd, tramOpenedCrossroads: true }).ids.filter((x) => x.startsWith('tram-')), ['tram-upper']);
  assert.equal(R.areaOf(p.bench), 'godhome');
  assert.equal(R.areaOf(p.shade.scene), 'fog');
  // No shade: the game leaves "None" in its room.
  assert.equal(P.fromSave({ ...pd, shadeScene: 'None' }).shade, null);
  assert.equal(F.toSnapshot(pd)['hollow.progress'], JSON.stringify(p));
});

test('a new game has no progress key', () => {
  assert.equal(F.toSnapshot({ ...BASE, respawnScene: '', shadeScene: 'None' })['hollow.progress'], undefined);
  assert.equal(P.isEmpty({}), true);
});

test('marking by hand', () => {
  let p = P.toggle({}, 'mantis-claw');
  assert.equal(P.has(p, 'mantis-claw'), true);
  p = P.toggle(p, 'mantis-claw');
  assert.equal(P.has(p, 'mantis-claw'), false);
  assert.deepEqual(P.toggle({}, 'nope'), P.normalize({}));
  p = P.setCount({}, 'shards', 2);
  assert.equal(P.count(p, 'shards'), 2);
  assert.equal(P.count(P.setCount(p, 'shards', 9), 'shards'), 3);
});

test('every room a save can name has an area, and every area its two names', () => {
  for (const [id, a] of Object.entries(R.AREAS)) {
    assert.ok(a.es && a.en, id);
    assert.ok(!/[’]/.test(a.es + a.en), id);
  }
  for (const s of ['Town', 'Tutorial_01', 'Crossroads_47', 'Ruins1_29', 'Fungus1_16_alt', 'Deepnest_East_13', 'Room_Tram',
    'Room_Colosseum_02', 'Hive_03', 'Abyss_22', 'Waterways_02', 'White_Palace_01', 'GG_Atrium']) {
    assert.ok(R.AREAS[R.areaOf(s)], s);
  }
  assert.equal(R.areaOf('Nowhere_99'), '');
});

const CO = require('../js/collectibles.js');
const room = (sceneName, id, activated = true) => ({ sceneName, id, activated });

test("the catalogue: the wiki's totals, unique ids, and every room in an area", () => {
  const TOTAL = { 'grub': 46, 'mask-shard': 16, 'vessel-fragment': 9, 'pale-ore': 6, 'charm-notch': 8, 'simple-key': 4,
    'rancid-egg': 21, 'wanderers-journal': 14, 'hallownest-seal': 17, 'kings-idol': 8, 'arcane-egg': 4,
    'whispering-root': 15, 'grimmkin-flame': 10, 'map': 13, 'stag': 11 };
  assert.deepEqual(CO.KINDS, Object.keys(TOTAL));
  for (const [k, n] of Object.entries(TOTAL)) assert.equal(CO.ITEMS.filter((it) => it.kind === k).length, n, k);
  assert.equal(new Set(CO.ITEMS.map((it) => it.id)).size, CO.ITEMS.length);
  for (const it of CO.ITEMS) assert.ok(R.AREAS[R.areaOf(it.scene)], it.id + ' ' + it.scene);
});

test('a save says which collectibles you have', () => {
  const pd = { ...BASE, slyShellFrag1: true, dreamReward7: true, grubRewards: 16, collectorDefeated: true,
    scenesEncounteredDreamPlantC: ['Crossroads_07'], scenesFlameCollected: ['Fungus1_10'], mapGreenpath: true, openedCrossroads: true };
  const sd = { persistentBoolItems: [room('Crossroads_35', 'Grub Bottle'), room('Crossroads_05', 'Grub Bottle', false),
    room('Fungus1_36', 'Heart Piece'), room('Fungus1_13', 'Dream Plant')] };
  const f = new Set(P.detect(pd, sd));
  for (const id of ['grub-crossroads-acid', 'mask-shard-sly-1', 'mask-shard-seer', 'mask-shard-5-grubs', 'rancid-egg-grubs',
    'mask-shard-stone-sanctuary', 'whispering-root-crossroads', 'whispering-root-greenpath', 'grimmkin-flame-greenpath',
    'greenpath-map', 'crossroads-stag', 'grub-collector-1']) assert.ok(f.has(id), id);
  for (const id of ['grub-crossroads-center', 'hallownest-seal-grubs', 'mask-shard-sly-2']) assert.ok(!f.has(id), id);
  // After the ritual its nine flames were taken, whatever the list says; Brumm's is the banishment's.
  const flames = P.detect({ ...BASE, grimmChildLevel: 4 }, null).filter((id) => id.startsWith('grimmkin-flame'));
  assert.equal(flames.length, 9);
  assert.ok(!flames.includes('grimmkin-flame-brumm'));
  assert.deepEqual(P.fromSave({ ...pd, respawnScene: '', shadeScene: 'None' }, sd).found, P.detect(pd, sd));
  // City of Tears' left egg lies in Ruins1_05c, but its object keeps it under Ruins1_05.
  const egg = (scene) => P.detect(BASE, { persistentBoolItems: [room(scene, 'Shiny Item')] }).includes('rancid-egg-city-of-tears-left');
  assert.deepEqual([egg('Ruins1_05'), egg('Ruins1_05c')], [true, false]);
});

test('a collectible marked by hand', () => {
  let p = P.toggleFound({}, 'grub-crossroads-acid');
  assert.equal(P.hasFound(p, 'grub-crossroads-acid'), true);
  p = P.toggleFound(p, 'grub-crossroads-acid');
  assert.equal(P.hasFound(p, 'grub-crossroads-acid'), false);
  assert.deepEqual(P.toggleFound({}, 'nope').found, []);
});

test("a broken fragile charm: you have it, it can't be worn, and an unbreakable one never is", () => {
  const pd = { ...BASE, gotCharm_23: true, brokenCharm_23: true, gotCharm_25: true, brokenCharm_25: true,
    fragileStrength_unbreakable: true, equippedCharms: [23, 25] };
  assert.deepEqual(P.fromSave(pd).ids.filter((id) => id.startsWith('broken')), ['broken-heart']);
  // Imported, it's in the collection but not worn; the unbreakable one is.
  const snap = F.toSnapshot(pd);
  assert.ok(JSON.parse(snap['hollow.owned']).includes('fheart'));
  const C = require('../js/codec.js');
  assert.deepEqual(C.decode(snap['hollow.build']).charms, ['ustrength']);
});

test("the Hall's statues unlocked come with a save, and without one nothing is locked", () => {
  const pd = { ...BASE, statueStateGruzMother: { isUnlocked: true, completedTier1: false },
    statueStateFalseKnight: { isUnlocked: false, completedTier1: false } };
  const snap = JSON.parse(F.toSnapshot(pd)['hollow.progress']);
  assert.deepEqual(snap.statues, ['gruz-mother']);
  assert.equal(P.normalize({}).statues, null);
  assert.equal(F.toSnapshot(BASE)['hollow.progress'], undefined);
});

test('what only the achievements read: the characters\' endings and the game\'s', () => {
  const ids = (o) => P.fromSave({ ...BASE, ...o }).ids;
  assert.deepEqual(ids({ salubraBlessing: true, zoteDead: true, nailsmithKilled: true, quirrelEpilogueCompleted: true,
    xunRewardGiven: true, killedHollowKnight: true, killedFinalBoss: true }),
  ['salubra-blessing', 'zote-dead', 'nailsmith-slain', 'quirrel-farewell', 'mourner-flower', 'ending-vessel', 'ending-radiance']);
  // Mister Mushroom's state is 8 after his seventh place (the game's code compares it with 8).
  assert.deepEqual(ids({ mrMushroomState: 7 }), []);
  assert.deepEqual(ids({ mrMushroomState: 8, nailsmithSpared: true }), ['nailsmith-spared', 'mushroom-seven']);
});
