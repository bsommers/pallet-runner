// Detailed pill-drum sprites (src/ui/drum-sprites-hd.js). DH-01 every drum has DRUM_FRAMES frames of 32x32,
// DH-02 lowest opaque row is HD_DRUM_FOOT_ROW and nothing touches the top or side edges (no clipping),
// DH-03 the drum visibly rolls, DH-04 the lid colour matches the classic set (same hazard reading),
// DH-05 the detailed foot line is the classic one in game units.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHdDrumSprites, HD_DRUM_SIZE, HD_DRUM_FOOT_ROW, HD_DRUM_PX } from '../../src/ui/drum-sprites-hd.js';
import { DRUM_FRAMES, DRUM_STYLES, DRUM_SIZE, DRUM_FOOT_ROW } from '../../src/ui/drum-sprites.js';

const DRUMS = buildHdDrumSprites();
const key = (p) => Buffer.from(p.rgba).toString('base64');
const hexAt = (p, x, y) => { const i = (y * p.w + x) * 4; return '#' + [0, 1, 2].map((k) => p.rgba[i + k].toString(16).padStart(2, '0')).join(''); };
function bounds(p) {
  let x0 = p.w, y0 = p.h, x1 = -1, y1 = -1;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.has(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1 };
}

test('DH-01 every catalog drum has a full set of 32x32 frames', () => {
  for (const id of Object.keys(DRUM_STYLES)) {
    assert.equal(DRUMS[id]?.length, DRUM_FRAMES, id);
    for (const f of DRUMS[id]) { assert.equal(f.w, HD_DRUM_SIZE); assert.equal(f.h, HD_DRUM_SIZE); }
  }
});

test('DH-02 sits on the girder at the foot row, not clipped at the edges', () => {
  for (const frames of Object.values(DRUMS)) for (const f of frames) {
    const b = bounds(f);
    assert.equal(b.y1, HD_DRUM_FOOT_ROW);
    assert.ok(b.y0 > 0 && b.x0 > 0 && b.x1 < HD_DRUM_SIZE - 1, JSON.stringify(b));
  }
});

test('DH-03 the drum visibly rolls', () => {
  for (const frames of Object.values(DRUMS)) assert.equal(new Set(frames.map(key)).size, DRUM_FRAMES);
});

test('DH-04 lid colour matches the classic drum, and the two kinds differ', () => {
  for (const [id, s] of Object.entries(DRUM_STYLES)) {
    const f = DRUMS[id][0], counts = new Map();
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (f.has(x, y)) { const c = hexAt(f, x, y); counts.set(c, (counts.get(c) ?? 0) + 1); }
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
    assert.equal(top, s.lid.toLowerCase(), `${id} dominant colour`);
  }
  assert.notEqual(key(DRUMS['pill-drum-a'][0]), key(DRUMS['pill-drum-b'][0]));
});

test('DH-05 same game size and foot line as the classic drum', () => {
  assert.equal(HD_DRUM_SIZE / HD_DRUM_PX, DRUM_SIZE);
  assert.equal((HD_DRUM_FOOT_ROW + 1) / HD_DRUM_PX, DRUM_FOOT_ROW + 1);
});
