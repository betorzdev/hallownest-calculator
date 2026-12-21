/* js/app.js — Hollow's core: state, storage, URL, header, general render and events.
   The page is made of screens, like the game's pause menu: a one-row header, the screen bar
   (with the mini-bar and the Hunter's Journal button) and, one at a time, Charms (the sheet:
   the HUD, the charm band with its detail, the figures, the plates and the collapsible full
   sheet), Your game (nail, body, arts, spells and abilities) and Combat (the arena, the Hall of
   Gods and the Pantheons). The screen travels in the URL ("view=").
   Every state change repaints from templates; a single listener delegated by data-act handles
   the clicks. The language comes from js/i18n.js and applies to the whole render.
   Each screen has its own classic script (js/app-*.js), loaded after this one; they share
   HK.app ("App"). What changes value lives in App and is read as App.state; what doesn't is
   exported once with Object.assign(App, …) and each script takes it at the top from the
   scripts before it. A script reaches what's defined in a later one as App.name, which only
   happens at run time. js/app-boot.js, the last one, starts the page. */
(() => {
  'use strict';
  const HK = globalThis.HK;
  const D = HK.data, E = HK.engine, C = HK.codec, I = HK.i18n, F = HK.foes, PN = HK.pantheons, HG = HK.hall, P = HK.progress, A = HK.achievements;
  const App = HK.app = {};

  const t = (k, v) => I.t(k, v);
  const pick = (v) => I.pick(v);

  const KEY = { build: 'hollow.build', baseline: 'hollow.baseline', prefs: 'hollow.prefs', run: 'hollow.run', hall: 'hollow.hall', owned: 'hollow.owned', door: 'hollow.bindings', progress: 'hollow.progress', feats: 'hollow.feats', meta: 'hollow.meta', account: 'hollow.account' };
  // With no enemy, half of Combat comes out empty: whoever has none starts with the Journal's first entry.
  const DEFAULT_FOE = 'crawlid';
  /* The page's own language: es/index.html is the Spanish copy, with its own address so that
     search engines index the Spanish too (the hash's lang= never reaches them). Read before
     setLang() rewrites <html lang>. */
  const PAGE_LANG = document.documentElement.lang === 'es' ? 'es' : 'en';
  /* The page's own screen: each search intent has a page of its own (tools/pages.js), the whole
     site opened on one screen, and <html data-view> says which. The root pages have none. A
     bare hash means that screen there, and Charms on the roots. And the page's own <title> and
     description, written for what people search, before render() rewrites them. */
  const PAGE_VIEW = document.documentElement.dataset.view || null;
  // And the tab it opens on, where the screen has two (Progress: the 112% or the achievements).
  const PAGE_TAB = document.documentElement.dataset.tab || null;
  const BARE_VIEW = PAGE_VIEW || 'charms';
  const PAGE_HEAD = { title: document.title, description: (document.querySelector('meta[name="description"]') || {}).content || '' };
  const $ = (sel) => document.querySelector(sel);
  const el = {
    page: $('.page'), masthead: $('#masthead'), colophon: $('#colophon'), about: $('#about'), nav: $('#nav'), panel: $('#panel'),
    mini: $('#minihud'), banner: $('#banner'), gear: $('#gear'), hj: $('#hj'), home: $('#home'),
    toast: $('#toast'), fx: $('#overcharm-fx'), fight: $('#fight'), saves: $('#saves'), pg: $('#pg'),
  };
  const hoverable = matchMedia('(hover: hover) and (pointer: fine)');

  /* The screens, like the pages of the game's pause menu, in two groups (design/10-restructure.md):
     your game as the save says it (Your game, the start screen; the Inventory, the Knight's gear;
     Progress; the Map; the Journal; Godhome, with the Hall of Gods and the Pantheons, one place
     in the game) and the tools (Charms and Combat, the arena). And the save slots
     (js/app-saves.js), which aren't in the bar: the header opens them. The Map shares Progress's
     section, and Godhome Combat's (its tabs 'hall' and 'pantheon'; the arena is 'combat'). */
  const VIEWS = ['home', 'inventory', 'progress', 'map', 'journal', 'godhome', 'charms', 'fight', 'saves'];
  const inArena = (v) => v === 'fight' || v === 'godhome';
  const TOOLS = ['charms', 'fight'];
  // The screens that were: the Hall was a tab of Combat, and the Inventory went by 'game'.
  const OLD_VIEWS = { hall: 'godhome', game: 'inventory' };
  const SPELL_KEYS = ['vs', 'dd', 'hw'];
  const ART_KEYS = ['cyclone', 'dash', 'great'];
  const ART_STAT = { cyclone: 'nail.cyclone', dash: 'nail.dashSlash', great: 'nail.greatSlash' };
  // Positional charms: the arena doesn't simulate them, it names them (design/04 §3.3, family E).
  const POSITIONAL = ['sprintmaster', 'steady', 'heavy', 'longnail', 'pride', 'crest', 'unn'];

  const NEED_KEY = {
    'spell:vs': 'needSpellVs', 'spell:any': 'needSpellAny', 'art:any': 'needArtAny',
    'cloak:1': 'needCloak1', 'cloak:2': 'needCloak2', dream: 'needDream',
  };

  /* ── Utilities ───────────────────────────────────────────────────────── */
  /* Game names stay as the game says them even if a browser translator translates the page:
     Chrome, Edge, Safari and Firefox skip what carries translate="no" (and its title and alt). */
  const NT = ' translate="no"';
  // A contribution's label is a game name when it comes from one (js/engine.js, SRC): not «Knight», masks, vessels or overcharm.
  const namedSrc = (src) => /^(charm|synergy|binding|upgrade:(nail|spell|art))\b/.test(src);
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const load = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const save = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* no storage */ } };
  App.NF = {};
  const rebuildNF = () => { App.NF = { 0: I.nf(0), 1: I.nf(1), 2: I.nf(2), 3: I.nf(3) }; };
  const pctSpace = () => (I.current === 'es' ? ' %' : '%');

  function fmtValue(v, fmt, approx) {
    if (fmt === 'flag') return v ? t('yes') : t('no');
    let s;
    switch (fmt) {
      case 'int': s = App.NF[0].format(v); break;
      case 'dec1': s = App.NF[1].format(v); break;
      case 'dec2': s = App.NF[2].format(v); break;
      case 'dec3': s = App.NF[3].format(v); break;
      case 'sec': s = App.NF[3].format(v) + ' s'; break;
      case 'pct': s = App.NF[1].format(v) + pctSpace(); break;
      case 'mult': s = '×' + App.NF[2].format(v); break;
      case 'speed': s = App.NF[1].format(v) + ' u/s'; break;
      default: s = String(v);
    }
    return (approx ? '~' : '') + s;
  }
  const fmtStat = (s) => fmtValue(s.value, s.fmt, s.approx);

  /* Like fmtStat, but in HTML: the unit gets its own tag so it doesn't weigh the same as the
     number ("0.891 s", not "0.891 S"), and a value that doesn't apply comes out as a small
     dash rather than a huge figure. It escapes on its own: what comes out of here does NOT
     go through esc() again. */
  function fmtStatRich(s) {
    if (!s || !s.applies) return '<i class="na">—</i>';
    if (s.fmt === 'flag') return esc(fmtStat(s));
    const raw = fmtStat(s);
    if (s.fmt === 'mult') {
      const i = raw.indexOf('×');
      return esc(raw.slice(0, i)) + '<i class="u u-mult">×</i>' + esc(raw.slice(i + 1));
    }
    const unit = s.fmt === 'sec' ? ' s' : s.fmt === 'speed' ? ' u/s' : s.fmt === 'pct' ? pctSpace() : '';
    if (!unit) return esc(raw);
    return esc(raw.slice(0, raw.length - unit.length)) + '<i class="u">' + esc(unit) + '</i>';
  }
  const sign = (d) => (d > 0 ? '+' : '−');
  const masksText = (n) => (n === 1 ? t('maskOne') : t('maskMany', { n }));
  const notchText = (n) => (n === 1 ? t('notchOne') : t('notchMany', { n }));
  /* A spell's picture. With Flukenest, Vengeful Spirit is no longer its projectile but the flukes,
     which in the game change with the level and with Defender's Crest: grey, black or the volatile one. */
  const spellArt = (k, lvl, has) => (k === 'vs' && lvl && has('flukenest')
    ? D.art('spells', has('crest') ? 'fluke-dung' : lvl === 2 ? 'fluke2' : 'fluke')
    : D.art('spells', lvl === 2 ? k + '2' : k));

  // Text for a diff() change's delta: "+11", "−0.13 s", "+40%", "new", "now on".
  function fmtDelta(ch) {
    if (ch.kind === 'gain') return t('dNew');
    if (ch.kind === 'loss') return t('dGone');
    if (ch.fmt === 'flag') return ch.after.value ? t('dNowYes') : t('dNowNo');
    if (ch.fmt === 'mult' && ch.before.value) {
      const p = (ch.after.value / ch.before.value - 1) * 100;
      return sign(p) + App.NF[1].format(Math.abs(p)) + pctSpace();
    }
    return sign(ch.delta) + fmtValue(Math.abs(ch.delta), ch.fmt, false);
  }
  const shortOf = (id) => (D.STAT_BY_ID[id] ? pick(D.STAT_BY_ID[id].short) : id);
  // Short text for badges: "+11 damage", "weavers 3", "no recoil".
  // In a conversion the number isn't added to what you had, it replaces it: it's written
  // in full ("lifeblood 13"), because a "+13" on top of 9 masks that no longer exist is misleading.
  function badgeText(ch) {
    if (ch.fmt === 'flag') return ch.after.value ? ch.short : t('notShort', { what: ch.short });
    if (ch.transfer === 'out') return t('becomesShort', { what: shortOf(ch.into) });
    if (ch.kind === 'gain' || ch.transfer === 'in') return ch.short + ' ' + fmtStat(ch.after);
    if (ch.kind === 'loss') return t('withoutShort', { what: ch.short });
    return fmtDelta(ch) + ' ' + ch.short;
  }
  /* What just arrived with the last change (App.was): a charm equipped or found. */
  const justWorn = (id) => !!(App.was && App.state.charms.includes(id) && !App.was.state.charms.includes(id));
  const justFound = (id) => !!(App.was && App.owned.includes(id) && !App.was.owned.includes(id));
  const goodClass = (good) => (good === true ? 'good' : good === false ? 'bad' : '');

  // Delta chip for a stat against the same stat on the reference sheet.
  function deltaChip(s, cmp, title) {
    if (!s || !s.applies || !cmp) return '';
    const ch = E.diff({ stats: { [s.id]: cmp } }, { stats: { [s.id]: s } })[0];
    if (!ch) return '';
    return `<span class="delta ${goodClass(ch.good)}" title="${esc(title || t('vsRef'))}: ${esc(cmp.applies ? fmtStat(cmp) : t('notApplicable'))}">${esc(fmtDelta(ch))}</span>`;
  }
  /* Chip for what your last action just moved, not for the distance to the reference: it only
     shows in commit()'s repaint (flashIds) and fades by itself (.delta.is-last). */
  function changeChip(id) {
    const ch = App.flashIds && App.flashIds.get(id);
    if (!ch) return '';
    const was = ch.before && ch.before.applies ? fmtStat(ch.before) : t('notApplicable');
    return `<span class="delta is-last ${goodClass(ch.good)}" title="${esc(t('dWas', { v: was }))}">${esc(fmtDelta(ch))}</span>`;
  }

  function needsMet(charm, st) {
    switch (charm.needs) {
      case 'spell:vs': return st.spells.vs > 0;
      case 'spell:any': return st.spells.vs > 0 || st.spells.dd > 0 || st.spells.hw > 0;
      case 'art:any': return st.arts.cyclone || st.arts.dash || st.arts.great;
      case 'cloak:1': return st.cloak >= 1;
      case 'cloak:2': return st.cloak >= 2;
      case 'dream': return st.dream;
      default: return true;
    }
  }

  /* ── State ───────────────────────────────────────────────────────────── */
  App.state = C.normalize({});
  App.baseline = null;              // state pinned for comparison, or null
  let prefs = { lang: 'en', langChosen: false, compare: 'base', open: [], view: 'home', detailOpen: false,
                foeId: '', foeKind: 'all',
                fightTab: 'combat', pantheon: 'master',
                hallId: HG.STATUES[0].id, hallDiff: '',
                bindings: { nail: false, shell: false, charms: false, soul: false },
                melody: 0 };          // hits since the last Carefree Melody block: survives the fight, as in the game
  App.sheet = null;                 // sheet for the current build
  App.cmpSheet = null;              // sheet for the build being compared against
  let impacts = {};                 // charm id → impact on the current build, computed on demand (impact)
  App.flashIds = null;              // id → diff() change for what just changed: only commit()'s render paints it (flash and chip)
  /* What there was before the change, only during the repaint that follows it: the build (commit())
     and the charms found (setOwned()). What just arrived compares against it to light up once
     —the charm equipped, the notches it fills, the mask you add—; the next repaint no longer has it. */
  App.was = null;                   // { state, owned } or null
  App.detailSel = '';               // the charm in the band's detail: the last one touched, pressed or focused
  App.detailHover = '';             // the one under the mouse: it takes over from the chosen one while it lasts
  App.pickerOpen = false;           // the Hunter's Journal, open, to pick an enemy
  App.pickerQuery = '';             // what has been typed in its search box
  App.jrCursor = '';                // the entry being read on its page (not the enemy yet)
  App.jrPeek = null;                // the one peeking on the page with the mouse over it, not picked
  App.hjPeek = null;                // the same in your game's Journal

  function loadPrefs() {
    try { Object.assign(prefs, JSON.parse(load(KEY.prefs) || '{}')); } catch (e) { /* corrupt prefs */ }
    // Until someone chooses (selector or link), the browser's language: the first of its list
    // that the site speaks, and English if none. Spanish used to be saved even when nobody had
    // chosen it, so a saved language that wasn't really chosen isn't honoured.
    if (!prefs.langChosen || !I.speaks(prefs.lang)) prefs.lang = browserLang();
    if (!['base', 'nocharms', 'pinned'].includes(prefs.compare)) prefs.compare = 'base';
    if (!Array.isArray(prefs.open)) prefs.open = [];
    // Progress's two tabs: the 112% and the achievements (js/app-progress.js).
    if (!['pct', 'feats'].includes(prefs.pgShow)) prefs.pgShow = 'pct';
    prefs.pgMissing = !!prefs.pgMissing;   // Progress's switch: only what's missing (js/app-progress.js)
    delete prefs.diff;   // difficulty no longer belongs to Combat: it belongs to each statue in the Hall
    delete prefs.gearOpen; delete prefs.fightOpen;   // Gear and combat no longer collapse: they are screens
    // The Map was Progress's second tab, and the Hall and the Pantheons Combat's.
    if (prefs.view === 'progress' && prefs.pgTab === 'map') prefs.view = 'map';
    if (prefs.view === 'fight' && prefs.fightTab !== 'combat') prefs.view = 'godhome';
    delete prefs.pgTab;
    prefs.view = OLD_VIEWS[prefs.view] || prefs.view;
    if (!VIEWS.includes(prefs.view)) prefs.view = 'home';
    delete prefs.tool;   // the phone's Tools tab is gone: the bar slides and names every screen
    if (!F.FOE_BY_ID[prefs.foeId]) prefs.foeId = DEFAULT_FOE;
    if (!['all', 'boss', 'enemy'].includes(prefs.foeKind)) prefs.foeKind = 'all';
    if (!['combat', 'hall', 'pantheon'].includes(prefs.fightTab)) prefs.fightTab = 'combat';
    if ((prefs.view === 'godhome') !== (prefs.fightTab !== 'combat')) prefs.fightTab = prefs.view === 'godhome' ? (prefs.godTab === 'hall' ? 'hall' : 'pantheon') : 'combat';
    if (!HG.STATUE_BY_ID[prefs.hallId]) prefs.hallId = HG.STATUES[0].id;
    if (!HG.DIFFS.includes(prefs.hallDiff)) prefs.hallDiff = '';
    if (!PN.PANTHEON_BY_ID[prefs.pantheon]) prefs.pantheon = 'master';
    if (!PN.PANTHEON_BY_ID[prefs.pantheonOpen]) prefs.pantheonOpen = '';   // the Pantheons' open row (js/app-pantheons.js)
    prefs.melody = Math.max(0, Math.min(99, Math.floor(Number(prefs.melody) || 0)));
    const b = prefs.bindings && typeof prefs.bindings === 'object' ? prefs.bindings : {};
    prefs.bindings = { nail: !!b.nail, shell: !!b.shell, charms: !!b.charms, soul: !!b.soul };
  }
  const savePrefs = () => save(KEY.prefs, JSON.stringify(prefs));

  function browserLang() {
    let list = [];
    try { list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]; } catch (e) { /* no navigator */ }
    for (const tag of list) {
      const base = String(tag || '').toLowerCase().split('-')[0];
      if (I.speaks(base)) return base;
    }
    return 'en';
  }

  /* The language and the screen travel in the URL with the build, but aren't part of it: if
     "view=" were read as a build, a bare #view=fight would be read as the base Knight and wipe
     out yours. */
  function splitHash(hash) {
    const text = String(hash || '').replace(/^#/, '');
    const keep = [];
    let lang = null, view = null, admin = false, sister = false, handoff = false;
    for (const pair of text.split('&')) {
      if (/^lang=/.test(pair)) lang = pair.slice(5);
      else if (/^view=/.test(pair)) view = pair.slice(5);
      else if (pair === 'admin=1') admin = true;   // the Map's admin mode (js/app-map.js)
      else if (pair === 'sister=1') sister = true; // the sister site's link, before it's published (js/app-sister.js)
      // A game handed from the computer (js/handoff.js: #n= from its QR code, #g= from its link) is js/app-handoff.js's.
      else if (/^[ng]=/.test(pair)) handoff = true;
      else if (pair) keep.push(pair);
    }
    view = OLD_VIEWS[view] || view;
    return { build: keep.join('&'), lang: I.speaks(lang) ? lang : null, view: VIEWS.includes(view) ? view : null, admin, sister, handoff };
  }

  function loadState() {
    const { build } = splitHash(location.hash);
    // Not into a save (saveLock): the boot says the link's build was left out.
    if (!C.isEmpty(build) && !saveLock()) return C.decode(build);
    const stored = load(KEY.build);
    if (stored) return C.decode(stored);
    return C.normalize(C.PRESETS.max);   // the first time, everything maxed out: that way everything shows
  }

  /* A screen's URL: the build, the language if it isn't the page's (English, or Spanish in es/)
     and the screen if it isn't the one a bare hash means (BARE_VIEW). */
  const hashFor = (view = prefs.view) => '#' + C.encode(App.state) + (prefs.lang !== PAGE_LANG ? '&lang=' + prefs.lang : '')
    + (view && view !== BARE_VIEW ? '&view=' + view : '') + (App.admin ? '&admin=1' : '') + (App.sisterPreview ? '&sister=1' : '');   // the admin mode and the sister preview survive a reload
  /* The same, as a path to this page. es/index.html carries <base href="../">, and against it a
     bare "#…" would point at the English page. */
  const here = (hash) => location.pathname + location.search + hash;
  /* Where you are, which is more than the screen: Combat's tab, and what each screen's script
     registers in App.navParts as { get, set } (the Hall's statue, fight and tablet, the page
     read on mobile, the arena's Journal open). Back and Forward walk through these, like the
     game's menus; the build, the marks and a half-done fight aren't places, and stay as they are. */
  App.navParts = {};
  function navNow() {
    const nav = { view: prefs.view, tab: prefs.fightTab };
    for (const k of Object.keys(App.navParts)) nav[k] = App.navParts[k].get();
    return nav;
  }
  const navKey = (nav) => JSON.stringify(nav);
  /* Puts back a place from the history. Says whether the screen changed (it fades in) and
     whether anything did (it repaints). */
  function applyNav(nav) {
    const was = navKey(navNow());
    const viewChanged = !!nav.view && nav.view !== prefs.view;
    if (viewChanged) setView(OLD_VIEWS[nav.view] || nav.view);
    if (nav.tab && nav.tab !== prefs.fightTab) App.setFightTab(nav.tab);
    tabFollowsView();
    for (const k of Object.keys(App.navParts)) if (nav[k] !== undefined) App.navParts[k].set(nav[k]);
    return { viewChanged, changed: was !== navKey(navNow()) };
  }
  /* Every change of place leaves a history entry, so that Back returns to the previous one;
     build changes rewrite the entry you're on. They all carry the mark {hk: 1}, the place
     (nav) and the place they were pushed from (from): going back to one of them changes the
     place and nothing else (onHistory). */
  function writeUrl(push) {
    const url = hashFor();
    const nav = navNow(), key = navKey(nav);
    const cur = history.state && history.state.hk ? history.state : null;
    try {
      if (push) history.pushState({ hk: 1, nav, key, from: cur ? cur.key : null }, '', here(url));
      else if (location.hash !== url || !cur || cur.key !== key) history.replaceState({ hk: 1, nav, key, from: cur ? cur.from : null }, '', here(url));
    } catch (e) { if (location.hash !== url) location.hash = url; }
  }
  /* After a change of place: a new entry if the place is new. With back, the change undoes
     the one that brought you here (a "‹" button, closing the tablet or the Journal): if the
     entry was pushed from this very place, it's Back, so the history doesn't pile up list →
     page → list and the browser's Back then leaves, as it should. The change is already
     painted, so onHistory finds nothing left to do. */
  function navTo(back) {
    const key = navKey(navNow());
    const cur = history.state && history.state.hk ? history.state : null;
    if (back && cur && cur.from === key) { try { history.back(); return; } catch (e) { /* stays as a new entry */ } }
    if (!cur || cur.key !== key) writeUrl(true);
  }

  /* A Footworn event (index.html loads it): a name and, at most, a few short properties (Footworn
     keeps 10). Only those travel, never the hash with the build. Without the script (blocked,
     offline, file://) it does nothing. With a real save loaded every event also carries `pct`,
     its completion as Home and Progress show it (an integer out of 112); in free mode, which is
     nobody's game, it goes without. A caller's own `pct` wins. The Silksong sibling sends the
     same `pct` and also `act` (the Act, Silksong only). */
  function track(name, props) {
    try {
      if (!(window.footworn && footworn.event)) return;
      let extra = null;
      if (App.activeSlot && App.activeSlot()) {
        const pct = Math.round(HK.completion.count({ build: App.state, owned: App.owned, book: App.hjBook(), progress: App.progress }).total);
        if (Number.isFinite(pct)) extra = { pct };
      }
      footworn.event(name, extra ? { ...extra, ...props } : props);
    } catch (e) {}
  }

  function persist() {
    save(KEY.build, C.encode(App.state));
    writeUrl(false);
  }

  function compareState() {
    if (prefs.compare === 'pinned' && App.baseline) return App.baseline;
    if (prefs.compare === 'nocharms') return C.normalize({ ...App.state, charms: [] });
    return C.normalize({ ...C.PRESETS.base, hp: App.state.hp });
  }
  const compareLabel = () => (prefs.compare === 'pinned' && App.baseline ? t('vsPinned') : prefs.compare === 'nocharms' ? t('vsNoCharms') : t('vsBase'));

  // A charm's impact on the current build: what changes when you equip it (or what it adds if you already wear it).
  function situationFor(charm, st) {
    if (charm.situational === 'hp:one' && st.hp !== 1) return { st: C.set(st, 'hp', 1), label: t('hpOne') };
    if (charm.situational === 'hp:full' && st.hp !== 0) return { st: C.set(st, 'hp', 0), label: t('hpFull') };
    return null;
  }
  // Stats that only change because of overcharming: they aren't "the charm's effect".
  const OVERCHARM_IDS = new Set(['health.damageMult', 'health.hitsToDie', 'abil.overcharmed']);
  const compute = (st) => E.compute(st, prefs.lang);

  function impactOf(id) {
    const charm = D.CHARM_BY_ID[id];
    const equipped = App.state.charms.includes(id);
    const action = C.charmAction(App.state, id);
    // With no free notches it's computed "as if you had them", to show what it would do anyway.
    const hypothetical = !equipped && action.action === 'blocked';
    const base = hypothetical ? C.set(App.state, 'notches', D.CHARM_NOTCHES.max) : App.state;
    let withSt, withoutSt;
    if (equipped) {
      withSt = base;
      withoutSt = C.normalize({ ...base, charms: base.charms.filter((x) => x !== id) });
    } else {
      withoutSt = base;
      withSt = C.toggleCharm(base, id) || C.normalize({ ...base, charms: [...base.charms, id] });
    }
    const withSheet = equipped && !hypothetical ? App.sheet : compute(withSt);
    const withoutSheet = !equipped && !hypothetical ? App.sheet : compute(withoutSt);
    let changes = E.diff(withoutSheet, withSheet);
    let cond = null, condSheet = withSheet;
    const onlyOvercharm = changes.every((ch) => OVERCHARM_IDS.has(ch.id));   // also when there are no changes
    if (onlyOvercharm) {
      const s = situationFor(charm, App.state);
      if (s) {
        const sBase = hypothetical ? C.set(s.st, 'notches', D.CHARM_NOTCHES.max) : s.st;
        const w2 = compute(C.normalize({ ...sBase, charms: withSt.charms }));
        const wo2 = compute(C.normalize({ ...sBase, charms: withoutSt.charms }));
        const ch2 = E.diff(wo2, w2);
        if (ch2.some((ch) => !OVERCHARM_IDS.has(ch.id))) { changes = ch2; cond = s.label; condSheet = w2; }
      }
    }
    // Overcharming goes last, after what the charm itself does.
    // In the hypothetical calculation (no free notches) overcharming is an artefact and is left out.
    const over = hypothetical ? [] : changes.filter((ch) => OVERCHARM_IDS.has(ch.id));
    changes = changes.filter((ch) => !OVERCHARM_IDS.has(ch.id)).concat(over);
    return { charm, equipped, action, changes, cond, hypothetical, withSheet: condSheet, unmet: !needsMet(charm, App.state) };
  }

  // It costs two compute() calls: only the charm being looked at is computed, and it holds until the next change.
  const impact = (id) => impacts[id] || (impacts[id] = impactOf(id));

  function recompute() {
    App.sheet = compute(App.state);
    App.cmpSheet = compute(compareState());
    impacts = {};
    App.fightSync();
  }

  /* ── The save lock: a save isn't changed by hand ──────────────────────
     Free mode is the sandbox, everything unlocked, to try builds and mark whatever. A save is
     your game as its file says it —it only comes from the file (js/app-saves.js, the import),
     following it or not—: every screen shows it as the game saved it and nothing on the site
     changes it, because a change here would look as if it went into the game (and, while the
     save follows the file, the game wins at the next bench anyway). What it holds changes only
     when the game does (js/live.js) or on importing again; the pantheon run and the pinned
     build are the site's own (HK.saves.SITE_ONLY) and stay yours.
     saveLock() is the reason, or '' in free mode. Nothing sits over the screens saying so (a
     line did, and it wore): a click on anything that would change the record brings the game's
     notice, which names the save and points to free mode, in Saves. Every action that writes
     the game's record is listed in EDITS (each screen adds its own with edits()) and the click
     listener refuses it with the notice; commit(), setOwned() and setProgress() refuse too, for
     whatever reaches them another way; and a link's build doesn't come in (loadState,
     onHistory). The charm grid isn't in EDITS: its click reaches the detail and says why not
     (doCharm). */
  // A sprite dark by nature (D.DARK_ART) carries a rim of light and a faint halo (css .is-dark, design/21).
  const darkCls = (src) => (src && D.DARK_ART.has(src) ? ' is-dark' : '');
  const saveLock = () => { const n = App.activeSlot(); return n ? t('saveLock', { n }) : ''; };
  const EDITS = new Set();
  const edits = (...names) => { for (const n of names) EDITS.add(n); };

  /* Applies a new state and repaints. In a save from the game it changes nothing (saveLock) and
     says so; returns whether it was applied. */
  function commit(next) {
    if (!next) return false;
    const held = saveLock();
    if (held) { toast(held); return false; }
    next = withFixed(next);
    const prev = App.sheet;
    const wasOvercharmed = !!(prev && prev.notches.overcharmed);
    const before = App.state;
    App.state = next;
    persist();
    recompute();
    const changes = prev ? E.diff(prev, App.sheet) : [];
    // What just changed flashes once, with its chip: on the next repaint, no longer.
    App.flashIds = new Map(changes.map((c) => [c.id, c]));
    App.was = App.was || { state: before, owned: App.owned };
    render();
    App.flashIds = null;
    App.was = null;
    // Only on the jump to overcharmed: when equipping too much or when notches are taken away.
    if (!wasOvercharmed && App.sheet.notches.overcharmed) overcharmFx();
    return true;
  }

  /* ── Overcharm: the game's flash and shake ─────────────────────────────
     In the game, going over your notches lights the screen up in white and violet and
     shakes it, and the edges are tinted purple for a moment. Here it plays once, when you
     cross the threshold, and goes away: none of it stays while you remain overcharmed. The
     timer lasts as long as the longest animation: the purple edge, 2600 ms, which fades out slowly. With "prefers-reduced-motion" the CSS reduces the animations to nothing and
     the layer stays invisible; the timer removes it all the same, so no special case
     is needed. */
  let fxTimer = 0;
  function overcharmFx(gold = false) {
    const root = document.documentElement;
    const restart = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
    const mood = gold ? 'is-binding-all' : 'is-overcharming';
    root.classList.remove('is-overcharming', 'is-binding-all');
    el.fx.classList.toggle('is-gold', gold);
    el.fx.hidden = false;
    restart(el.fx, 'is-on');
    restart(el.page, 'is-quaking');
    root.classList.add(mood);
    clearTimeout(fxTimer);
    // Without the purple edge, the gold lasts as long as the icons' pulse (3 × 420 ms).
    fxTimer = setTimeout(() => {
      el.fx.classList.remove('is-on', 'is-gold');
      el.fx.hidden = true;
      el.page.classList.remove('is-quaking');
      root.classList.remove(mood);
    }, gold ? 1300 : 2600);
  }
  /* Picking the pantheon's fourth binding: in the game, its icons light up in gold. Here, on top
     of that, the overcharm hit in that gold: flash, shake and the four of them pulsing. */
  const bindAllFx = () => overcharmFx(true);

  /* ── Mockup ornaments ────────────────────────────────────────────────── */
  /* The screens' frame, the sister site's (../pharloom-calculator; design/14-sister-variants.html,
     chosen 30 Sep): a hairline inset all round the panel (.frame-line, in the section's lamp), a curl in
     each corner (one drawing, mirrored by CSS), and the screen's title in a plaque astride the top
     line (screenHead). */
  const CORNER = '<svg class="bk-art" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" aria-hidden="true"><path d="M4 46 V18 C4 10 10 4 18 4 H46"/><path d="M10 30 C10 16 16 10 30 10"/><path d="M18 18 C21 14 26 15 25 19 C24 22 20 21 21 18.5"/><path d="M4 4 L8 8"/></svg>';
  const bkCorners = (cls) => ['tl', 'tr', 'bl', 'br'].map((c) => `<span class="bk ${c}${cls}" aria-hidden="true">${CORNER}</span>`).join('');
  const brackets = '<span class="frame-line" aria-hidden="true"></span>' + bkCorners('');
  // A card inside a screen (the Hall's plaque, the arena's Journal page): its curls alone, small.
  const corners = bkCorners(' is-small');
  /* A detail card as a small screen of its own (the Journal's page: design/53-detail-cards-variants.html,
     1A): the screens' line with the small curls, its name on the plaque (PLAQUE) astride the top. */
  const cardFrame = '<span class="frame-line" aria-hidden="true"></span>' + corners;
  /* The title's plaque: a double outline with pointed ends, stretched to the title, filled with the
     panel's black so the frame's top line goes behind it. */
  const PLAQUE = '<svg class="screen-plaque" viewBox="0 0 100 30" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><polygon class="is-outer" points="6,1 94,1 99.5,15 94,29 6,29 0.5,15" vector-effect="non-scaling-stroke"/><polygon class="is-inner" points="8,4 92,4 96.5,15 92,26 8,26 3.5,15" vector-effect="non-scaling-stroke"/></svg>';
  /* A switch (.switch, css/app.css): a choice that changes how a screen shows (the Map's whole map
     and area names, Progress's "only what's missing"); act and value go to the screen's action. */
  const switchHtml = (act, value, on, text) =>
    `<button type="button" class="switch" role="switch" aria-checked="${on}" data-act="${act}" data-value="${value}"><span class="switch-track" aria-hidden="true"></span>${esc(text)}</button>`;
  const chevron = (up) => `<svg class="ic chev ${up ? 'up' : ''}" width="12" height="8" viewBox="0 0 12 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 1.5 L6 6 L11 1.5"/></svg>`;
  // The search fields' lens and the on/off box's tick (css: .search, .check).
  const lens = '<svg class="ic" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="5" r="3.6"/><path d="M7.8 7.8 L10.8 10.8"/></svg>';
  const tick = '<svg class="ic" width="12" height="10" viewBox="0 0 12 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 5.2 L4.6 8.2 L10.5 1.8"/></svg>';
  const cross = '<svg class="ic" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M2 2 L10 10 M10 2 L2 10"/></svg>';
  /* The pointers of the game's menus, either side of the item you're on (drawn: the wiki doesn't
     have the sprite). The slots' buttons on Saves and the header's save selector carry them. */
  const FLEUR = '<svg viewBox="0 0 12 20" fill="currentColor" aria-hidden="true"><path d="M1 10 C4.5 9.4 7.2 7.2 8.6 2.4 C9 6.4 10 8.8 11.6 10 C10 11.2 9 13.6 8.6 17.6 C7.2 12.8 4.5 10.6 1 10 Z"/><circle cx="2.4" cy="10" r="1.3"/></svg>';
  const FLEURS = `<span class="save-fleur is-l">${FLEUR}</span><span class="save-fleur is-r">${FLEUR}</span>`;
  const rule = `<svg class="rule" width="220" height="12" viewBox="0 0 220 12" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path d="M0 6 H92"/><path d="M128 6 H220"/><path d="M110 1 L116 6 L110 11 L104 6 Z"/></svg>`;
  /* Each screen's header, the same on all three: the title in Cinzel, centred, with its rule
     and the diamond, inside the black. Whatever goes below it (the presets, the combat
     tabs) arrives in "after". The title gets focus when arriving from another screen. */
  // An empty state (css: .empty): the rule, the text and, if there is one, the action that solves it.
  const emptyHtml = (text, act = '', { tag = 'p', cls = '' } = {}) =>
    `<${tag} class="empty${cls ? ' ' + cls : ''}"${tag === 'li' ? ' role="presentation"' : ''}>${rule}<span>${text}</span>${act}</${tag}>`;
  /* Each screen's head: its title in the plaque on the frame's top line; what goes with it (the
     Inventory's starting points, the import's lead) opens the screen, centred, under it. */
  const screenHead = (title, after = '') => `<header class="inv-head screen-head">${PLAQUE}<h2 class="sec-title screen-title" tabindex="-1">${title}</h2></header>${after ? `<div class="screen-lead">${after}</div>` : ''}`;

  /* ── The soul orb and the vessels, traced from the HUD ─────────────────
     The game describes the orb like this: "a circular meter that fills with white liquid,
     revealing two eye holes that give it the look of a face". So it isn't drawn by hand:
     it's the game's sprite (assets/hud/soul-meter.png, Soul_Meter.png on the wiki), with
     the empty, dark container underneath. The measurements come from the sprite itself
     (130 × 125 px): the disc runs from (9.75, 7.75) to (118.25, 115.25), 108 px across, so
     to fill the orb's box it's scaled to 130/108 = 120.37% and shifted −9.03% and −7.18%
     (.hud-soul in css/app.css). The reserve vessels carry the interface's soul
     (assets/hud/soul.png, a 37 px white disc in a 45 px image: 121.6% and −10.8%). The
     item icon (vessel.png) doesn't work here: it's what you pick up. Both are painted by
     hudHtml(), on the sheet and in the arena. */

  /* ── Header and screen bar ───────────────────────────────────────────── */
  /* The atmosphere behind the whole page (css/app.css, .atmos): the main menu's vignette and 22
     dust motes rising slowly from the bottom of the window to the top, at the design's low
     density (15–25). They sit in fixed places, spread without randomness so that two loads come
     out the same; the CSS only moves them if reduced motion hasn't been requested. It's put in
     once and never repainted, so changing language or screen doesn't restart them. Between 4 and
     92% of the width, with their ±30 px drift: none peeks over the edge. */
  const MOTES = Array.from({ length: 22 }, (_, i) => {
    const r = (n) => { const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
    return `<i style="--x:${(4 + r(1) * 88).toFixed(1)}%;--s:${(1 + r(2) * 2.6).toFixed(1)}px;--t:${(38 + r(3) * 26).toFixed(1)}s;--d:${(-r(4) * 64).toFixed(1)}s;--o:${(0.25 + r(5) * 0.5).toFixed(2)};--dx:${((r(6) - 0.5) * 60).toFixed(0)}px"></i>`;
  }).join('');
  el.page.insertAdjacentHTML('afterbegin', `<div class="atmos" aria-hidden="true">${MOTES}</div>`);

  /* The header (design/30-top-variants.html, chosen 6 Oct 2026), in two lines. The strip: what
     belongs to the site, the language and Share, small and at the right. The brand row: the title
     under the game's filigree —the one from the Hall of Gods screen (assets/hall/tablet-hdr.png,
     white stroke), small—, on its left the way to the sister site (js/app-sister.js) and on its
     right what's yours, the save selector (js/app-saves.js): the other game, the title, your game.
     In the markup, in the order they're seen on a wide screen; on a phone the CSS puts the brand
     row first and the sister's link in the strip. The filigree stays white, as in the game: over
     file:// it can't be tinted with mask-image. Title and filigree are a link to the start
     screen, Your game, like the logo on almost any website. */
  /* The save selector: the Knight and the save you're playing, or «Select save» in free mode
     (js/app-saves.js), which is nobody's game. It's one of the site's best features, so it isn't
     a footnote link: the Knight at a bench, under a lamp's light that breathes (the import view's),
     and the label in the game's menu capitals, with the menu's pointers when you're on it. On
     mobile, the Knight with the save's number, or alone.
     When the save follows the game's file (js/live.js), a line under the label says how: live,
     with the rule's diamond lit and breathing, or paused / file missing, hollow. On mobile, the
     diamond alone, over the save's number. */
  function saveLink() {
    const n = App.activeSlot();
    const label = n ? t('saveSlot', { n }) : t('saveSelect');
    const lv = App.liveInfo();
    const st = lv ? t('liveState_' + lv.state) : '';
    const live = lv ? `<span class="mh-live" aria-hidden="true"><i class="mh-live-dot"></i><span class="mh-live-t">${esc(st)}</span></span>` : '';
    const title = lv ? t('liveFollows', { file: lv.name }) + ' · ' + st : t('saveBtnHint');
    // A copy handed over from the computer (js/app-handoff.js): a small phone by its name.
    const phone = n && App.handoffMark ? App.handoffMark() : '';
    return `<a class="mh-save${lv ? ' is-' + lv.state : ''}" href="${here(hashFor('saves'))}" data-act="view" data-value="saves"${prefs.view === 'saves' ? ' aria-current="page"' : ''}
          aria-label="${esc(label + (lv ? ', ' + st : ''))}" title="${esc(title)}"><span class="mh-save-fig"><span class="mh-save-light" aria-hidden="true"></span><img src="${D.art('hud', 'knight')}" alt="">${phone}</span><span class="mh-save-lbl">${FLEURS}${phone}${esc(label)}${live}</span><span class="mh-save-short" aria-hidden="true">${esc(n ? label : t('savesTitle'))}</span></a>`;
  }
  const VIEW_KEY = { home: 'navHome', inventory: 'navGame', charms: 'navCharms', fight: 'navFight', journal: 'navJournal', progress: 'navProgress',
    map: 'navMap', godhome: 'navGodhome', saves: 'savesTitle' };
  /* The page a screen has (tools/pages.js), as the About block's links name it (data-page):
     its view, and Progress's achievements tab its own. */
  const pageKey = () => (prefs.view === 'progress' && prefs.pgShow === 'feats' ? 'progress:feats' : prefs.view);
  const ownPage = () => pageKey() === (PAGE_VIEW ? PAGE_VIEW + (PAGE_TAB ? ':' + PAGE_TAB : '') : 'home');
  function renderMasthead() {
    // On the page's own screen and language, the head it was served with (tools/pages.js).
    const own = prefs.lang === PAGE_LANG && ownPage();
    document.title = own ? PAGE_HEAD.title : prefs.view === 'home' ? t('docTitle') : t(VIEW_KEY[prefs.view]) + ' · ' + t('title');
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', own ? PAGE_HEAD.description : t('metaDescription'));
    // The screen labels are fixed in index.html: they change with the language.
    el.home.setAttribute('aria-label', t('navHome'));
    el.panel.setAttribute('aria-label', t('navCharms'));
    el.gear.setAttribute('aria-label', t('navGame'));
    el.fight.setAttribute('aria-label', t('navFight'));
    el.hj.setAttribute('aria-label', t('jrTitle'));
    el.saves.setAttribute('aria-label', t('savesTitle'));
    /* The language (design/29-language-selector.html): what's chosen and a chevron —its name on a
       wide screen, its code on a phone—, and under it the site's languages (I.LANGS), each by its
       own name and a link to this page in it (langPage; inside a frame, where the language
       changes in place, to where you are). */
    const now = I.LANGS.find((l) => l.id === prefs.lang) || I.LANGS[0];
    const langItem = (l) => `<li><a href="${esc(langPage(l.id) || here(hashFor()))}" lang="${l.tag}" hreflang="${l.tag}"${NT} data-act="lang" data-value="${l.id}"${l === now ? ' aria-current="true"' : ''}>${esc(l.name)}</a></li>`;
    const langOpen = menuOpen === 'lang';
    const language = `<div class="langsel">
          <button type="button" class="text-btn lang-btn" data-act="langMenu" aria-haspopup="true" aria-expanded="${langOpen}" aria-controls="lang-menu" aria-label="${esc(t('langGroup') + ': ' + now.name)}" title="${esc(t('langGroup'))}"><span class="lang-name" lang="${now.tag}"${NT}>${esc(now.name)}</span><span class="lang-code" aria-hidden="true">${now.code}</span>${chevron(langOpen)}</button>
          <ul class="mh-menu" id="lang-menu"${langOpen ? '' : ' hidden'}>${I.LANGS.map(langItem).join('')}</ul>
        </div>`;
    // The sister site's link (js/app-sister.js): left of the title, and on a phone in the strip.
    const sister = !!(App.sister && App.sister.on());
    el.masthead.classList.toggle('has-sister', sister);
    el.masthead.classList.toggle('is-menu-open', !!menuOpen);
    el.masthead.innerHTML = `
      <div class="mh-strip">
        ${sister ? App.sister.linkHtml(true) : ''}
        <div class="mh-tools">
          ${language}
          <div class="sharesel">
            <button type="button" class="text-btn mh-link share-btn" data-act="share" aria-haspopup="${!shareSheet()}" aria-expanded="${menuOpen === 'share'}" aria-controls="share-menu" title="${esc(t('shareHint'))}">${esc(t('share'))}</button>
            <ul class="mh-menu is-share" id="share-menu"${menuOpen === 'share' ? '' : ' hidden'}>
              <li><button type="button" data-act="shareCopy">${SHARE_ICON.copy}${esc(t('copyLink'))}</button></li>
              ${shareApps().map((a) => a.copy
                ? `<li><button type="button" data-act="shareCopy" data-share="${a.id}"${NT}>${SHARE_ICON[a.id]}${a.name}</button></li>`
                : `<li><a href="${esc(a.href)}" target="_blank" rel="noopener" data-share="${a.id}"${NT}>${SHARE_ICON[a.id]}${a.name}</a></li>`).join('')}
            </ul>
          </div>
          <a class="text-btn mh-link mh-git" href="${REPO}" target="_blank" rel="noopener" title="${esc(t('footCode'))}"${NT}>${GITHUB}GitHub</a>
          <a class="text-btn mh-link mh-support" href="${KOFI}" target="_blank" rel="noopener" title="${esc(t('supportHint'))}">${esc(t('support'))}</a>
        </div>
      </div>
      <div class="mh-brand">
        ${sister ? App.sister.linkHtml(false) : ''}
        <a class="brand" href="${here(hashFor('home'))}" data-act="view" data-value="home" title="${esc(t('goHome'))}">
          <img class="mh-hdr" src="assets/hall/tablet-hdr.png" alt="" width="862" height="111">
          <p class="title">${esc(t('title'))}</p>
        </a>
        ${App.handoffWrap ? App.handoffWrap(saveLink()) : saveLink()}
      </div>`;
  }
  /* The header's two lists, the language's and Share's (ported from the sister site's #292): one
     open at a time, opened and closed without repainting the header (the focus would be lost).
     Open, the header rises over the screen bar (css: .is-menu-open) and the focus goes to the
     chosen language, or to Share's first; closed from the keyboard, back to its button. */
  const MENUS = { lang: '.langsel', share: '.sharesel' };
  let menuOpen = '';
  function headMenu(name, byKey) {
    const was = menuOpen;
    menuOpen = name;
    el.masthead.classList.toggle('is-menu-open', !!name);
    for (const m of Object.keys(MENUS)) {
      const box = el.masthead.querySelector(MENUS[m]);
      if (!box) continue;
      const btn = box.querySelector('button'), menu = box.querySelector('.mh-menu'), on = m === name;
      btn.setAttribute('aria-expanded', String(on));
      const chev = btn.querySelector('.chev');
      if (chev) chev.classList.toggle('up', on);
      menu.hidden = !on;
      if (on) (menu.querySelector('[aria-current]') || menu.querySelector('a, button')).focus();
      else if (byKey && m === was) btn.focus();
    }
  }

  /* The About block (tools/pages.js writes it into each page): the page's text for search
     engines and for whoever lands on it. It's about the page's own screen and in the page's
     language, so it only shows there: on another tab, or in the other language, it steps aside
     (a search engine reads the page as served, on its own screen). Its links go to the other pages' folders; over file:// a folder
     doesn't open its index.html, so there they carry it. */
  let aboutLinks = false;
  /* With a save loaded, the block folds behind a disclosure (as the sibling site does): it stays
     in the page and opens in place. Search engines have no save, so they read it open. */
  let aboutOpen = false;
  function renderAbout() {
    if (!el.about) return;
    el.about.hidden = prefs.lang !== PAGE_LANG || !ownPage();
    /* With a save the block folds, and on Your game always (design/49, 3 A: the screen already has
       the way in, and its doors); its button opens it and, open, folds it again. Your game's pages
       come folded (tools/pages.js), so it isn't seen open for a moment. */
    const foldable = !!(App.activeSlot && App.activeSlot()) || prefs.view === 'home';
    const folded = !aboutOpen && foldable;
    let btn = el.about.querySelector(':scope > .about-fold');
    if (foldable && !btn) {
      el.about.insertAdjacentHTML('afterbegin', `<button type="button" class="disc-btn about-fold" aria-expanded="false" data-act="aboutFold"><span></span><span class="disc-ring"></span></button>`);
      btn = el.about.firstElementChild;
    }
    if (btn) {
      btn.hidden = !foldable;
      btn.setAttribute('aria-expanded', String(!folded));
      btn.firstElementChild.textContent = t('aboutFold');
      btn.lastElementChild.innerHTML = chevron(!folded);
    }
    el.about.classList.toggle('is-folded', folded);
    if (aboutLinks || location.protocol !== 'file:') return;
    aboutLinks = true;
    for (const a of el.about.querySelectorAll('a[data-page]')) a.setAttribute('href', a.getAttribute('href').replace(/\.\/$/, '') + 'index.html');
  }
  /* The same page in the other language (tools/pages.js writes each page in both, and its
     hreflang links say where): choosing a language goes there, carrying the build and the
     screen, so the About block, the title and the address are in that language, the one a
     search engine indexes. The links are absolute; their path from the site's root (the
     canonical's, taken up by <base>) is resolved against this copy, so it works the same over
     file://, where a folder needs its index.html. Inside a frame (debug-smoke.html, debug.html,
     an embedded copy) the language changes in place, as it always did. */
  function langPage(lang) {
    try {
      if (window.top !== window.self) return null;
      const alt = document.querySelector(`link[rel="alternate"][hreflang="${lang}"]`);
      const canon = document.querySelector('link[rel="canonical"]');
      if (!alt || !canon) return null;
      const base = document.querySelector('base');
      const root = new URL(base ? base.getAttribute('href') : './', canon.href).href;
      if (alt.href.indexOf(root) !== 0) return null;
      const path = alt.href.slice(root.length) + (location.protocol === 'file:' ? 'index.html' : '');
      return new URL(path || './', document.baseURI).href + '#' + C.encode(App.state) + '&view=' + prefs.view;
    } catch (e) { return null; }
  }

  /* Share sends the site to someone (ported from the sister site's #292; design/45): its front page
     in the language you read it in (tools/pages.js's SITE), so that the link's picture and title
     come in it too; no screen, no build. On a phone or a tablet, the device's own sheet, with the
     apps it has; on a computer, or where the browser has no sheet, a short list: copy the link, and
     the apps that take one in an address (Discord doesn't: the copy is for it). */
  const SITE = 'https://hallownestcalculator.com/';
  const shareLink = () => SITE + (prefs.lang === 'es' ? 'es/' : '');
  const shareSheet = () => !!navigator.share && !!App.isDesktop && !App.isDesktop();
  const shareApps = () => {
    const url = encodeURIComponent(shareLink()), title = encodeURIComponent(t('docTitle'));
    return [
      { id: 'whatsapp', name: 'WhatsApp', href: 'https://wa.me/?text=' + url },
      { id: 'telegram', name: 'Telegram', href: 'https://t.me/share/url?url=' + url },
      // Discord takes no link in an address: its entry copies it and says where to paste it.
      { id: 'discord', name: 'Discord', copy: true },
      { id: 'reddit', name: 'Reddit', href: `https://www.reddit.com/submit?url=${url}&title=${title}` },
      { id: 'x', name: 'X', href: `https://x.com/intent/post?url=${url}&text=${title}` },
    ];
  };
  // The apps' marks (Simple Icons, CC0), in currentColor.
  const SHARE_ICON = {
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>',
    telegram: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>',
    discord: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/></svg>',
    reddit: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/></svg>',
  };
  // The site's code, linked from the header (a wide screen's) and the footer (ported from the sister's #289; design/45).
  const REPO = 'https://github.com/betorzdev/hallownest-calculator';
  // GitHub's mark (Octicons mark-github), in currentColor so it takes the links' accent.
  const GITHUB = '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>';

  // Where donations go: a plain link, never Ko-fi's widget (it loads third-party scripts; docs/guide.md, "Privacy").
  const KOFI = 'https://ko-fi.com/betorzdev';
  /* The ask (ported from the sister's #242; design/46-donate-plaque-variants.html, 21 Dec 2026): a
     small plaque that says «Donar» and what for, with Geo, the game's money. It's at the right of
     the tabs on every screen, in the bar that stays on top, and under Home's completion on the first
     visit to Home after a save is read (the import sets FRESH_KEY, which the reload carries; leaving
     Home spends it) and on every visit from 85% on, where those who click are (Albert's choice;
     Silksong's is Act 3 or 100%). Where that one shows, the bar's steps aside: one ask at a time.
     Under 1160px, and where the bar carries the build's figures (Charms, Combat), the header's link
     is the one instead (css/app.css, .nav-ask). */
  const FRESH_KEY = 'hollow.fresh';
  const ASK_FROM = 85;
  let fresh = false;
  try { if (sessionStorage.getItem(FRESH_KEY)) { sessionStorage.removeItem(FRESH_KEY); fresh = true; } } catch (e) { /* no ask for the import */ }
  // An import that enters without reloading (it follows the file) says so here instead.
  App.freshSave = () => { fresh = true; };
  function asking() {
    if (prefs.view !== 'home' || !(App.activeSlot && App.activeSlot())) return false;
    if (fresh) return true;
    try { return HK.completion.count({ build: App.state, owned: App.owned, book: App.hjBook(), progress: App.progress }).total >= ASK_FROM; } catch (e) { return false; }
  }
  const askLink = (cls) => `<a class="ask${cls}" href="${KOFI}" target="_blank" rel="noopener" title="${esc(t('supportHint'))}">
      <img src="${D.art('items', 'geo')}" alt="" width="62" height="62"><span class="ask-t"><b>${esc(t('support'))}</b><span>${esc(t('supportWhy'))}</span></span></a>`;
  App.askHtml = () => (asking() ? askLink(' hm-ask is-hop') : '');
  /* The bar's: its Geo hops once when the page opens, not again on each change of screen. It's only
     rewritten when the language changes, so the focus and the motion aren't lost. */
  let barHopped = false;
  function renderBarAsk() {
    const old = el.nav.querySelector(':scope > .nav-ask');
    if (asking()) { if (old) old.remove(); return; }
    if (old && old.dataset.lang === prefs.lang) return;
    if (old) old.remove();
    el.nav.insertAdjacentHTML('beforeend', askLink(' nav-ask' + (barHopped ? '' : ' is-hop')));
    el.nav.lastElementChild.dataset.lang = prefs.lang;
    barHopped = true;
  }
  // Who runs the site, for the legal notice (LSSI art. 10).
  const OWNER = 'betorzdev';

  /* The footer, under every screen: that this is a fan project with Team Cherry's artwork, where
     the numbers come from (docs/guide.md, "Credits and licences") and who to write to (docs/guide.md, "Contact"). Small and muted, so it doesn't
     compete with the sheet; only its links take the accent. Last, the privacy notice folded in a
     <details> (docs/guide.md, "Privacy"): no cookies, so no banner, but the counter must be told. */
  function renderColophon() {
    const ext = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${esc(text)}</a>`;
    el.colophon.setAttribute('aria-label', t('footLabel'));
    el.colophon.innerHTML = `
      <p>${t('footFan', { tc: ext('https://www.teamcherry.com.au/', 'Team Cherry') })}</p>
      <p>${t('footData', {
        wiki: ext('https://hollowknight.wiki/', 'hollowknight.wiki'),
        wikiEs: ext('https://hollowknight.fandom.com/es/', t('footWikiEs')),
        lic: ext('https://creativecommons.org/licenses/by-sa/3.0/', 'CC BY-SA 3.0'),
      })}</p>
      <p>${t('footMade', { mail: '<a href="mailto:betorzdev@gmail.com">betorzdev@gmail.com</a>', issue: ext(REPO + '/issues', t('footIssue')) })}</p>
      <p>${t('footSupport', { kofi: ext(KOFI, 'Ko-fi'), star: ext(REPO + '#readme', t('footStar')) })}</p>
      <div class="colophon-row">
      <a class="gh" href="${REPO}" target="_blank" rel="noopener">${GITHUB}<span>${esc(t('footCode'))}</span></a>
      <details class="colophon-privacy">
        <summary>${esc(t('footPrivacy'))}</summary>
        <ul>
          <li>${t('footPrivNone')}</li>
          <li>${t('footPrivLocal')}</li>
          <li>${t('footPrivSaves')}</li>
          <li>${t('footPrivCount', { gc: ext('https://footworn.betorzdev.workers.dev/privacy', 'Footworn') })}</li>
          <li>${t('footPrivHost', { gh: ext('https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement', 'GitHub Pages') })}</li>
          <li>${t('footPrivErase')}</li>
        </ul>
      </details>
      <details class="colophon-privacy">
        <summary>${esc(t('footLegal'))}</summary>
        <ul>
          <li>${t('footLegalOwner', { name: esc(OWNER), mail: '<a href="mailto:betorzdev@gmail.com">betorzdev@gmail.com</a>' })}</li>
          <li>${t('footLegalKofi', { kofi: ext(KOFI, 'Ko-fi') })}</li>
        </ul>
      </details>
      </div>`;
  }

  /* The screen bar, in two groups: your game, by visits (Your game with the link's state, the Map,
     Progress with your completion, the Inventory, the Journal with your completed ones, Godhome) and, after a thin rule,
     the tools (Charms, Combat). Below 900 px the eight don't fit: they stay on one line that
     slides sideways (css), every screen by its name, and the current one is brought into view
     (navIntoView). It lives in index.html and here only its texts and which one is active change:
     repainted whole, the focus would be lost when switching screens. Your game's text is set by
     paintHomeNav, the Journal's by paintHjNav and Progress's by paintPgNav. */
  function renderNav() {
    el.nav.setAttribute('aria-label', t('navLabel'));
    for (const a of el.nav.querySelectorAll('[data-act="view"]')) {
      const v = a.dataset.value;
      if (!a.querySelector('.nav-lbl')) a.textContent = t(VIEW_KEY[v]);
      a.setAttribute('href', here(hashFor(v)));
      if (v === prefs.view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    App.paintHomeNav();
    App.paintHjNav();
    App.paintPgNav();
    navIntoView();
  }
  /* The sliding bar's current tab, to the middle of the line: only when the screen changes (a
     repaint mustn't undo what the finger slid), at once the first time and with reduced motion,
     gliding after. Where the eight fit, there's nothing to slide. */
  let navAt = null;
  function navIntoView() {
    if (navAt === prefs.view) return;
    const first = navAt === null;
    navAt = prefs.view;
    const row = el.nav.querySelector('.nav-tabs'), on = row.querySelector('.nav-tab[aria-current="page"]');
    if (!on || row.scrollWidth <= row.clientWidth) return;
    const left = Math.max(0, on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2);
    const glide = !first && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { row.scrollTo({ left, behavior: glide ? 'smooth' : 'auto' }); } catch (e) { row.scrollLeft = left; }
  }
  // A new width (a phone turned on its side) is a new line: the current tab, into view again.
  addEventListener('resize', () => { navAt = null; navIntoView(); });

  /* Only the chosen screen shows, and only it is drawn: each painter returns at once on another
     screen, and every render ends here, so a hidden one is drawn whole by the render that shows it
     (go, render). Drawing Charms, the Inventory and Combat at every render, hidden, took most of a
     change of tab (21-Dec-2026, as pharloom-calculator found, its #177). Back on Charms its HUD
     animates nothing that changed meanwhile (panelHudPrev), nor Combat's (renderFight). */
  function showScreen() {
    el.home.hidden = prefs.view !== 'home';
    el.gear.hidden = prefs.view !== 'inventory';
    el.panel.hidden = prefs.view !== 'charms';
    el.fight.hidden = !inArena(prefs.view);
    el.hj.hidden = prefs.view !== 'journal';
    el.pg.hidden = prefs.view !== 'progress' && prefs.view !== 'map';
    el.saves.hidden = prefs.view !== 'saves';
  }

  /* The mini-bar, in the screen bar: what you look at while touching charms, with the game's
     sprites instead of labels —the nail, the mask (the blue one if it's all lifeblood), soul and
     a notch— and the DPS, and the same flash as the sheet: on mobile, when you scroll down to the
     grid, the status block stays up top and this is what stays in view. The notch doesn't go in .notches: that row belongs
     to the panel. In combat it shows the figures of the build you're fighting with: in a pantheon
     room, the one frozen on entry and with its bindings (baseSheet), which may not be the sheet's. */
  // The mini-bar's mask: the HUD's, Hiveblood included (and Joni's Blessing, if it's all lifeblood).
  const maskArt = (sh, allLb) => (App.sheetHas(sh, 'hiveblood') ? (allLb ? 'hiveblood-joni' : 'hiveblood') : allLb ? 'mask-lb' : 'mask');
  function renderMiniHud() {
    const inFight = inArena(prefs.view);
    // With an enemy in front of you (the arena, a Hall statue or a pantheon room), the mini-bar
    // is the fight's scoreboard: your attacks and theirs are a long list, and this keeps their health and
    // yours in view while you scroll down it.
    const score = inFight && App.foe() && App.fight.parts.length ? fightScoreHtml() : '';
    el.mini.classList.toggle('is-fight', !!score);
    // With the tools only, and in Godhome while you fight: the rest is your game, not a build.
    el.mini.hidden = !score && !TOOLS.includes(prefs.view);
    if (score) { el.mini.innerHTML = score; return; }
    scorePrev = null;
    const sh = inFight ? App.baseSheet() : App.sheet;
    const s = sh.stats, n = sh.notches;
    const masks = s['health.masks'].value, lb = s['health.lifeblood'].value;
    el.mini.innerHTML = `
      <span class="${App.flashCls('nail.damage').trim()}"><img class="mini-nail" src="${D.art('nails', (inFight ? App.fst() : App.state).nail)}" alt="" width="80" height="360"><b>${esc(fmtStat(s['nail.damage']))}</b></span>
      <span class="${App.flashCls('nail.dps').trim()}"><i class="mini-lbl">${esc(t('dpsShort'))}</i><b>${esc(fmtStat(s['nail.dps']))}</b></span>
      <span class="${App.flashCls('health.total').trim()}"><img class="mini-mask" src="${D.art('hud', maskArt(sh, lb && !masks))}" alt=""><b>${esc(fmtStat(s['health.total']))}</b>${lb && masks ? `<em>(${lb})</em>` : ''}</span>
      <span class="${App.flashCls('soul.total').trim()}"><img class="mini-soul" src="${D.art('hud', 'soul')}" alt=""><b>${esc(fmtStat(s['soul.total']))}</b></span>
      <span class="${n.overcharmed ? 'is-over' : ''}"><i class="notch ${n.overcharmed ? 'is-over' : 'is-used'}"></i><b>${n.used}/${n.max}</b></span>`;
  }

  /* The scoreboard: your masks (with lifeblood) and your soul, and the bar of whoever you're hitting,
     the same one as on their card. Each figure flashes on change, like the build's. */
  let scorePrev = null;
  function fightScoreHtml() {
    const sh = App.fs();
    const lb = (App.fight.lbJoni || 0) + (App.fight.lbCharm || 0) + (App.fight.lbCocoon || 0);
    const [kind, i] = [App.fight.target[0], Number(App.fight.target.slice(1))];
    const part = App.targetOf() || (kind === 'm' ? App.fight.minions : App.fight.parts)[i] || App.fight.parts[0];
    const hp = Math.max(0, part.hp);
    const pct = part.max ? Math.max(0, Math.min(100, hp / part.max * 100)) : 0;
    const now = { masks: App.fight.masks, lb, soul: App.fight.soul, hp, who: App.fight.target };
    const flash = (k) => (scorePrev && scorePrev.who === now.who && scorePrev[k] !== now[k] ? ' is-flash' : '');
    const lbFlash = flash('lb');
    scorePrev = now;
    return `
      <span class="mini-me${flash('masks') || lbFlash}"><img class="mini-mask" src="${D.art('hud', maskArt(sh, lb && !App.fight.masks))}" alt=""><b>${App.fight.masks}</b><i class="mini-of">/${sh.stats['health.masks'].value}</i>${lb ? `<em>(${lb})</em>` : ''}</span>
      <span class="mini-me${flash('soul')}"><img class="mini-soul" src="${D.art('hud', 'soul')}" alt=""><b>${App.fight.soul}</b></span>
      <span class="mini-foe${flash('hp')}">
        <span class="mini-foe-name"${NT}>${esc(pick(part.name))}</span>
        <span class="fbar ${pct <= 25 ? 'is-low' : ''}"><span style="width:${pct}%"></span></span>
        <b>${App.NF[0].format(hp)}</b>
      </span>`;
  }

  /* The notices above the screen. Overcharm, on the Inventory: on Charms it goes in
     the band, below the notches (charmBand), and in combat the HUD's aura already says it. And
     when the save linked to the game needs a click to go on following it (js/app-saves.js). */
  function renderBanner() {
    const over = prefs.view === 'inventory' && App.sheet.notches.overcharmed
      ? `<div class="banner"><span class="banner-tag">${esc(t('overcharmed'))}</span><span class="banner-text">${esc(t('overcharmBanner'))}</span></div>`
      : '';
    /* The link paused or its file gone is said on every screen, Your game included (its card says
       it too, with the same button, but the line is what's looked for); your shade and the
       invitation to import live on Your game (js/app-home.js). */
    el.banner.innerHTML = over + App.liveBanner();
  }

  const hudRing = `<svg class="hud-ring" viewBox="-10 -10 120 120" aria-hidden="true"><path fill-rule="evenodd" d="M104 50A54 54 0 1 0-4 50A54 54 0 1 0 104 50ZM101.3 49.2A50.5 50.5 0 1 1 .3 49.2A50.5 50.5 0 1 1 101.3 49.2Z"/></svg>`;
  /* The tail: a brush stroke that thins towards the tip and ends in a curl. */
  const hudTail = `<svg class="hud-tail" viewBox="0 0 230 16" aria-hidden="true"><path d="M0 5.2C50 3.4 120 8 200 6.1L200 7.5C120 9.6 50 6.6 0 10.4Z"/><path class="hud-curl" d="M199 6.8C210 6 218 8.6 216 12C214 15 208 13.6 210 10.6"/></svg>`;

  /* The HUD, as a pure function: the orb, the masks on the frame's tail, the vessels and the
     shell. The arena and the sheet paint it, and it neither reads nor writes anything outside:
     the last thing painted reaches it in "prev" ({ masks, lb, soul } or null, and then it
     animates nothing).
     "slot(g, cls, inner, on, isLb)" decides what each mask is —g is its number, the white ones
     first—: a decorative <span> in the arena, a button on the sheet, where the masks are the
     health control. "lbSlots" leaves room for spent lifeblood: in the arena no gap remains
     (lbSlots = lb), on the sheet it does, because you have to be able to press it again.
     Soul fills the orb first and the rest goes to the vessels. "main" sets the orb's level
     on its own (the sheet lets you empty the orb with the vessels full, as right after
     casting a spell); then "soul" is the orb plus the full vessels. With "orbAttrs" and
     "vesselAttrs(i, full)" the orb and the vessels are buttons. */
  function hudHtml(o, prev) {
    /* Soul: the orb first and the rest in the vessels, 33 at a time. Each sprite is
       clipped from the top (--cut, in % of its height) between the edges of its disc
       —soul-meter.png from 6.2% to 92.2%; soul.png, a 37 px disc in 45, from 8.9% to
       91.1%—; empty, nothing shows, not even the halo, and full, it's seen whole, with the halo. */
    const cut = (v, cap, top, span) => {
      const f = cap ? v / cap : 0;
      return (f >= 1 ? 0 : f <= 0 ? 100 : top + (1 - f) * span).toFixed(1) + '%';
    };
    const size = D.SOUL.vesselSize;
    const main = o.main != null ? o.main : Math.min(o.soul, o.mainMax);
    const soulWas = prev ? prev.soul : o.soul;
    const mainWas = prev && prev.main != null ? prev.main : prev ? Math.min(soulWas, o.mainMax) : main;
    const level = (now, was, cap, top, span) => {
      const a = cut(now, cap, top, span), b = cut(was, cap, top, span);
      return { moving: a !== b ? ' is-moving' : '', style: `--cut:${a};--cut-was:${b}` };
    };
    // A <span>, or a <button> with its attributes (data-act, title…) if it can be pressed.
    const piece = (btn, attrs, cls, style, inner) => (btn
      ? `<button type="button" class="${cls}" style="${style}"${attrs}>${inner}</button>`
      : `<span class="${cls}" style="${style}"${attrs}>${inner}</span>`);
    const lo = level(main, mainWas, o.mainMax, 6.2, 86);
    // Enough in the orb for a spell (o.ready) or a Focus, which always costs 33: its rim glints (css: .is-ready).
    const ready = (o.ready != null ? o.ready : main >= D.SOUL.vesselSize) ? ' is-ready' : '';
    const orb = piece(!!o.orbAttrs, o.orbAttrs || (o.orbTitle ? ` title="${esc(o.orbTitle)}"` : ''), `hud-orb${lo.moving}${ready}`, lo.style,
      `<span class="orb-well"></span><img class="hud-soul" src="${D.art('hud', 'soul-meter')}" alt="">${hudRing}`);
    const vessels = Array.from({ length: o.vessels }, (_, i) => {
      const lv = level(o.soul - main - size * i, soulWas - mainWas - size * i, size, 8.9, 82.2);
      const attrs = o.vesselAttrs ? o.vesselAttrs(i, o.soul - main - size * i >= size) : '';
      return piece(!!attrs, attrs, `hud-vessel${lv.moving}`, lv.style, `<img src="${D.art('hud', 'soul')}" alt="">`);
    }).join('');

    const slot = o.slot || ((g, cls, inner, on, isLb, attrs) => `<span class="${cls}"${attrs || ''}>${inner}</span>`);
    /* With Hiveblood the game draws the masks in its honey hexagon, and Joni's Blessing's in the
       blue (wiki, "Hiveblood"; the sprites Hiveblood_Mask and Hiveblood_Jonis_Blessing_Mask).
       Lifeblood masks from elsewhere (Heart, Core, cocoon) stay as always. Joni's go first
       in the row (o.lbJoni). */
    const img = (lb, i = 0) => (o.hive && !lb ? `<img class="is-hive" src="${D.art('hud', 'hiveblood')}" alt="">`
      : o.hive && lb && i < (o.lbJoni || 0) ? `<img class="is-hive is-joni" src="${D.art('hud', 'hiveblood-joni')}" alt="">`
      : `<img src="${D.art('hud', lb ? 'mask-lb' : 'mask')}" alt="">`);
    // The slot that lights up or goes out relative to the last thing painted.
    const change = (on, was) => (on ? (was ? '' : ' is-mending') : (was ? ' is-empty is-breaking' : ' is-empty'));
    /* Hiveblood: the mask about to come back carries its honey, which rises with the time you've
       gone without damage (wiki, "Hiveblood": "a drop of honey that grows"). With Joni's Blessing it's one of hers. */
    const regenOn = o.regen != null;
    const honey = (joni) => `<img class="hud-honey${joni ? ' is-joni' : ''}" src="${D.art('hud', joni ? 'hiveblood-joni' : 'hiveblood')}" alt="">`;
    const regenStyle = regenOn ? ` style="--regen:${o.regen.toFixed(3)}"` : '';
    let masks = '', g = 0;
    for (let i = 0; i < o.maxMasks; i++) {
      const on = i < o.masks, was = prev ? i < prev.masks : on;
      const regen = !on && !o.joni && regenOn && i === o.masks;
      masks += slot(g++, `hud-mask${change(on, was)}${regen ? ' is-regen' : ''}`, img(false) + (regen ? honey(false) : ''), on, false, regen ? regenStyle : '');
    }
    const joniRegen = `<span class="hud-mask lb is-regen"${regenStyle}>${honey(true)}</span>`;
    const lbSlots = o.lbSlots === undefined ? o.lb : o.lbSlots;
    for (let i = 0; i < lbSlots; i++) {
      if (o.joni && regenOn && i === o.lbJoni) masks += joniRegen;
      const on = i < o.lb, was = prev ? i < prev.lb : on;
      masks += slot(g++, `hud-mask lb${change(on, was)}`, img(true, i), on, true);
    }
    if (o.joni && regenOn && o.lbJoni >= o.lb) masks += joniRegen;
    /* Baldur Shell under the orb, as in the game, with the hits it has left; broken, dimmed. */
    const shell = o.shell != null
      ? `<span class="hud-shell${o.shell ? '' : ' is-broken'}"><img src="${D.art('hud', 'baldur')}" alt=""><b>${o.shell}</b></span>` : '';
    return `<div class="hud">
          ${orb}
          <div class="hud-side">
            ${o.over ? `<img class="hud-over" src="assets/knight/overcharm.png" alt="">` : ''}
            <div class="hud-masks">${masks}</div>
            ${hudTail}
            ${vessels ? `<div class="hud-vessels"${o.vesselsTitle ? ` title="${esc(o.vesselsTitle)}"` : ''}>${vessels}</div>` : ''}
          </div>
          ${shell}
        </div>`;
  }

  /* ── General render ──────────────────────────────────────────────────── */
  /* Focus goes back to the same control after repainting. A charm appears in Equipped and in
     the grid with the same data-act and id (and again at the pantheon's bench): it's looked for
     first in the same place, or when equipping from the grid focus would jump to Equipped. */
  App.refocusing = false;           // focus is restored by the repaint, not moved by the person
  function restoreFocus(desc) {
    if (!desc) return;
    const node = (desc.scoped && document.querySelector(desc.scoped)) || document.querySelector(desc.sel);
    if (!node) return;
    App.refocusing = true;
    node.focus({ preventScroll: true });
    App.refocusing = false;
  }
  function focusDescriptor() {
    const node = document.activeElement;
    if (!node || !node.dataset || !node.dataset.act) return null;
    const parts = [`[data-act="${node.dataset.act}"]`];
    for (const k of ['id', 'key', 'value', 'delta']) if (node.dataset[k] !== undefined) parts.push(`[data-${k}="${node.dataset[k]}"]`);
    const sel = parts.join('');
    const where = ['.rest-charms', '#panel'].find((x) => node.closest(x));
    const box = ['.quick-grid', '.eq-row'].find((x) => node.closest(x));
    return { sel, scoped: where && box ? `${where} ${box} ${sel}` : '' };
  }

  /* One part that throws doesn't take the rest with it. Every screen starts hidden (index.html) and
     only showScreen() shows one: an error halfway left the page with its bar and no screen. It
     happens after a deploy, when the browser mixes a cached script with a new one (GitHub Pages
     caches each file 10 minutes on its own). The error still reaches the console, and the counter. */
  function safely(name, fn) {
    try { fn(); } catch (e) {
      console.error(e);
      track('error', errorProps(name, e));
      mend();
    }
  }
  /* The cure for that mix: a painter that throws has every script and style of the page downloaded
     again past the cache (cache: 'reload' leaves the new ones in it) and the page reloaded, once a
     session (a sessionStorage flag, as js/app-boot.js's), so an error of our own never loops. With no
     storage, or over file://, where nothing is cached that way, it does nothing. If a download fails
     the page stays as it is: the rest of it works, and a reload offline would lose that too.
     (Ported from the Silksong site, which met it on 14-Dec-2026.) */
  const MENDED = 'hollow.mended';
  async function mend() {
    if (!/^https?:$/.test(location.protocol)) return;
    try {
      if (sessionStorage.getItem(MENDED)) return;
      sessionStorage.setItem(MENDED, '1');
    } catch (e) { return; }
    const files = [...document.querySelectorAll('script[src], link[rel="stylesheet"]')].map((n) => n.src || n.href)
      .filter((u) => u.startsWith(location.origin + '/'));
    try {
      await Promise.all(files.map(async (u) => {
        const r = await fetch(u, { cache: 'reload' });
        if (!r.ok) throw new Error(u);
        await r.blob();   // read whole, or it isn't kept
      }));
    } catch (e) { return; }
    location.reload();
  }
  /* What the counter gets of it, enough to find it: the part, the message's first 64 characters
     (all Footworn keeps of a value) and the script and line it was thrown from (past its ?v=). */
  function errorProps(part, e) {
    const at = /([\w.-]+\.js)(?:\?[^:\s)]*)?:(\d+)/.exec(String((e && e.stack) || ''));
    return { part, msg: String((e && e.message) || e).slice(0, 64), at: at ? at[1] + ':' + at[2] : '' };
  }
  function render() {
    const focus = focusDescriptor();
    safely('masthead', renderMasthead);
    safely('about', renderAbout);
    safely('colophon', renderColophon);
    safely('nav', renderNav);              // with your game's Journal button
    safely('banner', renderBanner);
    safely('home', App.renderHome);
    safely('panel', App.renderPanel);
    safely('minihud', renderMiniHud);
    safely('gear', App.renderGear);
    safely('fight', App.renderFight);
    safely('saves', App.renderSaves);
    safely('progress', App.renderProgress);
    if (prefs.view === 'journal') safely('journal', () => { if (App.hjSec.querySelector('.hj-list')) App.paintHunter(); else App.renderHunter(); });
    showScreen();
    safely('ask', renderBarAsk);           // the plaque at the right of the tabs, unless Home's shows
    App.bandCheck();                       // the arena's band measures the stage once it's visible
    App.hjFit();
    // On entering the Journal, the entry you're reading shows in its list (already visible, so it can be measured).
    if (App.hjEnter && prefs.view === 'journal') { App.hjEnter = false; App.hjScroll(true); }
    restoreFocus(focus);
    if (App.detailHover) App.highlightRows(App.detailHover);
    if (App.previewId) App.paintPreview();
    if (App.knight) App.knight.sync();      // the Knight takes his place on what was just painted (js/app-knight.js)
    if (App.sister) App.sister.sync();      // and Hornet on the sister site's link (js/app-sister.js)
  }

  /* ── Switching screens ───────────────────────────────────────────────── */
  function setView(v) {
    const was = prefs.view;
    prefs.view = VIEWS.includes(v) ? v : 'home';
    tabFollowsView();
    savePrefs();
    // The tablet is a view of the Hall, not a preference: whoever comes back, comes back to the statues.
    if (prefs.view !== was) App.hallTablet = false;
    // Nor is the Map's full screen: leaving the Map leaves it (js/app-map.js).
    if (prefs.view !== was && App.pgmFullOff) App.pgmFullOff();
    // Leaving Home spends the ask that came with an import (asking, above).
    if (was === 'home' && prefs.view !== 'home') fresh = false;
    if (prefs.view === 'journal' && was !== 'journal') App.hjEnter = true;
    // Entering combat does what opening it used to: the fight, ready, and with no enemy the
    // Journal open, which is where you start.
    if (inArena(prefs.view) && !inArena(was)) {
      if (!App.fight.started) App.fightReset();
      if (prefs.fightTab === 'combat' && !prefs.foeId) App.openJournal();
    }
  }
  /* Godhome is Combat's section with its tabs 'hall' and 'pantheon', and Combat its tab 'combat':
     the view and the tab go together. Godhome comes back to the tab it was left on; the first time, the Pantheons. */
  function tabFollowsView() {
    if (prefs.view === 'godhome' && prefs.fightTab === 'combat') App.setFightTab(prefs.godTab === 'hall' ? 'hall' : 'pantheon');
    else if (prefs.view === 'fight' && prefs.fightTab !== 'combat') App.setFightTab('combat');
    if (prefs.fightTab !== 'combat') prefs.godTab = prefs.fightTab;
  }
  /* Leaves a history entry and scrolls up to the top of the screen, which sits just below the
     bar. If you arrive from inside another screen (the pantheon notice), focus goes
     to its title: the control that had it is no longer visible. */
  function go(v, focusHead) {
    const changed = v !== prefs.view;
    setView(v);
    navTo(false);
    render();
    if (changed) { track('screen', { view: prefs.view, lang: prefs.lang }); fadeIn(screenOf(prefs.view)); }
    if (changed) {
      const start = el.masthead.offsetTop + el.masthead.offsetHeight;   // where the bar stays stuck
      if (scrollY > start) scrollTo(0, start);
    }
    if (focusHead) {
      const h = screenOf(prefs.view).querySelector('.screen-title');
      if (h) h.focus({ preventScroll: true });
    }
  }
  /* The screen you arrive at fades in, like the game's fades between areas (css: .is-entering). */
  const fadeIn = (node) => { node.classList.remove('is-entering'); void node.offsetWidth; node.classList.add('is-entering'); };
  const screenOf = (v) => (v === 'home' ? el.home : v === 'inventory' ? el.gear : inArena(v) ? el.fight : v === 'journal' ? el.hj
    : v === 'progress' || v === 'map' ? el.pg : v === 'saves' ? el.saves : el.panel);
  // Is the sticky bar covering it? Then you have to scroll up to it.
  const underNav = (node) => node.getBoundingClientRect().top < el.nav.getBoundingClientRect().bottom;

  /* A notice, like the game's on-screen messages: the text between two short rules with their
     diamond, over a soft dark veil, fading in and out (css: .toast), just under the screen bar.
     Every notice on the site goes through here, the Journal's too (with its entry's medallion). The rules carry no text, so
     what's announced and read is the message alone. */
  const TOAST_RULE = '<svg class="toast-rule" width="44" height="10" viewBox="0 0 44 10" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path d="M0 5 H17"/><path d="M27 5 H44"/><path d="M22 1.5 L25.5 5 L22 8.5 L18.5 5 Z"/></svg>';
  let toastTimer = 0, toastGone = 0;
  function toast(msg, art = '') {
    // Visible before writing: a hidden live region isn't announced when it changes.
    clearTimeout(toastTimer); clearTimeout(toastGone);
    el.toast.hidden = false;
    // The figures go outside Cinzel (found before escaping: an escaped apostrophe, &#39;, carries
    // digits of its own); a Journal entry's notice carries its medallion (art).
    const text = String(msg).split(/(\d+(?:[.,]\d+)?)/).map((part, i) => (i % 2 ? `<b class="toast-num">${part}</b>` : esc(part))).join('');
    el.toast.innerHTML = `${TOAST_RULE}${art ? `<img class="toast-art" src="${art}" alt="">` : ''}<span class="toast-t">${text}</span>${TOAST_RULE}`;
    // Just under the bar, where the Journal's notice goes; in the arena, under its band if it's out.
    const band = document.querySelector('.fband-anchor.is-on .fband');
    const edge = Math.max(0, el.nav.getBoundingClientRect().bottom, band ? band.getBoundingClientRect().bottom : 0);
    el.toast.style.top = `calc(${Math.round(edge)}px + var(--sp-3))`;
    el.toast.classList.remove('is-on'); void el.toast.offsetWidth; el.toast.classList.add('is-on');
    // 2.4 s, and a long one (the save's, a pantheon's) a little more: 0.2 s per word past ten.
    const hold = 2400 + Math.max(0, String(msg).split(/\s+/).length - 10) * 200;
    toastTimer = setTimeout(() => {
      el.toast.classList.remove('is-on');
      toastGone = setTimeout(() => { el.toast.hidden = true; }, 400);   // after its fade (--dur-slow)
    }, hold);
  }

  /* ── Actions ─────────────────────────────────────────────────────────── */
  /* What each data-act does. Here, the header's and the link's; each screen's
     script adds its own with Object.assign(actions, …). */
  const actions = {
    langMenu() { headMenu(menuOpen === 'lang' ? '' : 'lang'); },
    lang(node) {
      const next = node.dataset.value;
      headMenu('');
      if (next === prefs.lang) return;
      const page = langPage(next);
      prefs.lang = I.setLang(next);
      prefs.langChosen = true;
      track('lang', { lang: prefs.lang });
      savePrefs();
      if (page) { persist(); location.href = page; return; }
      rebuildNF();
      persist();
      recompute();
      render();
    },
    /* Footworn's `share` says how it was sent (`via`: sheet, copy or the app), once it was: opening
       the list, or closing the phone's sheet, isn't one. */
    share() {
      if (menuOpen === 'share') { headMenu(''); return; }
      if (!shareSheet()) { headMenu('share'); return; }
      headMenu('');
      navigator.share({ title: t('docTitle'), url: shareLink() }).then(() => track('share', { via: 'sheet' }),
        (e) => { if (!e || e.name !== 'AbortError') headMenu('share'); });
    },
    shareCopy(node) {
      const link = shareLink(), app = node && node.dataset.share;
      headMenu('', true);
      // Discord's entry is `via: discord`, tracked by the click handler below; the plain copy is `copy`.
      if (!app) track('share', { via: 'copy' });
      const done = () => toast(t(app === 'discord' ? 'linkCopiedDiscord' : 'linkCopied'));
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, () => prompt(t('copyThis'), link));
      else prompt(t('copyThis'), link);
    },
    // From another screen (the notice), focus goes to the new one's title; from the bar or
    // the site's title, it stays on the link pressed.
    view(node) { go(node.dataset.value, !node.closest('#nav, .masthead')); },
    // Open: to its title, for whoever reads with the keyboard; folded again: the focus stays on the button.
    aboutFold() {
      aboutOpen = !aboutOpen;
      renderAbout();
      const h = aboutOpen && el.about.querySelector('h1');
      if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
    },
  };

  // The Journal isn't a dropdown: it doesn't close on a tap outside, only with its button or Esc.
  // The header's lists are dropdowns: a tap anywhere else closes them (and still does what it was for).
  document.addEventListener('click', (ev) => {
    if (menuOpen && !ev.target.closest(MENUS[menuOpen])) headMenu('');
    const app = ev.target.closest('[data-share]');
    if (app) { track('share', { via: app.dataset.share }); if (!app.dataset.act) headMenu(''); }
    /* The donation link, wherever it is: `at` says which (header, bar: the plaque at the right of the
       tabs, ask: the one under Home's completion, footer, about: the About block's answer), and
       `other` one placed nowhere of those. */
    const kofi = ev.target.closest(`a[href="${KOFI}"]`);
    if (kofi) track('support', { at: kofi.closest('#masthead') ? 'header' : kofi.closest('.nav-ask') ? 'bar'
      : kofi.closest('.hm-ask') ? 'ask' : kofi.closest('#colophon') ? 'footer' : kofi.closest('#about') ? 'about' : 'other' });
    // The repo's links: the header's, and the footer's three (its code, the star and where to report a bug).
    const git = ev.target.closest(`a[href^="${REPO}"]`);
    if (git) track('github', { at: git.closest('#masthead') ? 'header' : !git.closest('#colophon') ? 'other'
      : git.matches('.gh') ? 'footer' : git.href.endsWith('/issues') ? 'issue' : 'star' });
    const node = ev.target.closest('[data-act]');
    if (!node) { heldClick(ev); return; }
    // A link with Ctrl, Shift or the middle button opens wherever the browser asks.
    if (node.tagName === 'A' && (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey || ev.button)) return;
    const act = node.dataset.act;
    if (act === 'row' && ev.target.closest('.chip, a, button')) return;
    // What would change your game's record, while the save is the game's: the notice and nothing else.
    if (EDITS.has(act) && saveLock()) { ev.preventDefault(); toast(saveLock()); return; }
    if (actions[act]) { ev.preventDefault(); actions[act](node); }   // the action already repaints
  });
  /* A locked control (css: .is-held, whose disabled buttons let the pointer through) still answers a
     click with the notice, like the pantheon's grid: the click lands on what's behind it, so the
     control under the pointer is looked for by its box. */
  function heldClick(ev) {
    const held = ev.target.closest && ev.target.closest('.is-held');
    if (!held || !saveLock()) return;
    for (const b of held.querySelectorAll(':disabled')) {
      const r = b.getBoundingClientRect();
      if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) { toast(saveLock()); return; }
    }
  }
  /* Hovering a row peeks it on the page, without moving the rectangle (the cursor);
     leaving the list without tapping any brings back the rectangle's one. Tapping it picks it. The
     same in your game's Journal, where tapping selects it for marking. */
  const inList = (n, sel) => !!(n && n.closest && n.closest(sel));
  document.addEventListener('mouseover', (ev) => {
    const rowEl = ev.target.closest && ev.target.closest('.jr-row, .hj-row');
    if (!rowEl) return;
    if (rowEl.matches('.jr-row')) {
      if (rowEl.dataset.id === (App.jrPeek || App.jrCursor)) return;
      App.jrPeek = rowEl.dataset.id;
      const page = el.fight.querySelector('.journal .jr-page');
      if (page) page.innerHTML = App.jrPage(F.FOE_BY_ID[App.jrPeek]);
    } else if (!App.jrNarrow.matches) {
      if (rowEl.dataset.id === (App.hjPeek || App.hjCursor)) return;
      App.hjPeek = rowEl.dataset.id;
      App.hjShowPage(App.hjPeek);
    }
  });
  document.addEventListener('mouseout', (ev) => {
    if (App.jrPeek && inList(ev.target, '.jr-list') && !inList(ev.relatedTarget, '.jr-list')) { App.jrPeek = null; App.paintPage(); }
    if (App.hjPeek && inList(ev.target, '.hj-list') && !inList(ev.relatedTarget, '.hj-list')) { App.hjPeek = null; App.hjShowPage(App.hjCursor); }
  });
  document.addEventListener('keydown', (ev) => {
    // The header's lists: Esc closes the open one and ↑ ↓ walk it, as a menu.
    if (menuOpen && ev.key === 'Escape') { headMenu('', true); return; }
    if (menuOpen && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp')) {
      const items = [...el.masthead.querySelectorAll('.mh-menu:not([hidden]) :is(a, button)')];
      const at = items.indexOf(document.activeElement), step = ev.key === 'ArrowDown' ? 1 : -1;
      items[(at + step + items.length) % items.length].focus();
      ev.preventDefault();
      return;
    }
    if (ev.key === 'Escape') {
      if (App.pickerOpen && ev.target.closest && ev.target.closest('.journal, .jr-toggle')) {
        // First it clears what's typed; if nothing is typed, it closes.
        const inp = el.fight.querySelector('.jr-search');
        if (App.pickerQuery) { App.pickerQuery = ''; if (inp) inp.value = ''; App.jrKeepCursor(); App.paintJournal(); App.jrScroll(true); }
        else { App.pickerOpen = false; navTo(true); render(); const b = el.fight.querySelector('.jr-toggle'); if (b) b.focus(); }
      }
      // With the tablet open, Esc goes back to the statues from anywhere in the Hall
      // (or with no focus, after tapping a row, which isn't a control).
      else if (App.hallTablet && !el.fight.hidden && el.fight.querySelector('.tablet')
        && (ev.target === document.body || (ev.target.closest && ev.target.closest('.fight-body.hall')))) actions.tabletClose();
      return;
    }
    // In the Hall the arrows move the chosen statue across the grid.
    if (ev.target.matches && ev.target.matches('.ped-btn') && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(ev.key)) {
      ev.preventDefault();
      App.hallMove(ev.key, ev.target);
      return;
    }
    // In the Journal the arrows move the cursor, from the search box or from the list.
    if (App.pickerOpen && ev.target.matches && ev.target.matches('.jr-search, .jr-row')) {
      const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[ev.key]
        || (ev.target.matches('.jr-row') && { Home: 'first', End: 'last' }[ev.key]);
      if (step) { ev.preventDefault(); App.jrMove(step, ev.target); return; }
    }
    // Enter in the search box fights the entry being read (in the list, Enter already
    // presses the row, which is a button).
    if (ev.key === 'Enter' && ev.target.matches('.jr-search')) {
      ev.preventDefault();
      const rowEl = App.jrCursor && el.fight.querySelector('#jr-' + App.jrCursor);
      if (rowEl) actions.foe(rowEl);
      return;
    }
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('.stat[data-act="row"]')) { ev.preventDefault(); actions.row(ev.target); }
  });
  /* Back and Forward. The entries the site leaves (marked with {hk: 1}) only change the
     place (navNow): the build is the current one, and the entry is rewritten with it.
     Otherwise, going back from Your game would return the nail you used to have. An entry from
     before places were kept carries only its screen, in the hash. A link typed or pasted by
     hand does bring its build, its language and its screen (without "view=", Charms). On going
     back, popstate and hashchange fire at once: the second call finds nothing left to do. */
  function onHistory() {
    const h = splitHash(location.hash);
    // A game handed from the computer, opened in this same tab: js/app-handoff.js takes it, and the screen stays.
    if (h.handoff) return;
    if (history.state && history.state.hk) {
      const { viewChanged, changed } = applyNav(history.state.nav || { view: h.view || BARE_VIEW });
      writeUrl(false);
      if (!changed) return;
      render();
      if (viewChanged) fadeIn(screenOf(prefs.view));
      return;
    }
    if (h.lang && h.lang !== prefs.lang) { prefs.lang = I.setLang(h.lang); prefs.langChosen = true; savePrefs(); rebuildNF(); }
    setView(h.view || BARE_VIEW);
    let held = false;
    // Not into a save: it's said if the link's build is another one (a reload carries the save's own).
    if (!C.isEmpty(h.build) && saveLock()) held = !C.equal(withFixed(C.decode(h.build)), App.state);
    else if (!C.isEmpty(h.build)) {
      const next = withFixed(C.decode(h.build));
      if (!C.equal(next, App.state)) { App.state = next; save(KEY.build, C.encode(App.state)); }
    }
    writeUrl(false);
    recompute();
    render();
    if (held) toast(t('saveLockUrl'));
  }
  window.addEventListener('popstate', onHistory);
  window.addEventListener('hashchange', onHistory);
  /* The charms you've found in your real game, marked by hand on Your game. They don't go in
     the build or the URL: the build is what you wear; this, what you have. With nothing
     saved, all of them, which is what the site took for granted before. */
  App.owned = C.OWN_MAX.slice();   // C.ownNormalize tokens: charms, broken ones and the White Fragment
  const isMaxOwned = () => App.owned.length === C.OWN_MAX.length && C.OWN_MAX.every((tk) => App.owned.includes(tk));
  const loadOwned = () => {
    try {
      const list = JSON.parse(load(KEY.owned) || 'null');
      App.owned = Array.isArray(list) ? C.ownNormalize(list) : C.OWN_MAX.slice();  // with nothing, the maximum
    } catch (e) { App.owned = C.OWN_MAX.slice(); }
  };
  const saveOwned = () => save(KEY.owned, isMaxOwned() ? null : JSON.stringify(App.owned));
  /* A fragile charm you have but can't wear: broken (Leg Eater repairs it) or with the Divine
     (it comes back unbreakable). Its state in your game (js/progress.js), or ''. */
  const AWAY = { fheart: ['broken-heart', 'divine-heart'], fgreed: ['broken-greed', 'divine-greed'], fstrength: ['broken-strength', 'divine-strength'] };
  const fragileAway = (id) => (AWAY[id] || []).find((x) => P.has(App.progress, x)) || '';
  const isOwned = (id) => C.ownEquippable(App.owned, id) && !fragileAway(id);
  // A broken one is still yours: the charm screen draws it cracked in its slot (D.ART.charms).
  const isBroken = (id) => fragileAway(id).startsWith('broken');
  const charmArt = (id) => (isBroken(id) ? D.art('charms', id + '-broken') : `assets/charms/${id}.png`);
  /* Void Heart can't be removed (wiki, "Void Heart"): if you have it, it's always equipped. It
     costs 0 notches, and the Pantheons' Charms binding already removes it in the engine. */
  const withFixed = (st) => {
    // Nor is a fragile one worn while it's broken or with the Divine (a link or an older build may carry it).
    const s = st.charms.some((id) => fragileAway(id)) ? C.normalize({ ...st, charms: st.charms.filter((id) => !fragileAway(id)) }) : st;
    return isOwned('voidheart') && !s.charms.includes('voidheart') ? C.normalize({ ...s, charms: [...s.charms, 'voidheart'] }) : s;
  };
  const isFixed = (id) => id === 'voidheart' && isOwned('voidheart');
  /* What your game has beyond the Knight's numbers (js/progress.js): equipment and key items,
     what you carry, the rest of the 112%, your bench and your shade. With nothing saved, none of
     it: unlike the charms, none of it changes a figure. */
  App.progress = P.normalize(null);
  const loadProgress = () => {
    try { App.progress = P.normalize(JSON.parse(load(KEY.progress) || 'null')); } catch (e) { App.progress = P.normalize(null); }
    loadFeats();
  };
  const saveProgress = () => save(KEY.progress, P.isEmpty(App.progress) ? null : JSON.stringify(App.progress));
  /* The achievements marked by hand (js/achievements.js), the ones a save can't tell; and the
     save's meta (the time played, the completion, Steel Soul), which some of them read. Read with
     the rest of the game, so a slot change or a new save brings them too. */
  App.feats = [];
  App.meta = null;
  const loadFeats = () => {
    try { App.feats = A.normalize(JSON.parse(load(KEY.feats) || 'null')); } catch (e) { App.feats = []; }
    try { const m = JSON.parse(load(KEY.meta) || 'null'); App.meta = m && typeof m === 'object' ? m : null; } catch (e) { App.meta = null; }
  };
  /* Your account's achievements (js/achievements.js account()): Steam's, from Steam's own file
     (js/steam.js), or kept by hand. The account's, not a slot's, so hollow.account isn't one of
     the slots' keys (HK.saves.KEYS) and stays through slot changes and imports.
     { source: 'steam' | 'hand', unlocked: { KEY: time }, hand, name, account, stamp, read } or null. */
  App.account = null;
  const loadAccount = () => {
    try { const v = JSON.parse(load(KEY.account) || 'null'); App.account = v && typeof v === 'object' && v.unlocked ? v : null; } catch (e) { App.account = null; }
  };
  function setAccount(next) {
    App.account = next && typeof next === 'object' && next.unlocked ? next : null;
    save(KEY.account, App.account ? JSON.stringify(App.account) : null);
    render();
  }
  // Marked by hand even in a save from the game: it's what the game's file doesn't say.
  function setFeats(next) {
    App.feats = A.normalize(next);
    save(KEY.feats, App.feats.length ? JSON.stringify(App.feats) : null);
    render();
  }
  // A change by hand: kept and repainted, with what changed lighting up (App.was). Not in a save (saveLock).
  function setProgress(next) {
    if (saveLock()) { toast(saveLock()); return; }
    const was = App.progress;
    App.progress = P.normalize(next);
    saveProgress();
    App.was = { state: App.state, owned: App.owned, progress: was };
    // A fragile charm that just broke (or went to the Divine) comes off.
    const worn = App.state.charms.filter((id) => !fragileAway(id));
    if (worn.length !== App.state.charms.length) { commit(C.normalize({ ...App.state, charms: worn })); App.was = null; return; }
    render();
    App.was = null;
  }

  /* Changes the collection. You never wear something you don't have: whatever leaves is removed,
     and Void Heart goes in by itself. */
  function setOwned(list) {
    if (saveLock()) { toast(saveLock()); return; }
    const was = App.owned;
    App.owned = C.ownNormalize(list);
    const next = withFixed(C.normalize({ ...App.state, charms: App.state.charms.filter((id) => isOwned(id)) }));
    App.was = { state: App.state, owned: was };
    if (C.equal(next, App.state)) { saveOwned(); render(); App.was = null; return; }
    if (commit(next)) saveOwned(); else { App.owned = was; App.was = null; render(); }
    App.was = null;
  }

  /* The game's keys changed underneath (js/live.js: the real game saved): every screen reads them
     again, as the boot does (js/app-boot.js), and repaints, without reloading the page. A
     half-done pantheon keeps its charms, as on opening a link. The pinned build and the run are
     the site's own and a real save doesn't touch them (HK.saves.sync). quiet: the same save read
     again by today's code (js/app-saves.js refreshSlots), nothing arrived, so nothing lights up. */
  function reloadGame(quiet = false) {
    App.loadMarks();
    App.loadDoor();
    App.loadJournal();
    const ownedWas = App.owned, progressWas = App.progress;
    loadOwned();
    loadProgress();
    const kept = App.state;
    // The stored build, not the link's: the link still carries the one that was on screen.
    const stored = load(KEY.build);
    let next = withFixed(stored ? C.decode(stored) : C.normalize(C.PRESETS.max));
    App.state = next;
    persist();
    recompute();
    // What arrived lights up, as after any change (App.was): a charm found, one now worn.
    App.was = quiet ? null : { state: kept, owned: ownedWas, progress: progressWas };
    if (App.knight) App.knight.onSave(quiet ? null : progressWas.bench);   // his pin walks the map to the new bench (js/app-knight.js)
    render();
    App.was = null;
  }

  Object.assign(App, { t, pick, KEY, PAGE_LANG, PAGE_VIEW, PAGE_TAB, $, el, hoverable, VIEWS, TOOLS, SPELL_KEYS, ART_KEYS, ART_STAT, POSITIONAL,
    NEED_KEY, NT, namedSrc, esc, load, save, rebuildNF, pctSpace, fmtValue, fmtStat, fmtStatRich, sign,
    masksText, notchText, spellArt, shortOf, badgeText, goodClass, deltaChip, changeChip, prefs, loadPrefs,
    savePrefs, justWorn, justFound, splitHash, here, hashFor, loadState, persist, compareLabel, compute, impact, recompute, commit, bindAllFx,
    brackets, corners, cardFrame, PLAQUE, switchHtml, chevron, cross, lens, tick, FLEURS, rule, emptyHtml, screenHead, hudHtml, restoreFocus, focusDescriptor, safely, render, go, navTo, screenOf,
    darkCls, underNav, toast, track, actions, isMaxOwned, loadOwned, saveOwned, isOwned, fragileAway, isBroken, charmArt, withFixed, isFixed, setOwned, loadProgress, saveProgress, setProgress, setFeats, loadAccount, setAccount, reloadGame,
    saveLock, edits });
})();
