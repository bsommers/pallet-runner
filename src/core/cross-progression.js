// Cross-progression unlock records (plan.md §7 Task 3): mirrors
// ../shinobi-rx/contracts/cross-progression.schema.json the same way src/levels/level.js mirrors
// contracts/stage.schema.json — a runtime copy of the rules so this repo never needs Shinobi Rx (or AJV)
// installed to build or validate an unlock record. If the two ever drift, the schema file wins; update
// ALLOWED_KEYS/KINDS/KEY_RE here to match it.
//
// A run emits at most one unlock per (stage, character): clearing High-Bay with a given cast member is a
// one-time "trophy" kind of progress, so the key is `${stageId}.cleared.${characterId}` and re-clearing the
// same stage with the same character re-earns (overwrites) the same key rather than piling up duplicates.

export const UNLOCK_KINDS = Object.freeze(['potion', 'weapon-skin', 'inventory-slot', 'cosmetic']);
const KIND_SET = new Set(UNLOCK_KINDS);
const KEY_RE = /^[a-z][a-z0-9._-]{0,63}$/;
const ALLOWED_KEYS = new Set(['sourceGame', 'key', 'kind', 'payload', 'earnedAt']);
const SOURCE_GAME = 'pallet-runner';

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Validate a record against contracts/cross-progression.schema.json's rules. Returns { ok, errors }. Never throws. */
export function validateUnlock(record) {
  const errors = [];
  if (!isObj(record)) return { ok: false, errors: ['unlock must be a JSON object'] };
  for (const k of Object.keys(record)) if (!ALLOWED_KEYS.has(k)) errors.push(`unknown unlock field "${k}"`);
  if (record.sourceGame !== SOURCE_GAME) errors.push(`unlock.sourceGame must be "${SOURCE_GAME}" (got ${JSON.stringify(record.sourceGame)})`);
  if (typeof record.key !== 'string' || !KEY_RE.test(record.key)) errors.push('unlock.key must match ^[a-z][a-z0-9._-]{0,63}$');
  if (!KIND_SET.has(record.kind)) errors.push(`unlock.kind "${record.kind}" is not one of ${UNLOCK_KINDS.join('|')}`);
  if (record.payload !== undefined && !isObj(record.payload)) errors.push('unlock.payload must be an object');
  if (record.earnedAt !== undefined && !(typeof record.earnedAt === 'string' && record.earnedAt.length <= 40)) {
    errors.push('unlock.earnedAt must be a string of at most 40 characters');
  }
  return { ok: errors.length === 0, errors };
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+/, '').slice(0, 40) || 'x';

/**
 * Build a valid unlock record for clearing `stageId` as `characterId`. Pure: no clock access unless `earnedAt`
 * is omitted, in which case `now()` is called once (inject a fixed `now` in tests for determinism — TC-05).
 * `kind: 'cosmetic'` — clearing a stage as a given runner is a cosmetic trophy, not a consumable (`potion`) or
 * an equip slot (`weapon-skin`/`inventory-slot`); see plan.md §7 Task 3.
 * Throws if the inputs can't produce a schema-valid record (defence-in-depth, mirrors initState()'s hazard throw).
 */
export function buildUnlock({ stageId, characterId, score, seed, earnedAt, now = () => new Date().toISOString() } = {}) {
  const record = {
    sourceGame: SOURCE_GAME,
    key: `${slug(stageId)}.cleared.${slug(characterId)}`,
    kind: 'cosmetic',
    payload: { stageId: String(stageId), characterId: String(characterId), score: Math.round(score) || 0, seed: Number(seed) || 0 },
    earnedAt: earnedAt ?? now(),
  };
  const v = validateUnlock(record);
  if (!v.ok) throw new Error('buildUnlock: produced an invalid record: ' + v.errors.join('; '));
  return record;
}
