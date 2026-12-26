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
import { createRegistry, patroller, resolveContacts, overlaps } from '../lib/hazard-kit.js';
import { createBoss, stepBoss, stepSwatDrums, touchesBoss, bopBoss, bossView } from './boss.js';
import { DEFAULT_STAGE, stageToWorld } from '../levels/level.js';
import { resolveStageHazards } from '../levels/hazards.js';
import { DEFAULT_CAST, getCastMember } from '../core/cast.js';

export { DEFAULT_STAGE };

const BOSS_KNOCKBACK = 30; // px a stun charge throws the player back off Orochi, so the stun does not end inside him
export const STRIKE_SEC = 0.18;    // s the strike stays out
export const STRIKE_COOLDOWN = 0.35; // s from one strike to the next
export const STRIKE_REACH = 26;      // px in front of the body's edge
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
    goalKind: stage.goal?.kind ?? 'reach-top',
    boss: stage.boss ? createBoss(stage.boss, tiers) : null, swatDrums: [], // boss stage only (src/sim/boss.js)
    facing: 1, strikeT: 0, strikeCd: 0, strikeHit: false,
    castId: cast.id, autoSmashSmall: !!cast.autoSmashSmall, stunCharges: cast.startingStunCharges ?? 0, stunT: 0,
  };
}

/** The strike box in front of the body: breaks tan drums, and hurts Orochi while he is off guard (once per strike). */
function strike(s, ev) {
  const w = s.cfg.hitW / 2 + STRIKE_REACH;
  const front = { x: s.body.x + (s.facing * w) / 2, y: s.body.y };
  for (const d of [...s.hazards, ...s.swatDrums]) {
    if (!d.dead && d.smashable && overlaps(front, w / 2, s.cfg.hitH, d)) { d.dead = true; ev.push('smash'); }
  }
  const b = s.boss;
  if (b && !s.strikeHit && b.state === 'recover' && touchesBoss(b, front, w, s.cfg.hitH)) {
    s.strikeHit = true; ev.push('bop');
    if (bopBoss(b)) { s.outcome = { win: true, reason: 'boss-defeated' }; s.score = Math.max(0, Math.round(2000 - s.t * 10)); ev.push('win'); }
  }
}

/** Advance a state by dt. Mutates `s`; returns the events that happened (['climb'|'jump'|'attack'|'win'|'lose'|'stun'|'smash'|'tell'|'swat'|'bop']). */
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
  if (s.boss) {
    ev.push(...stepBoss(s.boss, dt, { player: s.body, tiers: s.tiers, drums: s.swatDrums }));
    stepSwatDrums(s.swatDrums, dt, s.tiers);
  }
  if (dx) s.facing = Math.sign(dx);
  s.strikeT = Math.max(0, s.strikeT - dt); s.strikeCd = Math.max(0, s.strikeCd - dt);
  if (input.attackPressed && !stunned && s.body.mode !== 'climb' && s.strikeCd === 0) {
    s.strikeT = STRIKE_SEC; s.strikeCd = STRIKE_COOLDOWN; s.strikeHit = false; ev.push('attack');
  }
  if (s.strikeT > 0 && s.body.mode !== 'climb') strike(s, ev);
  if (s.outcome) return ev;
  // Ladders are a safe zone: only girder-standing ('ground' mode) contact with a rolling drum counts.
  if (!stunned && s.body.mode === 'ground') {
    const p = { x: s.body.x, y: s.body.y }, hw = s.cfg.hitW / 2;
    const hits = resolveContacts(HAZARD_REGISTRY, p, s.hazards, { hitW: s.cfg.hitW, hitH: s.cfg.hitH })
      .filter((r) => r.type === 'kill').map((r) => r.ent);
    for (const d of s.swatDrums) if (!d.dead && overlaps(p, hw, s.cfg.hitH, d)) hits.push(d);
    for (const ent of hits) {
      if (ent.smashable && s.autoSmashSmall) { ent.dead = true; ev.push('smash'); continue; }
      if (s.stunCharges > 0) { s.stunCharges--; s.stunT = STUN_SEC; ev.push('stun'); break; }
      s.outcome = { win: false, reason: 'hazard' }; ev.push('lose'); break;
    }
    const b = s.boss; // while he recovers or is hurt, bumping into him is harmless: only a strike counts
    if (!s.outcome && s.stunT === 0 && b && (b.state === 'idle' || b.state === 'tell' || b.state === 'swat') && touchesBoss(b, p, s.cfg.hitW, s.cfg.hitH)) {
      if (s.stunCharges > 0) {
        s.stunCharges--; s.stunT = STUN_SEC; ev.push('stun');
        s.body.x += (s.body.x >= b.x ? 1 : -1) * BOSS_KNOCKBACK;
      } else { s.outcome = { win: false, reason: 'boss' }; ev.push('lose'); }
    }
    if (s.swatDrums.some((d) => d.dead)) s.swatDrums = s.swatDrums.filter((d) => !d.dead);
  }

  if (!s.outcome && s.goalKind === 'reach-top' && s.goalTier && s.body.mode === 'ground' && Math.abs(s.body.y - s.goalTier.y) <= TUNING.goalTolerance) {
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
      player: { x: s.body.x, y: s.body.y, hp: TUNING.playerHp, mode: s.body.mode, stunned: s.stunT > 0, facing: s.facing, strikeT: s.strikeT },
      tiers: s.tiers, ladders: s.ladders, goalTier: s.goalTier,
      hazards: [
        ...s.hazards.filter((e) => !e.dead).map((e) => ({ x: e.x, y: e.y, w: e.w, h: e.h, kind: e.kind, hazardId: e.hazardId, smashable: !!e.smashable, range: e.st ? [e.st.minX, e.st.maxX] : null })),
        ...s.swatDrums.map((d) => ({ x: d.x, y: d.y, w: d.w, h: d.h, kind: 'swat-drum', hazardId: d.hazardId, smashable: d.smashable, range: null, dir: d.dir, falling: d.falling })),
      ],
      goalKind: s.goalKind, boss: s.boss ? bossView(s.boss) : null,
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
