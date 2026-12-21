/* test/saves.test.js — free mode and the four save slots over a fake storage: what goes in a
   slot, what stays out, and that switching, importing and clearing never mix two games. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');

const C = require('../js/codec.js');
const S = require('../js/saves.js');

function fakeStore(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    dump: () => Object.fromEntries(m),
  };
}
const FRESH_BUILD = C.encode(C.PRESETS.base);

test('with nothing saved, the site is in free mode and the four slots are empty', () => {
  const s = fakeStore();
  assert.deepEqual(S.read(s), { active: S.FREE, slots: {} });
  assert.deepEqual(S.list(s).map((x) => [x.n, x.active, x.snap && Object.keys(x.snap).length]),
    [[0, true, 0], [1, false, null], [2, false, null], [3, false, null], [4, false, null]]);
});

test('data from before slots existed stays in free mode, untouched', () => {
  const s = fakeStore({ 'hollow.build': 'v=1&nail=3', 'hollow.journal': '{"crawlid":0}', 'hollow.prefs': '{"lang":"es"}' });
  const free = S.list(s)[0];
  assert.equal(free.n, S.FREE);
  assert.equal(free.active, true);
  assert.deepEqual(free.snap, { 'hollow.build': 'v=1&nail=3', 'hollow.journal': '{"crawlid":0}' });
});

test('free mode with nothing saved comes back with the defaults', () => {
  const s = fakeStore();
  S.importTo(s, 1, { 'hollow.build': FRESH_BUILD });
  S.select(s, 1);
  assert.equal(s.getItem('hollow.build'), FRESH_BUILD);
  S.select(s, S.FREE);
  assert.equal(s.getItem('hollow.build'), null, 'no build: everything unlocked (App.loadState)');
  assert.equal(s.getItem('hollow.owned'), null, 'no list: every charm found (App.loadOwned)');
  assert.equal(S.clear(s, S.FREE), false, 'free mode is not cleared');
});

test('an empty slot is not entered: a save only comes from the game\'s file', () => {
  const s = fakeStore({ 'hollow.build': 'v=1&nail=3', 'hollow.hall': '{"gruz-mother":["at"]}', 'hollow.prefs': '{"lang":"es"}' });
  assert.equal(S.select(s, 2), false);
  assert.deepEqual(s.dump(), { 'hollow.build': 'v=1&nail=3', 'hollow.hall': '{"gruz-mother":["at"]}', 'hollow.prefs': '{"lang":"es"}' }, 'nothing moved');
  assert.deepEqual(S.read(s), { active: S.FREE, slots: {} });
  // Imported, it is entered, and the game you leave is kept aside.
  assert.equal(S.importTo(s, 2, { 'hollow.build': 'v=1&nail=1', 'hollow.owned': '[]' }), true);
  assert.equal(S.select(s, 2), true);
  const d = s.dump();
  assert.equal(d['hollow.build'], 'v=1&nail=1');
  assert.equal(d['hollow.owned'], '[]');
  assert.equal(d['hollow.hall'], undefined, 'the Hall is the other game\'s');
  assert.equal(d['hollow.prefs'], '{"lang":"es"}', 'the preferences are not in a slot');
  assert.deepEqual(S.read(s), { active: 2, slots: { 0: { 'hollow.build': 'v=1&nail=3', 'hollow.hall': '{"gruz-mother":["at"]}' } } });
});

test('going back restores each game as it was', () => {
  const s = fakeStore({ 'hollow.build': 'v=1&nail=3' });
  S.importTo(s, 3, { 'hollow.build': FRESH_BUILD });
  S.select(s, 3);
  s.setItem('hollow.journal', '{"crawlid":0}');
  S.select(s, S.FREE);
  assert.equal(s.getItem('hollow.build'), 'v=1&nail=3');
  assert.equal(s.getItem('hollow.journal'), null, "slot 3's Journal stays in slot 3");
  S.select(s, 3);
  assert.equal(s.getItem('hollow.journal'), '{"crawlid":0}');
  assert.equal(s.getItem('hollow.build'), FRESH_BUILD);
  assert.equal(S.select(s, 3), false, 'the active slot is already entered');
  assert.equal(S.select(s, 5), false, 'there are four');
});

test('clearing a slot empties it; clearing the active one also drops you into free mode', () => {
  const s = fakeStore();
  S.importTo(s, 1, { 'hollow.build': FRESH_BUILD });
  S.importTo(s, 2, { 'hollow.build': FRESH_BUILD });
  S.select(s, 1);
  s.setItem('hollow.run', '{}');
  S.select(s, 2);
  assert.equal(S.clear(s, 1), true);
  assert.deepEqual(Object.keys(S.read(s).slots), ['0']);
  assert.equal(S.clear(s, 1), false, 'already empty');
  s.setItem('hollow.run', '{"pantheon":"master"}');
  assert.equal(S.clear(s, 2), true);
  assert.equal(s.getItem('hollow.run'), null);
  assert.equal(s.getItem('hollow.build'), null, "free mode's own build: none saved, the defaults");
  assert.deepEqual(S.read(s), { active: S.FREE, slots: {} });
  assert.equal(S.list(s)[2].snap, null, 'the slot is empty');
});

test('corrupt or foreign data is ignored', () => {
  const s = fakeStore({ 'hollow.saves': '{"active":9,"slots":{"0":{"hollow.build":"x"},"2":{"hollow.prefs":"{}","hollow.build":4}}}' });
  assert.deepEqual(S.read(s), { active: S.FREE, slots: { 2: {} } });
  assert.deepEqual(S.read(fakeStore({ 'hollow.saves': 'not json' })), { active: S.FREE, slots: {} });
});

test('a storage that throws leaves the site in free mode and no crash', () => {
  const bad = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
  assert.deepEqual(S.read(bad), { active: S.FREE, slots: {} });
  assert.doesNotThrow(() => S.select(bad, 2));
});

test('an imported game replaces a slot: the live keys if it is active, its copy if not, never free mode', () => {
  const s = fakeStore();
  S.importTo(s, 1, { 'hollow.build': FRESH_BUILD });
  S.select(s, 1);
  s.setItem('hollow.run', '{}');
  const game = { 'hollow.build': 'v=1&nail=4', 'hollow.owned': '[]', 'hollow.prefs': '{}' };
  assert.equal(S.importTo(s, 1, game), true);
  assert.equal(s.getItem('hollow.build'), 'v=1&nail=4');
  assert.equal(s.getItem('hollow.run'), null, 'the old pantheon in progress goes with the old game');
  assert.equal(s.getItem('hollow.prefs'), null, 'only the slot keys come in');
  assert.equal(S.importTo(s, 3, game), true);
  assert.deepEqual(S.read(s).slots[3], { 'hollow.build': 'v=1&nail=4', 'hollow.owned': '[]' });
  assert.equal(S.importTo(s, S.FREE, game), false);
});

test('a synced game replaces the slot but keeps the site-only keys, and says whether anything changed', () => {
  const s = fakeStore();
  S.importTo(s, 1, { 'hollow.build': FRESH_BUILD });
  S.select(s, 1);
  s.setItem('hollow.build', 'v=1&nail=1');
  s.setItem('hollow.journal', '{"crawlid":1}');
  s.setItem('hollow.run', '{"pantheon":"p1"}');
  s.setItem('hollow.baseline', 'v=1&nail=0');
  const game = { 'hollow.build': 'v=1&nail=4', 'hollow.owned': '[]', 'hollow.run': '{"x":1}' };
  assert.equal(S.sync(s, 1, game), 'game');
  assert.equal(s.getItem('hollow.build'), 'v=1&nail=4');
  assert.equal(s.getItem('hollow.journal'), null, 'what the save doesn\'t carry is the game\'s: gone');
  assert.equal(s.getItem('hollow.run'), '{"pantheon":"p1"}', 'the pantheon in progress stays, not the file\'s');
  assert.equal(s.getItem('hollow.baseline'), 'v=1&nail=0', 'the pinned build stays');
  assert.equal(S.sync(s, 1, game), false, 'the same game again changes nothing');
  // An inactive slot, in its copy.
  S.importTo(s, 2, { 'hollow.build': FRESH_BUILD });
  S.select(s, 2);
  assert.equal(S.sync(s, 1, { 'hollow.build': 'v=1&nail=3' }), 'game');
  const kept = S.read(s).slots[1];
  assert.deepEqual({ ...kept, 'hollow.prev': undefined }, { 'hollow.build': 'v=1&nail=3', 'hollow.run': '{"pantheon":"p1"}', 'hollow.baseline': 'v=1&nail=0', 'hollow.prev': undefined });
  assert.equal(S.sync(s, S.FREE, game), false, 'free mode is nobody\'s game');
});

test('a sync keeps what the game was before it changed, for "Since last time"', () => {
  const s = fakeStore();
  const at = (nail, saved) => ({ 'hollow.build': 'v=1&nail=' + nail, 'hollow.owned': '[]', 'hollow.meta': JSON.stringify({ time: saved, saved }) });
  S.importTo(s, 1, at(1, 100));
  S.select(s, 1);
  assert.equal(s.getItem('hollow.prev'), null, 'an import has nothing before it');
  assert.equal(S.sync(s, 1, at(2, 200)), 'game');
  const prev = JSON.parse(s.getItem('hollow.prev'));
  assert.deepEqual(prev, { snap: { 'hollow.build': 'v=1&nail=1', 'hollow.owned': '[]' }, saved: 100 });
  // A bench sat at with nothing new: the clock moves, the previous game stays.
  assert.equal(S.sync(s, 1, at(2, 300)), 'meta');
  assert.deepEqual(JSON.parse(s.getItem('hollow.prev')), prev);
  assert.equal(JSON.parse(s.getItem('hollow.meta')).saved, 300);
  assert.equal(S.sync(s, 1, at(2, 300)), false);
  // The next change keeps the game as it was at that last save.
  assert.equal(S.sync(s, 1, at(3, 400)), 'game');
  assert.deepEqual(JSON.parse(s.getItem('hollow.prev')), { snap: { 'hollow.build': 'v=1&nail=2', 'hollow.owned': '[]' }, saved: 300 });
});

/* A save read again by today's code (js/app-saves.js refreshSlots, from the copy js/live.js games
   keeps): ported from the sister site's #67. */
test('a save read again by today\'s code replaces the slot as it is, never as a change, and only for that same save', () => {
  const s = fakeStore();
  const at = (progress, saved, time = saved) => ({ 'hollow.progress': JSON.stringify({ extras: progress }), 'hollow.owned': '[]',
    'hollow.meta': JSON.stringify({ time, saved }) });
  S.importTo(s, 1, at(['a'], 100));
  S.select(s, 1);
  s.setItem('hollow.run', 'mine');
  s.setItem('hollow.feats', '["speedrun-1"]');
  assert.equal(S.sync(s, 1, at(['a', 'b'], 200)), 'game');
  const prev = s.getItem('hollow.prev');
  // The site learned 'c': the same two saves, read again.
  assert.equal(S.refresh(s, 1, at(['a', 'b', 'c'], 200), at(['a', 'c'], 100)), true);
  assert.deepEqual(JSON.parse(s.getItem('hollow.progress')).extras, ['a', 'b', 'c']);
  assert.equal(s.getItem('hollow.run'), 'mine', 'the site\'s own keys stay');
  assert.equal(s.getItem('hollow.feats'), '["speedrun-1"]', 'the achievements marked by hand stay');
  assert.deepEqual(JSON.parse(s.getItem('hollow.prev')), { snap: { 'hollow.owned': '[]', 'hollow.progress': JSON.stringify({ extras: ['a', 'c'] }) }, saved: 100 });
  assert.equal(S.refresh(s, 1, at(['a', 'b', 'c'], 200), at(['a', 'c'], 100)), false, 'the same again changes nothing');
  // Without the save before it, or with another one, hollow.prev stays as it was.
  assert.equal(S.refresh(s, 1, at(['a', 'b'], 200), at(['z'], 50)), true);
  assert.equal(JSON.parse(s.getItem('hollow.prev')).saved, 100);
  assert.notEqual(s.getItem('hollow.prev'), prev);
  // A copy of another save (another moment, or another play time) leaves the slot alone.
  assert.equal(S.refresh(s, 1, at(['x'], 300)), false);
  assert.equal(S.refresh(s, 1, at(['x'], 200, 199)), false);
  assert.deepEqual(JSON.parse(s.getItem('hollow.progress')).extras, ['a', 'b']);
  // A slot not active, an empty one, Free mode.
  S.importTo(s, 2, at(['a'], 10));
  assert.equal(S.refresh(s, 2, at(['a', 'b'], 10)), true);
  assert.deepEqual(JSON.parse(S.read(s).slots[2]['hollow.progress']).extras, ['a', 'b']);
  assert.equal(S.refresh(s, 3, at(['a'], 10)), false);
  assert.equal(S.refresh(s, S.FREE, at(['a'], 10)), false);
});

test('the achievements marked by hand are the site\'s: a sync from the game keeps them', () => {
  const s = fakeStore();
  S.importTo(s, 1, { 'hollow.build': 'v=1&nail=1' });
  S.select(s, 1);
  s.setItem('hollow.feats', '["speedrun-1"]');
  assert.equal(S.sync(s, 1, { 'hollow.build': 'v=1&nail=2' }), 'game');
  assert.equal(s.getItem('hollow.feats'), '["speedrun-1"]');
  // And they travel with their slot.
  S.select(s, S.FREE);
  assert.equal(s.getItem('hollow.feats'), null);
  S.select(s, 1);
  assert.equal(s.getItem('hollow.feats'), '["speedrun-1"]');
});

// read() parses the text only when it changes (the screens ask many times a render): never an old answer, nor one a caller changed.
test('what is read follows the storage, and each reading is its own copy', () => {
  const four = (active, build) => JSON.stringify({ active, slots: { 3: { 'hollow.build': build } } });
  const s = fakeStore({ 'hollow.saves': four(1, 'v=1&nail=1') });
  const a = S.read(s);
  a.active = 4; a.slots[3]['hollow.build'] = 'changed'; a.slots[2] = {}; delete a.slots[3];
  assert.deepEqual(S.read(s), { active: 1, slots: { 3: { 'hollow.build': 'v=1&nail=1' } } }, 'a caller\'s changes stay its own');
  s.setItem('hollow.saves', four(2, 'v=1&nail=2'));   // another tab of the site
  assert.deepEqual(S.read(s), { active: 2, slots: { 3: { 'hollow.build': 'v=1&nail=2' } } });
  assert.deepEqual(S.read(fakeStore()), { active: S.FREE, slots: {} }, 'nor another storage\'s');
  s.removeItem('hollow.saves');
  assert.deepEqual(S.read(s), { active: S.FREE, slots: {} });
});
