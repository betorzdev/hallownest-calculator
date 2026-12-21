/* test/old-browser.test.js: a browser without structuredClone (Chrome for Android before 98, an
   app's old webview). The fight's undo copies its state with HK.savefile.clone, which falls back
   to its own deep copy there. Here the global is taken away before js/savefile.js loads, so the
   fallback is the one used. Ported from the Silksong site, where Footworn caught it in Dec 2026. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
delete globalThis.structuredClone;
const F = require('../js/savefile.js');

test('the fallback copy gives each caller its own copy', () => {
  const v = { hp: [10, 20], foe: { name: 'x', hits: [{ n: 1 }] }, on: true, none: null };
  const c = F.clone(v);
  assert.deepEqual(c, v);
  c.hp.push(30);
  c.foe.hits[0].n = 2;
  assert.deepEqual(v, { hp: [10, 20], foe: { name: 'x', hits: [{ n: 1 }] }, on: true, none: null }, 'a change to the copy reaches the original');
});

test('the fallback copy keeps what JSON would lose', () => {
  const v = { a: [1, { b: Infinity, c: undefined }], d: null, e: 'x' };
  const c = F.clone(v);
  assert.notStrictEqual(c.a[1], v.a[1]);
  assert.strictEqual(c.a[1].b, Infinity);
  assert.ok('c' in c.a[1]);
  assert.deepEqual(c, v);
});

test('no script calls structuredClone or findLast directly: an old browser lacks them', () => {
  for (const f of fs.readdirSync(path.join(__dirname, '../js')).filter((x) => x.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(__dirname, '../js', f), 'utf8');
    const bare = src.split('\n').filter((l) => /structuredClone\(|\.findLast\(/.test(l) && !/typeof structuredClone/.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l));
    assert.deepEqual(bare, [], f);
  }
});
