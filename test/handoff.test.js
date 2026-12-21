/* test/handoff.test.js: a save's game to a phone in one QR code (js/handoff.js): the game comes
   back as the slot had it, the text forms round-trip, a code from other data or broken says so,
   the phone puts the game where it belongs, and each way it ends is told to Footworn with what
   happened and how it came, never the game. Over the author's real saves too, when they're on
   this machine (read only; skipped elsewhere, as in CI). Ported from the sister's. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const C = require('../js/codec.js');
const F = require('../js/savefile.js');
const S = require('../js/saves.js');
const P = require('../js/progress.js');
const HJ = require('../js/hunter.js');
const CO = require('../js/collectibles.js');
const PE = require('../js/people.js');
const MAP = require('../js/map.js');
const H = require('../js/handoff.js');

const ID = [0xde, 0xad, 0xbe, 0xef, 2];
const memory = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const every = (list, step) => list.filter((_, i) => i % step === 0);
/* What the phone must show: the slot's keys but «Since last time», with the rooms the Map reads
   (H.kept); the rooms you know and the geo rocks as sets (nothing reads their order). */
function expected(snap) {
  const out = {};
  for (const k of H.KEYS) if (typeof snap[k] === 'string') out[k] = snap[k];
  if (out['hollow.progress']) {
    const p = JSON.parse(out['hollow.progress']);
    p.mapped = H.kept(p.mapped).sort();
    p.rocks = [...p.rocks].sort();
    out['hollow.progress'] = p;
  }
  return out;
}
const sameGame = (a, b, msg) => {
  const x = expected(a), y = expected(b);
  delete x['hollow.meta']; delete y['hollow.meta'];
  assert.deepStrictEqual(x, y, msg);
  const m = JSON.parse(a['hollow.meta']); delete m.handoff;
  assert.deepStrictEqual(m, JSON.parse(b['hollow.meta']), msg);
};

// A game with something in every list, and things the data doesn't have: no save needed.
function fixture() {
  const rooms = Object.keys(MAP.ROOMS);
  const progress = P.normalize({
    ids: every(P.ID_LIST, 2), counts: { geo: 12345, essence: 800, shards: 2, 'pale-ore': 3 },
    found: every(CO.ITEMS.map((it) => it.id), 3), bench: 'Town', away: false,
    shade: { scene: 'Crossroads_01', geo: 420, x: 1.25, y: -3.5, sx: 40.1, sy: 12 },
    gate: { scene: 'Fungus1_01', x: 2, y: 3, sx: 5.5, sy: 6.25 }, statues: ['gruz-mother', 'not-a-statue'],
    mapped: [...every(rooms, 4), 'Cinematic_Ending_A'], markers: [{ c: 'r', x: 1, y: 2 }, { c: 'w', x: -3.5, y: 4 }],
    alts: Object.keys(P.ALTS).slice(0, 2), opened: every(P.OPENED, 5), rocks: every(P.ROCKS, 3).reverse(), met: every(PE.FLAGS, 2),
  });
  const book = Object.fromEntries(every(HJ.BOOK.map((r) => r.id), 3).map((id) => [id, 0]));
  return {
    'hollow.build': C.encode(C.PRESETS.max),
    'hollow.owned': JSON.stringify(['swarm', 'compass', 'fheart', 'kingsoul', 'grimmchild']),
    'hollow.journal': JSON.stringify(HJ.normalize(book)),
    'hollow.hall': JSON.stringify({ 'gruz-mother': ['at', 'asra'] }),
    'hollow.bindings': JSON.stringify({ done: { master: ['nail'] }, all: [], unlocked: ['master'] }),
    'hollow.progress': JSON.stringify(progress),
    'hollow.feats': JSON.stringify(['test-of-resolve']),
    'hollow.meta': JSON.stringify({ time: 4321.5, completion: 37, geo: 12345, steel: true, saved: 1764500000000 }),
    'hollow.prev': JSON.stringify({ snap: {}, saved: 1 }),
  };
}

test('a game made up of every list comes back as the slot had it', async () => {
  const snap = fixture();
  const bytes = await H.encode(snap, ID);
  const d = await H.decode(bytes);
  assert.strictEqual(d.ok, true);
  assert.strictEqual(d.id, 'deadbeef02');
  sameGame(d.snap, snap);
  // «Since last time» stays on the computer; the room the Map doesn't draw stays behind.
  assert.ok(!('hollow.prev' in d.snap));
  const p = JSON.parse(d.snap['hollow.progress']);
  assert.ok(!p.mapped.includes('Cinematic_Ending_A'));
  // A statue the data doesn't have travels by its name.
  assert.deepStrictEqual(p.statues, ['gruz-mother', 'not-a-statue']);
});

test('a slot with only some keys comes back with only those', async () => {
  const snap = { 'hollow.build': C.encode(C.PRESETS.base), 'hollow.owned': '[]', 'hollow.meta': '{"time":1}' };
  const d = await H.decode(await H.encode(snap, ID));
  assert.deepStrictEqual(d.snap, snap);
});

test('the bytes go as digits and as base64url and come back the same', () => {
  for (let n = 1; n <= 30; n++) {
    const b = Uint8Array.from({ length: n }, (_, i) => (i * 97 + n * 13) & 255);
    if (n === 7) b.fill(255);
    assert.deepStrictEqual(H.fromDigits(H.toDigits(b)), b, `digits, ${n} bytes`);
    assert.deepStrictEqual(H.fromB64(H.toB64(b)), b, `base64url, ${n} bytes`);
    assert.strictEqual(H.toB64(b), Buffer.from(b).toString('base64url'));
  }
  assert.strictEqual(H.fromDigits('12a'), null);
  assert.strictEqual(H.fromDigits('99999999999999999999'), null, 'a chunk past its bytes');
  assert.strictEqual(H.fromB64('a'), null);
});

test('the address: the code and the link lead to the site online, the game in the hash', async () => {
  const bytes = await H.encode(fixture(), ID);
  const code = H.codeFor('en', bytes);
  assert.strictEqual(code.prefix, 'https://hallownestcalculator.com/#n=');
  assert.strictEqual(H.codeFor('es', bytes).prefix, 'https://hallownestcalculator.com/es/#n=');
  assert.match(code.digits, /^\d+$/);
  const link = H.linkFor('es', bytes);
  assert.ok(link.startsWith('https://hallownestcalculator.com/es/#g='));
  assert.deepStrictEqual(H.fromHash('#n=' + code.digits), { via: 'qr', bytes });
  assert.deepStrictEqual(H.fromHash(new URL(link).hash), { via: 'link', bytes });
  assert.strictEqual(H.fromHash('#view=map'), null);
  assert.strictEqual(H.fromHash(''), null);
  assert.deepStrictEqual(H.fromHash('#n=12a'), { via: 'qr', bytes: null });
});

test('a code from other data, broken, or too short says why', async () => {
  const bytes = await H.encode(fixture(), ID);
  const other = bytes.slice(); other[2] ^= 1;
  assert.deepStrictEqual(await H.decode(other), { ok: false, why: 'stale' });
  const format = bytes.slice(); format[0] = 9;
  assert.deepStrictEqual(await H.decode(format), { ok: false, why: 'stale' });
  assert.deepStrictEqual(await H.decode(bytes.slice(0, 40)), { ok: false, why: 'bad' });
  assert.deepStrictEqual(await H.decode(bytes.slice(0, 5)), { ok: false, why: 'bad' });
});

// js/app.js's track(), lifted out and run with a stub Footworn, as the page runs it (free mode: no pct).
function trackOf() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
  const m = /function track\(name, props\) \{([\s\S]*?)\n  \}/.exec(src);
  assert.ok(m, 'js/app.js has track');
  const sent = [];
  const window = { footworn: { event: (name, props) => sent.push({ name, props }) } };
  const track = new Function('window', 'footworn', 'App', 'HK', `return function track(name, props) {${m[1]}\n};`)(window, window.footworn, {}, {});
  return { track, sent };
}

test('the phone: an empty save, the same game again, four full and the pick, each told to Footworn', async () => {
  const snap = fixture();
  const qr = H.fromHash('#n=' + H.toDigits(await H.encode(snap, ID)));
  const store = memory();
  const { track, sent } = trackOf();
  const tell = (o) => { const [name, props] = H.eventOf(o); track(name, props); };

  const first = await H.arrive(qr, { store, S, now: 1 });
  assert.deepStrictEqual(first, { result: 'ok', via: 'qr', n: 1 });
  tell(first);
  assert.strictEqual(S.read(store).active, 1);
  assert.deepStrictEqual(H.handoffOf(S.snapshot(store)), { id: 'deadbeef02', at: 1 });

  const again = await H.arrive(qr, { store, S, now: 2 });
  assert.deepStrictEqual(again, { result: 'same', via: 'qr', n: 1 });
  tell(again);
  assert.deepStrictEqual(Object.keys(S.read(store).slots).filter((k) => k !== '0'), [], 'still one save');

  // Three other games in 2 to 4 (another computer's), then a new one from a third: all four full.
  for (const n of [2, 3, 4]) S.importTo(store, n, { ...snap, 'hollow.meta': JSON.stringify({ handoff: { id: 'aaaaaaaaa' + n, at: 0 } }) });
  const link = H.fromHash('#g=' + H.toB64(await H.encode(snap, [1, 1, 1, 1, 1])));
  const full = await H.arrive(link, { store, S, now: 3 });
  assert.strictEqual(full.result, 'ask');
  assert.strictEqual(full.via, 'link');
  tell(full);
  const picked = H.pick(full, 3, { store, S });
  assert.deepStrictEqual(picked, { result: 'pick', via: 'link', n: 3 });
  tell(picked);
  assert.strictEqual(S.read(store).active, 3);
  assert.strictEqual(H.handoffOf(S.snapshot(store)).id, '0101010101');

  const other = qr.bytes.slice(); other[3] ^= 1;
  tell(await H.arrive({ via: 'qr', bytes: other }, { store, S }));
  tell(await H.arrive({ via: 'link', bytes: null }, { store, S }));
  tell(await H.arrive({ via: 'qr', bytes: qr.bytes.slice(0, 30) }, { store, S }));

  assert.deepStrictEqual(sent, [
    { name: 'phone-arrive', props: { result: 'ok', via: 'qr' } },
    { name: 'phone-arrive', props: { result: 'same', via: 'qr' } },
    { name: 'phone-arrive', props: { result: 'ask', via: 'link' } },
    { name: 'phone-pick', props: { via: 'link' } },
    { name: 'phone-arrive', props: { result: 'stale', via: 'qr' } },
    { name: 'phone-arrive', props: { result: 'bad', via: 'link' } },
    { name: 'phone-arrive', props: { result: 'bad', via: 'qr' } },
  ]);
});

test("a browser that can't inflate says so, and Footworn hears 'old'", async () => {
  const bytes = await H.encode(fixture(), ID);
  const keep = globalThis.DecompressionStream;
  globalThis.DecompressionStream = undefined;
  try {
    const o = await H.arrive({ via: 'qr', bytes }, { store: memory(), S });
    assert.deepStrictEqual(o, { result: 'old', via: 'qr' });
    assert.deepStrictEqual(H.eventOf(o), ['phone-arrive', { result: 'old', via: 'qr' }]);
  } finally { globalThis.DecompressionStream = keep; }
});

/* The author's saves, when this machine has them: the game's own folders (Proton's and the native
   build's) and a 112% run kept in Downloads (tools/check-pack.js's folder). */
const HOME = os.homedir();
const FOLDERS = [
  '.local/share/Steam/steamapps/compatdata/367520/pfx/drive_c/users/steamuser/AppData/LocalLow/Team Cherry/Hollow Knight',
  '.config/unity3d/Team Cherry/Hollow Knight', 'Downloads',
].map((d) => path.join(HOME, d)).filter((d) => fs.existsSync(d));
const SAVE = /^user\d+(_[\d.]+)?\.dat$/;
function saves(dir, depth = 0) {
  const out = [];
  let list = [];
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
  for (const e of list) {
    const p = path.join(dir, e.name);
    if (e.isDirectory() && depth < 3) out.push(...saves(p, depth + 1));
    else if (e.isFile() && SAVE.test(e.name)) out.push(p);
  }
  return out;
}
const QR = (() => {
  try { return vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'vendor', 'qrcodegen.js'), 'utf8') + ';qrcodegen'); } catch (e) { return null; }
})();
const files = FOLDERS.flatMap((d) => saves(d));
test('every real save comes back as the slot had it, in one QR code', { skip: !files.length && 'no saves on this machine' }, async () => {
  let n = 0, most = 0, least = Infinity, top = 0;
  for (const file of files) {
    const r = F.read(new Uint8Array(fs.readFileSync(file)));
    if (!r.ok) continue;
    const snap = F.toSnapshot(r.pd, r.sd, fs.statSync(file).mtimeMs);
    const bytes = await H.encode(snap, ID);
    const c = H.codeFor('es', bytes);
    const d = await H.decode(H.fromDigits(c.digits));
    assert.strictEqual(d.ok, true, file);
    sameGame(d.snap, snap, file);
    // The QR code: the address in byte mode, the digits in numeric mode, the lowest correction.
    const seg = QR.QrSegment;
    const qr = QR.QrCode.encodeSegments([seg.makeBytes([...Buffer.from(c.prefix)]), seg.makeNumeric(c.digits)], QR.QrCode.Ecc.LOW, 1, 40, -1, true);
    top = Math.max(top, qr.version);
    most = Math.max(most, bytes.length);
    least = Math.min(least, bytes.length);
    n++;
  }
  assert.ok(n > 0);
  // A QR code of version 40 at the lowest correction holds 2,953 bytes; ours stay well under it.
  assert.ok(most < 1500, `the largest game is ${most} bytes`);
  assert.ok(top <= 30, `the densest code is version ${top}`);
  console.log(`# ${n} saves: ${least} to ${most} bytes, QR version up to ${top}`);
});

/* Free mode's marks (ported from the sister's, pharloom #311): what counts as marked, and the
   phone puts them in its Free mode, asking first when that one has marks of its own. */
test('Free mode counts as marked only past a first visit and an empty New Game', () => {
  assert.strictEqual(H.marked({}), false, 'a first visit: no keys');
  assert.strictEqual(H.marked({ 'hollow.build': 'v=1&masks=9' }), false, 'a build tried');
  assert.strictEqual(H.marked({ 'hollow.owned': '[]', 'hollow.journal': '{}', 'hollow.progress': JSON.stringify({ counts: { geo: 0 } }) }), false, 'a New Game');
  assert.strictEqual(H.marked({ 'hollow.owned': JSON.stringify(C.OWN_MAX) }), false, 'every charm, as a first visit');
  assert.strictEqual(H.marked({ 'hollow.owned': '["fury"]' }), true);
  assert.strictEqual(H.marked({ 'hollow.owned': '[]', 'hollow.journal': '{"vengefly":0}' }), true);
  assert.strictEqual(H.marked({ 'hollow.progress': JSON.stringify({ found: [CO.ITEMS[0].id] }) }), true);
  assert.strictEqual(H.marked({ 'hollow.feats': '["MASKED"]' }), true);
});

test("the phone: Free mode's marks go to its Free mode, asked first over marks of its own", async () => {
  const marks = { 'hollow.build': 'v=1&masks=6&nail=1', 'hollow.owned': '["fury","steady"]', 'hollow.journal': JSON.stringify({ vengefly: 0, gruzzer: 3 }),
    'hollow.progress': JSON.stringify({ ids: [P.ID_LIST[0]], found: every(CO.ITEMS, 9).map((it) => it.id), counts: { geo: 120 } }) };
  // What travels: the marks, never the site's own keys nor a profile.
  assert.deepStrictEqual(Object.keys(H.freeKeys({ ...marks, 'hollow.run': '{}', 'hollow.baseline': 'v=1', 'hollow.meta': '{}' })).sort(), Object.keys(marks).sort());
  const code = H.fromHash('#n=' + H.toDigits(await H.encode(H.freeKeys(marks), [1, 2, 3, 4, S.FREE])));
  const store = memory();
  // The phone is in a save of its own: the marks go to Free mode, and it's left there; the save untouched.
  S.importTo(store, 2, { 'hollow.owned': '["grubsong"]' });
  S.select(store, 2);
  const { track, sent } = trackOf();
  const tell = (o) => { const [name, props] = H.eventOf(o); track(name, props); };
  const first = await H.arrive(code, { store, S });
  assert.deepStrictEqual(first, { result: 'ok', via: 'qr', from: 'free', n: S.FREE });
  tell(first);
  assert.strictEqual(S.read(store).active, S.FREE);
  assert.strictEqual(store.getItem('hollow.owned'), '["fury","steady"]');
  assert.strictEqual(store.getItem('hollow.build'), marks['hollow.build']);
  assert.strictEqual(S.list(store).find((x) => x.n === 2).snap['hollow.owned'], '["grubsong"]');
  // The same marks again: nothing to ask.
  const again = await H.arrive(code, { store, S });
  assert.deepStrictEqual(again, { result: 'same', via: 'qr', from: 'free', n: S.FREE });
  tell(again);
  // Marks of its own: asked, and replaced only on the pick.
  store.setItem('hollow.owned', '["grubsong","fury"]');
  const asked = await H.arrive(code, { store, S });
  assert.strictEqual(asked.result, 'ask');
  assert.strictEqual(asked.from, 'free');
  tell(asked);
  assert.strictEqual(store.getItem('hollow.owned'), '["grubsong","fury"]', 'nothing replaced before the answer');
  assert.strictEqual(H.pick(asked, 1, { store, S }), null, 'only Free mode takes them');
  const picked = H.pick(asked, S.FREE, { store, S });
  assert.deepStrictEqual(picked, { result: 'pick', via: 'qr', from: 'free', n: S.FREE });
  tell(picked);
  assert.strictEqual(store.getItem('hollow.owned'), '["fury","steady"]');
  assert.deepStrictEqual(sent, [
    { name: 'phone-arrive', props: { result: 'ok', via: 'qr', from: 'free' } },
    { name: 'phone-arrive', props: { result: 'same', via: 'qr', from: 'free' } },
    { name: 'phone-arrive', props: { result: 'ask', via: 'qr', from: 'free' } },
    { name: 'phone-pick', props: { via: 'qr', from: 'free' } },
  ]);
});
