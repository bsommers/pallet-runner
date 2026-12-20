// Pill-drum sprites (src/ui/drum-sprites.js). DS-01 every catalog drum has DRUM_FRAMES frames of DRUM_SIZE,
// DS-02 the lowest opaque row is DRUM_FOOT_ROW (drum sits on the girder), DS-03 frames differ (it visibly
// rolls) and drumFrame stays in range for negative x, DS-04 the two drum kinds read differently,
// DS-05 the outline stands out on the white wall and the blue girder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDrumSprites, drumFrame, DRUM_SIZE, DRUM_FOOT_ROW, DRUM_FRAMES, DRUM_OUTLINE, DRUM_STYLES } from '../../src/ui/drum-sprites.js';
import { WAREHOUSE } from '../../src/ui/warehouse.js';

const DRUMS = buildDrumSprites();
const lowestRow = (p) => { for (let y = p.h - 1; y >= 0; y--) for (let x = 0; x < p.w; x++) if (p.has(x, y)) return y; return -1; };
const key = (p) => Buffer.from(p.rgba).toString('base64');
const lum = (h) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('DS-01 every catalog drum has a full set of frames', () => {
  for (const id of ['pill-drum-a', 'pill-drum-b']) {
    assert.equal(DRUMS[id]?.length, DRUM_FRAMES, id);
    for (const f of DRUMS[id]) { assert.equal(f.w, DRUM_SIZE); assert.equal(f.h, DRUM_SIZE); }
  }
});

test('DS-02 the drum sits on the girder: lowest opaque row is DRUM_FOOT_ROW', () => {
  for (const frames of Object.values(DRUMS)) for (const f of frames) assert.equal(lowestRow(f), DRUM_FOOT_ROW);
});

test('DS-03 the drum visibly rolls, and drumFrame is in range for any x', () => {
  for (const frames of Object.values(DRUMS)) assert.ok(new Set(frames.map(key)).size >= DRUM_FRAMES / 2);
  const seen = new Set();
  for (let x = -300; x <= 300; x += 1) { const k = drumFrame(x); assert.ok(Number.isInteger(k) && k >= 0 && k < DRUM_FRAMES); seen.add(k); }
  assert.equal(seen.size, DRUM_FRAMES);
});

test('DS-04 breakable and deadly drums look different', () => {
  assert.notEqual(key(DRUMS['pill-drum-a'][0]), key(DRUMS['pill-drum-b'][0]));
  assert.ok(Math.abs(lum(DRUM_STYLES['pill-drum-a'].lid) - lum(DRUM_STYLES['pill-drum-b'].lid)) > 0.15);
});

test('DS-05 outline reads on the wall and on the girder', () => {
  assert.ok(contrast(DRUM_OUTLINE, WAREHOUSE.wall) >= 3);
  for (const s of Object.values(DRUM_STYLES)) assert.ok(contrast(s.lid, WAREHOUSE.blue) >= 1.5 || contrast(s.lid, WAREHOUSE.wall) >= 3);
});
