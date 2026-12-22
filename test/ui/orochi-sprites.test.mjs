// Shogun Orochi sprites (src/ui/orochi-sprites.js). OR-01 sizes, OR-02 every state/facing present, OR-03 left mirrors right,
// OR-04 foot row, OR-05 tell differs from idle, OR-06 orochiFrame range, OR-07 deterministic, OR-08 palette, OR-09 flash/states distinct.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOrochiSprites, orochiFrame, OROCHI_SIZE, OROCHI_STATES, OROCHI_PALETTE_SET } from '../../src/ui/orochi-sprites.js';

const SETS = { 1: buildOrochiSprites(1), 2: buildOrochiSprites(2) };
const key = (p) => Buffer.from(p.rgba).toString('base64');
const hexAt = (p, x, y) => { const i = (y * p.w + x) * 4; return '#' + [0, 1, 2].map((k) => p.rgba[i + k].toString(16).padStart(2, '0')).join(''); };
const all = (set) => OROCHI_STATES.flatMap((s) => [...set.frames.right[s], ...set.frames.left[s]]);

test('OR-01 sizes for px 1 and 2', () => {
  assert.equal(OROCHI_SIZE, 48);
  for (const px of [1, 2]) {
    const s = SETS[px];
    assert.equal(s.size, 48 * px); assert.equal(s.foot, 48 * px - 1); assert.equal(s.px, px);
    for (const f of all(s)) { assert.equal(f.w, 48 * px); assert.equal(f.h, 48 * px); }
  }
});

test('OR-02 every state has frames for both facings (1-4 each, same counts)', () => {
  assert.deepEqual([...OROCHI_STATES], ['idle', 'tell', 'swat', 'recover', 'hurt', 'defeated']);
  for (const px of [1, 2]) for (const st of OROCHI_STATES) {
    const r = SETS[px].frames.right[st], l = SETS[px].frames.left[st];
    assert.ok(r.length >= 1 && r.length <= 4, st);
    assert.equal(l.length, r.length);
  }
});

test('OR-03 left is the mirror of right', () => {
  for (const px of [1, 2]) for (const st of OROCHI_STATES) SETS[px].frames.right[st].forEach((r, i) => {
    const l = SETS[px].frames.left[st][i];
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      assert.equal(l.has(x, y), r.has(r.w - 1 - x, y));
      if (l.has(x, y)) assert.equal(hexAt(l, x, y), hexAt(r, r.w - 1 - x, y));
    }
  });
});

test('OR-04 foot row has opaque pixels and nothing is below it; nothing clips the top or sides', () => {
  for (const px of [1, 2]) for (const f of all(SETS[px])) {
    let low = -1, x0 = f.w, x1 = -1, y0 = f.h;
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (f.has(x, y)) { low = y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
    assert.equal(low, SETS[px].foot);
    assert.ok(y0 >= 0 && x0 >= 0 && x1 < f.w);
  }
});

test('OR-05 tell frames differ from every idle frame (the tail twitch is readable)', () => {
  for (const px of [1, 2]) {
    const idle = SETS[px].frames.right.idle.map(key);
    for (const t of SETS[px].frames.right.tell) assert.ok(!idle.includes(key(t)));
    const states = OROCHI_STATES.map((s) => SETS[px].frames.right[s].map(key));
    assert.equal(new Set(states.flat()).size, states.flat().length, 'all frames distinct');
  }
});

test('OR-06 orochiFrame stays in [0, count) for any t', () => {
  const ts = [0, 0.001, 0.05, 0.1, 0.33, 0.5, 1, 2.5, 10, 1234.567, 1e9, -1, NaN];
  for (const st of OROCHI_STATES) for (const n of [1, 2, 3, 4]) for (const t of ts) {
    const i = orochiFrame(st, t, n);
    assert.ok(Number.isInteger(i) && i >= 0 && i < n, `${st} t=${t} n=${n} -> ${i}`);
  }
  assert.equal(orochiFrame('swat', 0, 2), 0);
  assert.equal(orochiFrame('swat', 5, 2), 1);
  const tell = new Set(Array.from({ length: 30 }, (_, k) => orochiFrame('tell', k / 30, 3)));
  assert.ok(tell.size > 1, 'tell animates');
});

test('OR-07 deterministic: two builds are pixel-identical', () => {
  for (const px of [1, 2]) {
    const a = all(buildOrochiSprites(px)), b = all(SETS[px]);
    assert.equal(a.length, b.length);
    a.forEach((f, i) => assert.equal(key(f), key(b[i])));
  }
});

test('OR-08 every opaque pixel is in the exported palette; pixels are fully opaque', () => {
  assert.ok(OROCHI_PALETTE_SET.has('#1b2733'));
  for (const px of [1, 2]) for (const f of all(SETS[px])) for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    const a = f.rgba[(y * f.w + x) * 4 + 3];
    if (a === 0) continue;
    assert.equal(a, 255);
    assert.ok(OROCHI_PALETTE_SET.has(hexAt(f, x, y)), hexAt(f, x, y));
  }
});

test('OR-09 detailed set is not an upscale: it uses more colours than classic', () => {
  const colours = (set) => { const s = new Set(); for (const f of all(set)) for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (f.has(x, y)) s.add(hexAt(f, x, y)); return s.size; };
  assert.ok(colours(SETS[2]) >= colours(SETS[1]));
  const c = SETS[1].frames.right.idle[0], d = SETS[2].frames.right.idle[0];
  assert.notEqual(key(c.scaled(2)), key(d));
});
