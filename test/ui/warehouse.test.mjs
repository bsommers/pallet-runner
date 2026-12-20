// Warehouse stage art (src/ui/warehouse.js): white interior, blue painted-steel girders, steel ladders.
// WH-01 palette contrast, WH-02 girder stays inside its tier box, WH-03 ladder spans top..bottom,
// WH-04 interior covers the canvas, WH-05 sprite outline reads on the white wall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WAREHOUSE, GIRDER_DEPTH, drawWarehouse, drawGirder, drawLadder } from '../../src/ui/warehouse.js';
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
