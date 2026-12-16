// System/integration coverage for plan.md §7 Task 3's test matrix: TC-02 (explicit pin alongside the
// across-seeds coverage in test/system/botplay-contract.test.mjs), TC-05 (idempotent scoreboard -> unlock
// JSON with an injected clock), TC-07 is covered in test/core/unlock-writer.test.mjs (unit-level, same fs
// adapter the CLI below uses).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SRC = path.join(ROOT, 'src');
const imp = (f) => import(pathToFileURL(path.join(SRC, f)).href);

// TC-02: Bot Neo reaches the top under the time limit on seed=1 -> outcome 'cleared' (win:true). Pinned
// explicitly here (the shipped stage, the default cast, exactly seed 1) in addition to the 1..5 seed sweep
// in test/system/botplay-contract.test.mjs, which already covers this but doesn't name TC-02 by id.
test('TC-02: Bot Neo reaches the top on seed=1 under the stage time limit -> cleared', async () => {
  const { createGame } = await imp('sim/game.js'), { createBot } = await imp('sim/autopilot.js');
  const { loadLevel } = await imp('levels/load-node.js'), { DT } = await imp('core/defs.js');
  const level = loadLevel('high-bay-bulk-aisle');
  const g = createGame({ seed: 1, level, castId: 'neo' });
  const bot = createBot({ skill: 1, seed: 1 });
  for (let i = 0; i < 60 / DT && !g.outcome; i++) g.update(DT, bot.decide(g));
  assert.equal(g.outcome?.win, true, `seed 1: outcome=${JSON.stringify(g.outcome)} t=${g.t}`);
  assert.ok(g.t <= (level.timeLimitSec ?? Infinity), 'cleared within the stage time limit');
});

// TC-05: the same seed, run twice to completion ("scoreboard twice"), produces an identical score and, once
// fed through buildUnlock() with the same injected earnedAt, an identical unlock record byte-for-byte
// (JSON.stringify-equal, not just deepEqual, since TC-05 cares about the emitted JSON matching exactly).
test('TC-05: same seed scoreboard twice -> identical score and identical unlock JSON (fixed clock)', async () => {
  const { createGame } = await imp('sim/game.js'), { createBot } = await imp('sim/autopilot.js');
  const { loadLevel } = await imp('levels/load-node.js'), { DT } = await imp('core/defs.js');
  const { buildUnlock, validateUnlock } = await imp('core/cross-progression.js');
  const level = loadLevel('high-bay-bulk-aisle');

  function playOnce() {
    const g = createGame({ seed: 1, level, castId: 'neo' });
    const bot = createBot({ skill: 1, seed: 1 });
    for (let i = 0; i < 60 / DT && !g.outcome; i++) g.update(DT, bot.decide(g));
    return g;
  }

  const a = playOnce(), b = playOnce();
  assert.equal(a.outcome?.win, true); assert.equal(b.outcome?.win, true);
  assert.equal(a.score, b.score, 'deterministic scoreboard: identical score for the same seed');
  assert.equal(a.t, b.t);

  const FIXED_EARNED_AT = '2026-01-01T00:00:00.000Z'; // injected clock: TC-05 must not depend on Date.now()
  const snapA = a.snapshot(), snapB = b.snapshot();
  const ra = buildUnlock({ stageId: snapA.stageId, characterId: snapA.cast.id, score: a.score, seed: 1, earnedAt: FIXED_EARNED_AT });
  const rb = buildUnlock({ stageId: snapB.stageId, characterId: snapB.cast.id, score: b.score, seed: 1, earnedAt: FIXED_EARNED_AT });
  assert.equal(validateUnlock(ra).ok, true);
  assert.equal(JSON.stringify(ra), JSON.stringify(rb), 'identical unlock JSON for the same seed under a fixed clock');
});

// End-to-end via the actual CLI (tools/write-unlock.mjs, the Node-side "botplay/tools" consumer the
// acceptance criteria asks for): run it twice with the same seed/earnedAt and diff the printed records.
test('tools/write-unlock.mjs: seed=1 clears and emits an identical unlock record across two runs (--earned-at fixed)', () => {
  const run = () => spawnSync(process.execPath, [
    path.join(ROOT, 'tools/write-unlock.mjs'), '--level', 'high-bay-bulk-aisle', '--seed', '1', '--cast', 'neo',
    '--out', 'out/unlocks', '--earned-at', '2026-01-01T00:00:00.000Z',
  ], { encoding: 'utf8', cwd: ROOT, timeout: 60000 });
  const a = run(), b = run();
  assert.equal(a.status, 0, a.stdout + a.stderr);
  assert.equal(b.status, 0, b.stdout + b.stderr);
  const lastLine = (out) => out.trim().split('\n').pop();
  assert.equal(lastLine(a.stdout), lastLine(b.stdout), 'same CLI invocation prints an identical unlock record');
  const record = JSON.parse(lastLine(a.stdout));
  assert.equal(record.sourceGame, 'pallet-runner');
  assert.equal(record.key, 'high-bay-bulk-aisle.cleared.neo');
  assert.equal(record.kind, 'cosmetic');
});

test('tools/write-unlock.mjs: unknown level exits 2, not a crash', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/write-unlock.mjs'), '--level', 'does-not-exist'], { encoding: 'utf8', cwd: ROOT, timeout: 30000 });
  assert.equal(r.status, 2, r.stdout + r.stderr);
});
