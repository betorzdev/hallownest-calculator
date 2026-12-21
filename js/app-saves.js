/* js/app-saves.js — the Saves screen: free mode, and the four slots like the game's profile
   screen, with what each game carries and the game's own buttons: Import from the game on an
   empty one (a save only comes from the game's file: there's no New Game, since a save isn't
   changed here, App.saveLock), Clear Save with its confirmation on a full one. Any slot can
   take a game imported from the real one: its Import button opens the import view in place of the list, which explains how to
   find the game's file (by system, with the folder to copy), takes it by drag and drop or with the
   picker, and shows what it read before anything is written (js/savefile.js reads it). The rules
   (what goes in a slot, switching, clearing) are in js/saves.js. Where the browser can (js/live.js),
   the picker keeps a handle to the file and the slot can stay linked to it: it catches up each time
   the game saves. Shares HK.app with js/app.js (see there). */
(() => {
  'use strict';
  const HK = globalThis.HK;
  const D = HK.data, C = HK.codec, S = HK.saves, HJ = HK.hunter, HG = HK.hall, F = HK.savefile, PN = HK.pantheons, L = HK.live;
  const P = HK.progress, R = HK.rooms, BE = HK.benches;
  const App = HK.app;
  const { t, pick, el, NT, esc, FLEURS, prefs, savePrefs, brackets, screenHead, render, actions, here, PAGE_LANG, toast, track, pctSpace } = App;

  let store = null;
  try { store = localStorage; } catch (e) { store = null; }
  // The slot whose Clear Save is asking for confirmation, or 0.
  let clearing = 0;
  /* The slot just cleared, whose Import comes in fading, or 0. After clearing the game you
     were in the page reloads, so it's handed over in sessionStorage (the preferences aren't the
     place: it's a one-off), with the row's height and where it was on the screen: the new page
     puts it back in the same place and lets it shrink as it does without a reload (landing). */
  const CLEARED_KEY = 'hollow.cleared';
  let justCleared = 0, landing = null;
  try {
    const h = JSON.parse(sessionStorage.getItem(CLEARED_KEY) || 'null');
    sessionStorage.removeItem(CLEARED_KEY);
    if (h && typeof h === 'object' && Number(h.n)) { justCleared = Number(h.n); landing = h; }
  } catch (e) { justCleared = 0; landing = null; }
  // The browser's own scroll restoration was switched off for the reload: it's back for what follows.
  if (landing) { try { history.scrollRestoration = 'auto'; } catch (e) { /* nothing to put back */ } }
  /* The page came in veiled (index.html). If it doesn't land on the row (another screen, no row),
     the veil goes all the same. */
  const unveil = () => document.documentElement.classList.remove('is-landing');
  if (document.documentElement.classList.contains('is-landing')) setTimeout(unveil, 2000);
  /* Entering a game (leave) veils the page too: the new one comes in with a fade once the boot's
     first render is painted, like the game's loading screen lifting. */
  const ENTERED_KEY = 'hollow.entered';
  try {
    if (sessionStorage.getItem(ENTERED_KEY)) {
      sessionStorage.removeItem(ENTERED_KEY);
      requestAnimationFrame(() => requestAnimationFrame(unveil));
    }
  } catch (e) { /* it came in unveiled */ }
  if (justCleared) setTimeout(() => { justCleared = 0; }, 1000);
  /* The import view: the slot it's for (0: the list shows), the system whose steps it shows,
     and the file: 'idle' (none yet), 'reading', 'ready' (read: { name, snap, meta }) or 'error'.
     fresh: the view has just opened, and its steps come in one after another. */
  const imp = { n: 0, os: 'win', state: 'idle', file: null, fresh: false, copied: 0, copiedAt: 0, sync: true, follow: false };
  /* The link with the game (js/live.js): the linked slots ({ n: file name }, read once at boot),
     and the active slot's watcher and what it says: '' (not linked), 'live', 'paused', 'blocked' or 'lost'. */
  const live = { links: {}, ready: false, n: 0, name: '', state: '', watcher: null };
  // The picker for the game's save: it remembers the folder (id) from one pick to the next.
  /* Game Pass keeps a save as a file with a long name and no extension (see SYSTEMS below), which a
     .dat/.json filter hides, so on that tab the picker takes any file. */
  const pickSave = (any = false) => any ? showOpenFilePicker({ id: 'hk-gamepass', multiple: false })
    : showOpenFilePicker({ id: 'hk-save', multiple: false,
      types: [{ description: 'Hollow Knight', accept: { 'application/octet-stream': ['.dat'], 'application/json': ['.json'] } }] });

  const parse = (s, def) => { try { const v = JSON.parse(s); return v == null ? def : v; } catch (e) { return def; } };
  /* What a slot's card shows, read from its copy with the same defaults as the loaders: with no
     build, everything maxed (App.loadState); with no charms saved, all of them (App.loadOwned). */
  function summary(snap) {
    const st = snap['hollow.build'] ? C.decode(snap['hollow.build']) : C.normalize(C.PRESETS.max);
    const owned = snap['hollow.owned'] != null ? C.ownNormalize(parse(snap['hollow.owned'], [])) : C.OWN_MAX;
    const book = HJ.normalize(parse(snap['hollow.journal'], {}));
    const marks = HG.normalizeMarks(parse(snap['hollow.hall'], {}));
    const prog = P.normalize(parse(snap['hollow.progress'], {}));
    return {
      st, charms: owned.length,
      journal: HJ.counts(book),
      hall: HG.STATUES.filter((s) => (marks[s.id] || []).length).length,
      where: R.areaOf(prog.bench), shade: prog.shade,
    };
  }
  // An area's name and the light it takes (js/rooms.js), for a card or a notice.
  const areaName = (id) => (R.AREAS[id] ? pick(R.AREAS[id]) : '');
  const areaLight = (id) => (R.AREAS[id] && R.AREAS[id].light ? ` style="--where: var(--area-${R.AREAS[id].light}-deep)"` : '');

  const num = (n) => App.NF[0].format(n);
  function card(slot) {
    const n = slot.n, free = n === S.FREE;
    const label = free ? t('freeMode') : t('saveSlot', { n });
    // An empty slot's one way in is the game's file: importing is its whole row, in the words' place.
    if (!slot.snap) {
      return `<li class="save is-empty${justCleared === n ? ' is-cleared' : ''}" data-slot="${n}">
        <button type="button" class="save-main" data-act="saveImport" data-value="${n}" aria-label="${esc(label + ': ' + t('saveImport'))}">
          <span class="save-n">${n}</span>
          <span class="save-new">${FLEURS}${ICON_IMPORT}<span class="save-act-long">${esc(t('saveImport'))}</span><span class="save-act-short">${esc(t('saveImportShort'))}</span></span>
        </button>
      </li>`;
    }
    const s = summary(slot.snap);
    // --r: its place counting from the right, so that on clearing they break as health is lost.
    const masks = Array.from({ length: s.st.masks }, (_, i) => `<img src="${D.art('hud', 'mask')}" alt="" style="--r:${s.st.masks - 1 - i}">`).join('');
    const vessels = Array.from({ length: s.st.vessels }, (_, i) => `<img src="${D.art('hud', 'soul')}" alt="" style="--r:${s.st.vessels - 1 - i}">`).join('');
    // The charms and the Journal: the Hall of Gods is secondary, and it's in the import's preview.
    const facts = [
      [t('navCharms'), s.charms, C.OWN_MAX.length],
      [t('navJournal'), s.journal.completed, s.journal.total],
    ].map(([k, v, max]) => `<span class="save-fact"><span class="save-k">${esc(k)}</span><b>${num(v)}</b><i class="u">/${num(max)}</i></span>`).join('');
    // Linked to the game's file: which one and, on the one you're in, how the link is.
    const linked = !free && live.links[n] != null ? `<span class="save-link${slot.active && live.state ? ' is-' + live.state : ''}">
        <span class="save-link-t">${esc(t('liveFollows', { file: live.links[n] }))}${slot.active && live.state ? ` · <b>${esc(t('liveState_' + live.state))}</b>` : ''}</span>
        <button type="button" class="text-btn" data-act="liveUnlink" data-value="${n}">${esc(t('liveUnlink'))}</button>
      </span>` : '';
    const confirm = clearing === n ? ask('saveClearAsk', 'saveClear', n, 'saveClearNote')
      : `${App.handoffAct ? App.handoffAct(n, slot.snap) : ''}${linked ? '' : followBtn(n)}${importBtn(n)}<button type="button" class="save-act is-clear" data-act="saveClear" data-value="${n}">
          ${FLEURS}${ICON_CLEAR}
          <span class="save-act-t">${esc(t('saveClear'))}</span></button>`;
    // You're here: at the head of the card, over the masks (beside the name, in free mode).
    const here = slot.active ? `<span class="save-tag">${esc(t('saveCurrent'))}</span>` : '';
    /* Where you'd wake up, as the game's profile screen says it: the area of your last bench,
       whose light tints the card. And where your shade waits, if it does. */
    const where = s.where ? `<span class="save-where"${NT}>${esc(areaName(s.where))}</span>` : '';
    const shade = s.shade ? `<span class="save-shade">${esc(t('shadeCard', { area: areaName(R.areaOf(s.shade.scene)) || '?', geo: num(s.shade.geo) }))}</span>` : '';
    return `<li class="save${slot.active ? ' is-active' : ''}${free ? ' is-free' : ''}${s.where ? ' is-where' : ''}" data-slot="${n}"${areaLight(s.where)}>
      <button type="button" class="save-main" data-act="savePick" data-value="${n}"${slot.active ? ' aria-current="true"' : ''}
        aria-label="${esc(label + (slot.active ? ', ' + t('saveCurrent') : ''))}" title="${esc(slot.active ? t('saveContinue') : t('saveLoad'))}">
        <span class="save-n">${free ? `<img src="${D.art('hud', 'knight')}" alt="">` : n}</span>
        ${free ? `<span class="save-name"><b>${esc(label)}</b>${here}</span>` : here}
        <span class="save-hud">
          <span class="save-masks">${masks}</span>
          ${vessels ? `<span class="save-vessels">${vessels}</span>` : ''}
        </span>
        <span class="save-nail"><img src="${D.art('nails', s.st.nail)}" alt="" width="80" height="360"><span${NT}>${esc(pick(D.NAILS[s.st.nail]))}</span></span>
        <span class="save-facts">${where}${facts}${shade}</span>
      </button>
      ${free ? `<span class="save-foot save-note">${esc(t('freeModeNote'))}</span>` : `<span class="save-foot">${App.handoffFrom ? App.handoffFrom(slot.snap) : ''}${linked}${confirm}</span>`}
    </li>`;
  }

  /* A slot's buttons are the game's menu items (and so is an empty one's Import): its capitals, and on hover or focus the menu's
     pointers on either side of the one you're on (drawn: the wiki doesn't have the sprite; the
     game's interface arrows are abstracted stone pinnacles, design/02 §5). Their icons are the
     usual ones, drawn with the site's line: a tray with an arrow coming in (which dips when
     you're on it) and a bin (whose lid lifts). */
  const ICON_IMPORT = '<svg class="save-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12.5 V16.5 H17 V12.5"/><g class="save-ico-arrow"><path d="M10 2.5 V11.5"/><path d="M6.2 8 L10 11.8 L13.8 8"/></g></svg>';
  const ICON_CLEAR = '<svg class="save-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="save-ico-lid"><path d="M3 5.5 H17"/><path d="M7.8 5.5 V3.5 H12.2 V5.5"/></g><path d="M4.8 5.5 L5.8 17.5 H14.2 L15.2 5.5"/><path d="M8.3 8.8 V14.2"/><path d="M11.7 8.8 V14.2"/></svg>';
  /* A full slot that follows no file can start following one (where the browser can): the same
     menu item, with two arrows chasing each other round, which turn on hover. Hidden until the
     links are read, so that a linked slot doesn't flash it. */
  const ICON_FOLLOW = '<svg class="save-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="save-ico-turn"><path d="M16 8.5 A6.2 6.2 0 0 0 4.6 6.4"/><path d="M4.2 3.2 V6.8 H7.8"/><path d="M4 11.5 A6.2 6.2 0 0 0 15.4 13.6"/><path d="M15.8 16.8 V13.2 H12.2"/></g></svg>';
  const followBtn = (n) => (live.ready && L.canLive() && !(App.handoffIs && App.handoffIs(n)) ? `<button type="button" class="save-act is-follow" data-act="liveFollow" data-value="${n}"
    aria-label="${esc(t('saveSlot', { n }) + ': ' + t('liveFollow'))}" title="${esc(t('liveFollowHint'))}">${FLEURS}${ICON_FOLLOW}<span class="save-act-t"><span class="save-act-long">${esc(t('liveFollow'))}</span><span class="save-act-short">${esc(t('liveFollowShort'))}</span></span></button>` : '');
  const importBtn = (n) => `<button type="button" class="save-act is-import" data-act="saveImport" data-value="${n}"
    aria-label="${esc(t('saveSlot', { n }) + ': ' + t('saveImport'))}">${FLEURS}${ICON_IMPORT}<span class="save-act-t"><span class="save-act-long">${esc(t('saveImport'))}</span><span class="save-act-short">${esc(t('saveImportShort'))}</span></span></button>`;
  // The question a slot's foot asks before clearing it, with a note under it (that the game's file isn't touched): yes, no.
  const ask = (q, act, n, note) => `<span class="save-ask" role="group" aria-label="${esc(t(q) + (note ? ' ' + t(note) : ''))}">
      <span class="save-ask-q">${esc(t(q))}</span>
      ${note ? `<span class="save-ask-note">${esc(t(note))}</span>` : ''}
      <span class="save-ask-yn"><button type="button" class="save-act" data-act="${act}Yes" data-value="${n}">${FLEURS}<span class="save-act-t">${esc(t('yes'))}</span></button>
      <button type="button" class="save-act" data-act="${act}No" data-value="${n}">${FLEURS}<span class="save-act-t">${esc(t('no'))}</span></button></span>
    </span>`;

  /* ── The import view ──────────────────────────────────────────────────
     Where each system keeps the game's saves, and how its file picker takes a pasted folder:
     Windows expands %USERPROFILE% in the name box, macOS opens "Go to folder" with ⇧⌘G and
     GTK/KDE the location bar with Ctrl+L. keys: what to press after «Choose file», the paste among
     them, shown in a row (design/44: the steps say it with keys, not sentences). Folders and keys
     aren't translated: they're what's on the disk and on the keyboard (Enter is, in Spanish: «Intro»).
     Linux has two: Steam runs the game through Proton more often than not (367520 is its Steam id),
     and then the saves live in the Windows folder inside Proton's prefix; the native build's folder
     goes second. Each has its own «Choose file» (pick): Chrome's picker refuses ~/.config ("it
     contains system files"), so the native one opens the plain file input, read once and not
     followed ('once'), while Proton's opens the picker, which can follow it ('live'). */
  const SYSTEMS = {
    win:   { name: 'Windows', dirs: [{ path: '%USERPROFILE%\\AppData\\LocalLow\\Team Cherry\\Hollow Knight' }], keys: ['Ctrl+V'] },
    mac:   { name: 'macOS', dirs: [{ path: '~/Library/Application Support/unity.Team Cherry.Hollow Knight' }], keys: ['⇧⌘G', '⌘V'] },
    linux: { name: 'Linux', dirs: [
      { label: 'impProton', path: '~/.local/share/Steam/steamapps/compatdata/367520/pfx/drive_c/users/steamuser/AppData/LocalLow/Team Cherry/Hollow Knight', pick: 'live' },
      { label: 'impNative', path: '~/.config/unity3d/Team Cherry/Hollow Knight', pick: 'once' },
    ], keys: ['Ctrl+L', 'Ctrl+V'] },
    /* Game Pass for PC (Microsoft Store build). From community reports, NOT checked here (no Game Pass
       save to hand): the package TeamCherry.15373CD61C66B_y4jvztpgccj42 (r/HollowKnight, 2022; the
       serial may differ) and, under wgs\<id>, container.index and one folder per save holding
       container.1 plus a file with a long hex name and no extension (Steam thread 367520, Dec 2024);
       copying that file renamed to user<n>.dat is said to work, so it is read as it is, with no change
       to js/savefile.js. The Xbox GDK likely writes a new GUID-named file on each save, so it is
       imported once and never followed (readFile). Chosen by hand: detectOs never returns it. */
    gp:    { name: 'Game Pass', dirs: [{ path: '%LOCALAPPDATA%\\Packages\\TeamCherry.15373CD61C66B_y4jvztpgccj42\\SystemAppData\\wgs' }], keys: ['Ctrl+V'], files: 'gp' },
  };
  // The system this browser runs on, for the first tab; a phone gets Windows and a note.
  const ua = () => { try { return ((navigator.userAgentData && navigator.userAgentData.platform) || '') + ' ' + navigator.userAgent; } catch (e) { return ''; } };
  const isMobile = () => /Android|iPhone|iPad|iPod|Mobile/i.test(ua());
  const detectOs = () => { const u = ua(); return /Mac/i.test(u) && !isMobile() ? 'mac' : /Linux|X11|CrOS/i.test(u) && !isMobile() ? 'linux' : 'win'; };
  // A computer: not a phone, nor an iPad asking for the desktop site (it says Mac, but it's touch).
  const isDesktop = () => { try { return !isMobile() && !(/Mac/i.test(ua()) && navigator.maxTouchPoints > 1); } catch (e) { return false; } };


  const kbd = (k) => `<kbd translate="no">${esc(k)}</kbd>`;
  const NEXT = '<svg class="imp-next" width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 1.5 L6.5 5 L3 8.5"/></svg>';
  const FILE_ICON = '<svg class="imp-ficon" width="14" height="18" viewBox="0 0 14 18" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true"><path d="M1 1 H9 L13 5 V17 H1 Z"/><path d="M9 1 V5 H13"/></svg>';
  const DIR_ICON = '<svg class="imp-ficon" width="16" height="14" viewBox="0 0 16 14" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true"><path d="M1 2 H6 L7.5 3.5 H15 V13 H1 Z"/></svg>';
  const BACK = '<svg class="ic" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.5 L3.5 6 L8 10.5"/></svg>';

  /* The three steps of getting a file of the game's in: its folder on each system (with Copy),
     how to paste it in the picker, and which file. Shared with the achievements' Steam file
     (js/app-progress.js): cfg = { systems, os, files (the chips' html), step1 and step3 (the
     titles' keys), note (the text's key), actOs, actCopy, copied (the index copied just now, or -1),
     pick (the choose button's key, for step 2's plate), actPick (a folder's own «Choose file», where
     its dir says pick and this browser can follow: otherwise both would open the same input) }. */
  function importSteps(cfg) {
    const sys = cfg.systems[cfg.os];
    // «Choose file» as a small plate of the button, then the keys and Enter.
    const how = [`<span class="imp-plate">${esc(t(cfg.pick || 'impChoose'))}</span>`, ...sys.keys.map(kbd), kbd(t('impEnter'))].join(NEXT);
    const tabs = Object.entries(cfg.systems).map(([id, x]) =>
      `<button type="button"${NT} data-act="${cfg.actOs}" data-value="${id}" aria-pressed="${id === cfg.os}">${x.name}</button>`).join('');
    const paths = sys.dirs.map((d, i) => {
      const done = cfg.copied === i;
      const own = d.pick && cfg.actPick && L.canLive()
        ? `<button type="button" class="text-btn imp-pick" data-act="${cfg.actPick}" data-value="${d.pick}">${esc(t(cfg.pick || 'impChoose'))}</button>` : '';
      const head = d.label || own ? `<span class="imp-path-k">${d.label ? `<span>${esc(t(d.label))}</span>` : ''}${own}</span>` : '';
      return `<div class="imp-path-w">${head}<div class="imp-path">
            <code translate="no">${esc(d.path)}</code>
            <button type="button" class="text-btn imp-copy${done ? ' is-done' : ''}" data-act="${cfg.actCopy}" data-value="${i}">${esc(t(done ? 'impCopied' : 'impCopy'))}</button>
          </div></div>`;
    }).join('');
    return `<ol class="imp-steps">
      <li class="imp-step" style="--i:0">
        <span class="imp-num" aria-hidden="true">1</span>
        <div class="imp-step-body">
          <h3 class="imp-step-title">${esc(t(cfg.step1 || 'impStep1'))}</h3>
          <div class="seg sm imp-os" role="group" aria-label="${esc(t('impOs'))}">${tabs}</div>
          ${paths}
        </div>
      </li>
      <li class="imp-step" style="--i:1">
        <span class="imp-num" aria-hidden="true">2</span>
        <div class="imp-step-body">
          <h3 class="imp-step-title">${esc(t('impStep2'))}</h3>
          <p class="imp-keys">${how}</p>
        </div>
      </li>
      <li class="imp-step" style="--i:2">
        <span class="imp-num" aria-hidden="true">3</span>
        <div class="imp-step-body">
          <h3 class="imp-step-title">${esc(t(cfg.step3))}</h3>
          <ul class="imp-files" aria-hidden="true">${cfg.files}</ul>
          <p class="imp-text">${esc(t(cfg.note))}</p>
        </div>
      </li>
    </ol>`;
  }
  function steps() {
    // On Game Pass: the long-numbered folders, the save (a long name, no extension) and container.1, which isn't one.
    const gp = SYSTEMS[imp.os].files === 'gp';
    const files = gp
      ? `<li translate="no">${DIR_ICON}000900000000…</li><li translate="no">${DIR_ICON}3E7A91C0D4B2…</li>`
        + `<li translate="no" class="is-pick">${FILE_ICON}7F1C02A9E8D35B64…</li><li translate="no" class="is-bak">${FILE_ICON}container.1</li>`
      : [1, 2, 3, 4].map((k) => `<li translate="no">${FILE_ICON}user${k}.dat</li>`).join('')
        + `<li class="is-bak" translate="no">${FILE_ICON}user1.dat.bak1</li>`;
    return importSteps({ systems: SYSTEMS, os: imp.os, files, step3: 'impStep3', note: gp ? 'impFilesGp' : 'impFiles', actOs: 'importOs', actCopy: 'importCopy', actPick: 'importPick',
      copied: imp.copied ? imp.copiedAt : -1 });
  }

  /* What the drop zone holds in each state. The file's contents go in the preview, as a slot card
     would show them, under a line that says it isn't imported yet; the import comes right after
     them, before the sync option: read as a finished result, the preview was where 2 of 3 stopped. */
  function dropInner() {
    const choose = (key, primary) => `<button type="button" class="btn${primary ? ' btn-primary' : ''}" data-act="importPick">${esc(t(key))}</button>`;
    if (imp.state === 'ready') {
      const f = imp.file, s = summary(f.snap), m = f.meta;
      const img = (src, i) => `<img src="${src}" alt="" style="--i:${i}">`;
      const masks = Array.from({ length: s.st.masks }, (_, i) => img(D.art('hud', 'mask'), i)).join('');
      const vessels = Array.from({ length: s.st.vessels }, (_, i) => img(D.art('hud', 'soul'), s.st.masks + i)).join('');
      const h = Math.floor(m.time / 3600), min = Math.floor((m.time % 3600) / 60);
      const metaBits = [
        `<span>${esc(t('impTime', { h: num(h), m: num(min) }))}</span>`,
        `<span><span class="save-k">${esc(t('impCompletion'))}</span> <b>${num(Math.floor(m.completion))}${pctSpace()}</b></span>`,
        `<span><span class="save-k">${esc(t('impGeo'))}</span> <b>${num(m.geo)}</b></span>`,
      ].join('');
      // The game's version and the mods it had, quiet at the end of the line: they explain a figure
      // that counts differently (a save from before 1.5).
      const verText = [m.version ? t('impVersion', { v: m.version }) : '', m.mods.length ? t('impMods', { mods: m.mods.join(', ') }) : ''].filter(Boolean).join(' · ');
      const ver = verText ? `<span class="imp-ver" translate="no">${esc(verText)}</span>` : '';
      const facts = [
        [t('navCharms'), s.charms, C.OWN_MAX.length],
        [t('navJournal'), s.journal.completed, s.journal.total],
        [t('fightTabHall'), s.hall, HG.STATUES.length],
      ].map(([k, v, max]) => `<span class="save-fact"><span class="save-k">${esc(k)}</span><b>${num(v)}</b><i class="u">/${num(max)}</i></span>`).join('');
      // The five pantheons in order, each a diamond lit if it's been completed (the rule's diamond).
      // A screen reader hears the names of the ones completed; the empty diamonds are only drawing.
      const pans = PN.PANTHEONS.map((p, i) => {
        const done = m.pantheons.includes(p.id);
        return `<li class="imp-pan${done ? ' is-done' : ''}" style="--p:${i}" title="${esc(pick(p.name))}"${done ? '' : ' aria-hidden="true"'}>${done ? `<span class="sr-only">${esc(pick(p.name))}</span>` : ''}</li>`;
      }).join('');
      const pantheons = `<div class="imp-pans"><span class="save-k">${esc(t('fightTabPantheon'))}</span>
          <ol class="imp-pan-row" aria-label="${esc(t('fightTabPantheon'))}">${pans}</ol>
          <b>${num(m.pantheons.length)}</b><i class="u">/${num(PN.PANTHEONS.length)}</i></div>`;
      const full = store && S.list(store)[imp.n].snap;
      return `<div class="imp-found" role="status">
          <p class="imp-found-lead">${esc(t('impFound'))}</p>
          <p class="imp-fname" translate="no">${FILE_ICON}${esc(f.name)}${m.steel ? `<span class="tag imp-steel"${NT}>${esc(t('impSteel'))}</span>` : ''}</p>
          <div class="imp-hud"><span class="save-masks">${masks}</span>${vessels ? `<span class="save-vessels">${vessels}</span>` : ''}</div>
          <div class="imp-nail"><img src="${D.art('nails', s.st.nail)}" alt="" width="80" height="360"><span${NT}>${esc(pick(D.NAILS[s.st.nail]))}</span></div>
          <p class="imp-meta">${metaBits}${ver}</p>
          <p class="save-facts imp-facts">${facts}</p>
          ${pantheons}
          ${full ? `<p class="imp-warn">${esc(t('impReplace', { n: imp.n }))}</p>` : ''}
          <div class="imp-actions">
            <button type="button" class="btn btn-primary btn-lg" data-act="importDo">${esc(t('impTitle', { n: imp.n }))}</button>
          </div>
          ${f.handle ? syncOpt() : ''}
          <button type="button" class="text-btn imp-other" data-act="importPick">${esc(t('impOther'))}</button>
        </div>`;
    }
    if (imp.state === 'error') {
      return `<div class="imp-still">
          <img class="imp-figure is-shade" src="${D.art('knight', 'shade')}" alt="" width="145" height="174">
          <p class="imp-err" role="alert">${esc(t('saveImportBad'))}</p>
          <p class="imp-hint">${esc(t(SYSTEMS[imp.os].files === 'gp' ? 'saveImportHintGp' : 'saveImportHint'))}</p>
          ${choose('impOther', true)}
        </div>`;
    }
    return `<div class="imp-still">
        <img class="imp-figure" src="${D.art('knight', 'knight')}" alt="" width="240" height="328">
        <p class="imp-drop-title">${esc(t(imp.state === 'reading' ? 'impReading' : 'impDrop'))}</p>
        <p class="imp-drop-drag" aria-hidden="true">${esc(t('impDropping'))}</p>
        ${imp.state === 'reading' ? '' : `<p class="imp-or">${esc(t('impOr'))}</p>${choose('impChoose', true)}${bench()}`}
      </div>`;
  }
  /* Following the game: what it is, and its value (Activado / Desactivado) on the site's on/off
     box (.check), which reads as something to press. A press switches it. */
  /* Following the game, shown before a file (design/44, from the sister's design/121): the Knight
     resting at Dirtmouth's bench, the turning arrows, the save, and one line. Where this browser
     can't follow the file (js/live.js canLive(): Firefox, Safari), the picture greyed and where it
     can, as tags. Not on a phone, nor on the Game Pass tab (its file is never followed). */
  function bench() {
    if (!isDesktop() || SYSTEMS[imp.os].files === 'gp') return '';
    const off = !L.canLive();
    const [key, y] = BE.SCENES.Town;
    const [w, h, x] = BE.ART[key];
    const tag = (s) => `<span class="tag" translate="no">${s}</span>`;
    const prof = esc(t('saveSlot', { n: '\u0001' })).replace('\u0001', `<b>${imp.n}</b>`);
    const where = off ? `<div class="imp-where"><span class="imp-where-row"><span class="save-k">${esc(t('impOnlyIn'))}</span>${tag('Chrome')}${tag('Edge')}${tag('Opera')}</span></div>` : '';
    return `<div class="imp-bench${off ? ' is-off' : ''}">
        <div class="imp-bench-pic"><span class="imp-rest" aria-hidden="true" style="--bw: ${w}; --bh: ${h}; --bx: ${x}; --by: ${y};"><img class="imp-rest-seat" src="assets/benches/${key}.png" alt="" width="${w}" height="${h}"><span class="imp-rest-kn"></span></span><span class="imp-bench-flow" aria-hidden="true">${ICON_FOLLOW}</span><span class="imp-bench-prof" aria-hidden="true">${prof}</span></div>
        <p class="imp-bench-t">${esc(t('impBench', { n: imp.n }))}</p>
        ${where}
      </div>`;
  }
  // Following the game: one line on the site's on/off box (what it gives is drawn before the file, bench()). A press switches it.
  const syncOpt = () => `<div class="imp-sync">
      <button type="button" class="check imp-sync-v" role="switch" aria-checked="${imp.sync}"
        data-act="importSync"><span class="check-box" aria-hidden="true">${App.tick}</span><span class="imp-sync-t">${esc(t('impSync'))}</span></button>
    </div>`;
  const drop = () => `<div class="imp-drop" data-state="${imp.state}">
      <div class="imp-light" aria-hidden="true"></div>
      <div class="imp-drop-in">${dropInner()}</div>
      <p class="imp-private">${esc(t('impPrivate'))}</p>
    </div>`;
  // Only the drop zone changes with the file: the steps (and where you were in them) stay put.
  function paintDrop() {
    const z = el.saves.querySelector('.imp-drop');
    if (!z) { render(); return; }
    z.dataset.state = imp.state;
    z.querySelector('.imp-drop-in').innerHTML = dropInner();
  }

  function importView() {
    const fresh = imp.fresh;
    imp.fresh = false;
    return `<div class="saves-body imp${fresh ? ' is-fresh' : ''}">${brackets}
      <div class="imp-bar"><button type="button" class="text-btn imp-back" data-act="importClose">${BACK}${esc(t('savesTitle'))}</button></div>
      ${screenHead(esc(t('impTitle', { n: imp.n })))}
      ${isMobile() ? `<p class="imp-mobile">${esc(t('impMobile'))}</p>` : ''}
      <p class="imp-console">${esc(t('impConsole')).replace('{pg}', `<a class="text-btn" href="#view=progress" data-act="view" data-value="progress">${esc(t('navProgress'))}</a>`)}</p>
      <div class="imp-grid">${steps()}${drop()}</div>
    </div>`;
  }

  function renderSaves() {
    if (prefs.view !== 'saves') { imp.n = 0; return; }
    if (imp.n) { el.saves.innerHTML = importView(); return; }
    const [free, ...slots] = store ? S.list(store) : [{ n: S.FREE, active: true, snap: {} }];
    el.saves.innerHTML = `<div class="saves-body">${brackets}
      ${screenHead(esc(t('savesTitle')))}
      <div class="saves-lists">
        <ul class="saves-list is-free">${card(free)}</ul>
        ${slots.length ? `<ol class="saves-list">${slots.map(card).join('')}</ol>` : ''}
      </div>
    </div>`;
    // After the render that's under way (the screen is still hidden until it ends), before anything is painted.
    if (landing) { const h = landing; landing = null; queueMicrotask(() => land(h)); }
  }

  /* Back from the reload after clearing the game you were in. The page is still veiled: the row
     keeps the height it had and the page is scrolled so that it's where it was when you cleared
     it (whatever changed above it: free mode now says you're in it). Once the fonts are in (they
     move things) it's put back once more and the veil lifts; then the row shrinks to the empty row's. */
  function land(h) {
    const li = el.saves.querySelector(`.save[data-slot="${h.n}"]`);
    if (!li) { unveil(); return; }
    const from = Number(h.from) || 0, to = li.offsetHeight, shrinks = from > 0 && from !== to;
    if (shrinks) { li.style.height = from + 'px'; li.style.overflow = 'hidden'; }
    const at = () => { if (Number.isFinite(h.top)) window.scrollBy({ top: li.getBoundingClientRect().top - h.top, behavior: 'instant' }); };
    at();
    let fonts = Promise.resolve();
    try { if (document.fonts) fonts = document.fonts.ready; } catch (e) { /* no wait */ }
    Promise.race([fonts, new Promise((ok) => setTimeout(ok, 800))]).then(() => {
      at();
      unveil();
      if (shrinks) setTimeout(() => shrink(li, to), 400);
    });
  }

  /* Entering another game reloads the page, like the game's own loading screen: every screen
     reads its keys again from scratch, and nothing of the game you leave (an undo, the fight
     in progress, the Journal's page) is left over in the one you enter. It lands on Charms
     (or on Saves, after clearing the game you were in), with no build in the link so the
     slot's one is read. */
  function enter(view = 'home', swap = null) {
    prefs.view = view;
    savePrefs();
    const hash = [prefs.lang !== PAGE_LANG ? 'lang=' + prefs.lang : '', view !== 'charms' ? 'view=' + view : '']
      .filter(Boolean).map((x, i) => (i ? '&' : '#') + x).join('');
    try { history.replaceState(null, '', here(hash)); } catch (e) { location.hash = hash; }
    if (!swap) { location.reload(); return; }
    // In place: the game swapped under the veil, and the veil lifts once it's painted.
    swap();
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('is-leaving')));
  }

  /* Into the game without reloading the page, after an import that follows the file: the read
     permission just given (link) lasts as long as this page, and after a reload the browser
     would ask for it again (the paused notice). So what the boot reads per game
     (js/app-boot.js) is read again here, and the watcher takes the very handle that was granted. */
  function enterHere(rec) {
    imp.n = 0;
    stopLive();
    App.run = App.loadRun();
    App.runSheet = null;
    const pinned = App.load(App.KEY.baseline);
    App.baseline = pinned ? C.decode(pinned) : null;
    if (prefs.compare === 'pinned' && !App.baseline) { prefs.compare = 'base'; savePrefs(); }
    App.loadMarks();
    App.loadDoor();
    App.loadJournal();
    App.loadOwned();
    App.loadProgress();
    App.state = App.withFixed(App.loadState());
    App.persist();
    App.recompute();
    App.fightReset();
    scrollTo(0, 0);
    App.go('home', true);
    liveStart(rec);
  }

  /* Links a slot to the game's file: the handle is stored, and the read permission is asked on
     the stored copy, here, inside the click. The browser doesn't carry the picker's permission
     over to the copy it reads back from IndexedDB, not even on the same page (Chrome 154: the
     picker's handle reads, the copy says 'prompt'), so the copy is what's asked for, and it's
     what the watcher takes: asked on the picker's handle, nothing would be granted. Only when
     the slot is the one you're in (ask): another one is entered with a reload, which forgets
     the permission anyway. Refused or dismissed, the link stays, paused, with the notice's
     Resume. Where the browser won't read the stored copy even so (a file dragged in from
     ~/Library: js/live.js), this page follows the handle it was given, which it does read; a later
     visit can't. → the record for liveStart, or null if the browser wouldn't keep the link. */
  async function link(n, handle, name, stamp, ask) {
    const stored = { handle, name, stamp };
    if (!(await L.links.put(n, stored))) return null;
    live.links[n] = name;
    track('save-link');
    const rec = await L.links.get(n);
    if (!rec || !rec.handle) return stored;
    if (ask) try { await rec.handle.requestPermission({ mode: 'read' }); } catch (e) { /* the watcher says paused */ }
    return (await L.fileSource(rec.handle, parseSave).read(stamp)).state === 'blocked' ? { ...rec, handle } : rec;
  }

  /* Going into a game, seen: the slot's nail catches the light and its masks glow. Then the page
     fades to black and reloads (enter), and the next one fades in. Without motion, at once. */
  function leave(n, swap = null) {
    let still = false;
    try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { still = false; }
    if (still) { enter('home', swap); return; }
    if (!swap) try { sessionStorage.setItem(ENTERED_KEY, '1'); } catch (e) { /* it comes in without fading */ }
    const li = n ? el.saves.querySelector(`.save[data-slot="${n}"]`) : null;
    let wait = 0;
    if (li) {
      li.classList.add('is-loading');
      wait = 350;
    }
    if (li) li.setAttribute('aria-busy', 'true');
    setTimeout(() => {
      document.documentElement.classList.add('is-leaving');
      setTimeout(() => enter('home', swap), 250);
    }, wait);
  }

  // Shared with the Steam block of the achievements (js/app-progress.js): the system and copying.
  const OS_NAMES = Object.fromEntries(Object.entries(SYSTEMS).map(([id, x]) => [id, x.name]));
  Object.assign(App, { detectOs, isDesktop, isMobile, OS_NAMES, copyText, kbd, importSteps, FILE_ICON, BACK });

  Object.assign(actions, {
    savePick(node) {
      const n = Number(node.dataset.value);
      if (!store) { toast(t('savesNoStorage')); return; }
      track('save-pick', { slot: n === S.FREE ? 'free' : 'save' });
      if (S.read(store).active === n) { App.go('home', true); return; }
      if (S.select(store, n)) leave(n);
    },
    async saveImport(node) {
      if (!store) { toast(t('savesNoStorage')); return; }
      const n = Number(node.dataset.value);
      // The slot follows the file and only lost the permission: this click asks for it and the slot catches up; refused, the import as ever.
      if (n === live.n && live.state === 'paused' && await tryResume('import')) return;
      track('import-open');
      Object.assign(imp, { n, state: 'idle', file: null, fresh: true, copied: 0, follow: false });
      if (!imp.chosen) imp.os = detectOs();
      clearing = 0;
      render();
      // The view is taller than the list: if the sheet's top is out of sight, it's brought back.
      if (el.saves.getBoundingClientRect().top < 0) el.saves.scrollIntoView({ block: 'start' });
      focusIn('.screen-title');
    },
    importClose() {
      const n = imp.n;
      imp.n = 0;
      render();
      focusIn(`[data-act="saveImport"][data-value="${n}"]`);
    },
    importOs(node) {
      if (imp.os !== node.dataset.value) track('import-os', { os: node.dataset.value, detected: detectOs() });
      imp.os = node.dataset.value; imp.chosen = true; imp.copied = 0;
      render();
      focusIn(`[data-act="importOs"][data-value="${imp.os}"]`);
    },
    importCopy(node) { copyPath(+node.dataset.value || 0); },
    /* With a handle where the browser gives one (the slot can then follow the file), with the
       hidden input where it doesn't, or where the folder's picker would refuse it (Linux's native
       folder: data-value 'once'). Cancelling the picker leaves things as they were. */
    async importPick(node) {
      const any = SYSTEMS[imp.os].files === 'gp';
      picker.accept = any ? '' : '.dat,.json';
      const once = !!(node && node.dataset && node.dataset.value === 'once');
      if (!L.canLive() || once) { picker.value = ''; picker.click(); return; }
      let h;
      try { [h] = await pickSave(any); } catch (e) {
        if (!e || e.name !== 'AbortError') { picker.value = ''; picker.click(); }
        return;
      }
      readHandle(h);
    },
    // Only the option changes: the rest of the preview (and its entrance) stays put.
    importSync(node) {
      imp.sync = !imp.sync;
      node.setAttribute('aria-checked', String(imp.sync));
    },
    async importDo() {
      const n = imp.n, f = imp.file;
      if (!f || !store) return;
      if (imp.follow) await keep(n, f.raw, S.sync(store, n, f.snap));
      else { S.importTo(store, n, f.snap); await L.games.put(n, { now: f.raw, prev: null }); }
      track('save-import');
      /* Linked (the browser asks for the file here, in the click), it's entered in place
         (enterHere); if not, the page reloads, and the link goes first. */
      let rec = null;
      if (f.handle && imp.sync) rec = await link(n, f.handle, f.name, f.stamp, true);
      else if (live.links[n] != null) { await L.links.drop(n); delete live.links[n]; }
      // It goes straight into the imported game, as picking the slot would.
      if (S.read(store).active !== n) S.select(store, n);
      // Home asks for a donation on the visit this import lands on (js/app.js, askHtml).
      if (rec) { if (App.freshSave) App.freshSave(); } else try { sessionStorage.setItem('hollow.fresh', '1'); } catch (e) { /* no ask this time */ }
      leave(0, rec ? () => enterHere(rec) : null);
    },
    /* Following a slot that follows nothing: the import view for that slot, with where the file
       is and the option on. Importing there takes the file in as the game saving would (the
       site's own keys stay, S.sync) and from then on the slot follows it. */
    liveFollow(node) {
      const n = Number(node.dataset.value);
      if (!store) return;
      App.go('saves');
      imp.sync = true;
      actions.saveImport({ dataset: { value: String(n) } });
      imp.follow = true;
    },
    async liveUnlink(node) {
      const n = Number(node.dataset.value);
      await L.links.drop(n);
      delete live.links[n];
      if (n === live.n) stopLive();
      render();
      focusIn(`.save[data-slot="${n}"] .save-main`);
    },
    // The banner's button: a click, which is what the browser needs to ask for permission again.
    async liveResume() {
      if (!live.watcher) return;
      if (!(await tryResume('banner'))) toast(t('liveResumeNo'));
    },
    // The file is gone: the import view for the slot, to pick it again.
    liveRelink() {
      App.go('saves');
      actions.saveImport({ dataset: { value: String(live.n) } });
    },
    saveClear(node) { clearing = Number(node.dataset.value); render(); focusIn('[data-act="saveClearNo"]'); },
    saveClearNo(node) { const n = clearing; clearing = 0; render(); focusIn(`[data-act="saveClear"][data-value="${n || node.dataset.value}"]`); },
    saveClearYes(node) {
      const n = Number(node.dataset.value);
      clearing = 0;
      if (!store || !S.list(store)[n].snap) { render(); return; }
      shatter(n, () => {
        const wasActive = S.read(store).active === n;
        if (!S.clear(store, n)) { render(); return; }
        // A cleared slot follows no file.
        if (live.links[n] != null) { L.links.drop(n); delete live.links[n]; if (n === live.n) stopLive(); }
        L.games.drop(n);
        justCleared = n;
        const was = el.saves.querySelector(`.save[data-slot="${n}"]`);
        const from = was ? was.offsetHeight : 0;
        /* Clearing the game you're in drops you into free mode: the page reloads, but stays here,
           with the row where it was (land). The browser doesn't restore the scroll on its own:
           it would do it late, over a page whose rows have changed. */
        if (wasActive) {
          try {
            sessionStorage.setItem(CLEARED_KEY, JSON.stringify({ n, from, top: was ? was.getBoundingClientRect().top : null }));
            history.scrollRestoration = 'manual';
          } catch (e) { /* it comes in without fading, and wherever the browser puts it */ }
          // The page fades to black first (css/app.css, html.is-leaving), and then reloads.
          document.documentElement.classList.add('is-leaving');
          setTimeout(() => enter('saves'), 250);
          return;
        }
        render();
        settle(n, from);
        focusIn(`[data-act="saveImport"][data-value="${n}"]`);
        setTimeout(() => { justCleared = 0; }, 1000);
      });
    },
  });
  /* Clearing, seen: the masks break one by one from the right, as health is lost on the HUD,
     and the rest of the slot fades away as dust rising, the main menu's motes. Only then is
     it cleared, and its Import fades in its place (css/app.css, .save.is-clearing). Without
     motion, it's cleared at once. */
  function shatter(n, done) {
    const li = el.saves.querySelector(`.save[data-slot="${n}"]`);
    let still = false;
    try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { still = false; }
    if (!li || still) { done(); return; }
    const masks = li.querySelectorAll('.save-masks img').length;
    li.style.setProperty('--masks', masks);
    const dust = Array.from({ length: 18 }, () => {
      const r = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
      return `<i style="--x:${r(4, 96)}%;--y:${r(15, 85)}%;--dx:${r(-24, 24)}px;--s:${r(2, 4)}px;--d:${r(0.35, 0.8)}s;--o:${r(0.4, 0.9)}"></i>`;
    }).join('');
    li.insertAdjacentHTML('beforeend', `<span class="save-dust" aria-hidden="true">${dust}</span>`);
    li.classList.add('is-clearing');
    li.setAttribute('aria-busy', 'true');
    // The masks, 70 ms apart, then the slot's fade (150 ms later, 700 ms long; css/app.css).
    setTimeout(done, masks * 70 + 900);
  }

  /* The emptied slot is shorter than the full one: rather than the list jumping up, the row
     shrinks from the height it had to its own. */
  function settle(n, from) {
    const li = el.saves.querySelector(`.save[data-slot="${n}"]`);
    if (!li || !from) return;
    const to = li.offsetHeight;
    if (to === from) return;
    li.style.height = from + 'px';
    li.style.overflow = 'hidden';
    shrink(li, to);
  }
  // From the height the row is held at down to its own.
  function shrink(li, to) {
    void li.offsetHeight;
    li.style.transition = 'height var(--dur-slow) var(--ease)';
    li.style.height = to + 'px';
    const end = () => { li.style.height = li.style.overflow = li.style.transition = ''; };
    li.addEventListener('transitionend', end, { once: true });
    setTimeout(end, 600);
  }

  /* The file picker lives outside the screen (which is redrawn whole) and is opened from the click
     itself, as browsers require. The file is read in the browser: it isn't sent anywhere. */
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.dat,.json';
  picker.hidden = true;
  document.body.appendChild(picker);
  picker.addEventListener('change', () => { if (picker.files && picker.files[0]) readFile(picker.files[0]); });

  /* A file from a handle (the picker or a drop, where the browser gives one): read the same, and
     the handle goes with it so that the slot can stay linked. */
  async function readHandle(h) {
    if (!imp.n || !h || h.kind !== 'file') return;
    let file;
    try { file = await h.getFile(); } catch (e) { imp.state = 'error'; imp.file = null; paintDrop(); track('import-bad', F.importProps('', 'io')); return; }
    readFile(file, h);
  }
  // A Game Pass save is imported once, never followed: its file has no extension and, as far as is known, is replaced by a new one on each save.
  const noFollow = (file) => SYSTEMS[imp.os].files === 'gp' || F.importProps(file.name, 'x').ext === 'none';
  function readFile(file, handle = null) {
    if (!imp.n) return;
    imp.state = 'reading'; imp.file = null; imp.sync = true;
    paintDrop();
    const reader = new FileReader();
    reader.onload = () => {
      const r = F.read(new Uint8Array(reader.result));
      if (!r.ok) { imp.state = 'error'; paintDrop(); track('import-bad', F.importProps(file.name, r.error)); return; }
      imp.file = { name: file.name, snap: F.toSnapshot(r.pd, r.sd, file.lastModified), meta: { ...F.meta(r.pd), mods: r.mods }, raw: rawOf(r, file), handle: noFollow(file) ? null : handle, stamp: L.stampOf(file) };
      imp.state = 'ready';
      paintDrop();
      track('import-read');
      showFound();
    };
    reader.onerror = () => { imp.state = 'error'; paintDrop(); track('import-bad', F.importProps(file.name, 'io')); };
    reader.readAsArrayBuffer(file);
  }

  /* Dragging a file anywhere over the import view lights the zone up, and letting go anywhere
     there reads it (not only on the zone: the browser would open the file in the tab instead).
     dragenter and dragleave come for every child crossed, hence the count. */
  let dragDepth = 0;
  const hasFiles = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  const setDrag = (on) => { const z = el.saves.querySelector('.imp-drop'); if (z) z.classList.toggle('is-drag', on); };
  el.saves.addEventListener('dragenter', (e) => { if (!imp.n || !hasFiles(e)) return; e.preventDefault(); dragDepth++; setDrag(true); });
  el.saves.addEventListener('dragover', (e) => { if (!imp.n || !hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  el.saves.addEventListener('dragleave', () => { if (!imp.n) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) setDrag(false); });
  el.saves.addEventListener('drop', (e) => {
    if (!imp.n || !hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0; setDrag(false);
    // The handle has to be asked for now, during the event: afterwards the items are gone.
    const item = e.dataTransfer.items && e.dataTransfer.items[0];
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (L.canLive() && item && item.getAsFileSystemHandle) {
      item.getAsFileSystemHandle().then(readHandle, () => { if (file) readFile(file); });
      return;
    }
    if (file) readFile(file);
  });
  /* The same over Your game's invitation (js/app-home.js): letting the file go there opens the
     import into the first empty save, already reading it. */
  let homeDepth = 0;
  const inviting = (e) => prefs.view === 'home' && !activeSlot() && hasFiles(e);
  const setHomeDrag = (on) => { const z = el.home.querySelector('.hmI'); if (z) z.classList.toggle('is-drag', on); };
  el.home.addEventListener('dragenter', (e) => { if (!inviting(e)) return; e.preventDefault(); homeDepth++; setHomeDrag(true); });
  el.home.addEventListener('dragover', (e) => { if (!inviting(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  el.home.addEventListener('dragleave', () => { homeDepth = Math.max(0, homeDepth - 1); if (!homeDepth) setHomeDrag(false); });
  el.home.addEventListener('drop', (e) => {
    if (!inviting(e)) return;
    e.preventDefault();
    homeDepth = 0; setHomeDrag(false);
    const item = e.dataTransfer.items && e.dataTransfer.items[0];
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    const handle = L.canLive() && item && item.getAsFileSystemHandle ? item.getAsFileSystemHandle() : null;
    App.importFirstEmpty();
    if (handle) handle.then(readHandle, () => { if (file) readFile(file); });
    else if (file) readFile(file);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && imp.n && prefs.view === 'saves') actions.importClose();
  });

  /* Copies a text: the clipboard API where there is one; if not (or it's refused), selecting
     the element's text and the old copy command. onDone when it worked. Shared with the Steam
     block (js/app-progress.js). */
  function copyText(text, code, onDone) {
    const fallback = () => {
      if (!code) return;
      try {
        const range = document.createRange(); range.selectNodeContents(code);
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
        if (document.execCommand('copy')) onDone();
      } catch (e) { /* the text stays selected: it can be copied by hand */ }
    };
    try { navigator.clipboard.writeText(text).then(onDone, fallback); } catch (e) { fallback(); }
  }
  /* Copy folder i. Its button says it's done for a moment. */
  function copyPath(i) {
    const text = SYSTEMS[imp.os].dirs[i].path;
    const btn = (x) => el.saves.querySelector(`.imp-copy[data-value="${x}"]`);
    const reset = (x) => { const b = btn(x); if (b) { b.textContent = t('impCopy'); b.classList.remove('is-done'); } };
    const done = () => {
      if (imp.copied && imp.copiedAt !== i) reset(imp.copiedAt);
      imp.copied++; imp.copiedAt = i;
      const k = imp.copied, b = btn(i);
      if (b) { b.textContent = t('impCopied'); b.classList.add('is-done'); }
      setTimeout(() => {
        if (imp.copied !== k) return;
        imp.copied = 0;
        reset(i);
      }, 2000);
    };
    copyText(text, el.saves.querySelectorAll('.imp-path code')[i], done);
  }
  const focusIn = (sel) => { const b = el.saves.querySelector(sel); if (b) b.focus(); };
  /* The preview read from its first line (it isn't imported yet) down to the Import, which takes
     the focus: the line goes to the top, unless the button would then fall below the fold. */
  function showFound() {
    const lead = el.saves.querySelector('.imp-found-lead'), b = el.saves.querySelector('[data-act="importDo"]');
    if (!lead || !b) return;
    b.focus({ preventScroll: true });
    lead.scrollIntoView({ block: 'start' });
    if (b.getBoundingClientRect().bottom > innerHeight) b.scrollIntoView({ block: 'end' });
  }

  // The slot you're playing, or 0 (S.FREE) in free mode.
  const activeSlot = () => (store ? S.read(store).active : S.FREE);

  /* ── Following the game ───────────────────────────────────────────────
     Only the slot you're in watches its file; another linked one catches up on entering it
     (entering reloads the page, and this runs again). When the game saves, the slot takes the
     file in (the game wins over what was changed here since) and every screen repaints. The
     stamp is kept with the link, so that a reload doesn't take in again a file already taken
     in, over what you've changed since. liveStart(rec): the link just made (link), whose
     handle already has the permission; without it, the slot's link is read from IndexedDB. */
  const parseSave = (bytes) => { const r = F.read(bytes); return r.ok ? r : null; };

  /* The save each slot was read from, kept (js/live.js games) so that the slot is read again by
     today's code: a mark, a check or a count the site learned after the import shows as the game
     has it, with no need to import it again. As sync keeps hollow.prev, the copy keeps the save
     before when the game changed (S.sync said 'game'). A slot imported before the copy existed
     (December 2026) has none: it stays as it was until its next import or the game's next save
     while followed, and then has one. Ported from the sister site (its #67). */
  const rawOf = (r, file) => ({ pd: r.pd, sd: r.sd, saved: file.lastModified });
  async function keep(n, now, changed) {
    const was = await L.games.get(n);
    await L.games.put(n, { now, prev: changed === 'game' ? (was && was.now) || null : (was && was.prev) || null });
  }
  // At startup, every slot with its save kept is read again (S.refresh changes nothing when it's the same).
  async function refreshSlots() {
    if (!store) return;
    const all = await L.games.all();
    let active = false, other = false;
    for (const [k, g] of Object.entries(all)) {
      const n = Number(k);
      if (!g || !g.now || !g.now.pd) continue;
      let changed = false;
      try {
        const snapOf = (x) => F.toSnapshot(x.pd, x.sd || null, x.saved);
        changed = S.refresh(store, n, snapOf(g.now), g.prev && g.prev.pd ? snapOf(g.prev) : null);
      } catch (e) { changed = false; }
      if (!changed) continue;
      if (n === activeSlot()) active = true; else other = true;
    }
    // The game you're in is read again as when the game saves, but quietly: nothing new arrived.
    try {
      if (active) App.reloadGame(true);
      else if (other && prefs.view === 'saves') render();
    } catch (e) { console.error(e); }
  }
  function stopLive() {
    if (live.watcher) live.watcher.stop();
    Object.assign(live, { n: 0, name: '', state: '', watcher: null });
    held = false;
  }
  /* What changed is told to whoever is looking: a save that comes in while the page is hidden
     (the player is in the game) keeps its notice until the page shows again. It's the latest
     save's, as App.gainedLine reads it then (hollow.prev is the save before that one). */
  let held = false;
  const gainedToast = () => toast(App.gainedLine() || t('liveUpdated'));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !held) return;
    held = false;
    if (live.n && activeSlot() === live.n) gainedToast();
  });
  /* Another tab of the site writes the same localStorage (the same game followed twice: the
     first tab to read the file takes it in, and this one's S.sync then finds nothing new). Its
     game's keys (HK.saves KEYS, and the saves themselves) are read again here and every screen
     repaints, as when the game saves (App.reloadGame); its preferences (screen, language) and
     the rest stay this page's own. If the other tab entered another save (or cleared this one),
     the page reloads, as entering a save does: every screen reads the new slot from scratch,
     never a mix of two. pharloom.* is the sister site's and isn't looked at. */
  let repaint = 0;
  const activeIn = (v) => S.read({ getItem: () => v }).active;
  window.addEventListener('storage', (e) => {
    if (!store || e.storageArea !== store) return;
    if (e.key != null && e.key !== S.SAVES_KEY && !S.KEYS.includes(e.key)) return;
    if (e.key == null || (e.key === S.SAVES_KEY && activeIn(e.oldValue) !== activeIn(e.newValue))) { location.reload(); return; }
    clearTimeout(repaint);
    repaint = setTimeout(() => App.reloadGame(), 50);
  });
  let synced = false;
  /* For the live-pause and live-resume events: when this watcher went live (0 until it does,
     so a page that starts paused never reports a drop), whether it ever has, the state before
     this one, and which click is asking to resume (empty: the watcher went on by itself). */
  let liveAt = 0, liveEver = false, liveWas = '', resumeVia = '';
  const afterBucket = (ms) => { const m = ms / 60000; return m < 5 ? '<5' : m < 15 ? '5-15' : m < 60 ? '15-60' : '60+'; };
  const resumeAt = () => (liveEver ? 'mid' : 'start');
  function trackLiveState(s) {
    const was = liveWas;
    liveWas = s;
    if (s === 'live') {
      // Paused and now live again, whichever way (the notice's button, Import, or the permission coming back).
      if (was === 'paused') track('live-resume', { result: 'ok', at: resumeAt(), via: resumeVia || 'auto' });
      liveAt = Date.now(); liveEver = true;
      return;
    }
    if (!liveAt) return;
    track('live-pause', { state: s, after: afterBucket(Date.now() - liveAt), hidden: document.hidden ? '1' : '0' });
    liveAt = 0;
  }
  // A click asking for the permission again: the one place a refusal is seen (a success shows as paused to live).
  async function tryResume(via) {
    if (!live.watcher) return false;
    resumeVia = via;
    const ok = await live.watcher.resume();
    resumeVia = '';
    if (!ok) track('live-resume', { result: 'no', at: resumeAt(), via });
    return ok;
  }
  async function liveStart(given = null) {
    if (!store) return;
    if (!L.canLive()) { L.dropHandheld(); return; }
    live.links = await L.links.all();
    live.ready = true;
    const n = activeSlot();
    const rec = n === S.FREE ? null : given || await L.links.get(n);
    if (!rec || !rec.handle) { if (prefs.view === 'saves') render(); return; }
    let stamp = rec.stamp || null;
    Object.assign(live, { n, name: rec.name || rec.handle.name, state: '' });
    liveAt = 0; liveEver = false; liveWas = ''; resumeVia = '';
    live.watcher = L.watch({
      source: L.fileSource(rec.handle, parseSave),
      since: stamp,
      async onData(r, next) {
        stamp = next;
        // 'game' when the game changed, 'meta' when only its clock did (a bench with nothing new).
        const changed = S.sync(store, n, F.toSnapshot(r.pd, r.sd, next.lastModified));
        await keep(n, rawOf(r, next), changed);
        await L.links.put(n, { ...rec, stamp });
        if (!changed || activeSlot() !== n) return;
        App.reloadGame();
        // The notice says what you got, as the Your game screen's "Since last time" (js/app-home.js).
        // Held while the page is hidden (you're in the game): told when you come back.
        if (changed === 'game') { if (document.hidden) held = true; else gainedToast(); }
        // Once per visit: that the link works, not how many benches.
        if (!synced) { synced = true; track('save-sync'); }
      },
      onState(s) { live.state = s; trackLiveState(s); render(); },
    });
  }
  /* The notice above the screen when the link needs you: paused (a click to go on), the file gone,
     or one the browser won't let the site read by itself (only dragging it in again brings it).
     Nothing's wrong with the game, so it's drawn as the import notice's line, not as a warning box. */
  App.liveBanner = () => {
    if (live.state === 'blocked') return `<div class="banner is-run is-hint" role="status">
      <span class="banner-tag">${esc(t('importHintTag'))}</span>
      <span class="banner-text">${esc(t('liveBlocked', { file: live.name }))}</span>
      <button type="button" class="btn btn-primary" data-act="liveRelink">${esc(t('saveImportShort'))}</button>
    </div>`;
    if (live.state !== 'paused' && live.state !== 'lost') return '';
    const paused = live.state === 'paused';
    return `<div class="banner is-run is-hint" role="status">
      <span class="banner-tag">${esc(t('importHintTag'))}</span>
      <span class="banner-text">${esc(t(paused ? 'livePaused' : 'liveLost', { file: live.name }))}</span>
      <button type="button" class="btn btn-primary" data-act="${paused ? 'liveResume' : 'liveRelink'}">${esc(t(paused ? 'liveResume' : 'liveRelink'))}</button>
    </div>`;
  };
  /* From Your game's invitation (js/app-home.js): into the first empty save, importing the game's
     file. With the four full, the Saves screen, to choose. */
  const firstEmpty = () => (store ? S.SLOT_IDS.find((n) => { const x = S.read(store); return n !== x.active && !x.slots[n]; }) : null);
  App.importFirstEmpty = () => {
    const n = firstEmpty();
    App.go('saves');
    if (n) actions.saveImport({ dataset: { value: String(n) } });
  };
  App.isDesktop = isDesktop;

  // The link of the save you're in, for the header: { state, name }, or null if it follows no file.
  App.liveInfo = () => (live.watcher && live.state ? { state: live.state, name: live.name } : null);
  Object.assign(App, { renderSaves, activeSlot, liveStart, refreshSlots });
})();
