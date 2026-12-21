/* test/requires.test.js: js/requires.js (tools/gen-requires.js, the randomizer's logic solved for
   the vanilla game) and js/needs.js (what each need is) as the Map's cards read them (design/51).
   With the saves of 112_GM on this machine (HK_SAVES, else ~/Downloads/112_GM_qofom), every thing a
   save has picked up must have its needs met by what that save holds: the logic asks no more than
   the game does. Two places are known to be reached with a skip (the logic asks more): listed. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');

require('../js/data.js');
const RQ = require('../js/requires.js');
const NE = require('../js/needs.js');
const CO = require('../js/collectibles.js');
const ROOT = path.join(__dirname, '..');
const MAP = fs.readFileSync(path.join(ROOT, 'js', 'app-map.js'), 'utf8');

// The place names js/app-map.js gives its things: the collectibles' and its CHARM_AT, EQUIP_AT, KEY_AT.
const table = (name) => {
  const body = MAP.slice(MAP.indexOf(`const ${name} = {`), MAP.indexOf('};', MAP.indexOf(`const ${name} = {`)));
  return [...body.matchAll(/: (['"])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2].replace(/\\'/g, "'"));
};
// As js/app-map.js placeOf names them (its SPOT_ALIAS and aliasOf, and the Dream Nail's room).
const ALIAS = { "Nailmaster's_Glory": 'Sly', Grubsong: 'Grubfather', Dream_Wielder: 'Seer', Awoken_Dream_Nail: 'Seer', RestingGrounds_04: 'Dream_Nail' };
const placeOf = (ic) => ALIAS[ic] || (/-(5_)?Grubs$/.test(ic) ? 'Grubfather' : /-Seer$/.test(ic) ? 'Seer' : ic);

test('every place the Map names is in js/requires.js', () => {
  const names = [...CO.ITEMS.map((it) => it.ic).filter(Boolean), ...table('CHARM_AT'), ...table('EQUIP_AT'), ...table('KEY_AT')];
  assert.ok(names.length > 200);
  const missing = names.map(placeOf).filter((n) => !RQ.PLACES[n]);
  assert.deepStrictEqual(missing, []);
});

test('every need js/requires.js names is in js/needs.js, with both names, a picture and a way to the Map', () => {
  const keys = new Set(Object.values(RQ.PLACES).flatMap((p) => p.n.flatMap((c) => c.split('|'))));
  for (const k of keys) {
    const n = NE.NEEDS[k];
    assert.ok(n, `${k} has no entry in js/needs.js`);
    assert.ok(n.es && n.en && (n.art || n.pin) && n.to && typeof n.has === 'function', k);
  }
  // A clause is one need, or an «or» of up to three.
  for (const [name, p] of Object.entries(RQ.PLACES)) for (const c of p.n) assert.ok(c.split('|').length <= 3, `${name}: ${c}`);
});

test('a few places the game is known for', () => {
  assert.deepStrictEqual(RQ.PLACES['Mask_Shard-Stone_Sanctuary'].n, ['lantern']);
  assert.deepStrictEqual(RQ.PLACES['Sly_(Key)'].n, ['shopkey', 'sly']);
  assert.ok(RQ.PLACES['Shade_Cloak'].n.includes('brand'));
  assert.ok(RQ.PLACES['Collector\'s_Map'].n.includes('love'));
  assert.strictEqual(RQ.PLACES['Desolate_Dive'].boss, 'soul-master');
  // A place's own item is never its need.
  assert.ok(!RQ.PLACES['Mantis_Claw'].n.some((c) => c.split('|').includes('claw')));
});

const SAVES = process.env.HK_SAVES || path.join(os.homedir(), 'Downloads', '112_GM_qofom');
// Reached in real saves with a skip the logic doesn't count: the Crystallized Mound in the dark,
// the Crystal Peak idol without Monarch Wings.
const SKIPPED = new Set(['Grub-Crystallized_Mound', "King's_Idol-Crystal_Peak"]);
test('in every save of 112_GM, what was picked up had its needs met', { skip: !fs.existsSync(SAVES) && 'no saves folder' }, () => {
  const F = require('../js/savefile.js');
  const P = require('../js/progress.js');
  const C = require('../js/codec.js');
  const files = [];
  (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/^user\d\.dat$/.test(f)) files.push(p); } })(SAVES);
  let checked = 0;
  const bad = [];
  for (const file of files) {
    const r = F.read(new Uint8Array(fs.readFileSync(file)));
    if (!r.ok) continue;
    const snap = F.toSnapshot(r.pd, r.sd);
    const g = NE.gameOf(P.normalize(JSON.parse(snap['hollow.progress'] || '{}')), C.decode(snap['hollow.build']));
    for (const it of CO.ITEMS) {
      if (!it.ic || !g.found.has(it.id)) continue;
      const name = placeOf(it.ic), p = RQ.PLACES[name];
      checked++;
      const unmet = p.n.filter((c) => !NE.met(c, g));
      if (unmet.length && !SKIPPED.has(name)) bad.push(`${path.basename(path.dirname(file))}: ${name} lacks ${unmet.join(', ')}`);
    }
  }
  assert.ok(checked > 1000, `only ${checked} things checked`);
  assert.deepStrictEqual(bad, []);
});
