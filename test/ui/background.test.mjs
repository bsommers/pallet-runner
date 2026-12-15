// TC-06: Missing bg.png -> placeholder bg; play continues. Photo backgrounds are optional data
// (plan.md §5); the default stage ships with no bgPath until warehouse photos land.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackground, drawBackground, PLACEHOLDER_COLOR } from '../../src/ui/background.js';

class FakeImage {
  constructor() { this._listeners = {}; }
  addEventListener(type, fn) { (this._listeners[type] ??= []).push(fn); }
  set src(v) { this._src = v; this._fire(); }
  get src() { return this._src; }
  _fire() {
    // Simulate the real network result synchronously: paths that don't exist on disk "error", others "load".
    const ok = this._src && !this._src.includes('missing');
    for (const fn of this._listeners[ok ? 'load' : 'error'] ?? []) fn();
  }
}

function fakeCtx() {
  const calls = [];
  return { calls, fillRect: (...a) => calls.push(['fillRect', ...a]), drawImage: (...a) => calls.push(['drawImage', ...a]), set fillStyle(v) { calls.push(['fillStyle', v]); } };
}

test('TC-06: no bgPath at all -> immediate placeholder, no Image constructed', () => {
  const bg = createBackground(undefined, { ImageCtor: FakeImage });
  assert.equal(bg.failed, true);
  assert.equal(bg.ready, false);
  assert.equal(bg.img, null);
});

test('TC-06: a bgPath pointing at a missing file -> placeholder once the error fires; play is not blocked', () => {
  const bg = createBackground('data/stages/high-bay-bulk-aisle/bg-missing.png', { ImageCtor: FakeImage });
  assert.equal(bg.failed, true);
  assert.equal(bg.ready, false);
  const ctx = fakeCtx();
  drawBackground(ctx, bg, 960, 540);
  assert.deepEqual(ctx.calls[0], ['fillStyle', PLACEHOLDER_COLOR]);
  assert.deepEqual(ctx.calls[1], ['fillRect', 0, 0, 960, 540]);
  assert.ok(!ctx.calls.some((c) => c[0] === 'drawImage'));
});

test('a bgPath that resolves draws the photo, not the placeholder', () => {
  const bg = createBackground('data/stages/high-bay-bulk-aisle/bg.png', { ImageCtor: FakeImage });
  assert.equal(bg.ready, true);
  assert.equal(bg.failed, false);
  const ctx = fakeCtx();
  drawBackground(ctx, bg, 960, 540);
  assert.equal(ctx.calls[0][0], 'drawImage');
});

test('drawBackground never throws even if ctx.drawImage throws (defensive fallback to placeholder)', () => {
  const bg = createBackground('ok.png', { ImageCtor: FakeImage });
  const ctx = { calls: [], fillRect(...a) { this.calls.push(a); }, drawImage() { throw new Error('boom'); }, set fillStyle(v) { this.calls.push(['fillStyle', v]); } };
  assert.doesNotThrow(() => drawBackground(ctx, bg, 960, 540));
  assert.ok(ctx.calls.some((c) => Array.isArray(c) && c[0] === 'fillStyle'));
});
