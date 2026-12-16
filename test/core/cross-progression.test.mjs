// Mirrors ../shinobi-rx/contracts/cross-progression.schema.json's rules (plan.md §7 Task 3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validateUnlock, buildUnlock, UNLOCK_KINDS } from '../../src/core/cross-progression.js';

test('UNLOCK_KINDS matches the schema enum', () => {
  assert.deepEqual(UNLOCK_KINDS, ['potion', 'weapon-skin', 'inventory-slot', 'cosmetic']);
});

test('validateUnlock accepts a minimal valid record (no optional fields)', () => {
  assert.deepEqual(validateUnlock({ sourceGame: 'pallet-runner', key: 'a', kind: 'cosmetic' }), { ok: true, errors: [] });
});

test('validateUnlock accepts payload + earnedAt', () => {
  const v = validateUnlock({ sourceGame: 'pallet-runner', key: 'high-bay.cleared.neo', kind: 'cosmetic', payload: { score: 900 }, earnedAt: '2026-01-01T00:00:00.000Z' });
  assert.equal(v.ok, true);
});

test('validateUnlock rejects a non-object', () => {
  for (const bad of [null, undefined, 'x', 1, [], []]) assert.equal(validateUnlock(bad).ok, false);
});

test('validateUnlock rejects an unknown field (additionalProperties: false)', () => {
  const v = validateUnlock({ sourceGame: 'pallet-runner', key: 'a', kind: 'cosmetic', extra: 1 });
  assert.equal(v.ok, false);
  assert.ok(v.errors.some((e) => e.includes('extra')));
});

test('validateUnlock rejects a sourceGame other than "pallet-runner" (const)', () => {
  assert.equal(validateUnlock({ sourceGame: 'other-game', key: 'a', kind: 'cosmetic' }).ok, false);
  assert.equal(validateUnlock({ key: 'a', kind: 'cosmetic' }).ok, false);
});

test('validateUnlock rejects a key failing the pattern', () => {
  for (const key of ['Upper', '1start', 'has space', 'bad/slash', '']) {
    assert.equal(validateUnlock({ sourceGame: 'pallet-runner', key, kind: 'cosmetic' }).ok, false, key);
  }
  assert.equal(validateUnlock({ sourceGame: 'pallet-runner', key: 'a'.repeat(200), kind: 'cosmetic' }).ok, false);
});

test('validateUnlock rejects a kind outside the enum', () => {
  assert.equal(validateUnlock({ sourceGame: 'pallet-runner', key: 'a', kind: 'gold' }).ok, false);
});

test('validateUnlock rejects a non-object payload and an overlong earnedAt', () => {
  assert.equal(validateUnlock({ sourceGame: 'pallet-runner', key: 'a', kind: 'cosmetic', payload: 'nope' }).ok, false);
  assert.equal(validateUnlock({ sourceGame: 'pallet-runner', key: 'a', kind: 'cosmetic', earnedAt: 'x'.repeat(41) }).ok, false);
});

test('buildUnlock produces a schema-valid cosmetic record keyed by stage + character', () => {
  const r = buildUnlock({ stageId: 'high-bay-bulk-aisle', characterId: 'neo', score: 950, seed: 1, earnedAt: '2026-01-01T00:00:00.000Z' });
  assert.equal(validateUnlock(r).ok, true);
  assert.equal(r.sourceGame, 'pallet-runner');
  assert.equal(r.key, 'high-bay-bulk-aisle.cleared.neo');
  assert.equal(r.kind, 'cosmetic');
  assert.equal(r.earnedAt, '2026-01-01T00:00:00.000Z');
  assert.deepEqual(r.payload, { stageId: 'high-bay-bulk-aisle', characterId: 'neo', score: 950, seed: 1 });
});

test('buildUnlock without earnedAt calls an injectable clock exactly once (deterministic under test)', () => {
  let calls = 0;
  const r = buildUnlock({ stageId: 'high-bay-bulk-aisle', characterId: 'neo', score: 1, seed: 1, now: () => { calls++; return 'FIXED'; } });
  assert.equal(calls, 1);
  assert.equal(r.earnedAt, 'FIXED');
});

test('fixtures/sample-unlock.json is a schema-valid example of a written unlock (out/unlocks/<key>.json shape)', () => {
  const fixture = JSON.parse(readFileSync(fileURLToPath(new URL('../fixtures/sample-unlock.json', import.meta.url)), 'utf8'));
  assert.deepEqual(validateUnlock(fixture), { ok: true, errors: [] });
});

test('buildUnlock slugifies odd stage/character ids into a valid key instead of producing an invalid record', () => {
  const r = buildUnlock({ stageId: 'High Bay!', characterId: 'Neo_2', score: 1, seed: 1, earnedAt: 'x' });
  assert.equal(validateUnlock(r).ok, true);
  assert.match(r.key, /^[a-z][a-z0-9._-]{0,63}$/);
});
