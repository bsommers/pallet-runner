// Shogun Orochi boss fight (src/sim/boss.js + its wiring in src/sim/game.js). BS-01..12.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoss, stepBoss, stepSwatDrums, bopBoss, bossPhase, validateBoss, OROCHI_PHASES, BOSS_W } from '../../src/sim/boss.js';
import { createGame, initState, step } from '../../src/sim/game.js';
import { createBot } from '../../src/sim/autopilot.js';
import { BOSS_STAGE, STAGES, DEFAULT_STAGE, validateLevel, sortedTiers } from '../../src/levels/level.js';
import { loadLevel } from '../../src/levels/load-node.js';
import { DT } from '../../src/core/defs.js';

const tiers = sortedTiers(BOSS_STAGE);
const roost = tiers.find((t) => t.id === 'roost');
const far = { x: 900, y: 480 }; // player on the ground, nowhere near him

function runUntil(b, state, ctx, maxSec = 10) {
  for (let t = 0; t < maxSec && b.state !== state; t += DT) stepBoss(b, DT, ctx);
  return b.state;
}

test('BS-01 the bundled boss stage equals data/stages/orochi-roost.json and validates', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(BOSS_STAGE)), loadLevel('orochi-roost'));
  assert.deepEqual(validateLevel(BOSS_STAGE), { ok: true, errors: [] });
  assert.deepEqual(STAGES.map((s) => s.id), [DEFAULT_STAGE.id, BOSS_STAGE.id]);
});

test('BS-02 a defeat-boss goal without a boss, or a bad boss block, is rejected', () => {
  const { boss, ...noBoss } = BOSS_STAGE;
  assert.ok(validateLevel(noBoss).errors.some((e) => /needs a boss/.test(e)));
  assert.ok(validateLevel({ ...BOSS_STAGE, boss: { ...boss, kind: 'dragon' } }).errors.some((e) => /boss.kind/.test(e)));
  assert.ok(validateLevel({ ...BOSS_STAGE, boss: { ...boss, tierId: 'nope' } }).errors.some((e) => /boss.tierId/.test(e)));
  assert.ok(validateBoss({ ...boss, perches: [100, 580] }, tiers).some((e) => /perches must sit/.test(e)));
  assert.ok(validateBoss({ ...boss, hp: 4 }, tiers).some((e) => /boss.hp/.test(e)));
  assert.deepEqual(validateBoss(boss, tiers), []);
});

test('BS-03 he loops idle -> tell -> swat -> recover -> idle, emitting tell and swat once each', () => {
  const b = createBoss(BOSS_STAGE.boss, tiers), drums = [], ctx = { player: far, tiers, drums }, seen = [], evs = [];
  for (let t = 0; t < 5; t += DT) {
    evs.push(...stepBoss(b, DT, ctx));
    if (seen.at(-1) !== b.state) seen.push(b.state);
  }
  assert.deepEqual(seen.slice(0, 5), ['idle', 'tell', 'swat', 'recover', 'idle']);
  assert.ok(evs.indexOf('tell') < evs.indexOf('swat'));
  assert.equal(drums.length, 1, 'one drum per swat');
});

test('BS-04 phase 1 swats toward the nearer roost edge; later phases aim at a player on the roost', () => {
  const b = createBoss(BOSS_STAGE.boss, tiers), drums = [];
  runUntil(b, 'recover', { player: { x: 600, y: roost.y }, tiers, drums });
  assert.equal(drums[0].dir, -1, 'perch 360 is nearer the left edge (300)');
  const b2 = createBoss(BOSS_STAGE.boss, tiers), d2 = [];
  bopBoss(b2); runUntil(b2, 'idle', { player: far, tiers, drums: d2 }); // hurt -> other perch
  assert.equal(b2.x, BOSS_STAGE.boss.perches[1]);
  runUntil(b2, 'recover', { player: { x: 400, y: roost.y }, tiers, drums: d2 });
  assert.equal(d2[0].dir, -1, 'aimed left at the player even though the right edge is nearer');
});

test('BS-05 swatted drums zigzag down the tiers and are removed after leaving the lowest one', () => {
  const drums = [{ x: 310, y: roost.y, w: 14, h: 12, dir: -1, speed: 120, vy: 0, falling: false, dist: 0, dead: false }];
  const ys = new Set();
  let t = 0;
  for (; t < 40 && drums.length; t += DT) { stepSwatDrums(drums, DT, tiers); if (drums[0] && !drums[0].falling) ys.add(drums[0].y); }
  assert.deepEqual([...ys].sort((a, b) => a - b), [170, 280, 380, 480].filter((y) => ys.has(y)));
  assert.ok(ys.has(280) && ys.has(480), `visited ${[...ys]}`);
  assert.equal(drums.length, 0, 'gone off the bottom');
});

test('BS-06 he holds the swat while maxDrums are already rolling', () => {
  const b = createBoss(BOSS_STAGE.boss, tiers), P = OROCHI_PHASES[0];
  const drums = Array.from({ length: P.maxDrums }, () => ({ dead: false }));
  for (let t = 0; t < 5; t += DT) stepBoss(b, DT, { player: far, tiers, drums: [...drums] });
  assert.equal(b.state, 'idle');
});

test('BS-07 bops step the phase; hp 0 is defeated and he stops acting', () => {
  const b = createBoss(BOSS_STAGE.boss, tiers);
  assert.equal(bossPhase(b), 1);
  assert.equal(bopBoss(b), false); assert.equal(bossPhase(b), 2); assert.equal(b.state, 'hurt');
  assert.equal(bopBoss(b), false); assert.equal(bossPhase(b), 3);
  assert.equal(bopBoss(b), true); assert.equal(b.state, 'defeated');
  assert.deepEqual(stepBoss(b, 1, { player: far, tiers, drums: [] }), []);
});

/** Game on the boss stage with the player standing on the roost at x and Orochi forced into `state`. */
function roostGame(x, state, castId) {
  const s = initState(BOSS_STAGE, 1, castId);
  Object.assign(s.body, { x, y: roost.y, mode: 'ground', vx: 0, vy: 0 });
  s.boss.state = state; s.boss.st = 0;
  return s;
}

test('BS-08 a strike while he recovers is a bop; merely touching him then does nothing', () => {
  const touch = roostGame(360 + BOSS_W / 2, 'recover');
  step(touch, DT, {});
  assert.equal(touch.boss.hp, 3); assert.equal(touch.outcome, null);
  const s = roostGame(360 + 40, 'recover');
  s.facing = -1;
  const ev = step(s, DT, { attackPressed: true });
  assert.ok(ev.includes('bop')); assert.equal(s.boss.hp, 2); assert.equal(s.outcome, null);
});

test('BS-09 touching him while idle, telling or swatting kills; Kiko spends a stun charge and is knocked back', () => {
  for (const st of ['idle', 'tell', 'swat']) {
    const s = roostGame(360 + 10, st, 'neo');
    step(s, DT, {});
    assert.deepEqual(s.outcome, { win: false, reason: 'boss' }, st);
  }
  const k = roostGame(360 + 10, 'tell', 'kiko'), x0 = k.body.x, charges = k.stunCharges;
  assert.ok(charges > 0);
  step(k, DT, {});
  assert.equal(k.outcome, null); assert.equal(k.stunCharges, charges - 1); assert.ok(k.body.x > x0 + 20);
});

test('BS-10 the third bop wins with reason boss-defeated; reaching the roost alone does not', () => {
  const s = roostGame(470, 'idle');
  step(s, DT, {});
  assert.equal(s.outcome, null, 'standing on the boss tier is not a win');
  s.boss.hp = 1; s.boss.state = 'recover';
  s.strikeCd = 0; s.body.x = s.boss.x + 20; s.facing = -1;
  const ev = step(s, DT, { attackPressed: true });
  assert.deepEqual(s.outcome, { win: true, reason: 'boss-defeated' }); assert.ok(ev.includes('win')); assert.ok(s.score > 0);
});

test('BS-11 snapshot carries the boss view and swatted drums as hazards', () => {
  const g = createGame({ level: BOSS_STAGE });
  for (let i = 0; i < 4 / DT; i++) g.update(DT, {});
  const s = g.snapshot();
  assert.equal(s.goalKind, 'defeat-boss');
  assert.equal(s.boss.kind, 'orochi'); assert.equal(s.boss.hp, 3); assert.equal(s.boss.phase, 1);
  assert.ok(s.hazards.some((h) => h.kind === 'swat-drum' && h.range === null));
  assert.equal(createGame({}).snapshot().boss.hp, 2, 'the aisle has a shorter fight');
});

test('BS-12 the bot beats Orochi with every runner, deterministically', () => {
  for (const castId of ['neo', 'kiko', 'benkai']) {
    const runs = [1, 2].map(() => {
      const g = createGame({ level: BOSS_STAGE, castId }), bot = createBot({ seed: 1 });
      for (let i = 0; i < BOSS_STAGE.timeLimitSec / DT && !g.outcome; i++) g.update(DT, bot.decide(g));
      return { outcome: g.outcome, t: g.t };
    });
    assert.deepEqual(runs[0].outcome, { win: true, reason: 'boss-defeated' }, castId);
    assert.deepEqual(runs[0], runs[1]);
  }
});

test('BS-13 a strike breaks a tan drum ahead, not a red one, and not from a ladder', () => {
  const drum = (smashable) => ({ x: 430, y: roost.y, w: 14, h: 12, dir: -1, speed: 0, vy: 0, falling: false, dist: 0, smashable, dead: false });
  for (const [smashable, mode, broken] of [[true, 'ground', true], [false, 'ground', false], [true, 'climb', false]]) {
    const s = roostGame(400, 'idle'), d = drum(smashable);
    s.body.mode = mode; s.swatDrums = [d];
    if (mode === 'climb') s.body.ladder = s.ladders[0];
    step(s, DT, { attackPressed: true });
    assert.equal(d.dead, broken, `${smashable} ${mode}`);
  }
});
