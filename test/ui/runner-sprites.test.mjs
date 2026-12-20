import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateSpec } from '../../src/kits/character-kit/index.js';
import { lockPalette } from '../../src/kits/art-kit/index.js';
import {
  RUNNER_SPECS, ANIMS, SPRITE_W, SPRITE_H, FOOT_ROW, OUTLINE, buildRunnerSprites, pickAnim, createRunnerView,
} from '../../src/ui/runner-sprites.js';

const cast = JSON.parse(readFileSync(new URL('../../data/runner-cast.json', import.meta.url), 'utf8'));
const built = buildRunnerSprites();
const opaqueRows = (pb) => { const rows = []; for (let y = 0; y < pb.h; y++) for (let x = 0; x < pb.w; x++) if (pb.has(x, y)) { rows.push(y); break; } return rows; };

test('RS-01 every cast member in data/runner-cast.json has a valid sprite rig', () => {
  for (const m of cast.members) {
    assert.ok(RUNNER_SPECS[m.id], `no rig for ${m.id}`);
    assert.deepEqual(validateSpec(RUNNER_SPECS[m.id]), [], m.id);
  }
});

test('RS-02 each runner has every animation in both facings at the sprite size', () => {
  for (const [id, s] of Object.entries(built)) {
    for (const a of ANIMS) {
      for (const side of ['right', 'left']) {
        assert.ok(s[side][a]?.length > 0, `${id} ${side} ${a}`);
        for (const f of s[side][a]) assert.deepEqual([f.w, f.h], [SPRITE_W, SPRITE_H], `${id} ${a}`);
      }
      assert.equal(s.left[a].length, s.right[a].length);
    }
  }
});

test('RS-03 every pixel is in the runner palette plus the outline (palette lock)', () => {
  for (const [id, spec] of Object.entries(RUNNER_SPECS)) {
    const lock = lockPalette({ ...spec.palette, outline: OUTLINE }); // humanoidSpec puts the stun star in the palette
    for (const a of ANIMS) for (const f of built[id].right[a]) assert.deepEqual(lock.offenders(f), [], `${id} ${a}`);
  }
});

test('RS-04 feet stand on FOOT_ROW and the outline keeps a bottom margin', () => {
  for (const [id, s] of Object.entries(built)) {
    for (const f of [...s.right.idle, ...s.right.run]) {
      const rows = opaqueRows(f);
      assert.equal(Math.max(...rows), FOOT_ROW + 1, `${id}: outline sits one row under the feet`);
    }
  }
});

test('RS-05 the left set mirrors the right set pixel for pixel', () => {
  const r = built.neo.right.idle[0], l = built.neo.left.idle[0];
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) assert.equal(r.has(x, y), l.has(r.w - 1 - x, y));
});

test('RS-06 the build is deterministic and the three runners look different', () => {
  const again = buildRunnerSprites();
  for (const id of Object.keys(built)) assert.deepEqual(Buffer.from(again[id].right.run[1].rgba), Buffer.from(built[id].right.run[1].rgba));
  const ids = Object.keys(built), sig = (id) => Buffer.from(built[id].right.idle[0].rgba).toString('base64');
  assert.equal(new Set(ids.map(sig)).size, ids.length);
});

test('RS-07 pickAnim maps player state to an animation', () => {
  assert.equal(pickAnim({ mode: 'ground', stunned: true }, 3), 'stun');
  assert.equal(pickAnim({ mode: 'climb' }, 0), 'climb');
  assert.equal(pickAnim({ mode: 'air' }, 0), 'jump');
  assert.equal(pickAnim({ mode: 'ground' }, 2), 'run');
  assert.equal(pickAnim({ mode: 'ground' }, 0), 'idle');
});

test('RS-08 runner view tracks facing and only advances climb frames while moving', () => {
  const v = createRunnerView();
  v.update({ x: 100, y: 200, mode: 'ground' }, 0.1);
  assert.equal(v.update({ x: 98, y: 200, mode: 'ground' }, 0.1).facing, 'left');
  assert.equal(v.update({ x: 98, y: 200, mode: 'ground' }, 0.1).facing, 'left', 'standing still keeps the last facing');
  const run = v.update({ x: 101, y: 200, mode: 'ground' }, 0.1);
  assert.deepEqual([run.anim, run.facing], ['run', 'right']);
  const c0 = v.update({ x: 101, y: 200, mode: 'climb' }, 0.2).index;
  assert.equal(v.update({ x: 101, y: 200, mode: 'climb' }, 0.2).index, c0, 'holding still on a ladder freezes the frame');
  assert.notEqual(v.update({ x: 101, y: 190, mode: 'climb' }, 0.2).index, c0, 'climbing advances');
  v.reset();
  assert.deepEqual(v.update({ x: 0, y: 0, mode: 'ground' }, 0), { anim: 'idle', facing: 'right', index: 0 });
});
