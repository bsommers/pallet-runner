// Hazard contact + cast selection semantics in src/sim/game.js (plan.md §7 Task 2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, initState, step } from '../../src/sim/game.js';
import { DT } from '../../src/core/defs.js';

// A tiny one-tier stage with a single drum parked exactly on the player's start square (x=40, the
// bottom tier's spawn point computed by initState), so a single update() tick is an immediate, deterministic
// contact — no need to walk a bot into it first.
function stageWithDrumAtStart(portOverrides = {}) {
  return {
    id: 'contact-rig', title: 'Contact Rig', tiers: [
      { id: 'a', y: 400, x: 0, width: 200, spawnPorts: [{ hazardId: 'pill-drum-a', x: 40, dir: 1, range: [0, 200], ...portOverrides }] },
      { id: 'b', y: 200, x: 0, width: 200 },
    ],
    ladders: [{ fromTier: 'a', toTier: 'b', x: 100 }],
    hazards: ['pill-drum-a'],
    goal: { kind: 'reach-top', tierId: 'b' },
  };
}

test('snapshot exposes hazards and cast info for rendering/bot use', () => {
  const g = createGame({ level: stageWithDrumAtStart() });
  const s = g.snapshot();
  assert.equal(s.hazards.length, 1);
  assert.equal(s.hazards[0].kind, 'pill-drum');
  assert.equal(s.cast.id, 'neo');
});

test('Neo (no charges, no smash) dies on drum contact', () => {
  const g = createGame({ level: stageWithDrumAtStart(), castId: 'neo' });
  g.update(DT, { dx: 0, dy: 0 });
  assert.equal(g.outcome?.win, false);
  assert.equal(g.outcome?.reason, 'hazard');
});

test('Kiko absorbs one hit with a stun charge instead of dying', () => {
  const g = createGame({ level: stageWithDrumAtStart(), castId: 'kiko' });
  assert.equal(g.snapshot().cast.stunCharges, 1);
  g.update(DT, { dx: 0, dy: 0 });
  assert.equal(g.outcome, null); // survived via the stun charge
  assert.equal(g.snapshot().cast.stunCharges, 0);
  assert.equal(g.snapshot().player.stunned, true);
});

test('Benkai auto-smashes a smashable drum harmlessly and keeps going', () => {
  const g = createGame({ level: stageWithDrumAtStart(), castId: 'benkai' });
  g.update(DT, { dx: 0, dy: 0 });
  assert.equal(g.outcome, null);
  assert.equal(g.snapshot().hazards.length, 0); // smashed drum is removed from the (non-dead) snapshot list
});

test('Benkai does NOT auto-smash a non-smashable drum (still dies)', () => {
  const stage = stageWithDrumAtStart();
  stage.hazards = ['pill-drum-b'];
  stage.tiers[0].spawnPorts[0].hazardId = 'pill-drum-b';
  const g = createGame({ level: stage, castId: 'benkai' });
  g.update(DT, { dx: 0, dy: 0 });
  assert.equal(g.outcome?.reason, 'hazard');
});

test('climbing a ladder is a safe zone: a drum overlapping the player mid-climb never kills', () => {
  const s = initState(stageWithDrumAtStart(), 1, 'neo');
  // Force the player into climb mode, overlapping the (still alive) hazard, and step: contact checks are
  // gated on body.mode === 'ground' in src/sim/game.js, so this must never produce an outcome.
  const ladder = s.ladders[0];
  Object.assign(s.body, { mode: 'climb', ladder, x: ladder.x, y: (ladder.top + ladder.bottom) / 2, vx: 0, vy: 0 });
  s.hazards[0].x = s.body.x; s.hazards[0].y = s.body.y; s.hazards[0].st.minX = s.body.x; s.hazards[0].st.maxX = s.body.x; s.hazards[0].vx = 0;
  step(s, DT, { dx: 0, dy: -1 });
  assert.equal(s.outcome, null, 'a drum must not kill the player while climbing');
});

test('cast climbMul/jumpMul change physics: Kiko jumps higher, Benkai climbs slower than Neo', () => {
  const neo = initState(stageWithDrumAtStart(), 1, 'neo');
  const kiko = initState(stageWithDrumAtStart(), 1, 'kiko');
  const benkai = initState(stageWithDrumAtStart(), 1, 'benkai');
  assert.ok(kiko.cfg.jumpV > neo.cfg.jumpV);
  assert.ok(benkai.cfg.climbSpeed < neo.cfg.climbSpeed);
});

test('an unresolvable hazard id throws at createGame (defence in depth behind TC-04)', () => {
  const bad = stageWithDrumAtStart();
  bad.hazards = ['ghost'];
  bad.tiers[0].spawnPorts[0].hazardId = 'ghost';
  assert.throws(() => createGame({ level: bad }));
});
