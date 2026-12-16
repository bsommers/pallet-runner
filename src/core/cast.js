// Arcade-selectable runner cast. Mirrors contracts/runner-cast.schema.json; bundled here (not fetched)
// the same way src/levels/level.js ships DEFAULT_STAGE, so the single-file browser build needs no fetch()
// (docs/LEARNINGS.md). Source of truth for the on-disk shape is data/runner-cast.json (kept byte-identical
// to DEFAULT_CAST below, see test/core/cast.test.mjs); tools/validate-cast.mjs validates that file and,
// when the shinobi-rx-assets sibling repo is checked out, that every libraryAssetId resolves on disk.
const LIB_ID_RE = /^shinobi\.[a-z0-9.-]+$/;
const ARCHETYPES = new Set(['speed', 'utility', 'bruiser']);
const ALLOWED_KEYS = new Set(['id', 'libraryAssetId', 'archetype', 'climbMul', 'jumpMul', 'autoSmashSmall', 'startingStunCharges']);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Validate a runner-cast.json document against contracts/runner-cast.schema.json. Returns { ok, errors }. Never throws. */
export function validateRunnerCast(def) {
  const errors = [];
  if (!isObj(def)) return { ok: false, errors: ['cast must be a JSON object'] };
  if (!Array.isArray(def.members) || !def.members.length) {
    errors.push('members must be a non-empty array');
    return { ok: false, errors };
  }
  const seen = new Set();
  def.members.forEach((m, i) => {
    if (!isObj(m)) { errors.push(`members[${i}] must be an object`); return; }
    for (const k of Object.keys(m)) if (!ALLOWED_KEYS.has(k)) errors.push(`members[${i}]: unknown field "${k}"`);
    if (typeof m.id !== 'string' || !m.id) errors.push(`members[${i}].id must be a non-empty string`);
    else { if (seen.has(m.id)) errors.push(`members[${i}].id "${m.id}" is duplicated`); seen.add(m.id); }
    // libraryAssetId pattern per contracts/runner-cast.schema.json; existence-on-disk is tools/validate-cast.mjs's job.
    if (typeof m.libraryAssetId !== 'string' || !LIB_ID_RE.test(m.libraryAssetId)) {
      errors.push(`members[${i}].libraryAssetId must match ^shinobi\\.[a-z0-9.-]+$ (got ${JSON.stringify(m.libraryAssetId)})`);
    }
    if (!ARCHETYPES.has(m.archetype)) errors.push(`members[${i}].archetype must be one of ${[...ARCHETYPES].join('|')}`);
    if (m.climbMul !== undefined && !(typeof m.climbMul === 'number' && m.climbMul > 0)) errors.push(`members[${i}].climbMul must be a number > 0`);
    if (m.jumpMul !== undefined && !(typeof m.jumpMul === 'number' && m.jumpMul > 0)) errors.push(`members[${i}].jumpMul must be a number > 0`);
    if (m.autoSmashSmall !== undefined && typeof m.autoSmashSmall !== 'boolean') errors.push(`members[${i}].autoSmashSmall must be a boolean`);
    if (m.startingStunCharges !== undefined && !(Number.isInteger(m.startingStunCharges) && m.startingStunCharges >= 0)) {
      errors.push(`members[${i}].startingStunCharges must be an integer >= 0`);
    }
  });
  return { ok: errors.length === 0, errors };
}

/** Look up a member by id; falls back to the first member (never null when `cast.members` is non-empty). */
export function getCastMember(cast, id) {
  return cast?.members?.find((m) => m.id === id) ?? cast?.members?.[0] ?? null;
}

/** Bundled, kept byte-identical to data/runner-cast.json. */
export const DEFAULT_CAST = Object.freeze(JSON.parse(JSON.stringify({
  members: [
    { id: 'neo', libraryAssetId: 'shinobi.neo.reference', archetype: 'speed', climbMul: 1.15, jumpMul: 1.1, autoSmashSmall: false, startingStunCharges: 0 },
    { id: 'kiko', libraryAssetId: 'shinobi.kiko.reference', archetype: 'utility', climbMul: 1.0, jumpMul: 1.25, autoSmashSmall: false, startingStunCharges: 1 },
    { id: 'benkai', libraryAssetId: 'shinobi.benkai.reference', archetype: 'bruiser', climbMul: 0.85, jumpMul: 0.9, autoSmashSmall: true, startingStunCharges: 0 },
  ],
})));
