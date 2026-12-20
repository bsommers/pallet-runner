// Warehouse stage art (src/ui/warehouse.js): white interior, blue painted-steel girders, steel ladders.
// WH-01 palette contrast, WH-02 girder stays inside its tier box, WH-03 ladder spans top..bottom,
// WH-04 interior covers the canvas, WH-05 sprite outline reads on the white wall, WH-06 drum stop lips sit where
// the default stage's drums turn mid-girder (never at a girder end) and draw on the walking surface.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WAREHOUSE, GIRDER_DEPTH, STOP_W, STOP_H, drawWarehouse, drawGirder, drawLadder, drumStops, drawStop } from '../../src/ui/warehouse.js';
import { createGame } from '../../src/sim/game.js';
import { OUTLINE } from '../../src/ui/runner-sprites.js';

const lum = (h) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

function recCtx() {
  const rects = [], lines = [];
  return {
    rects, lines, fillStyle: '', strokeStyle: '', lineWidth: 1,
    fillRect(x, y, w, h) { rects.push({ x, y, w, h, c: this.fillStyle }); },
    beginPath() {}, stroke() {},
    moveTo(x, y) { lines.push([x, y]); }, lineTo(x, y) { lines.push([x, y]); },
  };
}

test('WH-01 girders, ladders and HUD stand out from the white wall', () => {
  for (const k of ['blue', 'blueDark', 'rail', 'hud']) assert.ok(contrast(WAREHOUSE[k], WAREHOUSE.wall) >= 3, `${k} vs wall`);
  assert.ok(lum(WAREHOUSE.wall) > 0.85, 'interior is mostly white');
});

test('WH-02 a girder draws only inside its tier box, top edge = walking surface', () => {
  const tier = { x: 160, y: 300, width: 533 }, ctx = recCtx();
  drawGirder(ctx, tier);
  assert.ok(ctx.rects.length > 0);
  for (const r of ctx.rects) {
    assert.ok(r.x >= tier.x && r.x + r.w <= tier.x + tier.width, `rect x ${r.x}+${r.w}`);
    assert.ok(r.y >= tier.y && r.y + r.h <= tier.y + GIRDER_DEPTH, `rect y ${r.y}+${r.h}`);
  }
  for (const [x, y] of ctx.lines) assert.ok(x >= tier.x && x <= tier.x + tier.width && y >= tier.y && y <= tier.y + GIRDER_DEPTH);
  assert.ok(ctx.rects.some((r) => r.c === WAREHOUSE.blue), 'painted blue');
});

test('WH-03 a ladder spans exactly top..bottom', () => {
  const ctx = recCtx(), l = { x: 400, top: 320, bottom: 480 };
  drawLadder(ctx, l);
  for (const r of ctx.rects) assert.ok(r.y >= l.top && r.y + r.h <= l.bottom);
  assert.equal(ctx.rects.filter((r) => r.c === WAREHOUSE.rail).length, 2);
});

test('WH-04 the interior fills the whole canvas first', () => {
  const ctx = recCtx();
  drawWarehouse(ctx, 960, 540);
  assert.deepEqual(ctx.rects[0], { x: 0, y: 0, w: 960, h: 540, c: WAREHOUSE.wall });
});

test('WH-05 runner outline reads on the white wall', () => {
  assert.ok(contrast(OUTLINE, WAREHOUSE.wall) >= 3);
});

test('WH-06 drum stops mark mid-girder turnarounds and stand on the girder', () => {
  const snap = createGame({ seed: 1 }).snapshot();
  const stops = drumStops(snap.hazards, snap.tiers);
  assert.ok(stops.length >= 1, 'default stage has a drum that turns mid-girder');
  for (const st of stops) {
    const t = snap.tiers.find((k) => k.y === st.y);
    assert.ok(st.x > t.x && st.x + STOP_W < t.x + t.width, 'inside the girder, not at its end');
    const ctx = recCtx(); drawStop(ctx, st);
    for (const r of ctx.rects) assert.ok(r.x >= st.x && r.x + r.w <= st.x + STOP_W && r.y >= st.y - STOP_H && r.y + r.h <= st.y);
  }
  // A drum whose range is the whole girder gets no stops; one with no range is skipped.
  const t = { x: 40, y: 480, width: 880 };
  assert.deepEqual(drumStops([{ x: 100, y: 480, range: [40, 920] }, { x: 100, y: 480, range: null }], [t]), []);
  assert.deepEqual(drumStops([{ x: 700, y: 480, range: [700, 860] }], [t]).map((s) => s.side), [-1, 1]);
});
