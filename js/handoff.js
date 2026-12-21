/* js/handoff.js: a save's game in one QR code, from the computer to a phone (ported from the
   sister's, design/03-redesign.md there, step 1f; here docs/guide.md, Saves). Pure: no DOM, no
   storage; js/app-handoff.js draws and reads it.
   A phone has no save file (it's on the computer, or a console), so the computer hands it the game
   the site read: the slot's keys (js/saves.js KEYS, js/savefile.js toSnapshot), in as few bytes as
   a single code holds.
     · Every list the site keeps by its own data goes as one bit per thing, in that data's order:
       the charms found (by the game's charm number, as toSnapshot lists them), and of
       hollow.progress the ids, the collectibles found, the rooms you know, the map's second
       drawings, what's opened and broken, the geo rocks, the people met and the Hall's statues.
       What a list has that the data doesn't goes by its name in the rest, but for the rooms: the
       site reads them only against the Map's rooms (js/app-map.js roomState: a room, or its
       drawing's scene), so a room the Map doesn't draw (a cutscene, a dream, a boss's arena in
       Godhome) stays behind. kept() says which go.
       They come back in the data's order, which is the order the save gives them for all but the
       rooms you know and the geo rocks (the save's own order there): nothing reads those two as a
       list, only whether a room or a rock is in it.
     · The Hunter's Journal as short numbers (varints), one per entry in js/hunter.js BOOK's order:
       0 not there, else the defeats left plus one.
     · The rest as JSON: the build's link (hollow.build), the Hall's marks, the lifeblood door,
       hollow.progress's counts, bench, shade, Dreamgate and markers, the profile (hollow.meta) and
       the site's own keys a slot carries (the half-done pantheon, the pinned build, the
       achievements marked by hand). Not hollow.prev: «Since last time» is the computer's.
   Then deflate-raw (CompressionStream), behind ten bytes nobody compresses: the format, the
   fingerprint of every list above (both ends must have the same data to agree on what a bit is:
   a page opened before the site changed can't be read by today's, and the phone says so), and the
   game's id (four bytes of the computer's own, kept in its storage, and the slot's number: the
   same game handed again goes back to the save it went to the first time). Slot 0 is Free mode's
   marks (freeKeys: the keys it marks by hand in), packed the same way, which go to the phone's
   Free mode (toFree; ported from the sister's, pharloom #311).
   Measured on the author's 63 saves (1-Dec-2026): 217 to 958 bytes, against 0.9 to 4.8 KB for
   the slot's keys deflated (as one code, no). In the QR code the bytes go as decimal digits (QR
   numeric mode: 7 bytes → 17 digits, as dense as binary), a code of version 10 to 23 at the lowest
   correction; in a link, as base64url (shorter to paste: 330 to 1,320 characters).
   Where the code leads: always the site online (SITE), also when the computer opens it over
   file:// or a local server; a phone can only open an address. The game travels in the hash,
   which the browser never sends to any server (GitHub Pages, Footworn): #n=<digits> from the
   code, #g=<base64url> from a copied link. */
(() => {
  'use strict';
  const HK = globalThis.HK || (globalThis.HK = {});
  const S = HK.saves || require('./saves.js');
  const F = HK.savefile || require('./savefile.js');
  const D = HK.data || require('./data.js');
  const C = HK.codec || require('./codec.js');
  const HJ = HK.hunter || require('./hunter.js');
  const HG = HK.hall || require('./hall.js');
  const P = HK.progress || require('./progress.js');
  const CO = HK.collectibles || require('./collectibles.js');
  const PE = HK.people || require('./people.js');
  const MAP = HK.map || require('./map.js');

  const FORMAT = 1;
  const HEAD = 10;                       // format, fingerprint (4), id (5)
  const MAX_BODY = 1 << 20;              // a body that inflates past this is no game of ours
  const SITE = 'https://hallownestcalculator.com/';

  // The slot's keys that travel: all but «Since last time» (the computer's, js/changes.js).
  const KEYS = S.KEYS.filter((k) => k !== 'hollow.prev');
  // Those packed against the data; the rest go as their strings.
  const PACKED = ['hollow.owned', 'hollow.journal', 'hollow.progress'];
  const RAW = KEYS.filter((k) => !PACKED.includes(k));
  const ROOM_KEYS = ['ids', 'counts', 'found', 'bench', 'away', 'shade', 'gate', 'statues', 'mapped', 'markers', 'alts', 'opened', 'rocks', 'met'];

  /* The lists a bit stands for. Built at first use: the data scripts are all loaded by then. */
  let SCHEMA = null;
  function schema() {
    if (SCHEMA) return SCHEMA;
    // The charms in the game's number order, each with its versions (savefile's versionOf): the order toSnapshot writes.
    const versions = (id) => (['heart', 'greed', 'strength'].includes(id) ? ['f' + id, 'u' + id]
      : id === 'king' ? ['kingsoul', 'voidheart'] : id === 'grimm' ? ['grimmchild', 'melody'] : [id]);
    const charms = Object.keys(F.CHARM_OF_NUM).map(Number).sort((a, b) => a - b).flatMap((n) => versions(F.CHARM_OF_NUM[n]));
    for (const c of D.CHARMS) if (!charms.includes(c.id)) charms.push(c.id);
    // The Map's rooms, and the scene each drawing belongs to (js/app-map.js sceneOf).
    const rooms = [...new Set(Object.keys(MAP.ROOMS).flatMap((r) => [r, r.replace(/_(b|c|d|part_b|left|right)$/, '')]))];
    const lists = {
      owned: charms, book: HJ.BOOK.map((r) => r.id),
      ids: P.ID_LIST, found: CO.ITEMS.map((it) => it.id), mapped: rooms, alts: Object.keys(P.ALTS),
      opened: P.OPENED, rocks: P.ROCKS, met: PE.FLAGS, statues: HG.STATUES.map((s) => s.id),
    };
    const at = Object.fromEntries(Object.entries(lists).map(([k, l]) => [k, new Map(l.map((x, i) => [x, i]))]));
    SCHEMA = { lists, at, print: fnv(JSON.stringify([FORMAT, KEYS, ROOM_KEYS, lists])) };
    return SCHEMA;
  }
  // FNV-1a, 32 bits.
  function fnv(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }

  /* ── Bytes ── */
  class Out {
    constructor() { this.parts = []; }
    bits(n, on) { const b = new Uint8Array(Math.ceil(n / 8)); for (const i of on) if (Number.isInteger(i) && i >= 0 && i < n) b[i >> 3] |= 1 << (i & 7); this.parts.push(b); }
    varint(v) { const o = []; v = Math.max(0, Math.floor(v)); while (v > 127) { o.push((v % 128) | 128); v = Math.floor(v / 128); } o.push(v); this.parts.push(Uint8Array.from(o)); }
    raw(b) { this.parts.push(b); }
    bytes() { const n = this.parts.reduce((a, p) => a + p.length, 0); const o = new Uint8Array(n); let at = 0; for (const p of this.parts) { o.set(p, at); at += p.length; } return o; }
  }
  class In {
    constructor(b) { this.b = b; this.at = 0; }
    bits(n) { const len = Math.ceil(n / 8); if (this.at + len > this.b.length) throw new Error('short'); const on = []; for (let i = 0; i < n; i++) if (this.b[this.at + (i >> 3)] & (1 << (i & 7))) on.push(i); this.at += len; return on; }
    varint() { let v = 0, m = 1; for (;;) { if (this.at >= this.b.length || m > 2 ** 49) throw new Error('short'); const x = this.b[this.at++]; v += (x & 127) * m; if (!(x & 128)) return v; m *= 128; } }
    rest() { const r = this.b.subarray(this.at); this.at = this.b.length; return r; }
  }
  const utf8 = (s) => new TextEncoder().encode(s);
  const text = (b) => new TextDecoder().decode(b);
  const json = (s, d) => { if (typeof s !== 'string') return d; try { return JSON.parse(s); } catch (e) { return d; } };
  // A list as bits over its data (the ones it has), and what the data doesn't have.
  function putList(out, name, list) {
    const S2 = schema(), l = S2.lists[name], at = S2.at[name];
    const have = Array.isArray(list) ? list : [];
    out.bits(l.length, have.filter((x) => at.has(x)).map((x) => at.get(x)));
    return have.filter((x) => !at.has(x));
  }
  const getList = (inp, name) => { const l = schema().lists[name]; return inp.bits(l.length).map((i) => l[i]); };

  /* A slot's keys → the body (not compressed). */
  function body(snap) {
    const s = snap && typeof snap === 'object' ? snap : {};
    const out = new Out();
    // Which keys the slot has.
    out.bits(KEYS.length, KEYS.map((k, i) => (typeof s[k] === 'string' ? i : -1)));
    const left = {};
    // The charms found.
    const owned = json(s['hollow.owned'], []);
    const ownedOff = putList(out, 'owned', owned);
    if (ownedOff.length) left.owned = ownedOff;
    // The Journal.
    const book = json(s['hollow.journal'], {}) || {};
    for (const id of schema().lists.book) out.varint(Number.isInteger(book[id]) ? book[id] + 1 : 0);
    // The rest of the game (js/progress.js).
    const p = json(s['hollow.progress'], {}) || {};
    for (const k of ['ids', 'found', 'mapped', 'alts', 'opened', 'rocks', 'met']) {
      const off = putList(out, k, k === 'mapped' ? kept(p.mapped || []) : p[k]);
      if (off.length) left[k] = off;
    }
    out.bits(1, Array.isArray(p.statues) ? [0] : []);
    const statuesOff = putList(out, 'statues', p.statues);
    if (statuesOff.length) left.statues = statuesOff;
    const rest = { counts: p.counts, bench: p.bench, away: p.away, shade: p.shade, gate: p.gate, markers: p.markers };
    // The profile without where it came from (a copy isn't handed on: js/app-handoff.js offered).
    const meta = json(s['hollow.meta'], null);
    if (meta && typeof meta === 'object') delete meta.handoff;
    const raw = RAW.map((k) => (k === 'hollow.meta' && meta ? JSON.stringify(meta) : typeof s[k] === 'string' ? s[k] : null));
    out.raw(utf8(JSON.stringify([raw, rest, left])));
    return out.bytes();
  }
  /* The body → the slot's keys, or an Error. */
  function unbody(bytes) {
    const inp = new In(bytes);
    const has = new Set(inp.bits(KEYS.length).map((i) => KEYS[i]));
    const owned = getList(inp, 'owned');
    const book = {};
    for (const id of schema().lists.book) { const v = inp.varint(); if (v) book[id] = v - 1; }
    const p = {};
    for (const k of ['ids', 'found', 'mapped', 'alts', 'opened', 'rocks', 'met']) p[k] = getList(inp, k);
    const statuesKnown = inp.bits(1).length > 0;
    const statues = getList(inp, 'statues');
    const tail = JSON.parse(text(inp.rest()));
    if (!Array.isArray(tail) || tail.length !== 3 || !Array.isArray(tail[0]) || tail[0].length !== RAW.length) throw new Error('shape');
    const [raw, rest, left] = tail;
    const off = (k) => (left && Array.isArray(left[k]) ? left[k] : []);
    const snap = {};
    RAW.forEach((k, i) => { if (has.has(k) && typeof raw[i] === 'string') snap[k] = raw[i]; });
    if (has.has('hollow.owned')) snap['hollow.owned'] = JSON.stringify([...owned, ...off('owned')]);
    if (has.has('hollow.journal')) snap['hollow.journal'] = JSON.stringify(HJ.normalize(book));
    if (has.has('hollow.progress')) {
      for (const k of ['ids', 'found', 'mapped', 'alts', 'opened', 'rocks', 'met']) p[k] = [...p[k], ...off(k)];
      const r = rest && typeof rest === 'object' ? rest : {};
      const all = { ...r, ...p, statues: statuesKnown ? [...statues, ...off('statues')] : null };
      // In normalize's order, as js/progress.js writes it.
      const prog = P.normalize(all);
      snap['hollow.progress'] = JSON.stringify(Object.fromEntries(ROOM_KEYS.map((k) => [k, prog[k]])));
    }
    return snap;
  }

  /* ── deflate-raw, in the browser and in Node alike ── */
  async function through(bytes, stream, cap = Infinity) {
    const s = new Blob([bytes]).stream().pipeThrough(stream);
    const r = s.getReader(), parts = [];
    let n = 0;
    for (;;) {
      const { done, value } = await r.read();
      if (done) break;
      n += value.length;
      if (n > cap) { try { r.cancel(); } catch (e) { /* gone */ } throw new Error('big'); }
      parts.push(value);
    }
    const o = new Uint8Array(n); let at = 0;
    for (const p of parts) { o.set(p, at); at += p.length; }
    return o;
  }
  const canInflate = () => typeof DecompressionStream === 'function' && typeof Blob === 'function';
  const canDeflate = () => typeof CompressionStream === 'function' && typeof Blob === 'function';

  /* A slot's keys and its id (5 bytes: the computer's 4 and the slot) → the bytes to hand over. */
  async function encode(snap, id) {
    const z = await through(body(snap), new CompressionStream('deflate-raw'));
    const out = new Uint8Array(HEAD + z.length);
    const p = schema().print;
    out[0] = FORMAT; out[1] = p >>> 24; out[2] = (p >>> 16) & 255; out[3] = (p >>> 8) & 255; out[4] = p & 255;
    out.set(Uint8Array.from(id).subarray(0, 5), 5);
    out.set(z, HEAD);
    return out;
  }
  /* The bytes → { ok: true, snap, id } or { ok: false, why }: 'stale' (another version of the
     site's data, or another format), 'bad' (not a game of ours), 'old' (the browser can't inflate). */
  async function decode(bytes) {
    if (!bytes || bytes.length <= HEAD) return { ok: false, why: 'bad' };
    const p = ((bytes[1] << 24) | (bytes[2] << 16) | (bytes[3] << 8) | bytes[4]) >>> 0;
    if (bytes[0] !== FORMAT || p !== schema().print) return { ok: false, why: 'stale' };
    if (!canInflate()) return { ok: false, why: 'old' };
    try {
      const raw = await through(bytes.subarray(HEAD), new DecompressionStream('deflate-raw'), MAX_BODY);
      return { ok: true, snap: unbody(raw), id: idText(bytes.subarray(5, HEAD)) };
    } catch (e) {
      return { ok: false, why: 'bad' };
    }
  }
  const idText = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

  /* ── Bytes as text ── */
  const LEN = [0, 3, 5, 8, 10, 13, 15, 17];   // digits for 0..7 bytes
  function toDigits(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 7) {
      const c = bytes.subarray(i, i + 7);
      let n = 0n;
      for (const x of c) n = (n << 8n) | BigInt(x);
      s += n.toString().padStart(LEN[c.length], '0');
    }
    return s;
  }
  function fromDigits(s) {
    if (!/^\d+$/.test(s)) return null;
    const full = Math.floor(s.length / 17), tail = LEN.indexOf(s.length % 17);
    if (tail < 0) return null;
    const out = new Uint8Array(full * 7 + tail);
    let at = 0;
    for (let i = 0; i < s.length; i += 17) {
      const chunk = s.slice(i, i + 17), len = chunk.length === 17 ? 7 : tail;
      let n = BigInt(chunk);
      if (n >= 1n << BigInt(8 * len)) return null;
      for (let k = len - 1; k >= 0; k--) { out[at + k] = Number(n & 255n); n >>= 8n; }
      at += len;
    }
    return out;
  }
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function toB64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0), k = Math.min(3, bytes.length - i);
      s += B64[n >> 18] + B64[(n >> 12) & 63] + (k > 1 ? B64[(n >> 6) & 63] : '') + (k > 2 ? B64[n & 63] : '');
    }
    return s;
  }
  function fromB64(s) {
    if (!/^[A-Za-z0-9_-]+$/.test(s) || s.length % 4 === 1) return null;
    const out = new Uint8Array(Math.floor(s.length * 3 / 4));
    let at = 0;
    for (let i = 0; i < s.length; i += 4) {
      const q = s.slice(i, i + 4), n = [...q].reduce((a, ch, k) => a | (B64.indexOf(ch) << (18 - 6 * k)), 0);
      out[at++] = n >> 16;
      if (q.length > 2) out[at++] = (n >> 8) & 255;
      if (q.length > 3) out[at++] = n & 255;
    }
    return out;
  }

  /* ── The address ── */
  // A hash → { via: 'qr' | 'link', bytes } (bytes null when the text isn't the code's), or null when it carries no game.
  function fromHash(hash) {
    const m = /^#?(n|g)=([^&]*)$/.exec(String(hash || ''));
    if (!m) return null;
    return { via: m[1] === 'n' ? 'qr' : 'link', bytes: m[1] === 'n' ? fromDigits(m[2]) : fromB64(m[2]) };
  }
  // The site online in the page's language: where both the code and the link lead.
  const siteFor = (lang) => SITE + (lang === 'es' ? 'es/' : '');
  const linkFor = (lang, bytes) => siteFor(lang) + '#g=' + toB64(bytes);
  // The code's text in two parts: the address (QR byte mode) and the game's digits (numeric mode).
  const codeFor = (lang, bytes) => ({ prefix: siteFor(lang) + '#n=', digits: toDigits(bytes) });

  /* ── On the phone: where the game goes ──
     Over a Storage-like store and js/saves.js (Sv), no DOM. found is fromHash()'s. The game goes
     back to the save it went to before (its id in that slot's hollow.meta, handoff), read again
     there as the live link reads a new save (Sv.sync: what changed shows as «Since last time»);
     else into the first empty save; else nowhere yet: all four hold other games, and the page asks
     which one it replaces (pick). It's always the save you're in afterwards.
     → { result, via, n?, snap? }: result 'ok' (into an empty save), 'same' (its own again),
     'ask' (snap waits for pick), or decode()'s why: 'stale', 'bad', 'old'. */
  async function arrive(found, { store, S: Sv, now = Date.now() }) {
    const via = found.via;
    if (!found.bytes) return { result: 'bad', via };
    const d = await decode(found.bytes);
    if (!d.ok) return { result: d.why, via };
    if (d.id.endsWith('00')) return toFree(freeKeys(d.snap), via, { store, S: Sv });
    const snap = withId(d.snap, d.id, now);
    const slots = Sv.list(store).filter((x) => x.n !== Sv.FREE);
    const own = slots.find((x) => x.snap && handoffOf(x.snap).id === d.id);
    if (own) { Sv.sync(store, own.n, snap); Sv.select(store, own.n); return { result: 'same', via, n: own.n }; }
    const empty = slots.find((x) => !x.snap);
    if (empty) { Sv.importTo(store, empty.n, snap); Sv.select(store, empty.n); return { result: 'ok', via, n: empty.n }; }
    return { result: 'ask', via, snap };
  }
  /* Free mode's marks: what it keeps of a game marked by hand (the build is its Knight: masks,
     nail, spells…). Not the pantheon run nor the pinned build (the site's), nor a profile. */
  const MARKS = ['hollow.build', 'hollow.owned', 'hollow.journal', 'hollow.hall', 'hollow.bindings', 'hollow.progress', 'hollow.feats'];
  const freeKeys = (snap) => Object.fromEntries(MARKS.filter((k) => typeof (snap || {})[k] === 'string').map((k) => [k, snap[k]]));
  /* Whether Free mode holds a game marked by hand: something of its own beyond a first visit
     (everything unlocked: no keys) and beyond a New Game with nothing marked. Changing the build
     alone is trying builds, not marking. Every key read as its screen reads it. */
  function marked(snap) {
    const k = freeKeys(snap);
    if (k['hollow.owned'] != null) {
      const own = C.ownNormalize(json(k['hollow.owned'], []));
      if (own.length && !(own.length === C.OWN_MAX.length && C.OWN_MAX.every((id) => own.includes(id)))) return true;
    }
    if (Object.keys(HJ.normalize(json(k['hollow.journal'], {}) || {})).length) return true;
    if (Object.keys(HG.normalizeMarks(json(k['hollow.hall'], {}))).length) return true;
    if (k['hollow.progress'] != null && !P.isEmpty(json(k['hollow.progress'], {}))) return true;
    // The door and the achievements by hand are only kept with something in them.
    return k['hollow.bindings'] != null || k['hollow.feats'] != null;
  }
  // The same marks: the same body (it reads every key as the screens do, whatever its spelling).
  const sameKeys = (a, b) => { const x = body(a), y = body(b); return x.length === y.length && x.every((v, i) => v === y[i]); };
  function putFree(keys, Sv, store) {
    Sv.select(store, Sv.FREE);
    for (const k of MARKS) try { if (k in keys) store.setItem(k, keys[k]); else store.removeItem(k); } catch (e) { /* no storage */ }
  }
  /* Free mode's marks (the game's id ends in slot 0): they go to the phone's Free mode, replacing
     its marks, and the phone is left in Free mode; its saves are never touched. A phone whose Free
     mode holds a game marked by hand of its own is asked first ('ask'), unless it's these marks
     already ('same'). */
  function toFree(keys, via, { store, S: Sv }) {
    const free = Sv.list(store).find((x) => x.n === Sv.FREE);
    const here = freeKeys(free && free.snap);
    if (marked(here)) {
      if (sameKeys(here, keys)) { putFree(keys, Sv, store); return { result: 'same', via, from: 'free', n: Sv.FREE }; }
      return { result: 'ask', via, from: 'free', snap: keys };
    }
    putFree(keys, Sv, store);
    return { result: 'ok', via, from: 'free', n: Sv.FREE };
  }
  // All four held other games: the one picked takes it. Or Free mode held marks: n is FREE, and they're replaced.
  function pick(asked, n, { store, S: Sv }) {
    if (asked && asked.from === 'free') {
      if (n !== Sv.FREE || !asked.snap) return null;
      putFree(asked.snap, Sv, store);
      return { result: 'pick', via: asked.via, from: 'free', n };
    }
    if (!Sv.SLOT_IDS.includes(n) || !asked || !asked.snap) return null;
    Sv.importTo(store, n, asked.snap);
    Sv.select(store, n);
    return { result: 'pick', via: asked.via, n };
  }
  // The Footworn event an outcome is told as: what happened and how it came, never the game; from: 'free' for Free mode's marks, as the sister's.
  const eventOf = (o) => { const from = o.from === 'free' ? { from: 'free' } : {};
    return o.result === 'pick' ? ['phone-pick', { via: o.via, ...from }] : ['phone-arrive', { result: o.result, via: o.via, ...from }]; };
  // A slot handed over keeps where it came from: { id, at } (the game's id, when it arrived).
  const parse = (v) => { const x = json(v || 'null', null); return x && typeof x === 'object' ? x : {}; };
  function withId(snap, id, at) {
    return { ...snap, 'hollow.meta': JSON.stringify({ ...parse(snap['hollow.meta']), handoff: { id, at } }) };
  }
  function handoffOf(snap) {
    const h = parse((snap || {})['hollow.meta']).handoff;
    return h && typeof h.id === 'string' && /^[0-9a-f]{10}$/.test(h.id) ? { id: h.id, at: Number.isFinite(h.at) ? h.at : null } : {};
  }

  // The rooms of a list that travel: the Map's (the rest stay behind, as above).
  const kept = (list) => { const at = schema().at.mapped; return (Array.isArray(list) ? list : []).filter((x) => at.has(x)); };

  HK.handoff = { FORMAT, SITE, KEYS, MARKS, kept, freeKeys, marked, arrive, pick, eventOf, handoffOf, fingerprint: () => schema().print, body, unbody, encode, decode, canDeflate, canInflate,
    toDigits, fromDigits, toB64, fromB64, fromHash, siteFor, linkFor, codeFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = HK.handoff;
})();
