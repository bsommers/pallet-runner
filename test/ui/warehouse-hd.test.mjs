// Detailed warehouse backdrop (src/ui/warehouse-hd.js). WD-01 paints the whole canvas first and never throws on a
// plain recording ctx, WD-02 deterministic (same calls every time: no Math.random), WD-03 sign text is only aisle
// numbers (generic warehouse: no store names on the public site), WD-04 racking is veiled so the play field reads
// first, WD-05 the cached path renders once per size and blits every frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import { paintWarehouseHd, drawWarehouseHd, FADE, WAREHOUSE_HD } from '../../src/ui/warehouse-hd.js';

function recCtx() {
  const calls = [];
  const rec = (name) => (...a) => { calls.push([name, ...a]); };
  const ctx = { calls, globalAlpha: 1, lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'alphabetic' };
  for (const n of ['fillRect', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'fill', 'stroke', 'fillText', 'drawImage', 'scale']) ctx[n] = rec(n);
  ctx.createLinearGradient = (...a) => { calls.push(['gradient', ...a]); return { addColorStop: rec('stop') }; };
  for (const k of ['fillStyle', 'strokeStyle']) {
    let v = ''; Object.defineProperty(ctx, k, { get: () => v, set: (x) => { v = x; calls.push([k, typeof x === 'string' ? x : 'gradient']); } });
  }
  return ctx;
}

test('WD-01 paints the full canvas first and runs on a plain ctx', () => {
  const ctx = recCtx();
  paintWarehouseHd(ctx, 960, 540);
  const first = ctx.calls.findIndex((c) => c[0] === 'fillRect');
  assert.deepEqual(ctx.calls[first], ['fillRect', 0, 0, 960, 540]);
  assert.equal(ctx.calls[first - 1][1], WAREHOUSE_HD.wall);
  assert.ok(ctx.calls.length > 500, 'detailed: lots of drawing');
  assert.equal(ctx.globalAlpha, 1, 'alpha restored');
});

test('WD-02 deterministic', () => {
  const a = recCtx(), b = recCtx();
  paintWarehouseHd(a, 960, 540); paintWarehouseHd(b, 960, 540);
  assert.deepEqual(a.calls, b.calls);
});

test('WD-03 sign text is aisle numbers only', () => {
  const ctx = recCtx();
  paintWarehouseHd(ctx, 960, 540);
  const texts = ctx.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
  assert.ok(texts.length >= 3);
  for (const t of texts) assert.match(t, /^\d{1,3}$/);
});

test('WD-04 racking is veiled', () => {
  assert.ok(FADE >= 0.35 && FADE <= 0.7);
  const ctx = recCtx(); let veiled = false;
  const orig = ctx.fillRect;
  ctx.fillRect = (...a) => { if (ctx.globalAlpha === FADE && a[2] === 960) veiled = true; orig(...a); };
  paintWarehouseHd(ctx, 960, 540);
  assert.ok(veiled);
});

test('WD-05 cached render: painted once per size, blitted each frame', () => {
  let made = 0;
  class FakeCanvas { constructor(w, h) { made++; this.width = w; this.height = h; this.ctx = recCtx(); } getContext() { return this.ctx; } }
  const ctx = recCtx();
  for (let i = 0; i < 3; i++) drawWarehouseHd(ctx, 960, 540, {}, { Canvas: FakeCanvas });
  assert.equal(made, 1);
  const blits = ctx.calls.filter((c) => c[0] === 'drawImage');
  assert.equal(blits.length, 3);
  assert.deepEqual(blits[0].slice(2), [0, 0, 960, 540]);
  const plain = recCtx(); drawWarehouseHd(plain, 960, 540, {}, { Canvas: undefined });
  assert.ok(plain.calls.some((c) => c[0] === 'fillText'), 'no OffscreenCanvas: paints directly');
});
