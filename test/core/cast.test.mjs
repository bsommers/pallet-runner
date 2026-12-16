// Runner cast contract (contracts/runner-cast.schema.json): validation, lookup, and parity with data/runner-cast.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRunnerCast, getCastMember, DEFAULT_CAST } from '../../src/core/cast.js';

test('the shipped data/runner-cast.json validates and matches the bundled DEFAULT_CAST', () => {
  const file = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../data/runner-cast.json'), 'utf8'));
  assert.deepEqual(validateRunnerCast(file).errors, []);
  assert.deepEqual(file, DEFAULT_CAST);
});

test('getCastMember finds by id and falls back to the first member for an unknown/absent id', () => {
  assert.equal(getCastMember(DEFAULT_CAST, 'kiko').id, 'kiko');
  assert.equal(getCastMember(DEFAULT_CAST, 'nope').id, 'neo');
  assert.equal(getCastMember(DEFAULT_CAST, undefined).id, 'neo');
});

test('each cast member has a cast-specific trait: Neo speed, Kiko a stun charge, Benkai auto-smash', () => {
  assert.ok(getCastMember(DEFAULT_CAST, 'neo').climbMul > 1);
  assert.ok(getCastMember(DEFAULT_CAST, 'kiko').startingStunCharges >= 1);
  assert.equal(getCastMember(DEFAULT_CAST, 'benkai').autoSmashSmall, true);
});

test('libraryAssetId must match ^shinobi\\.[a-z0-9.-]+$', () => {
  const bad = { members: [{ id: 'x', libraryAssetId: 'not-shinobi', archetype: 'speed' }] };
  const v = validateRunnerCast(bad);
  assert.equal(v.ok, false);
  assert.ok(v.errors.some((e) => /libraryAssetId/.test(e)));
});

test('rejects an unknown archetype, a non-array members, and duplicate ids', () => {
  assert.equal(validateRunnerCast({ members: [{ id: 'x', libraryAssetId: 'shinobi.x', archetype: 'tank' }] }).ok, false);
  assert.equal(validateRunnerCast({ members: 'nope' }).ok, false);
  const dup = { members: [{ id: 'a', libraryAssetId: 'shinobi.a', archetype: 'speed' }, { id: 'a', libraryAssetId: 'shinobi.b', archetype: 'speed' }] };
  const v = validateRunnerCast(dup);
  assert.equal(v.ok, false);
  assert.ok(v.errors.some((e) => /duplicated/.test(e)));
});

test('rejects bad climbMul/jumpMul/startingStunCharges types', () => {
  const base = { id: 'x', libraryAssetId: 'shinobi.x', archetype: 'speed' };
  assert.equal(validateRunnerCast({ members: [{ ...base, climbMul: 0 }] }).ok, false);
  assert.equal(validateRunnerCast({ members: [{ ...base, jumpMul: -1 }] }).ok, false);
  assert.equal(validateRunnerCast({ members: [{ ...base, startingStunCharges: -1 }] }).ok, false);
  assert.equal(validateRunnerCast({ members: [{ ...base, startingStunCharges: 1.5 }] }).ok, false);
});
