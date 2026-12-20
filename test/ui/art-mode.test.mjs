// Art detail modes (src/ui/art-mode.js). AM-01 URL param beats setting, unknown -> classic, AM-02 F2 cycles
// through every mode, AM-03 applyArtMode sizes the canvas backing store per mode and is idempotent,
// AM-04 every mode has runner sprites for each cast member and drum sprites for each catalog drum,
// AM-05 every mode draws sprites at the same game size (detailed = more pixels, not bigger sprites),
// AM-06 the art set is cached per mode.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ART_MODES, ART_CHOICES, DEFAULT_ART, LOGICAL_W, LOGICAL_H, resolveArtMode, nextArtMode, applyArtMode, getArtSet } from '../../src/ui/art-mode.js';
import { DEFAULT_CAST } from '../../src/core/cast.js';

const MODES = Object.keys(ART_MODES);

test('AM-01 mode resolution: param, then setting, then classic', () => {
  assert.equal(resolveArtMode({ param: 'detailed', setting: 'classic' }), 'detailed');
  assert.equal(resolveArtMode({ param: null, setting: 'detailed' }), 'detailed');
  assert.equal(resolveArtMode({ param: 'bogus', setting: 'nope' }), DEFAULT_ART);
  assert.equal(resolveArtMode({ param: '__proto__' }), DEFAULT_ART);
  assert.equal(resolveArtMode(), 'classic');
  assert.deepEqual(ART_CHOICES.map(([id]) => id), MODES);
});

test('AM-02 F2 cycles through every mode and wraps', () => {
  const seen = []; let m = MODES[0];
  for (let i = 0; i < MODES.length; i++) { seen.push(m); m = nextArtMode(m); }
  assert.deepEqual(seen, MODES);
  assert.equal(m, MODES[0]);
});

test('AM-03 applyArtMode sizes the canvas backing store', () => {
  const sets = [];
  const canvas = { _w: 960, _h: 540, get width() { return this._w; }, set width(v) { sets.push('w'); this._w = v; }, get height() { return this._h; }, set height(v) { sets.push('h'); this._h = v; } };
  assert.equal(applyArtMode(canvas, 'classic'), 1);
  assert.deepEqual(sets, [], 'already classic size: no resize (a resize clears the canvas)');
  assert.equal(applyArtMode(canvas, 'detailed'), 2);
  assert.equal(canvas.width, LOGICAL_W * 2); assert.equal(canvas.height, LOGICAL_H * 2);
  assert.equal(applyArtMode(canvas, 'bogus'), 1);
  assert.equal(canvas.width, LOGICAL_W);
});

test('AM-04 every mode has sprites for the whole cast and every drum', () => {
  for (const id of MODES) {
    const a = getArtSet(id);
    for (const m of DEFAULT_CAST.members) assert.ok(a.runner.sprites[m.id], `${id}: runner ${m.id}`);
    for (const d of ['pill-drum-a', 'pill-drum-b']) assert.ok(a.drum.sprites[d]?.length > 0, `${id}: ${d}`);
    for (const k of ['backdrop', 'girder', 'ladder']) assert.equal(typeof a.scene[k], 'function', `${id}: scene.${k}`);
  }
});

test('AM-05 sprites keep their game size in every mode', () => {
  const base = getArtSet('classic');
  const size = (a) => ({ rw: a.runner.w / a.runner.px, rf: (a.runner.foot + 1) / a.runner.px, ds: a.drum.size / a.drum.px, df: (a.drum.foot + 1) / a.drum.px });
  for (const id of MODES) {
    const a = getArtSet(id), s = size(a), b = size(base);
    for (const k of Object.keys(b)) assert.ok(Math.abs(s[k] - b[k]) <= 1, `${id}.${k}: ${s[k]} vs ${b[k]}`);
    assert.ok(Number.isInteger(a.runner.px) && a.runner.px >= 1 && a.runner.px <= ART_MODES[id].scale);
  }
});

test('AM-06 art sets are built once per mode', () => {
  for (const id of MODES) assert.equal(getArtSet(id), getArtSet(id));
  assert.equal(getArtSet('bogus'), getArtSet('classic'));
});
