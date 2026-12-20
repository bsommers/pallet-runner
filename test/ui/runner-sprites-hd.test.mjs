// Detailed (2x) runner sprites (src/ui/runner-sprites-hd.js). HD-01 same cast, animations and frame counts as
// the classic set, HD-02 frames are HD_SIZE and nothing but outline touches the border (no clipped art),
// HD-03 feet land on the classic foot line in game space, HD-04 left frames mirror right frames,
// HD-05 more detail than classic (more colours per frame), HD-06 each runner keeps its classic key colours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHdRunnerSprites, HD_RUNNER_SPECS, HD_SIZE, HD_FOOT_ROW, HD_PX } from '../../src/ui/runner-sprites-hd.js';
import { buildRunnerSprites, RUNNER_SPECS, SPRITE_W, FOOT_ROW, OUTLINE } from '../../src/ui/runner-sprites.js';
import { hex } from '../../src/kits/art-kit/index.js';

const HD = buildHdRunnerSprites(), SD = buildRunnerSprites();
const frames = (set) => Object.entries(set.right).flatMap(([a, fr]) => fr.map((f, k) => ({ a, k, f, l: set.left[a][k] })));
const lowest = (f) => { for (let y = f.h - 1; y >= 0; y--) for (let x = 0; x < f.w; x++) if (f.has(x, y)) return y; return -1; };
const colours = (f) => { const s = new Set(); for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (f.has(x, y)) s.add(hex(f.get(x, y))); return s.size; };

test('HD-01 same cast, animations and frame counts as classic', () => {
  assert.deepEqual(Object.keys(HD).sort(), Object.keys(SD).sort());
  for (const id of Object.keys(SD)) for (const [a, fr] of Object.entries(SD[id].right)) assert.equal(HD[id].right[a]?.length, fr.length, `${id}.${a}`);
});

test('HD-02 frames are HD_SIZE with only outline on the border', () => {
  for (const [id, set] of Object.entries(HD)) for (const { a, k, f, l } of frames(set)) for (const g of [f, l]) {
    assert.deepEqual([g.w, g.h], HD_SIZE, `${id}.${a}[${k}]`);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      if ((x === 0 || y === 0 || x === g.w - 1 || y === g.h - 1) && g.has(x, y)) assert.equal(hex(g.get(x, y)), OUTLINE, `${id}.${a}[${k}] clipped at ${x},${y}`);
    }
  }
});

test('HD-03 feet sit on the same game-space line as the classic sprites', () => {
  assert.equal((HD_FOOT_ROW + 1) / HD_PX, FOOT_ROW + 1);
  assert.equal(HD_SIZE[0] / HD_PX, SPRITE_W);
  for (const [id, set] of Object.entries(HD)) for (const a of ['idle', 'run', 'stun']) for (const f of set.right[a]) assert.equal(lowest(f), HD_FOOT_ROW + 1, `${id}.${a}`);
});

test('HD-04 left frames are mirrors of right frames', () => {
  for (const set of Object.values(HD)) for (const { f, l } of frames(set)) {
    for (let y = 0; y < f.h; y += 3) for (let x = 0; x < f.w; x++) assert.equal(f.has(x, y), l.has(f.w - 1 - x, y));
  }
});

test('HD-05 detailed frames carry more colours than classic ones', () => {
  for (const id of Object.keys(SD)) assert.ok(colours(HD[id].right.idle[0]) > colours(SD[id].right.idle[0]) + 4, id);
});

test('HD-06 each runner keeps its classic key colours', () => {
  for (const id of Object.keys(RUNNER_SPECS)) for (const k of ['skin', 'torso', 'legs', 'boot', 'arm']) {
    assert.equal(HD_RUNNER_SPECS[id].palette[k], RUNNER_SPECS[id].palette[k], `${id}.${k}`);
  }
});
