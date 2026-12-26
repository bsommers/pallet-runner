// Stage contract for Pallet Runner. Mirrors contracts/stage.schema.json (the source of truth lives
// in the pallet-runner repo root; this module is the runtime's own copy of the same rules so
// tools/validate-level.mjs and the browser agree without a JSON-Schema dependency).
//
// Shape: { id, title, bgPath?, timeLimitSec?, tiers:[{id,y,x,width,slope?,spawnPorts?}], ladders:[{fromTier,toTier,x}],
//          hazards?:[string], boss?:{kind,tierId,perches:[x,x],hp?}, goal:{kind,tierId,count?} }
// goal.kind 'defeat-boss' needs a boss block (src/sim/boss.js): the stage is won by beating the boss, not by reaching a tier.
// tiers/ladders use canvas (y-down) coordinates: smaller y = higher up = closer to the goal.
// spawnPorts (per tier): [{hazardId, x, dir?:-1|1, range?:[minX,maxX]}] — where each hazard id roams on
// that girder; hazardId must resolve in the hazard catalog (see ./hazards.js). TC-04 (unknown hazard id
// or kind -> reject) is enforced here via resolveStageHazards().
import { resolveStageHazards } from './hazards.js';
import { validateBoss } from '../sim/boss.js';

const ID_RE = /^[a-z][a-z0-9-]{0,63}$/;
const GOAL_KINDS = new Set(['reach-top', 'collect', 'switch', 'defeat-boss']);
const ALLOWED_TOP_KEYS = new Set(['id', 'title', 'bgPath', 'timeLimitSec', 'tiers', 'ladders', 'hazards', 'boss', 'goal']);

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Validate a stage def against the contract. `catalog` defaults to the bundled hazard catalog (TC-04). Never throws. */
export function validateLevel(def, catalog) {
  const errors = [];
  if (!isObj(def)) return { ok: false, errors: ['stage must be a JSON object'] };

  for (const k of Object.keys(def)) if (!ALLOWED_TOP_KEYS.has(k)) errors.push(`unknown top-level field "${k}"`);

  if (typeof def.id !== 'string' || !ID_RE.test(def.id)) errors.push('id must match ^[a-z][a-z0-9-]{0,63}$');
  if (typeof def.title !== 'string' || !def.title || def.title.length > 120) errors.push('title must be a non-empty string (<=120 chars)');
  if (def.bgPath !== undefined && (typeof def.bgPath !== 'string' || def.bgPath.length > 240)) errors.push('bgPath must be a string (<=240 chars)');
  if (def.timeLimitSec !== undefined && !(isNum(def.timeLimitSec) && def.timeLimitSec >= 1)) errors.push('timeLimitSec must be a number >= 1');

  const tiers = def.tiers;
  const tierIds = new Set();
  if (!Array.isArray(tiers) || tiers.length < 2) {
    errors.push('tiers must be an array with at least 2 entries');
  } else {
    tiers.forEach((t, i) => {
      if (!isObj(t)) { errors.push(`tiers[${i}] must be an object`); return; }
      if (typeof t.id !== 'string' || !t.id) errors.push(`tiers[${i}].id must be a non-empty string`);
      else { if (tierIds.has(t.id)) errors.push(`tiers[${i}].id "${t.id}" is duplicated`); tierIds.add(t.id); }
      if (!isNum(t.y)) errors.push(`tiers[${i}].y must be a number`);
      if (!isNum(t.x)) errors.push(`tiers[${i}].x must be a number`);
      // TC-03: zero (or negative) width is a boundary violation, not a happy-path stage.
      if (!(isNum(t.width) && t.width > 0)) errors.push(`tiers[${i}].width must be a number > 0 (got ${t.width})`);
      if (t.slope !== undefined && !isNum(t.slope)) errors.push(`tiers[${i}].slope must be a number`);
      if (t.spawnPorts !== undefined) {
        if (!Array.isArray(t.spawnPorts)) errors.push(`tiers[${i}].spawnPorts must be an array`);
        else t.spawnPorts.forEach((p, j) => {
          if (!isObj(p)) { errors.push(`tiers[${i}].spawnPorts[${j}] must be an object`); return; }
          if (typeof p.hazardId !== 'string' || !p.hazardId) errors.push(`tiers[${i}].spawnPorts[${j}].hazardId must be a non-empty string`);
          if (!isNum(p.x)) errors.push(`tiers[${i}].spawnPorts[${j}].x must be a number`);
          if (p.dir !== undefined && p.dir !== -1 && p.dir !== 1) errors.push(`tiers[${i}].spawnPorts[${j}].dir must be -1 or 1`);
          if (p.range !== undefined) {
            if (!(Array.isArray(p.range) && p.range.length === 2 && p.range.every(isNum) && p.range[0] < p.range[1])) {
              errors.push(`tiers[${i}].spawnPorts[${j}].range must be [min,max] numbers with min < max`);
            }
          }
        });
      }
    });
  }

  const ladders = def.ladders;
  if (ladders !== undefined && !Array.isArray(ladders)) errors.push('ladders must be an array');
  else {
    (ladders ?? []).forEach((l, i) => {
      if (!isObj(l)) { errors.push(`ladders[${i}] must be an object`); return; }
      if (typeof l.fromTier !== 'string' || !l.fromTier) errors.push(`ladders[${i}].fromTier must be a non-empty string`);
      else if (tierIds.size && !tierIds.has(l.fromTier)) errors.push(`ladders[${i}].fromTier "${l.fromTier}" is not a known tier id`);
      if (typeof l.toTier !== 'string' || !l.toTier) errors.push(`ladders[${i}].toTier must be a non-empty string`);
      else if (tierIds.size && !tierIds.has(l.toTier)) errors.push(`ladders[${i}].toTier "${l.toTier}" is not a known tier id`);
      if (!isNum(l.x)) errors.push(`ladders[${i}].x must be a number`);
    });
  }

  if (def.hazards !== undefined) {
    if (!Array.isArray(def.hazards) || def.hazards.some((h) => typeof h !== 'string')) errors.push('hazards must be an array of strings');
  }

  // TC-04: an unknown hazard id (not in the catalog), or a catalog entry with an unrecognised kind, rejects the load.
  if (!errors.some((e) => e.startsWith('hazards must be') || /spawnPorts\[\d+\]\.hazardId/.test(e))) {
    const hz = resolveStageHazards(def, catalog);
    if (!hz.ok) errors.push(...hz.errors);
  }

  if (def.boss !== undefined) errors.push(...validateBoss(def.boss, Array.isArray(tiers) ? tiers : []));

  if (!isObj(def.goal)) errors.push('goal must be an object');
  else {
    if (!GOAL_KINDS.has(def.goal.kind)) errors.push(`goal.kind must be one of ${[...GOAL_KINDS].join('|')}`);
    if (typeof def.goal.tierId !== 'string' || !def.goal.tierId) errors.push('goal.tierId must be a non-empty string');
    else if (tierIds.size && !tierIds.has(def.goal.tierId)) errors.push(`goal.tierId "${def.goal.tierId}" is not a known tier id`);
    if (def.goal.kind === 'defeat-boss' && def.boss === undefined) errors.push('goal.kind "defeat-boss" needs a boss block');
    if (def.goal.count !== undefined && !(Number.isInteger(def.goal.count) && def.goal.count >= 1)) errors.push('goal.count must be an integer >= 1');
  }

  return { ok: errors.length === 0, errors };
}

/** Tiers sorted bottom-to-top (largest y, i.e. lowest on screen, first). */
export function sortedTiers(stage) {
  return [...stage.tiers].sort((a, b) => b.y - a.y);
}

/**
 * Convert a validated stage into a src/lib/platformer-physics.js world plus render-friendly tiers/ladders.
 * groundY is the lowest tier's y (a full-width safety net so the player never falls off the stage).
 */
export function stageToWorld(stage) {
  const tiers = sortedTiers(stage);
  const groundY = tiers[0]?.y ?? 0;
  const platforms = tiers.map((t) => ({ id: t.id, x: t.x + t.width / 2, y: t.y, w: t.width }));
  const byId = Object.fromEntries(tiers.map((t) => [t.id, t]));
  const ladders = (stage.ladders ?? []).map((l) => {
    const a = byId[l.fromTier], b = byId[l.toTier];
    const top = Math.min(a.y, b.y), bottom = Math.max(a.y, b.y);
    return { x: l.x, top, bottom, w: 10, fromTier: l.fromTier, toTier: l.toTier };
  });
  const world = { groundY, platforms, ladders };
  return { world, tiers, ladders };
}

/** Bundled with the runtime so the browser never needs a fetch() for the default stage (see docs/LEARNINGS.md). */
export const DEFAULT_STAGE = Object.freeze(JSON.parse(JSON.stringify({
  "id": "high-bay-bulk-aisle",
  "title": "High-Bay Bulk Aisle",
  "timeLimitSec": 120,
  "tiers": [
    {
      "id": "ground",
      "y": 480,
      "x": 40,
      "width": 880,
      "spawnPorts": [
        {
          "hazardId": "pill-drum-a",
          "x": 480,
          "dir": 1,
          "range": [
            420,
            560
          ]
        },
        {
          "hazardId": "pill-drum-b",
          "x": 700,
          "dir": 1,
          "range": [
            640,
            860
          ]
        }
      ]
    },
    {
      "id": "mid",
      "y": 320,
      "x": 120,
      "width": 640,
      "spawnPorts": [
        {
          "hazardId": "pill-drum-a",
          "x": 380,
          "dir": 1,
          "range": [
            340,
            440
          ]
        },
        {
          "hazardId": "pill-drum-b",
          "x": 620,
          "dir": -1,
          "range": [
            560,
            740
          ]
        }
      ]
    },
    {
      "id": "top",
      "y": 160,
      "x": 300,
      "width": 360
    }
  ],
  "ladders": [
    {
      "fromTier": "ground",
      "toTier": "mid",
      "x": 300
    },
    {
      "fromTier": "mid",
      "toTier": "top",
      "x": 480
    }
  ],
  "hazards": [
    "pill-drum-a",
    "pill-drum-b"
  ],
  "boss": {
    "kind": "orochi",
    "tierId": "top",
    "perches": [
      360,
      600
    ],
    "hp": 2
  },
  "goal": {
    "kind": "defeat-boss",
    "tierId": "top"
  }
})));

/** The boss stage, Shogun Orochi's roost; played after DEFAULT_STAGE. Same bundling rule as DEFAULT_STAGE. */
export const BOSS_STAGE = Object.freeze(JSON.parse(JSON.stringify({
  "id": "orochi-roost",
  "title": "Orochi's Roost",
  "timeLimitSec": 180,
  "tiers": [
    {
      "id": "ground",
      "y": 480,
      "x": 40,
      "width": 880,
      "spawnPorts": [
        {
          "hazardId": "pill-drum-b",
          "x": 480,
          "dir": 1,
          "range": [
            400,
            560
          ]
        }
      ]
    },
    {
      "id": "low",
      "y": 380,
      "x": 160,
      "width": 760,
      "spawnPorts": [
        {
          "hazardId": "pill-drum-a",
          "x": 520,
          "dir": 1,
          "range": [
            440,
            620
          ]
        }
      ]
    },
    {
      "id": "mid",
      "y": 280,
      "x": 120,
      "width": 720,
      "spawnPorts": [
        {
          "hazardId": "pill-drum-a",
          "x": 660,
          "dir": -1,
          "range": [
            600,
            760
          ]
        }
      ]
    },
    {
      "id": "roost",
      "y": 170,
      "x": 300,
      "width": 360
    }
  ],
  "ladders": [
    {
      "fromTier": "ground",
      "toTier": "low",
      "x": 860
    },
    {
      "fromTier": "low",
      "toTier": "mid",
      "x": 200
    },
    {
      "fromTier": "mid",
      "toTier": "roost",
      "x": 480
    }
  ],
  "hazards": [
    "pill-drum-a",
    "pill-drum-b"
  ],
  "boss": {
    "kind": "orochi",
    "tierId": "roost",
    "perches": [
      360,
      600
    ],
    "hp": 3
  },
  "goal": {
    "kind": "defeat-boss",
    "tierId": "roost"
  }
})));

/** Play order: the aisle, then the boss. */
export const STAGES = Object.freeze([DEFAULT_STAGE, BOSS_STAGE]);
