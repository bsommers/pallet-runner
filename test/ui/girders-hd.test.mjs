// Detailed girders and ladders (src/ui/girders-hd.js). GH-01 a girder draws only inside its tier box,
// GH-02 it is painted blue with caution stripes at both ends, GH-03 a ladder spans exactly top..bottom inside its
// rails, GH-04 short tiers skip the stripes and still stay in the box, GH-05 a drum stop lip draws in its box.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawGirderHd, drawLadderHd, drawStopHd, GIRDER_HD } from '../../src/ui/girders-hd.js';
import { GIRDER_DEPTH, STOP_W, STOP_H } from '../../src/ui/warehouse.js';

function recCtx() {
  const rects = [], lines = [];
  return {
    rects, lines, fillStyle: '', strokeStyle: '', lineWidth: 1,
    fillRect(x, y, w, h) { rects.push({ x, y, w, h, c: this.fillStyle }); },
    beginPath() {}, stroke() {},
    moveTo(x, y) { lines.push([x, y]); }, lineTo(x, y) { lines.push([x, y]); },
  };
}
const EPS = 1e-9;
function inBox(ctx, tier) {
  for (const r of ctx.rects) {
    assert.ok(r.w > 0 && r.h > 0, `empty rect ${JSON.stringify(r)}`);
    assert.ok(r.x >= tier.x - EPS && r.x + r.w <= tier.x + tier.width + EPS, `rect x ${r.x}+${r.w}`);
    assert.ok(r.y >= tier.y - EPS && r.y + r.h <= tier.y + GIRDER_DEPTH + EPS, `rect y ${r.y}+${r.h}`);
  }
  for (const [x, y] of ctx.lines) assert.ok(x >= tier.x && x <= tier.x + tier.width && y >= tier.y && y <= tier.y + GIRDER_DEPTH);
}

test('GH-01 a girder draws only inside its tier box', () => {
  for (const tier of [{ x: 160, y: 300, width: 533 }, { x: 0, y: 490, width: 960 }, { x: 37.5, y: 101, width: 211 }]) {
    const ctx = recCtx(); drawGirderHd(ctx, tier); assert.ok(ctx.rects.length > 0); inBox(ctx, tier);
  }
});

test('GH-02 painted blue, caution stripes at both ends', () => {
  const tier = { x: 160, y: 300, width: 533 }, ctx = recCtx();
  drawGirderHd(ctx, tier);
  assert.ok(ctx.rects.some((r) => r.c === GIRDER_HD.blue && r.w === tier.width));
  const plates = ctx.rects.filter((r) => r.c === GIRDER_HD.caution);
  assert.deepEqual(plates.map((r) => r.x), [tier.x, tier.x + tier.width - plates[0].w]);
  assert.ok(ctx.rects.some((r) => r.c === GIRDER_HD.cautionDark));
});

test('GH-03 a ladder spans exactly top..bottom', () => {
  const ctx = recCtx(), l = { x: 400, top: 320, bottom: 480 };
  drawLadderHd(ctx, l);
  for (const r of ctx.rects) {
    assert.ok(r.y >= l.top && r.y + r.h <= l.bottom, `rect y ${r.y}+${r.h}`);
    assert.ok(r.x >= l.x - 8 && r.x + r.w <= l.x + 8, `rect x ${r.x}+${r.w}`);
  }
  const rails = ctx.rects.filter((r) => r.c === GIRDER_HD.rail);
  assert.equal(rails.length, 2);
  for (const r of rails) assert.equal(r.h, l.bottom - l.top);
  assert.ok(ctx.rects.filter((r) => r.c === GIRDER_HD.rung).length >= 10);
});

test('GH-04 short tiers skip the stripes and stay in the box', () => {
  const tier = { x: 50, y: 200, width: 14 }, ctx = recCtx();
  drawGirderHd(ctx, tier); inBox(ctx, tier);
  assert.ok(!ctx.rects.some((r) => r.c === GIRDER_HD.caution));
});

test('GH-05 a drum stop lip draws only in its box, on the walking surface', () => {
  for (const side of [-1, 1]) {
    const st = { x: 868, y: 480, side }, ctx = recCtx();
    drawStopHd(ctx, st);
    assert.ok(ctx.rects.some((r) => r.c === GIRDER_HD.caution));
    for (const r of ctx.rects) assert.ok(r.x >= st.x && r.x + r.w <= st.x + STOP_W && r.y >= st.y - STOP_H && r.y + r.h <= st.y, JSON.stringify(r));
  }
});
