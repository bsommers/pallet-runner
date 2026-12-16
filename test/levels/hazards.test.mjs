// Hazard catalog contract (contracts/hazard.schema.json) + TC-04: an unknown hazard type/id rejects stage load.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateHazardDef, resolveStageHazards, DEFAULT_HAZARDS, HAZARD_KINDS } from '../../src/levels/hazards.js';
import { validateLevel } from '../../src/levels/level.js';

function validStage() {
  return JSON.parse(JSON.stringify({
    id: 'high-bay-bulk-aisle', title: 'High-Bay Bulk Aisle',
    tiers: [
      { id: 'ground', y: 480, x: 40, width: 880 },
      { id: 'mid', y: 320, x: 120, width: 400, spawnPorts: [{ hazardId: 'pill-drum-a', x: 340, dir: 1, range: [260, 440] }] },
      { id: 'top', y: 160, x: 300, width: 300 },
    ],
    ladders: [
      { fromTier: 'ground', toTier: 'mid', x: 300 },
      { fromTier: 'mid', toTier: 'top', x: 400 },
    ],
    hazards: ['pill-drum-a'],
    goal: { kind: 'reach-top', tierId: 'top' },
  }));
}

test('a happy hazard def validates', () => {
  const v = validateHazardDef({ id: 'pill-drum-a', kind: 'pill-drum', speed: 70, damage: 1, smashable: true });
  assert.deepEqual(v.errors, []);
  assert.equal(v.ok, true);
});

// TC-04: Hazard type unknown -> Reject load.
test('TC-04: a hazard def with an unknown kind is rejected', () => {
  const v = validateHazardDef({ id: 'spaceship-1', kind: 'spaceship' });
  assert.equal(v.ok, false);
  assert.ok(v.errors.some((e) => /kind/.test(e)));
});

test('TC-04: resolveStageHazards rejects a stage.hazards id that is not in the catalog', () => {
  const stage = validStage();
  stage.hazards.push('nope');
  const r = resolveStageHazards(stage);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /unknown hazard id "nope"/.test(e)));
});

test('TC-04: resolveStageHazards rejects a spawnPort referencing an unknown hazard id', () => {
  const stage = validStage();
  stage.tiers[1].spawnPorts[0].hazardId = 'ghost-drum';
  const r = resolveStageHazards(stage);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /unknown hazard id "ghost-drum"/.test(e)));
});

test('TC-04: resolveStageHazards rejects a catalog entry whose kind is unknown', () => {
  const stage = validStage();
  const badCatalog = { ...DEFAULT_HAZARDS, 'pill-drum-a': { id: 'pill-drum-a', kind: 'spaceship' } };
  const r = resolveStageHazards(stage, badCatalog);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /invalid/.test(e) && /kind/.test(e)));
});

test('TC-04: validateLevel (stage load) fails-then-passes on an unknown hazard id', () => {
  const bad = validStage();
  bad.hazards.push('not-a-real-hazard');
  assert.equal(validateLevel(bad).ok, false); // fails
  const good = validStage();
  assert.equal(validateLevel(good).ok, true); // passes once the id is real
});

test('TC-04: validateLevel fails on a spawnPort hazardId that does not resolve', () => {
  const stage = validStage();
  stage.tiers[1].spawnPorts[0].hazardId = 'does-not-exist';
  const v = validateLevel(stage);
  assert.equal(v.ok, false);
  assert.ok(v.errors.some((e) => /spawnPort/.test(e) && /does-not-exist/.test(e)));
});

test('a stage with no hazards at all still validates', () => {
  const stage = validStage();
  delete stage.hazards;
  delete stage.tiers[1].spawnPorts;
  assert.equal(validateLevel(stage).ok, true);
});

test('spawnPort shape is checked: missing hazardId/x, bad dir, bad range', () => {
  const stage = validStage();
  stage.tiers[1].spawnPorts = [{ x: 10 }, { hazardId: 'pill-drum-a', x: 10, dir: 2 }, { hazardId: 'pill-drum-a', x: 10, range: [5] }];
  const v = validateLevel(stage);
  assert.equal(v.ok, false);
  assert.ok(v.errors.some((e) => /hazardId/.test(e)));
  assert.ok(v.errors.some((e) => /dir/.test(e)));
  assert.ok(v.errors.some((e) => /range/.test(e)));
});

test('HAZARD_KINDS mirrors contracts/hazard.schema.json', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../contracts/hazard.schema.json'), 'utf8'));
  assert.deepEqual([...HAZARD_KINDS].sort(), [...schema.properties.kind.enum].sort());
});

// Parity: the bundled DEFAULT_HAZARDS catalog must stay byte-identical to data/hazards/*.json (same trick
// as DEFAULT_STAGE vs data/stages/*.json in test/system/botplay-contract.test.mjs).
test('DEFAULT_HAZARDS matches every file in data/hazards/', () => {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../data/hazards');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
  assert.ok(files.length > 0);
  for (const f of files) {
    const def = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    assert.deepEqual(DEFAULT_HAZARDS[def.id], def, f);
    assert.equal(validateHazardDef(def).ok, true, f);
  }
  assert.equal(Object.keys(DEFAULT_HAZARDS).length, files.length);
});
