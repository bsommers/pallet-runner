// The botplay contract (docs/BOTPLAY.md), adapted to Pallet Runner's climb stage shape (contracts/stage.schema.json):
// 5 modules, data/stages/ as the stage source of truth, a deterministic bot that clears the shipped stage, and the
// smoke autostart convention. tools/botplay.mjs itself is generic and unaware of the stage shape.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SRC = path.join(ROOT, 'src');
const imp = (f) => import(pathToFileURL(path.join(SRC, f)).href);
const run = (tool, ...a) => spawnSync(process.execPath, [tool, ...a], { encoding: 'utf8', cwd: ROOT, timeout: 120000 });

test('the 5 contract modules exist and export what botplay imports', async () => {
  for (const f of ['levels/load-node.js', 'sim/game.js', 'sim/autopilot.js', 'core/events.js', 'core/defs.js']) assert.ok(fs.existsSync(path.join(SRC, f)), f);
  assert.equal(typeof (await imp('levels/load-node.js')).loadLevel, 'function');
  assert.equal(typeof (await imp('sim/game.js')).createGame, 'function');
  assert.equal(typeof (await imp('sim/autopilot.js')).createBot, 'function');
  assert.equal(typeof (await imp('core/events.js')).createBus, 'function');
  assert.ok((await imp('core/defs.js')).DT > 0);
});

test('data/stages/high-bay-bulk-aisle.json and the browser DEFAULT_STAGE are the same stage', async () => {
  const { loadLevel } = await imp('levels/load-node.js'), { DEFAULT_STAGE } = await imp('sim/game.js');
  assert.deepEqual(JSON.parse(JSON.stringify(DEFAULT_STAGE)), loadLevel('high-bay-bulk-aisle'));
});

test('game is deterministic, cloneable and clone() does not touch the original', async () => {
  const { createGame } = await imp('sim/game.js'), { DT } = await imp('core/defs.js');
  const a = createGame({ seed: 7 }), b = createGame({ seed: 7 });
  for (let i = 0; i < 120; i++) { a.update(DT, { dx: 1, dy: -1 }); b.update(DT, { dx: 1, dy: -1 }); }
  assert.deepEqual(a.snapshot(), b.snapshot());
  const t0 = a.t, c = a.clone(); for (let i = 0; i < 60; i++) c.update(DT, { dx: 1, dy: -1 });
  assert.equal(a.t, t0); assert.ok(c.t > t0);
});

test('ladder-seeking bot clears the shipped stage across seeds and never stalls', async () => {
  const { createGame } = await imp('sim/game.js'), { createBot } = await imp('sim/autopilot.js'), { loadLevel } = await imp('levels/load-node.js'), { DT } = await imp('core/defs.js');
  const level = loadLevel('high-bay-bulk-aisle'), seeds = [1, 2, 3, 4, 5];
  for (const seed of seeds) {
    const g = createGame({ seed, level }), bot = createBot({ skill: 1, seed });
    for (let i = 0; i < 60 / DT && !g.outcome; i++) g.update(DT, bot.decide(g));
    assert.equal(g.outcome?.win, true, `seed ${seed}: outcome=${JSON.stringify(g.outcome)} t=${g.t}`);
  }
});

test('botplay.mjs passes on the shipped stage (exit 0)', () => {
  const r = run(path.join(ROOT, 'tools/botplay.mjs'), '--level', 'high-bay-bulk-aisle', '--seeds', '1,2,3,4,5');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /cleared \d+\/5/);
});

test('verify.mjs fails when botplay exits nonzero (no `|| true`)', () => {
  const v = fs.readFileSync(path.join(ROOT, 'scripts/verify.mjs'), 'utf8');
  assert.doesNotMatch(v, /botplay[^\n]*\|\|\s*true/);
  assert.match(v, /process\.exit\(b\.status\)/);
});

// ---- smoke autostart convention: main.js honours ?autostart=1&seed=N and publishes window.__game ----
test('main.js: ?autostart=1&seed=3 starts without the menu and window.__game advances', async () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: () => noop, set: () => true });
  const canvas = { width: 960, height: 540, getContext: () => ctx };
  let raf = null, menuMade = false;
  const saved = Object.fromEntries(['document', 'location', 'addEventListener', 'requestAnimationFrame', 'window'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  Object.assign(globalThis, { window: globalThis, location: { search: '?autostart=1&seed=3&bot=1' }, addEventListener: noop, requestAnimationFrame: (f) => { raf = f; },
    document: { getElementById: () => canvas, createElement: () => { menuMade = true; return { append: noop, addEventListener: noop, classList: { add: noop } }; }, body: { append: noop } } });
  try {
    await import(pathToFileURL(path.join(SRC, 'main.js')).href + '?autostart-test');
    assert.ok(globalThis.__game, 'window.__game must exist right after autostart');
    assert.equal(globalThis.__game.seed, 3);
    assert.equal(menuMade, false, 'no menu in autostart');
    assert.equal(globalThis.__game.t, 0);
    let now = 0; for (let i = 0; i < 30; i++) { now += 16.7; const f = raf; raf = null; f(now); }
    assert.ok(globalThis.__game.t > 0, 't must advance, got ' + globalThis.__game.t);
    assert.ok(globalThis.__game.ticks > 0);
    assert.equal(typeof globalThis.__game.snapshot().player.x, 'number');
  } finally {
    for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
    delete globalThis.__game;
  }
});
