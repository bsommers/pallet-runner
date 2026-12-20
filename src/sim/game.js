// Climb sim: a selected cast member runs girder tiers, climbs ladders to a reach-top goal, and dodges
// rolling pill drums along the way. Pure, deterministic, DOM-free, so botplay/balance run it headless
// (see docs/BOTPLAY.md). Contract:
//   createGame({seed, level, bus, castId}) -> { update(dt, input), snapshot(), clone(), t, score, outcome }
//   input = {dx, dy, jumpPressed?} dx/dy in [-1,1] (dy>0 = down, matches canvas y-down); outcome = null | {win, reason}.
//   snapshot().player = {x, y, hp}; snapshot() also carries tiers/ladders/goalTier/hazards/cast for rendering and the bot.
//   snapshot().hazards[i].range = [minX, maxX] patrol ends (or null): the renderer draws drum stop lips there.
// Hazards (plan.md §7 Task 2): spawned from the stage's per-tier `spawnPorts` (src/levels/level.js), driven by
// src/lib/hazard-kit.js's `patroller` pattern (bounces within each port's `range`), and are only lethal while
// the body is in 'ground' mode — climbing a ladder is a safe zone, matching the classic arcade read of a ladder.
// On contact: a smashable drum + the cast's autoSmashSmall (Benkai) destroys it harmlessly; a spare stun charge
// (Kiko) absorbs the hit (brief stun, no death, charge consumed); otherwise it's a kill (outcome 'hazard').
import { PHYSICS, TUNING } from '../core/defs.js';
import { makeBody, makeConfig, stepBody } from '../lib/platformer-physics.js';
import { createRegistry, patroller, resolveContacts } from '../lib/hazard-kit.js';
import { DEFAULT_STAGE, stageToWorld } from '../levels/level.js';
import { resolveStageHazards } from '../levels/hazards.js';
import { DEFAULT_CAST, getCastMember } from '../core/cast.js';

export { DEFAULT_STAGE };

const STUN_SEC = 0.6; // seconds a consumed stun charge keeps the player safe (and unable to move) after a would-be hit

// Stateless behaviour registry shared by every game instance: hazard-kit patterns are pure functions of
// (e, dt) with no closures over game state, so one module-level registry is safe and avoids re-registering
// per createGame() call. Per-instance variation (speed/range/x/dir) comes from spawn() props, not the registry.
const HAZARD_REGISTRY = createRegistry().register('pill-drum', patroller({ w: 14, h: 12, lethal: 'life' }));

function findGoalTier(stage, tiers) {
  const id = stage.goal?.tierId;
  return tiers.find((t) => t.id === id) ?? tiers[tiers.length - 1];
}

/** Spawn every tier's spawnPorts as hazard-kit entities, resolved against `hazardCatalog`. */
function spawnHazards(stage, hazardCatalog) {
  const ents = [];
  for (const tier of stage.tiers ?? []) {
    for (const port of tier.spawnPorts ?? []) {
      const def = hazardCatalog[port.hazardId];
      if (!def) continue; // already rejected by validateLevel/resolveStageHazards before createGame runs
      const [minX, maxX] = port.range ?? [tier.x, tier.x + tier.width];
      ents.push(HAZARD_REGISTRY.spawn(def.kind, {
        x: port.x, y: tier.y, dir: port.dir ?? -1, speed: def.speed,
        smashable: !!def.smashable, hazardId: def.id, tierId: tier.id,
        st: { minX, maxX },
      }));
    }
  }
  return ents;
}

export function initState(stage = DEFAULT_STAGE, seed = 1, castId) {
  const { world, tiers, ladders } = stageToWorld(stage);
  const bottom = tiers[0]; // sortedTiers: index 0 is the lowest girder
  const hz = resolveStageHazards(stage);
  if (!hz.ok) throw new Error('createGame: stage hazards invalid: ' + hz.errors.join('; ')); // TC-04 defence-in-depth
  const cast = getCastMember(DEFAULT_CAST, castId) ?? DEFAULT_CAST.members[0];
  const cfg = makeConfig(PHYSICS);
  cfg.climbSpeed *= cast.climbMul ?? 1;
  cfg.jumpV *= cast.jumpMul ?? 1;
  const body = makeBody(bottom.x + Math.min(40, bottom.width / 4), bottom.y);
  const goalTier = findGoalTier(stage, tiers);
  return {
    t: 0, ticks: 0, score: 0, outcome: null, seed,
    body, world, cfg, tiers, ladders, goalTier,
    timeLimitSec: stage.timeLimitSec ?? null, stageId: stage.id, bgPath: stage.bgPath ?? null,
    hazards: spawnHazards(stage, hz.hazards),
    castId: cast.id, autoSmashSmall: !!cast.autoSmashSmall, stunCharges: cast.startingStunCharges ?? 0, stunT: 0,
  };
}

/** Advance a state by dt. Mutates `s`; returns the events that happened (['climb'|'jump'|'win'|'lose'|'stun'|'smash']). */
export function step(s, dt, input = {}) {
  const ev = [];
  if (s.outcome) return ev;
  s.t += dt; s.ticks++;
  if (s.stunT > 0) s.stunT = Math.max(0, s.stunT - dt);
  const stunned = s.stunT > 0;
  const dx = stunned ? 0 : (Number.isFinite(input.dx) ? Math.max(-1, Math.min(1, input.dx)) : 0);
  const dy = stunned ? 0 : (Number.isFinite(input.dy) ? Math.max(-1, Math.min(1, input.dy)) : 0);
  const before = s.body.mode;
  stepBody(s.body, { dx, dy, jumpPressed: !stunned && !!input.jumpPressed }, dt, s.world, s.cfg);
  if (s.body.mode !== before && (s.body.mode === 'climb' || before === 'climb')) ev.push('climb');

  HAZARD_REGISTRY.update(s.hazards, dt, {});
  // Ladders are a safe zone: only girder-standing ('ground' mode) contact with a rolling drum counts.
  if (!stunned && s.body.mode === 'ground') {
    for (const r of resolveContacts(HAZARD_REGISTRY, { x: s.body.x, y: s.body.y }, s.hazards, { hitW: s.cfg.hitW, hitH: s.cfg.hitH })) {
      if (r.type !== 'kill') continue;
      const ent = r.ent;
      if (ent.smashable && s.autoSmashSmall) { ent.dead = true; ev.push('smash'); continue; }
      if (s.stunCharges > 0) { s.stunCharges--; s.stunT = STUN_SEC; ev.push('stun'); continue; }
      s.outcome = { win: false, reason: 'hazard' }; ev.push('lose'); break;
    }
  }

  if (!s.outcome && s.goalTier && s.body.mode === 'ground' && Math.abs(s.body.y - s.goalTier.y) <= TUNING.goalTolerance) {
    s.outcome = { win: true, reason: 'reach-top' };
    s.score = Math.round(1000 - s.t * 10);
    ev.push('win');
  } else if (!s.outcome && s.timeLimitSec && s.t >= s.timeLimitSec) {
    s.outcome = { win: false, reason: 'timeout' };
    ev.push('lose');
  }
  return ev;
}

function wrap(s, bus) {
  return {
    update(dt, input) { for (const type of step(s, dt, input)) bus?.emit(type, { t: s.t }); },
    snapshot: () => ({
      t: s.t,
      player: { x: s.body.x, y: s.body.y, hp: TUNING.playerHp, mode: s.body.mode, stunned: s.stunT > 0 },
      tiers: s.tiers, ladders: s.ladders, goalTier: s.goalTier,
      hazards: s.hazards.filter((e) => !e.dead).map((e) => ({ x: e.x, y: e.y, w: e.w, h: e.h, kind: e.kind, hazardId: e.hazardId, smashable: !!e.smashable, range: e.st ? [e.st.minX, e.st.maxX] : null })),
      cast: { id: s.castId, stunCharges: s.stunCharges, autoSmashSmall: s.autoSmashSmall },
      // stageId: plan.md §7 Task 3's unlock writer keys a record by (stageId, castId) on win; exposed here
      // so callers (main.js, tools/write-unlock.mjs) never need to re-read the stage def just for its id.
      stageId: s.stageId, timeLimitSec: s.timeLimitSec, bgPath: s.bgPath, outcome: s.outcome,
    }),
    clone: () => wrap(structuredClone(s), null), // events off: the bot's lookahead must not fire sounds
    get t() { return s.t; }, get score() { return s.score; }, get outcome() { return s.outcome; }, get ticks() { return s.ticks; },
  };
}

export function createGame({ seed = 1, level = DEFAULT_STAGE, bus = null, castId } = {}) {
  return wrap(initState(level, seed, castId), bus);
}
