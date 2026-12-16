// Hazard catalog for Pallet Runner. Mirrors contracts/hazard.schema.json the same way src/levels/level.js
// mirrors contracts/stage.schema.json: a runtime copy of the rules plus a bundled default catalog so the
// browser never needs a fetch() for the shipped drums (see docs/LEARNINGS.md). Source of truth for the
// catalog's on-disk shape is data/hazards/<id>.json (one file per hazard, read by Node tools via
// loadHazardCatalogNode(); the browser imports DEFAULT_HAZARDS from here instead).
//
// Stage wiring: a stage's top-level `hazards?: string[]` lists the catalog ids it uses; each tier may add
// `spawnPorts: [{hazardId, x, dir?, range?: [min,max]}]` saying where (and how) those hazards spawn on that
// girder. TC-04: an unknown hazard id (not in the catalog) OR an unknown/invalid hazard `kind` must be
// rejected at stage load — see resolveStageHazards() below, called from src/levels/level.js's validateLevel().

const ID_RE = /^[a-z][a-z0-9-]{0,63}$/;
export const HAZARD_KINDS = Object.freeze(['pill-drum', 'pallet-jack', 'toxin-spark', 'shuriken', 'powder-keg']);
const KIND_SET = new Set(HAZARD_KINDS);
const ALLOWED_KEYS = new Set(['id', 'kind', 'speed', 'damage', 'smashable']);

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Validate a single hazard def against contracts/hazard.schema.json. Returns { ok, errors }. Never throws. */
export function validateHazardDef(def) {
  const errors = [];
  if (!isObj(def)) return { ok: false, errors: ['hazard must be a JSON object'] };
  for (const k of Object.keys(def)) if (!ALLOWED_KEYS.has(k)) errors.push(`unknown hazard field "${k}"`);
  if (typeof def.id !== 'string' || !ID_RE.test(def.id)) errors.push('hazard.id must match ^[a-z][a-z0-9-]{0,63}$');
  // TC-04: an unrecognised kind is a rejected hazard, not a happy-path one.
  if (!KIND_SET.has(def.kind)) errors.push(`hazard.kind "${def.kind}" is not one of ${HAZARD_KINDS.join('|')}`);
  if (def.speed !== undefined && !(isNum(def.speed) && def.speed >= 0)) errors.push('hazard.speed must be a number >= 0');
  if (def.damage !== undefined && !(isNum(def.damage) && def.damage >= 0)) errors.push('hazard.damage must be a number >= 0');
  if (def.smashable !== undefined && typeof def.smashable !== 'boolean') errors.push('hazard.smashable must be a boolean');
  return { ok: errors.length === 0, errors };
}

/** Bundled with the runtime (browser needs no fetch); kept byte-identical to data/hazards/*.json (test/levels/hazards.test.mjs). */
export const DEFAULT_HAZARDS = Object.freeze(JSON.parse(JSON.stringify({
  'pill-drum-a': { id: 'pill-drum-a', kind: 'pill-drum', speed: 70, damage: 1, smashable: true },
  'pill-drum-b': { id: 'pill-drum-b', kind: 'pill-drum', speed: 55, damage: 1, smashable: false },
})));

/**
 * Resolve every hazard id a stage uses (its own `hazards[]` plus every tier `spawnPorts[].hazardId`)
 * against `catalog` (default: the bundled DEFAULT_HAZARDS). TC-04: an id missing from the catalog, or
 * present but failing validateHazardDef (e.g. an unknown kind), rejects the whole stage load.
 * Returns { ok, errors, hazards } where hazards is { [id]: hazardDef } for every id actually resolved.
 */
export function resolveStageHazards(stage, catalog = DEFAULT_HAZARDS) {
  const errors = [];
  const hazards = {};
  const resolve = (id, where) => {
    const def = catalog[id];
    if (!def) { errors.push(`${where} references unknown hazard id "${id}"`); return; }
    const v = validateHazardDef(def);
    if (!v.ok) { errors.push(`${where} hazard "${id}" is invalid: ${v.errors.join('; ')}`); return; }
    hazards[id] = def;
  };
  for (const id of stage?.hazards ?? []) resolve(id, 'stage.hazards');
  for (const tier of stage?.tiers ?? []) {
    for (const port of tier.spawnPorts ?? []) resolve(port.hazardId, `tier "${tier.id ?? '?'}" spawnPort`);
  }
  return { ok: errors.length === 0, errors, hazards };
}
