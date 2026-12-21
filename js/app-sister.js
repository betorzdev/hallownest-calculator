/* js/app-sister.js — the way to the sister site, the Silksong one (../pharloom-calculator, «Calculadora
   de Telalejana»), and the Hornet who points it out. Chosen on 1 Oct 2026 in
   design/28-sister-hornet-clawline.html (C, after design/26 and design/27).
   The link is a loose word in the masthead's brand row, «Silksong ↗», left of the title: the other
   game on one side, your save on the other (js/app.js, renderMasthead, asks linkHtml); on a phone,
   in the strip under the title, on the left. A silk thread underlines it, under the masthead's
   letters, for as long as it's there.
   Hornet is already on the word from the first paint, standing, with the thread drawn as its underline
   (she used to float down and weave it once per visit: removed on Albert's word, 21 Dec 2026). Now and
   then (15–25 s, only with the masthead in view) she shakes out her cloak, looks up, plays the Needolin or sits;
   she watches the mouse, and spins into guard while it's on the link. On the click she stays, as the
   sister's Knight does on its link to here (Albert's choice, 18 Oct 2026; she used to leave on Silk
   Soar and never come back). Her moves are the game's own (js/hornet-moves.js, assets/hornet/,
   by tools/extract-hornet.py). With reduced motion she only stands on the link, with no life.
   Decorative: hidden from screen readers and never in the way of a click; the link is the control.
   Shown since the sister site went public (SISTER below; false hides it again, and #…&sister=1 still
   shows it then: App.sisterPreview).
   Shares HK.app (see js/app.js): App.sister.on() and linkHtml() for the masthead, App.sister.sync()
   after every render, App.sister.start() once, from js/app-boot.js. */
(() => {
  'use strict';
  const HK = globalThis.HK;
  const App = HK.app;
  const { el, t, esc, NT, track, prefs } = App;
  const H = HK.HORNET, M = H.MOVES;

  const SISTER = true;           // ../pharloom-calculator is published
  const HOME = 'https://pharloomcalculator.com/';
  const K = 0.5;                 // the strips are at a third of the game's size; she's shown at half that
  const FLOOR = H.FLOOR * K;     // her feet below her pivot, standing

  const on = () => SISTER || !!App.sisterPreview;
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  
  /* The link, for the masthead: in the brand row, or the strip's copy for a phone (`strip`); the
     CSS shows one of the two. The sister's page in your language. */
  function linkHtml(strip) {
    return `<a class="mh-sister${strip ? ' is-strip' : ''}" href="${HOME}${prefs.lang === 'es' ? 'es/' : ''}" target="_blank" rel="noopener" title="${esc(t('sisterHint'))}"><span${NT}>${esc(t('sister'))}</span> <span class="mh-sister-arr" aria-hidden="true">↗</span></a>`;
  }

  /* ── The clock: one-shot clips step on animation frames, only while there are any ── */
  const tasks = new Set();
  let ticking = false;
  function tick(t) {
    for (const f of [...tasks]) f(t);
    ticking = tasks.size > 0;
    if (ticking) requestAnimationFrame(tick);
  }
  const addTask = (f) => { tasks.add(f); if (!ticking) { ticking = true; requestAnimationFrame(tick); } };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ── The layers, in .page: under the masthead's letters the thread, over them Hornet ── */
  let back = null, front = null, svg = null;
  const box = (node) => {
    const r = node.getBoundingClientRect(), p = el.page.getBoundingClientRect();
    return { l: r.left - p.left, t: r.top - p.top, r: r.right - p.left, b: r.bottom - p.top, w: r.width, h: r.height, cx: r.left - p.left + r.width / 2, cy: r.top - p.top + r.height / 2 };
  };
  function layers() {
    if (back) return;
    back = Object.assign(document.createElement('div'), { className: 'sis-lay is-back' });
    front = Object.assign(document.createElement('div'), { className: 'sis-lay is-front' });
    back.setAttribute('aria-hidden', 'true'); front.setAttribute('aria-hidden', 'true');
    back.innerHTML = '<svg class="sis-silk"><path class="sis-thread"/></svg>';
    svg = back.querySelector('path');
    el.page.prepend(back); el.page.append(front);
  }

  /* ── Hornet: one element, her move's strip as its background; placed by her pivot ── */
  const hx = {
    el: null, x: 0, y: 0, dir: -1, name: '', i: 0, anim: null, done: null, state: '',
    make() {
      this.el = Object.assign(document.createElement('div'), { className: 'sis-hornet' });
      front.append(this.el);
    },
    at(x, y) { this.x = x; this.y = y; this.place(); },
    feet(x, f) { this.at(x, f - FLOOR); },
    face(d) { this.dir = d; this.place(); },
    place() {
      const m = M[this.name]; if (!m || !this.el) return;
      this.el.style.transform = `translate(${this.x - m.px * K}px, ${this.y - m.py * K}px)` + (this.dir > 0 ? ' scaleX(-1)' : '');
      this.el.style.transformOrigin = `${m.px * K}px ${m.py * K}px`;
    },
    show(name, i) {
      const m = M[name], s = this.el.style;
      if (name !== this.name) {
        this.name = name;
        Object.assign(s, { width: m.w * K + 'px', height: m.h * K + 'px', backgroundImage: `url(assets/hornet/${name}.png)`, backgroundSize: `${m.w * K * m.n}px ${m.h * K}px` });
        s.setProperty('--cell', m.w * K + 'px'); s.setProperty('--n', m.n);
        this.place();
      }
      this.i = i; s.backgroundPosition = `${-i * m.w * K}px 0`;
    },
    stop() {
      if (this.anim) { tasks.delete(this.anim); this.anim = null; }
      if (this.done) { const d = this.done; this.done = null; d(); }
      this.el.classList.remove('is-loop', 'is-calm'); this.el.style.animationDuration = '';
    },
    /* A clip once, held on its last frame; resolves there. */
    play(name, { from = 0, speed = 1 } = {}) {
      this.stop();
      const m = M[name];
      this.show(name, from);
      if (still()) return Promise.resolve();
      return new Promise((res) => {
        const t0 = performance.now();
        const f = (t) => {
          let i = from + Math.floor((t - t0) / 1000 * m.fps * speed);
          if (i >= m.n - 1) { i = m.n - 1; tasks.delete(f); this.anim = null; this.done = null; res(); }
          if (i !== this.i || name !== this.name) this.show(name, i);
        };
        this.anim = f; this.done = res; addTask(f);
      });
    },
    /* A clip over and over: a CSS animation (css: .sis-hornet.is-loop), no frames to step. `calm`:
       at a third of its speed, there and back (.is-calm), a breath rather than a step. */
    loop(name, calm = false) {
      this.stop();
      this.show(name, 0);
      if (still()) return;
      this.el.style.animationDuration = M[name].n / M[name].fps * (calm ? 3 : 1) + 's';
      this.el.classList.toggle('is-calm', calm);
      this.el.classList.add('is-loop');
    },
    /* Standing: the game's Idle is 12 frames a second, a fidget at her size here; slowed, she breathes. */
    idle() { this.state = 'idle'; this.loop('idle', true); },
  };

  /* ── The link she stands on, and its thread ── */
  const link = () => [...el.masthead.querySelectorAll('.mh-sister')].find((a) => a.offsetParent) || null;
  const spot = (L) => ({ x: L.cx, f: L.t + 1 });
  /* The thread: a straight line under the word, from its right end to its left. */
  function thread() {
    const a = link(); if (!a || !svg) return;
    const L = box(a), y = L.b + 1;
    svg.setAttribute('d', `M${(L.r - 2).toFixed(1)},${y.toFixed(1)} L${(L.l + 1).toFixed(1)},${y.toFixed(1)}`);
  }

  function note(x, y) {
    const n = Object.assign(document.createElement('span'), { className: 'sis-note', textContent: '♪' });
    n.style.left = x + 'px'; n.style.top = y + 'px'; front.append(n);
    n.animate([{ transform: 'translate(-50%, 0) scale(0.8)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'translate(-50%, -30px)', opacity: 0 }],
      { duration: 1600, easing: 'ease-out', fill: 'forwards' }).onfinish = () => n.remove();
  }
  /* ── While she waits ── */
  const LIFE = [
    () => hx.play('flourish'),
    async () => { await hx.play('look-up'); await wait(700); },
    async () => {
      await hx.play('needolin-start'); hx.loop('needolin');
      for (let i = 0; i < 5; i++) { note(hx.x + hx.dir * 8 + (Math.random() * 10 - 5), hx.y - 20); await wait(600); }
    },
    async () => { await hx.play('sit'); await wait(4000); },
  ];
  let lifeTimer = 0, inView = true;
  function life() {
    clearTimeout(lifeTimer);
    if (still()) return;
    lifeTimer = setTimeout(async () => {
      if (hx.state !== 'idle' || !inView || document.hidden) return life();
      hx.state = 'busy';
      await LIFE[Math.floor(Math.random() * LIFE.length)]();
      if (hx.state === 'busy') hx.idle();
      life();
    }, 15000 + Math.random() * 10000);
  }

  /* ── Wiring ── */
  let started = false;
  function start() {
    if (!on() || started) return;
    started = true;
    layers();
    // Her life pauses while the masthead is out of view.
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => { inView = es[0].isIntersecting; }).observe(el.masthead);
    addEventListener('resize', () => sync());
    el.masthead.addEventListener('click', (e) => {
      if (!e.target.closest('.mh-sister')) return;
      track('sister', { to: 'pharloom' });   // `to`: the sister's Footworn id, drawn as a crossing
    });
    el.masthead.addEventListener('mousemove', (e) => {
      if (hx.state !== 'idle' && hx.state !== 'guard') return;
      const x = e.clientX - el.page.getBoundingClientRect().left;
      if (Math.abs(x - hx.x) > 12) hx.face(x > hx.x ? 1 : -1);
    });
    el.masthead.addEventListener('mouseover', (e) => {
      if (!e.target.closest('.mh-sister') || hx.state !== 'idle' || still()) return;
      hx.state = 'guard'; hx.play('parry');
    });
    el.masthead.addEventListener('mouseout', (e) => {
      if (!e.target.closest('.mh-sister') || (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.mh-sister'))) return;
      if (hx.state === 'guard') hx.idle();
    });

    hx.make();
    const a = link();
    thread();
    if (a) { const s = spot(box(a)); hx.show('idle', 0); hx.feet(s.x, s.f); }
    hx.idle(); life();
    if (document.fonts) document.fonts.ready.then(() => sync());   // the word's place settles once its font is in
  }

  /* After every render the masthead is new: her place and the thread follow the link. */
  function sync() {
    if (!started) return;
    const a = link();
    if (!a) { if (svg) svg.setAttribute('d', ''); if (hx.el) hx.el.hidden = true; return; }
    if (hx.el) hx.el.hidden = false;
    thread();
    if (hx.el) { const s = spot(box(a)); hx.feet(s.x, s.f); }
  }

  App.sister = { on, start, sync, linkHtml };
})();
