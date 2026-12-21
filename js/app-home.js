/* js/app-home.js: Your game, the start screen: a calm place that says only what no other tab says
   (design/49-your-game-variants.html, 1 A, 2 A, 3 A, ported from the sister's calm round). With a
   game: the area's title card where you rest, its map faint behind it, the save and the time
   played, the Knight on his bench between what he is (the HUD: his soul and masks, as the game
   draws them) and what he wears (the charms on their notches, as the Charms screen draws them,
   into it), the completion as one figure into Progress, the link to the game's file; under it
   only what you got since the last save (js/changes.js, over the game as it was before the last
   sync, hollow.prev), short. What another tab owns isn't repeated here: Geo is the Inventory's,
   the Journal's count the Journal's (and the bar's), the build's figures Charms', what's missing
   nearby and the shade the Map's.
   In free mode (nobody's game) the empty profile: the same card unlit, waiting for a game (a
   button, or dropping the file on the screen), and under the frame four doors with the game's
   art into the screens that work without a save. Once Free mode holds a game marked by hand
   (App.freeMarked), its card, lit, in the empty profile's place (freeCard). Shares HK.app with
   js/app.js (see there). */
(() => {
  'use strict';
  const HK = globalThis.HK;
  const D = HK.data, M = HK.map, HJ = HK.hunter, F = HK.foes, R = HK.rooms, CO = HK.collectibles, CP = HK.completion, CH = HK.changes, L = HK.live, I = HK.i18n, BE = HK.benches;
  const App = HK.app;
  const { t, pick, el, NT, esc, load, brackets, screenHead, actions, prefs, pctSpace } = App;

  const num = (n) => App.NF[0].format(n);
  const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const json = (k) => { try { return JSON.parse(load(k) || 'null'); } catch (e) { return null; } };

  /* ── What the game was at the save before (hollow.prev) and what changed since ────────────
     Worked out once per pair of saves: the render asks for it on every repaint. */
  let gainedMemo = { key: null, list: [], saved: null };
  function gained() {
    const prev = load('hollow.prev');
    const key = prev + '|' + App.progress.found.length + '|' + App.owned.length + '|' + JSON.stringify(App.hjBook()) + '|' + JSON.stringify(App.state) + '|' + JSON.stringify(App.marks);
    if (key === gainedMemo.key) return gainedMemo;
    let p = null;
    try { p = JSON.parse(prev || 'null'); } catch (e) { p = null; }
    const now = { build: App.state, owned: App.owned, book: App.hjBook(), hall: App.marks, progress: App.progress };
    const list = p && p.snap ? CH.diff(CH.fromSnap(p.snap), now) : [];
    gainedMemo = { key, list, saved: p && p.saved };
    return gainedMemo;
  }

  /* ── Each change, named and drawn ── */
  const ITEM = Object.fromEntries(CO.ITEMS.map((it) => [it.id, it]));
  const placeName = (scene) => pick(R.PLACES[R.placeOf(scene)]) || pick(R.AREAS[R.areaOf(scene)]);
  const bookName = (id) => { const r = HJ.ROW[id]; return (r && r.name) || (HJ.EXTRAS[id] || F.FOE_BY_ID[id] || {}).name; };
  const catOf = (id) => (CP.CATEGORIES.find((c) => c.items.some((x) => x[0] === id)) || {}).id;
  const DIFF_KEY = { at: 'diffAt', asra: 'diffAs', radiant: 'diffRa' };
  function describe(c) {
    switch (c.kind) {
      case 'journal': return { name: pick(bookName(c.id)), note: t(c.done ? 'homeJournalDone' : 'homeJournalSeen'), art: D.art('journal', c.id) };
      case 'charm': return { name: pick(D.CHARM_BY_ID[c.id]), note: t('homeCharm'), art: `assets/charms/${c.id}.png` };
      case 'item': {
        const cat = catOf(c.id);
        // A dream boss with no Journal entry (js/progress.js): its name and picture as a foe.
        const foe = !cat && F.FOE_BY_ID[c.id];
        if (foe) return { name: pick(foe.name), note: '', art: D.art('enemies', c.id) };
        // The rest as Progress names and draws it (whether in the 112% or not: a key item, a
        // White Fragment, an achievement's deed). The Dreamers and the Colosseum's trials have no
        // picture of their own: their pins on the game's map.
        const m = App.pgMeta(cat, c.id);
        return { name: m.name, note: m.note || '', art: m.art, pin: m.pin || '' };
      }
      case 'upgrade':
        if (c.id === 'nail') return { name: pick(D.NAILS[c.to]), note: '', art: D.art('nails', c.to) };
        return { name: t(c.id + 'Field'), note: '', value: num(c.to), art: D.art('hud', c.id === 'masks' ? 'mask' : c.id === 'vessels' ? 'vessel' : 'notch') };
      case 'spell': return { name: pick(D.SPELLS[c.id].levels[c.to]), note: '', art: D.art('spells', c.to === 2 ? c.id + '2' : c.id) };
      case 'art': return { name: pick(D.ARTS[c.id]), note: '', art: D.art('arts', c.id) };
      case 'cloak': return { name: pick(D.ABILITIES.cloaks[c.to]), note: '', art: D.art('abilities', 'cloak' + c.to) };
      case 'dream': return { name: pick(D.ABILITIES.dream), note: '', art: D.art('abilities', D.ABILITIES.dream.art) };
      case 'found': {
        const it = ITEM[c.id], k = D.COLLECTIBLE_KINDS[it.kind];
        return { name: pick(k), sub: placeName(it.scene), note: '', art: D.art(k.art[0], k.art[1]) };
      }
      // A statue whose boss has no Journal entry (Lost Kin, Absolute Radiance...): its picture as a foe.
      case 'statue': return { name: pick((F.FOE_BY_ID[c.id] || {}).name), note: t(DIFF_KEY[c.diff]), art: D.art(HJ.ROW[c.id] ? 'journal' : 'enemies', c.id) };
      default: return null;
    }
  }

  /* The live notice when the game saves (js/app-saves.js): the area of the bench and what you got,
     three at most by name. */
  function gainedLine() {
    const list = gained().list;
    if (!list.length) return '';
    const named = list.filter((c) => c.kind !== 'pct').map((c) => describe(c).name).filter(Boolean);
    const pct = list.find((c) => c.kind === 'pct');
    const parts = named.slice(0, 3);
    if (named.length > 3) parts.push(t('homeMore', { n: num(named.length - 3) }));
    if (pct) parts.push('+' + num(pct.to - pct.from) + pctSpace());
    const area = pick(R.AREAS[R.areaOf(App.progress.bench)]);
    return (area ? t('homeToastAt', { area }) + ' ' : '') + parts.join(', ');
  }

  /* ── Pieces ── */
  /* The bench under the area's name, with the Knight sitting on it (css .hmC-kn, the sit strip):
     a picture of him resting there, still; the Knight who moves, and marks the tab you're on,
     stays on the screen bar (js/app-knight.js). The bench is the one you rest at, as the game
     draws it (js/benches.js, from its files), at the Knight's scale and where the game sits him.
     With no bench known (a slot with no save's bench), the town bench, the most common one. */
  function benchHtml(scene) {
    const [key, y] = BE.SCENES[scene] || BE.SCENES.Crossroads_30;
    const [w, h, x] = BE.ART[key];
    return `<div class="hmC-bench" aria-hidden="true" style="--bw: ${w}; --bh: ${h}; --bx: ${x}; --by: ${y};">
      <img class="hmC-seat" src="assets/benches/${key}.png" alt="" width="${w}" height="${h}"><span class="hmC-kn"></span></div>`;
  }
  const fig = (k, v, big, done) => `<div class="hm-fig${big ? ' is-big' : ''}${done ? ' is-done' : ''}"><span class="hm-fig-k">${esc(k)}</span><span class="hm-fig-v">${v}</span></div>`;
  const played = (s) => (s >= 3600 ? `${num(Math.floor(s / 3600))}<span class="u">h</span> ` : '') + `${num(Math.floor(s / 60) % 60)}<span class="u">min</span>`;
  function ago(ms) {
    if (!ms) return '';
    const m = Math.round((ms - Date.now()) / 60000);
    try {
      const rtf = new Intl.RelativeTimeFormat(I.current, { numeric: 'auto' });
      return Math.abs(m) < 60 ? rtf.format(m, 'minute') : Math.abs(m) < 60 * 24 ? rtf.format(Math.round(m / 60), 'hour') : rtf.format(Math.round(m / 1440), 'day');
    } catch (e) { return ''; }
  }
  const areaVars = (a) => { const lt = (R.AREAS[a] || {}).light || 'crossroads';
    return `--area-l: var(--area-${lt}-light); --area-m: var(--area-${lt}-mid); --area-d: var(--area-${lt}-deep);`; };

  /* The link to the game's file: live, paused (a click to go on), the file gone or blocked (the
     browser won't read it by itself: Import, to drag it in again), or none: imported
     and not following it (the game's all the same: it isn't changed here, App.saveLock). */
  function linkLine(n) {
    const lv = App.liveInfo();
    if (lv) {
      const btn = lv.state === 'paused' ? 'liveResume' : lv.state === 'lost' || lv.state === 'blocked' ? 'liveRelink' : '';
      const label = lv.state === 'blocked' ? 'saveImportShort' : btn;
      return `<span class="hm-live is-${lv.state}"><i class="nav-live is-${lv.state}"></i>${esc(t('liveState_' + lv.state))}</span>
        ${btn ? `<button type="button" class="btn btn-primary" data-act="${btn}">${esc(t(label))}</button>` : ''}`;
    }
    // A copy that came by the QR hand-off is a copy from the computer, never followed.
    if (App.handoffIs && App.handoffIs(n)) return `<span class="hm-live">${esc(t('homeHandedOver'))}</span>`;
    // Where the browser can't follow the file (a phone, Firefox, Linux), «not following it» says nothing: just where it came from.
    if (!L.canLive()) return `<span class="hm-live">${esc(t('homeImportedOnly'))}</span>`;
    return `<span class="hm-live">${esc(t('homeImported'))}</span>
      <button type="button" class="text-btn" data-act="liveFollow" data-value="${n}">${esc(t('liveFollow'))}</button>`;
  }

  /* Where a change is on the Map (js/app-map.js, mapTargets): its target, or '' (a statue: Godhome). */
  function targetOf(c) {
    switch (c.kind) {
      case 'journal': return 'foe:' + c.id;
      case 'charm': return 'c112:charms:' + c.id;
      case 'item': { const cat = catOf(c.id); return cat ? `c112:${cat}:${c.id}` : ''; }
      case 'upgrade': return c.id === 'nail' ? 'c112:nail:nail' : 'collect:' + ({ masks: 'mask-shard', vessels: 'vessel-fragment', notches: 'charm-notch' }[c.id] || '');
      case 'spell': return 'c112:spells:' + c.id;
      case 'art': return 'c112:arts:' + c.id;
      case 'cloak': return 'cloak';
      case 'dream': return 'c112:dreamNail:dream-nail';
      case 'found': return 'collect:' + c.id;
      default: return '';
    }
  }
  /* What you got since the last save, short (the calm round: five rows, the rest behind
     «Show all n»). The completion's points aren't a row: the list's sum, closing it (design/34, A).
     With nothing new, nothing: the screen stays calm. */
  const SINCE_CAP = 5;
  let sinceAll = false;
  function changesBlock() {
    const g = gained();
    const pct = g.list.find((c) => c.kind === 'pct');
    const list = g.list.filter((c) => c.kind !== 'pct');
    if (!list.length && !pct) return '';
    const shown = sinceAll ? list : list.slice(0, SINCE_CAP);
    const sum = pct ? `<li class="hm-sum" style="--i: ${shown.length}"><span class="hm-sum-k">${esc(t('pgCompletion'))}</span>
        <span class="hm-sum-v"><b>${num(pct.from)} → ${num(pct.to)}</b><span class="u">${esc(pctSpace())} / ${num(CP.TOTAL)}</span></span>${pctBar(pct.from, pct.to, CP.TOTAL)}</li>` : '';
    const rows = shown.map((c, i) => {
      const m = describe(c);
      return `<li class="hm-item" style="--i: ${i}"><span class="hm-item-art">${m.art ? `<img src="${m.art}" alt="" loading="lazy">` : m.pin ? App.pinArtHtml(m.pin) : ''}</span>
        <span class="hm-item-name"${NT}>${esc(m.name)}${m.sub ? `<small>${esc(m.sub)}</small>` : ''}</span>
        ${m.value ? `<span class="hm-item-v">${esc(m.value)}</span>` : m.note ? `<span class="tag hm-item-k">${esc(m.note)}</span>` : ''}${targetOf(c) ? App.mapPinHtml(targetOf(c), m.name) : ''}</li>`;
    }).join('') + sum;
    const more = list.length > SINCE_CAP && !sinceAll ? `<button type="button" class="text-btn" data-act="homeSinceAll">${esc(t('homeSinceAll', { n: num(list.length) }))}</button>` : '';
    const when = g.saved ? `<span class="block-note">${esc(t('homeSinceNote', { when: ago(g.saved) }))}</span>` : '';
    return `<section class="hm-block hm-since"><h3 class="block-head">${esc(t('homeSince'))}${when}</h3>
      <ul class="hm-list">${rows}</ul>${more}</section>`;
  }

  /* ── The area's map, faint behind the scene (design/17-home-alive.html, B; since the calm
     round, design/49, 1 A, a picture: no pins, no caption, not a way in, the Map tab is) ──
     The game's own drawing of the area you rest in, as the Map screen draws it (js/app-map.js: the
     rooms you've mapped whole, the rest sketched or a ghost). An area the game's map doesn't draw
     (the Hive, Godhome, the White Palace…): none. */
  const AREA_BOX = {};
  function areaBox(i) {
    if (AREA_BOX[i] !== undefined) return AREA_BOX[i];
    const rs = Object.values(M.ROOMS).filter((r) => r[0] === i);
    if (!rs.length) return (AREA_BOX[i] = null);
    const x0 = Math.min(...rs.map((r) => r[1] - r[3] / 2)), x1 = Math.max(...rs.map((r) => r[1] + r[3] / 2));
    const y0 = Math.min(...rs.map((r) => r[2] - r[4] / 2)), y1 = Math.max(...rs.map((r) => r[2] + r[4] / 2));
    return (AREA_BOX[i] = [x0, y0, x1 - x0, y1 - y0]);
  }
  const boxOf = (list) => {
    const x0 = Math.min(...list.map((b) => b[0])), y0 = Math.min(...list.map((b) => b[1]));
    return [x0, y0, Math.max(...list.map((b) => b[0] + b[2])) - x0, Math.max(...list.map((b) => b[1] + b[3])) - y0];
  };
  // The drawing of some areas (their indexes in M.AREA_IDS) in one box: the rooms, as the Map draws them.
  function roomsSvg(ids, cls, fit) {
    const boxes = ids.map(areaBox).filter(Boolean);
    if (!boxes.length || !App.pgmRoomsSvg) return '';
    const [x, y, w, h] = boxOf(boxes), pad = 0.4;
    return `<svg class="${cls}" viewBox="${(x - pad).toFixed(3)} ${(-y - h - pad).toFixed(3)} ${(w + 2 * pad).toFixed(3)} ${(h + 2 * pad).toFixed(3)}" preserveAspectRatio="xMidYMid ${fit}" aria-hidden="true">
      <g>${ids.map((i) => App.pgmRoomsSvg(i)).join('')}</g></svg>`;
  }
  function areaMapHtml(area) {
    const i = M.AREA_IDS.indexOf(area);
    const svg = i >= 0 ? roomsSvg([i], 'hmB-svg', 'meet') : '';
    return svg ? `<figure class="hmB-map" aria-hidden="true">${svg}</figure>` : '';
  }

  /* ── The arrival (design/17-home-alive.html, C) ──
     What you had at the save before (hollow.prev), for the completion to count up from it. */
  function before() {
    let p = null;
    try { p = JSON.parse(load('hollow.prev') || 'null'); } catch (e) { p = null; }
    if (!p || !p.snap) return null;
    const g = CH.fromSnap(p.snap);
    return { pct: CP.count({ build: g.build, owned: g.owned, book: g.book, progress: g.progress }).total };
  }

  /* The area alive (design/17-home-alive.html): the scene with its particles' canvas and the
     game's title ornament; the bar out of 112 (what you had, what you just gained) closes the
     list of what changed. */
  const SCENE = '<div class="hmA-scene" aria-hidden="true"><canvas class="hmA-fx"></canvas></div>';
  const orn = (cls) => `<img class="hmA-orn${cls}" src="${D.art('hunter', 'fleur')}" alt="" width="237" height="37">`;
  const pctBar = (had, now, max) => {
    const w = (v) => (v / max * 100).toFixed(2);
    return `<div class="hmC-bar${now >= max ? ' is-done' : ''}" aria-hidden="true"><i class="is-had" style="width: ${w(had)}%"></i><i class="is-new" style="width: ${w(now - had)}%"></i></div>`;
  };

  /* The Knight between what he is and what he wears (design/49, 2 A, the sister's summary round):
     on his left the HUD as the game draws it (js/app.js, hudHtml: his soul and his masks, full);
     on his right the charms he wears on their notches, as the Charms screen draws them, smaller
     (js/app-charms.js, App.wornHtml), and the way into it. On a phone they go under him. */
  function flank(bench) {
    const s = App.sheet && App.sheet.stats;
    if (!s || !App.hudHtml || !App.wornHtml) return bench;
    const masks = s['health.masks'].value, lb = s['health.lifeblood'].value, main = s['soul.main'].value;
    const hud = App.hudHtml({ masks, maxMasks: masks, lb, lbSlots: lb, soul: s['soul.total'].value, main, mainMax: main,
      vessels: Math.round(s['soul.reserve'].value / D.SOUL.vesselSize), hive: App.sheetHas(App.sheet, 'hiveblood'),
      lbJoni: App.sheet.joniLifeblood || 0, over: !!App.sheet.notches.overcharmed });
    const label = t('homeBuildBody', { masks: num(masks + lb), soul: App.fmtStat(s['soul.total']) });
    return `<div class="hm-flank">
        <div class="hm-self" role="img" aria-label="${esc(label)}">${hud}</div>
        ${bench}
        <a class="hm-worn" href="${hrefOf('charms')}" data-act="view" data-value="charms" aria-label="${esc(t('navCharms'))}" title="${esc(t('navCharms'))}">${App.wornHtml()}</a>
      </div>`;
  }

  // A screen's address, for the links that open it (a plain click goes through data-act="view").
  const hrefOf = (v) => App.here(App.hashFor(v));

  /* ── The screen ── */
  function gameHtml(n, enter) {
    const meta = json('hollow.meta') || {};
    const area = R.areaOf(App.progress.bench);
    const r = CP.count({ build: App.state, owned: App.owned, book: App.hjBook(), progress: App.progress });
    const was = enter && before();
    const pctFrom = was && was.pct < r.total ? was.pct : r.total;
    const slot = t('saveSlot', { n });
    const when = meta.saved ? ` · <span class="hm-ago" data-at="${meta.saved}">${esc(ago(meta.saved))}</span>` : '';
    const time = meta.time ? ` · <span class="hm-played">${played(meta.time)}</span>` : '';
    const title = area
      ? `${orn(' is-top')}<span class="hmC-sup">${esc(t(App.progress.away ? 'homeRespawnAt' : 'homeRestingAt'))}</span><h3 class="hmC-area"${NT}>${esc(pick(R.AREAS[area]))}</h3>${orn('')}`
      : `<h3 class="hmC-area">${esc(slot)}</h3>`;
    const done = r.total >= r.max;
    // The completion counts up from the save before (data-from → its own value): countUp().
    const pct = `<a class="hm-pct${done ? ' is-done' : ''}" href="${hrefOf('progress')}" data-act="view" data-value="progress">
          <span class="hm-fig-k">${esc(t('pgCompletion'))}</span>
          <b><b class="hm-up" data-from="${pctFrom}" data-to="${r.total}">${num(enter ? pctFrom : r.total)}</b><span class="u">${esc(pctSpace())} / ${num(r.max)}</span></b>
          <span class="hm-pct-go">${esc(t(done ? 'homeAllParts' : 'homeGoProgress'))}</span></a>`;
    return `<div class="hmC-hero hm-scene">
        ${area ? SCENE : ''}${areaMapHtml(area)}
        <div class="hmC-card">
          ${title}
          <p class="hm-when">${area ? esc(slot) + when : when.replace(/^ · /, '')}${time}</p>
          ${flank(App.progress.away ? '' : benchHtml(App.progress.bench))}
          ${pct}
          ${App.askHtml ? App.askHtml() : ''}
          <div class="hm-link-row">${linkLine(n)}</div>
        </div>
      </div>
      ${changesBlock()}`;
  }

  /* Nobody's game (design/49, 3 A, the sister's empty profile): the card a game shows, unlit,
     waiting for one: «Resting at Hallownest», the Knight a silhouette on the town's bench, the
     figures waiting and the way in (a button, or dropping the file on the screen: js/app-saves.js
     lights .hmI while a file is dragged over). The steps (the folder, the file) are the import
     sheet's. Under the frame, the doors (doorsHtml). */
  function inviteHtml() {
    const wait = (k, u, big) => fig(k, `?${u ? `<span class="u">${esc(u)}</span>` : ''}`, big);
    const acts = `<button type="button" class="btn btn-primary btn-lg" data-act="homeImport">${esc(t('saveImport'))}</button>
        ${App.isDesktop && App.isDesktop() ? `<span class="hmI-drop">${esc(t('homeDrop'))}</span>` : ''}`;
    // Free mode holding a game marked by hand: its card, lit, in the empty profile's place.
    if (App.freeMarked && App.freeMarked()) return `<div class="hmI">${freeCard(acts)}</div>`;
    return `<div class="hmI">
      <div class="hmC-hero hm-ghost"><div class="hmC-card">
        ${orn(' is-top')}<span class="hmC-sup">${esc(t('homeRestingAt'))}</span><h3 class="hmC-area"${NT}>${esc(t('homeKingdom'))}</h3>${orn('')}
        ${benchHtml('Town')}
        <div class="hm-figs hmC-figs">
          ${wait(t('pgCompletion'), pctSpace() + ' / ' + num(CP.TOTAL), true)}
          ${wait(t('homeTime'), '')}
          ${wait(t('navJournal'), '/ ' + num(HJ.counts({}).total))}
        </div>
        <p class="hm-ghost-t">${esc(t('homeGhost'))}</p>
        ${acts}
      </div></div>
    </div>`;
  }
  /* Under it, what the site is without a save (design/49, 3 A; the sister's doors): four pictures
     from the game, each the way into a screen that works without a save, in its tab's light. The
     map is the Map's own drawing of the whole kingdom. */
  let worldSvg = null;
  function doorsHtml() {
    if (worldSvg === null) worldSvg = roomsSvg(M.AREA_IDS.map((a, i) => i), 'hm-door-map', 'slice');
    const pic = (src, i) => `<img class="is-${i}" src="${src}" alt="" loading="lazy">`;
    const door = (view, name, line, art) => `<a class="hm-door" data-tab="${view}" href="${hrefOf(view)}" data-act="view" data-value="${view}">
          <span class="hm-door-art" aria-hidden="true">${art}</span><span class="hm-door-name"${NT}>${esc(t(name))}</span><span class="hm-door-line">${esc(line)}</span></a>`;
    const charms = ['quickslash', 'ustrength', 'shaman', 'voidheart'].map((id) => `<span class="eq"><img src="${D.art('charms', id)}" alt="" loading="lazy"></span>`).join('');
    const notches = '<i class="notch is-used"></i>'.repeat(8) + '<i class="notch is-free"></i>'.repeat(3);
    return `<nav class="hm-doors" aria-label="${esc(t('homeDoors'))}">
        ${door('map', 'navMap', t('homeDoorMap'), worldSvg)}
        ${door('progress', 'navProgress', t('homeDoorProgress'), [D.art('effects', 'grub'), D.art('hud', 'mask-shard'), D.art('hud', 'vessel-frag'), D.art('items', 'pale-ore')].map((s, i) => pic(s, i + 1)).join(''))}
        ${door('journal', 'navJournal', t('homeDoorJournal', { n: num(HJ.counts({}).max) }), [D.art('journal', 'mantis-lords'), D.art('journal', 'false-knight'), D.art('items', 'hunters-journal')].map((s, i) => pic(s, i + 1)).join(''))}
        ${door('charms', 'navCharms', t('homeDoorCharms'), `<span class="hm-door-charms"><span class="eq-row">${charms}</span><span class="notches">${notches}</span></span>`)}
      </nav>`;
  }

  /* Free mode holding a game marked by hand (App.freeMarked; design/47-free-mode-variants.html,
     3 A, as the sister's): the empty profile's card, lit: «Free mode» over the kingdom, the Knight
     on the town bench, and the marks' figures as Progress, the Inventory and the Journal count
     them, with the way in still under them (acts). No place, time, scene or map: no save told them. */
  function freeCard(acts) {
    const r = CP.count({ build: App.state, owned: App.owned, book: App.hjBook(), progress: App.progress });
    const hj = HJ.counts(App.hjBook()), geo = (App.progress.counts || {}).geo || 0;
    return `<div class="hmC-hero hm-free"><div class="hmC-card">
        ${orn(' is-top')}<span class="hmC-sup">${esc(t('freeMode'))}</span><h3 class="hmC-area"${NT}>${esc(t('homeKingdom'))}</h3>${orn('')}
        ${benchHtml('Town')}
        <div class="hm-figs hmC-figs">
          ${fig(t('pgCompletion'), `${num(r.total)}<span class="u">${esc(pctSpace())} / ${num(r.max)}</span>`, true, r.total >= r.max)}
          ${fig('Geo', num(geo))}
          ${fig(t('navJournal'), `${num(hj.completed)}<span class="u">/ ${num(hj.total)}</span>`)}
        </div>
        ${pctBar(r.total, r.total, r.max)}
        ${acts}
      </div></div>`;
  }

  /* The arrival plays when the screen opens, and again when the game saves something new while
     it's open (hollow.prev changes); not on every repaint. */
  let shownKey = null;
  function renderHome() {
    if (prefs.view !== 'home') { shownKey = null; stopAmbience(); return; }
    const n = App.activeSlot();
    const key = n + '|' + load('hollow.prev');
    const enter = !!n && key !== shownKey;
    if (key !== shownKey) sinceAll = false;
    shownKey = key;
    /* With a game, the screen's light is the area of your bench (css: .hm.has-area): one light, the
       frame's, where the title card used to paint its own over the section's. */
    const area = R.areaOf(App.progress.bench);
    const lit = n ? ` has-area${enter ? ' is-enter' : ''}" style="${areaVars(area)}` : '';
    el.home.innerHTML = `<div class="gear-body hm${lit}">${brackets}${screenHead(esc(t('navHome')))}${n ? gameHtml(n, enter) : inviteHtml()}</div>${n ? '' : doorsHtml()}`;
    // The particles: your bench's area.
    const cv = el.home.querySelector('.hmA-fx');
    if (cv) ambience(cv, area); else stopAmbience();
    if (enter) countUp();
  }

  /* The figures count up from the save before (.hm-up: data-from → data-to), after the title card. */
  function countUp() {
    const figs = [...el.home.querySelectorAll('.hm-up')].filter((b) => b.dataset.from !== b.dataset.to);
    if (!figs.length || calm()) { for (const b of figs) b.textContent = num(Number(b.dataset.to)); return; }
    const t0 = performance.now() + COUNT_DELAY;
    const step = (now) => {
      const p = Math.min(1, Math.max(0, (now - t0) / COUNT_MS)), e = 1 - Math.pow(1 - p, 3);
      for (const b of figs) { if (!b.isConnected) return; const a = Number(b.dataset.from), z = Number(b.dataset.to); b.textContent = num(Math.round(a + (z - a) * e)); }
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const COUNT_DELAY = 1000, COUNT_MS = 1100;

  /* ── The area's ambience (design/17-home-alive.html, A) ──
     Each area's own particles over its scene, soft: the City's rain, the Peaks' glints, Greenpath's
     leaves, the Wastes' spores… Their colour is the area's light (--area-l) and, for the few that
     glow, soul's white (--ink-strong), read from the tokens. One loop, stopped when the screen
     goes, the tab hides or the motion is reduced (then one still frame). Kept across repaints
     while the area is the same, so a repaint doesn't make them jump. */
  const FX = {
    city: { n: 70, kind: 'rain' }, waterways: { n: 22, kind: 'bubble' }, crossroads: { n: 26, kind: 'mote' },
    dirtmouth: { n: 30, kind: 'wind' }, cliffs: { n: 40, kind: 'wind' }, greenpath: { n: 20, kind: 'leaf' },
    gardens: { n: 20, kind: 'leaf' }, fungal: { n: 30, kind: 'spore' }, fog: { n: 16, kind: 'bubble' },
    crystal: { n: 36, kind: 'glint' }, resting: { n: 30, kind: 'spore', glow: true }, deepnest: { n: 26, kind: 'dust' },
    basin: { n: 26, kind: 'dust' }, abyss: { n: 26, kind: 'dust' }, edge: { n: 70, kind: 'ash' },
    hive: { n: 22, kind: 'spore' }, colosseum: { n: 26, kind: 'mote' }, palace: { n: 26, kind: 'spore', glow: true },
    godhome: { n: 26, kind: 'spore', glow: true },
  };
  let fx = null;   // { area, ps, cv, raf }
  function stopAmbience() { if (fx && fx.raf) cancelAnimationFrame(fx.raf); if (fx) fx.raf = 0; }
  function ambience(cv, area) {
    stopAmbience();
    const cfg = FX[area] || FX.crossroads, box = cv.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1), W = box.width, H = box.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const g = cv.getContext('2d');
    if (!g) return;
    g.scale(dpr, dpr);
    const css = getComputedStyle(cv), light = css.getPropertyValue('--area-l').trim(), white = css.getPropertyValue('--ink-strong').trim();
    const rnd = Math.random;
    const ps = fx && fx.area === area && fx.ps.length === cfg.n ? fx.ps
      : Array.from({ length: cfg.n }, () => ({ x: rnd() * W, y: rnd() * H, s: rnd(), a: rnd() * Math.PI * 2, v: 0.4 + rnd() * 0.8 }));
    fx = { area, ps, cv, raf: 0 };
    const still = calm();
    const draw = (now) => {
      if (!cv.isConnected) { stopAmbience(); return; }
      g.clearRect(0, 0, W, H);
      for (const p of ps) {
        if (!still) move(p, cfg.kind, now);
        paint(g, p, cfg, now, light, white);
        if (p.y > H + 20) { p.y = -20; p.x = rnd() * W; } else if (p.y < -20) { p.y = H + 20; p.x = rnd() * W; }
        if (p.x > W + 20) p.x = -20; else if (p.x < -20) p.x = W + 20;
      }
      g.globalAlpha = 1;
      fx.raf = still || document.hidden ? 0 : requestAnimationFrame(draw);
    };
    fx.draw = draw;
    fx.raf = requestAnimationFrame(draw);
  }
  function move(p, kind, now) {
    switch (kind) {
      case 'rain': p.y += 7 * p.v; p.x -= 1.2 * p.v; break;
      case 'ash': p.y += 0.9 * p.v; p.x += 0.8 + Math.sin(now / 900 + p.a) * 0.6; break;
      case 'wind': p.x += 3 * p.v; p.y += Math.sin(now / 700 + p.a) * 0.3; break;
      case 'leaf': p.y += 0.6 * p.v; p.x += Math.sin(now / 800 + p.a) * 0.9; break;
      case 'mote': p.y -= 0.15 * p.v; p.x += Math.sin(now / 1200 + p.a) * 0.35; break;
      case 'spore': case 'bubble': p.y -= 0.45 * p.v; p.x += Math.sin(now / 1200 + p.a) * 0.35; break;
      case 'dust': p.y += 0.25 * p.v; p.x += Math.sin(now / 1500 + p.a) * 0.2; break;
      default: break;
    }
  }
  function paint(g, p, cfg, now, light, white) {
    g.globalAlpha = 0.2 + p.s * 0.45;
    g.fillStyle = light; g.strokeStyle = light; g.lineWidth = 1;
    switch (cfg.kind) {
      case 'rain': g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + 2.4, p.y - 14 * p.v); g.stroke(); break;
      case 'wind': g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - 18 * p.v, p.y); g.stroke(); break;
      case 'ash': g.fillStyle = white; g.fillRect(p.x, p.y, 1 + p.s * 2, 1 + p.s * 2); break;
      case 'dust': g.fillRect(p.x, p.y, 1.5, 1.5); break;
      case 'leaf':
        g.save(); g.translate(p.x, p.y); g.rotate(Math.sin(now / 600 + p.a));
        g.beginPath(); g.ellipse(0, 0, 4 + p.s * 3, 1.6 + p.s, 0, 0, Math.PI * 2); g.fill(); g.restore(); break;
      case 'glint': {
        const k = (Math.sin(now / 500 * p.v + p.a) + 1) / 2, r = 1 + k * 2.5;
        g.globalAlpha = k * 0.8; g.fillStyle = white; g.shadowColor = light; g.shadowBlur = 10;
        g.beginPath(); g.moveTo(p.x, p.y - r * 2); g.lineTo(p.x + r * 0.5, p.y); g.lineTo(p.x, p.y + r * 2); g.lineTo(p.x - r * 0.5, p.y); g.fill();
        g.shadowBlur = 0; break;
      }
      default: {   // mote, spore, bubble
        const r = cfg.kind === 'bubble' ? 2 + p.s * 4 : 1 + p.s * 1.8;
        if (cfg.glow || cfg.kind === 'spore') { g.shadowColor = light; g.shadowBlur = 8; }
        if (cfg.glow) g.fillStyle = white;
        g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2);
        if (cfg.kind === 'bubble') g.stroke(); else g.fill();
        g.shadowBlur = 0;
      }
    }
  }
  // Hidden, the loop stops (fx.raf is left at 0); back, it goes on where it was.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && fx && !fx.raf && fx.cv.isConnected && prefs.view === 'home' && !calm()) fx.raf = requestAnimationFrame(fx.draw);
  });

  /* The bar's tab: its name alone. The link's state isn't here (it was, as a diamond, and it
     drew the eye on every screen): the header's save selector carries it, and Your game itself. */
  function paintHomeNav() {
    const a = document.getElementById('nav-home');
    if (!a) return;
    a.querySelector('.nav-lbl').textContent = t('navHome');
    a.querySelector('.nav-num').innerHTML = '';
    a.removeAttribute('aria-label');
    a.removeAttribute('title');
  }

  // "12 minutes ago" goes on counting while the screen is open.
  setInterval(() => {
    if (prefs.view !== 'home') return;
    for (const s of el.home.querySelectorAll('.hm-ago')) s.textContent = ago(Number(s.dataset.at));
  }, 60000);

  Object.assign(actions, {
    homeImport() { App.importFirstEmpty(); },
    homeSinceAll() { sinceAll = true; renderHome(); },
  });

  Object.assign(App, { renderHome, paintHomeNav, gainedLine });
})();
