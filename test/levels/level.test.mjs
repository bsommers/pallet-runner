// Stage contract tests (contracts/stage.schema.json). TC-01: happy path. TC-03: boundary (zero-width girder).
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateLevel, stageToWorld, DEFAULT_STAGE } from '../../src/levels/level.js';

function validStage() {
  return JSON.parse(JSON.stringify({
    id: 'high-bay-bulk-aisle', title: 'High-Bay Bulk Aisle',
    tiers: [
      { id: 'ground', y: 480, x: 40, width: 880 },
      { id: 'mid', y: 320, x: 120, width: 400 },
      { id: 'top', y: 160, x: 300, width: 300 },
    ],
    ladders: [
      { fromTier: 'ground', toTier: 'mid', x: 300 },
      { fromTier: 'mid', toTier: 'top', x: 400 },
    ],
    goal: { kind: 'reach-top', tierId: 'top' },
  }));
}

// TC-01: Stage JSON with 3 tiers + 2 ladders validates OK.
test('TC-01: a stage with 3 tiers and 2 ladders validates', () => {
  const v = validateLevel(validStage());
  assert.deepEqual(v.errors, []);
  assert.equal(v.ok, true);
});

test('TC-01: the shipped default stage also validates', () => {
  const v = validateLevel(DEFAULT_STAGE);
  assert.deepEqual(v.errors, []);
  assert.equal(v.ok, true);
});

// TC-03: zero-width girder is a validation error, not a happy-path stage.
test('TC-03: a zero-width girder tier fails validation', () => {
  const stage = validStage();
  stage.tiers[1].width = 0;
  const v = validateLevel(stage);
  assert.equal(v.ok, false);
  assert.ok(v.errors.some((e) => /width/.test(e)), v.errors.join('; '));
});

test('TC-03: a negative-width girder tier also fails validation', () => {
  const stage = validStage();
  stage.tiers[0].width = -10;
  const v = validateLevel(stage);
  assert.equal(v.ok, false);
});

test('fewer than 2 tiers fails validation', () => {
  const stage = validStage();
  stage.tiers = [stage.tiers[0]];
  assert.equal(validateLevel(stage).ok, false);
});

test('a ladder referencing an unknown tier id fails validation', () => {
  const stage = validStage();
  stage.ladders[0].toTier = 'nope';
  const v = validateLevel(stage);
  assert.equal(v.ok, false);
  assert.ok(v.errors.some((e) => e.includes('nope')));
});

test('goal.tierId referencing an unknown tier id fails validation', () => {
  const stage = validStage();
  stage.goal.tierId = 'nope';
  assert.equal(validateLevel(stage).ok, false);
});

test('stageToWorld builds a platformer world with groundY at the lowest tier', () => {
  const { world, tiers, ladders } = stageToWorld(validStage());
  assert.equal(world.groundY, 480);
  assert.equal(tiers[0].id, 'ground'); // sorted bottom-first
  assert.equal(tiers[tiers.length - 1].id, 'top');
  assert.equal(world.platforms.length, 3);
  assert.equal(ladders.length, 2);
  assert.equal(ladders[0].top, 320); // ladder from ground(480) to mid(320): top is the smaller y
  assert.equal(ladders[0].bottom, 480);
});
