// Goal marker sprites (src/ui/goal-sprites.js). GS-01 both densities have GOAL_FRAMES frames of the right size,
// GS-02 the crate sits on the girder (lowest opaque row is the bottom row) and the pennant waves (frames differ),
// GS-03 goalFrame stays in range, GS-04 goalPos keeps the old placeholder box (x+width-24, y-24, 20x24),
// GS-05 both art sets carry a goal at the same game size.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGoalSprites, goalFrame, goalPos, GOAL_W, GOAL_H, GOAL_FRAMES } from '../../src/ui/goal-sprites.js';
import { getArtSet, ART_MODES } from '../../src/ui/art-mode.js';

const key = (p) => Buffer.from(p.rgba).toString('base64');
const lowestRow = (p) => { for (let y = p.h - 1; y >= 0; y--) for (let x = 0; x < p.w; x++) if (p.has(x, y)) return y; return -1; };

test('GS-01 frames at both densities', () => {
  for (const px of [1, 2]) {
    const g = buildGoalSprites(px);
    assert.equal(g.frames.length, GOAL_FRAMES);
    for (const f of g.frames) { assert.equal(f.w, GOAL_W * px); assert.equal(f.h, GOAL_H * px); }
  }
});

test('GS-02 sits on the girder, pennant waves', () => {
  for (const px of [1, 2]) {
    const g = buildGoalSprites(px);
    for (const f of g.frames) assert.equal(lowestRow(f), f.h - 1);
    assert.ok(new Set(g.frames.map(key)).size >= 2, `px ${px} pennant moves`);
  }
});

test('GS-03 goalFrame is in range for any time', () => {
  const seen = new Set();
  for (let t = -2; t <= 5; t += 0.05) { const k = goalFrame(t); assert.ok(Number.isInteger(k) && k >= 0 && k < GOAL_FRAMES); seen.add(k); }
  assert.equal(seen.size, GOAL_FRAMES);
  assert.equal(goalFrame(undefined), 0);
});

test('GS-04 same box as the old placeholder', () => {
  const tier = { x: 300, y: 160, width: 300 };
  assert.deepEqual(goalPos(tier), { x: 300 + 300 - 24, y: 160 - 24 });
});

test('GS-05 every art mode has a goal at the same game size', () => {
  for (const id of Object.keys(ART_MODES)) {
    const g = getArtSet(id).goal;
    assert.equal(g.w / g.px, GOAL_W); assert.equal(g.h / g.px, GOAL_H);
  }
});
