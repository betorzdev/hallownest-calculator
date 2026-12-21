#!/usr/bin/env node
/* tools/clean-map.js: the whole Map as one picture, with no marks, pins, titles or legend: every
   room's full drawing as Free mode shows it (its second drawing included, the world finished), in
   the game's own colours (each atlas room is already in its area's tint), on black, cropped to
   the drawing. Served at /map/hallownest-map.png, for whoever asks for "the clean map": a link to
   it, since a comment can't carry a picture. Composed the way js/app-map.js roomsSvg does it
   (each room's rect of assets/map/rooms-full.png, with its bleed), in headless Chrome, which takes
   the screenshot. The atlas is drawn at its own pixels (100 px per map unit), never larger.
     npm run clean-map                       map/hallownest-map.png
     npm run clean-map -- --out=<file.png>   somewhere else
   Needs google-chrome or chromium on the PATH; no dependencies. The art is Team Cherry's, as on
   the Map itself. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const arg = (k) => {
  const a = process.argv.slice(2).find((x) => x.startsWith('--' + k + '='));
  return a ? a.slice(a.indexOf('=') + 1) : undefined;
};
const OUT = path.resolve(arg('out') || path.join(ROOT, 'map', 'hallownest-map.png'));
const M = require('../js/map.js');
const PX = 100;       // atlas pixels per map unit (a 4.08-unit room is 408 px wide)
const MARGIN = 0.4;   // black around the drawing, in map units

// Where the drawing is: every room's box (the second drawing has the room's size too).
function bounds() {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, n = 0;
  for (const r of Object.values(M.ROOMS)) {
    const [, x, y, w, h] = r;
    x0 = Math.min(x0, x - w / 2); x1 = Math.max(x1, x + w / 2);
    y0 = Math.min(y0, -y - h / 2); y1 = Math.max(y1, -y + h / 2);
    n++;
  }
  x0 -= MARGIN; y0 -= MARGIN; x1 += MARGIN; y1 += MARGIN;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, rooms: n };
}

function page(box) {
  const B = M.ATLAS.bleed || 0;
  const [aw, ah] = M.ATLAS.full;
  const atlas = 'file://' + path.join(ROOT, 'assets/map/rooms-full.png').split(path.sep).join('/');
  const rooms = Object.entries(M.ROOMS).map(([, r]) => {
    const [, x, y, w, h, , , full, , alt] = r;
    const [sx, sy, sw, sh] = alt || full;   // the world finished: the second drawing where there is one
    const ex = (B * w) / sw, ey = (B * h) / sh;   // the bleed, in map units
    return `<svg x="${(x - w / 2 - ex).toFixed(4)}" y="${(-y - h / 2 - ey).toFixed(4)}" width="${(w + 2 * ex).toFixed(4)}" height="${(h + 2 * ey).toFixed(4)}" viewBox="${sx - B} ${sy - B} ${sw + 2 * B} ${sh + 2 * B}" preserveAspectRatio="none"><image href="${atlas}" width="${aw}" height="${ah}"/></svg>`;
  });
  const W = Math.round(box.w * PX), H = Math.round(box.h * PX);
  return { W, H, html: `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>html, body { margin: 0; background: #000; overflow: hidden; } svg.m { display: block; }</style></head>
<body><svg class="m" width="${W}" height="${H}" viewBox="${box.x} ${box.y} ${box.w} ${box.h}" style="image-rendering: pixelated">${rooms.join('\n')}</svg></body></html>` };
}

function findChrome() {
  for (const bin of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    if (spawnSync(bin, ['--version'], { stdio: 'ignore' }).status === 0) return bin;
  }
  return null;
}

const bin = findChrome();
if (!bin) { console.error('clean-map: no google-chrome or chromium on the PATH'); process.exit(2); }
const box = bounds();
const { W, H, html: doc } = page(box);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hollow-clean-map-'));
try {
  const html = path.join(dir, 'map.html'), shot = path.join(dir, 'map.png');
  fs.writeFileSync(html, doc);
  const r = spawnSync(bin, ['--headless=new', '--no-sandbox', `--user-data-dir=${path.join(dir, 'profile')}`,
    '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${W},${H}`,
    '--virtual-time-budget=20000', `--screenshot=${shot}`, 'file://' + html], { encoding: 'utf8', timeout: 180000 });
  if (!fs.existsSync(shot)) { console.error('clean-map: Chrome took no screenshot\n' + (r.stderr || '')); process.exit(1); }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.copyFileSync(shot, OUT);
  console.log(`${path.relative(ROOT, OUT) || OUT}: ${W} x ${H}, ${box.rooms} rooms, ${(fs.statSync(OUT).size / 1e6).toFixed(1)} MB`);
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
