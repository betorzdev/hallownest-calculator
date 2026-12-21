#!/usr/bin/env node
/* tools/gen-requires.js: generates js/requires.js: what each place of the kingdom needs before
   the thing there can be had, for the Map's cards («Needs», design/51, all A). `npm run requires`.
   Node 18 (fetch).

   Source: the community randomizer's logic (homothetyhk/RandomizerMod, pinned to the same commit
   as tools/fetch-rooms.js and tools/extract-map.py): Resources/Logic's locations, transitions,
   waypoints, macros and terms, and Resources/Data/transitions.json for which door leads to which in
   the unmodified game. Only those facts are taken. The logic is solved here for the vanilla game
   with no skips (every setting term off: no pogos, no shade skips, dark rooms need the Lumafly
   Lantern; design/51, 9 A), starting in King's Pass:
     · each door and waypoint gets the minimal sets of items that reach it (a fixed point; each set
       a way, at most WAYS of them kept, the smallest first);
     · each place gets its own, the sets holding its own item dropped (Mantis Claw isn't had before
       its own place), and is turned into clauses: what every way asks alone ('claw'), and an «or»
       of up to three ways ('dash|wings') (design/51, 8 A); a clause of four or more ways says
       little and is left out.
   Hollow Knight's needs are routes, not locks: a player who skips can reach a place without them
   (test/requires.test.js checks the clauses against the saves of 112_GM).
   Items are the site's need keys (NEED in js/app-map.js says what each is): claw wings cdash tear
   dash shade dive scream fireball lantern tram simple shopkey elegant love brand crest dreamnail
   awoken, the Dreamers (lurien monomon herrah), and the events that open a place (sly: Sly
   rescued). Counts (geo, grubs, essence, charms) aren't needs: the card's «how it's had» says them.
   Each place also names the boss its own logic asks defeated (Defeated_X), the site's Journal id. */
'use strict';
const fs = require('fs');
const path = require('path');

const RM = 'https://raw.githubusercontent.com/homothetyhk/RandomizerMod/cad3d5a7b73ed3ddf4af43795b20c23ced14bb4c/RandomizerMod/Resources/';
const OUT = path.join(__dirname, '..', 'js', 'requires.js');
const WAYS = 64;

// The logic's item terms → the site's need keys. Terms not here (charms, maps, slashes, counts) need nothing.
const ITEM = {
  LEFTCLAW: 'claw', RIGHTCLAW: 'claw', LEFTDASH: 'dash', RIGHTDASH: 'dash', LEFTSUPERDASH: 'cdash', RIGHTSUPERDASH: 'cdash',
  WINGS: 'wings', ACID: 'tear', FIREBALL: 'fireball', QUAKE: 'dive', SCREAM: 'scream', DREAMNAIL: 'dreamnail',
  LANTERN: 'lantern', TRAM: 'tram', SIMPLE: 'simple', SHOPKEY: 'shopkey', ELEGANT: 'elegant', Love_Key: 'love',
  "King's_Brand": 'brand', CREST: 'crest', Lurien: 'lurien', Monomon: 'monomon', Herrah: 'herrah',
};
// The waypoints that are an event the player brings about (a need of their own), not only a place reached.
const EVENTS = { Rescued_Sly: 'sly' };
// A place's own item: the ways that already hold it are dropped.
const OWN = {
  Mantis_Claw: 'claw', Monarch_Wings: 'wings', Crystal_Heart: 'cdash', Mothwing_Cloak: 'dash', Shade_Cloak: 'shade',
  "Isma's_Tear": 'tear', Desolate_Dive: 'dive', Descending_Dark: 'dive', Vengeful_Spirit: 'fireball', Howling_Wraiths: 'scream',
  "King's_Brand": 'brand', Tram_Pass: 'tram', Love_Key: 'love', City_Crest: 'crest', "Shopkeeper's_Key": 'shopkey',
  Dream_Nail: 'dreamnail', Awoken_Dream_Nail: 'awoken',
};
// The bosses a place's logic asks defeated (Defeated_X) → the Journal's id (js/journal.js), where it has one.
const BOSS = {
  Soul_Master: 'soul-master', Hornet_: 'hornet-protector', Elegant_Warrior: 'soul-warrior', Right_Cliffs_Baldur: 'elder-baldur',
  Ancestral_Mound_Baldur: 'elder-baldur', Dung_Defender: 'dung-defender', Flukemarm: 'flukemarm', Mantis_Lords: 'mantis-lords',
  Hive_Knight: 'hive-knight', False_Knight: 'false-knight', Pale_Lurker: 'pale-lurker', Collector: 'the-collector',
  Brooding_Mawlek: 'brooding-mawlek', Shrumal_Ogre_Arena: 'shrumal-ogre', Grimm: 'grimm', Nosk: 'nosk',
  Watcher_Knights: 'watcher-knights', Uumuu: 'uumuu',
};
const ORDER = ['claw', 'dash', 'wings', 'cdash', 'tear', 'shade', 'dive', 'fireball', 'scream', 'lantern', 'simple', 'tram', 'crest',
  'shopkey', 'elegant', 'love', 'brand', 'dreamnail', 'awoken', 'lurien', 'monomon', 'herrah', 'sly'];

const json = (s) => JSON.parse(s.replace(/^\uFEFF/, '').replace(/\/\/[^\n"]*$/gm, ''));
async function get(rel) {
  const r = await fetch(RM + rel);
  if (!r.ok) throw new Error(`${rel}: ${r.status}`);
  return json(await r.text());
}

/* ── Sets of ways: each way a sorted list of keys; a value is the minimal ways, the smallest first ── */
const TRUE = [[]], FALSE = [];
function minimize(sets) {
  const u = new Map();
  for (const s of sets) { const w = [...new Set(s)].sort(); u.set(w.join('+'), w); }
  const out = [];
  for (const s of [...u.values()].sort((a, b) => a.length - b.length || a.join().localeCompare(b.join()))) {
    if (!out.some((o) => o.every((i) => s.includes(i)))) out.push(s);
  }
  return out.slice(0, WAYS);
}
const or = (a, b) => (!a.length ? b : !b.length ? a : minimize([...a, ...b]));
const and = (a, b) => { const r = []; for (const x of a) for (const y of b) r.push([...x, ...y]); return minimize(r); };

function solve({ locations, transitions, waypoints, macros, terms, doors }) {
  const settings = new Set(terms.SignedByte.slice(0, terms.SignedByte.indexOf('DREAMER')));
  const nodes = new Map();
  for (const x of transitions) nodes.set(x.Name, x.logic);
  for (const x of waypoints) nodes.set(x.name, x.logic);
  nodes.set('Tutorial_01', 'TRUE');   // the game starts in King's Pass
  const from = new Map();
  for (const [name, d] of Object.entries(doors)) if (d.VanillaTarget) from.set(d.VanillaTarget, name);
  const locs = new Map(locations.map((x) => [x.name, x.logic]));
  const value = new Map();
  const parsed = new Map();
  function parse(s) {
    if (parsed.has(s)) return parsed.get(s);
    const t = s.match(/\(|\)|\||\+|[^\s()|+]+/g) || [];
    let i = 0;
    const atom = () => { const x = t[i++]; if (x === '(') { const e = orE(); i++; return e; } return { t: x.replace(/\/$/, '') }; };
    const andE = () => { const xs = [atom()]; while (t[i] === '+') { i++; xs.push(atom()); } return xs.length === 1 ? xs[0] : { and: xs }; };
    const orE = () => { const xs = [andE()]; while (t[i] === '|') { i++; xs.push(andE()); } return xs.length === 1 ? xs[0] : { or: xs }; };
    const e = orE(); parsed.set(s, e); return e;
  }
  function term(x, depth) {
    if (x === 'TRUE' || x === 'ANY') return TRUE;
    if (x === 'FALSE' || x === 'NONE') return FALSE;
    if (x[0] === '$') {
      const f = x.slice(1).replace(/\[.*/, ''), arg = (x.match(/\[(.*)\]/) || [])[1] || '';
      if (f === 'StartLocation') return arg === "King's Pass" ? TRUE : FALSE;
      if (['SHRIEKPOGO', 'SHADESKIP', 'SLOPEBALL'].includes(f)) return FALSE;   // skips
      return TRUE;   // state checks (casting a spell, taking a hit, a charm equipped): not a need
    }
    const m = x.match(/^([^<>=]+)([<>=])(\d+)$/);
    if (m) {
      const [, n, op, v] = m, k = Number(v);
      if (settings.has(n)) return (op === '>' ? 0 > k : op === '<' ? 0 < k : k === 0) ? TRUE : FALSE;
      if (n === 'LEFTDASH' || n === 'RIGHTDASH') return k >= 1 ? [['shade']] : [['dash']];
      if (n === 'DREAMNAIL') return k >= 1 ? [['awoken']] : [['dreamnail']];
      if (n === 'DREAMER') return k >= 2 ? [['herrah', 'lurien', 'monomon']] : TRUE;
      if (n === 'SIMPLE') return [['simple']];
      if (n === 'QUAKE') return [['dive']];
      if (n === 'FIREBALL') return [['fireball']];
      if (n === 'SCREAM') return [['scream']];
      return TRUE;   // geo, grubs, essence, charms, masks…
    }
    if (settings.has(x)) return FALSE;
    if (x in ITEM) return [[ITEM[x]]];
    if (x in macros) return depth > 40 ? FALSE : ev(parse(macros[x]), depth + 1);
    if (nodes.has(x)) { const v = value.get(x) || FALSE; return EVENTS[x] ? and(v, [[EVENTS[x]]]) : v; }
    if (locs.has(x)) return depth > 40 ? FALSE : ev(parse(locs.get(x)), depth + 1);
    return TRUE;
  }
  function ev(e, d = 0) {
    if (e.t) return term(e.t, d);
    if (e.and) return e.and.reduce((a, x) => (a.length ? and(a, ev(x, d)) : a), TRUE);
    return e.or.reduce((a, x) => or(a, ev(x, d)), FALSE);
  }
  for (let changed = true, it = 0; changed; it++) {
    if (it > 400) throw new Error('the logic did not settle');
    changed = false;
    for (const [n, l] of nodes) {
      let v = ev(parse(l));
      if (from.has(n)) v = or(v, value.get(from.get(n)) || FALSE);   // walked in through the door that leads here
      const old = value.get(n) || FALSE;
      if (JSON.stringify(v) !== JSON.stringify(old)) { value.set(n, v); changed = true; }
    }
  }
  const out = {};
  for (const [n, l] of locs) {
    let ways = ev(parse(l));
    if (OWN[n]) ways = ways.filter((w) => !w.includes(OWN[n]));
    out[n] = ways;
  }
  return out;
}

// The ways → clauses: every set of up to three keys that each way holds one of, the minimal ones.
function clauses(ways) {
  if (!ways.length) return null;   // unreachable without skips: says nothing
  const keys = [...new Set(ways.flat())].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const out = [];
  // Smallest first, so a clause's subsets are found before it.
  for (let size = 1; size <= 3; size++) {
    const found = [];
    const walk = (start, c) => {
      if (c.length === size) {
        if (ways.every((w) => w.some((k) => c.includes(k))) && !out.some((o) => o.every((k) => c.includes(k)))) found.push(c);
        return;
      }
      for (let i = start; i < keys.length; i++) walk(i + 1, [...c, keys[i]]);
    };
    walk(0, []);
    out.push(...found);
  }
  return out.map((c) => c.join('|'));
}

async function main() {
  const [locations, transitions, waypoints, macros, terms, doors] = await Promise.all(
    ['Logic/locations.json', 'Logic/transitions.json', 'Logic/waypoints.json', 'Logic/macros.json', 'Logic/terms.json', 'Data/transitions.json'].map(get));
  const ways = solve({ locations, transitions, waypoints, macros, terms, doors });
  const own = Object.fromEntries(locations.map((x) => [x.name, x.logic]));
  const rows = [];
  let n = 0;
  for (const name of Object.keys(ways).sort()) {
    const c = clauses(ways[name]);
    const boss = ((own[name].match(/Defeated_([A-Za-z_]+)/) || [])[1]);
    const b = boss && BOSS[boss];
    rows.push(`    ${JSON.stringify(name)}: { n: ${JSON.stringify(c || [])}${b ? `, boss: ${JSON.stringify(b)}` : ''} },`);
    n++;
  }
  const src = `/* js/requires.js: GENERATED by tools/gen-requires.js (\`npm run requires\`): don't edit by hand.
   What each place of the kingdom needs (the randomizer's logic, solved for the vanilla game with no
   skips): PLACES[name] (ItemChanger's place name) = { n: clauses (none: it needs nothing), boss? }, a clause one need key or
   an «or» of up to three ('dash|wings'); boss, the Journal id of the boss its logic asks defeated.
   ${n} places. */
(() => {
  'use strict';
  const HK = globalThis.HK || (globalThis.HK = {});
  const PLACES = {
${rows.join('\n')}
  };
  HK.requires = { PLACES };
  if (typeof module !== 'undefined' && module.exports) module.exports = HK.requires;
})();
`;
  fs.writeFileSync(OUT, src);
  console.log(`js/requires.js: ${n} places`);
}
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { solve, clauses };
