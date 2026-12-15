// Climb sim: Neo (placeholder rectangle) runs girder tiers and climbs ladders to a reach-top goal.
// Pure, deterministic, DOM-free, so botplay/balance run it headless (see docs/BOTPLAY.md). Contract:
//   createGame({seed, level, bus}) -> { update(dt, input), snapshot(), clone(), t, score, outcome }
//   input = {dx, dy, jumpPressed?} dx/dy in [-1,1] (dy>0 = down, matches canvas y-down); outcome = null | {win, reason}.
//   snapshot().player = {x, y, hp}; snapshot() also carries tiers/ladders/goalTier for rendering and the bot.
import { PHYSICS, TUNING } from '../core/defs.js';
import { makeBody, makeConfig, stepBody } from '../lib/platformer-physics.js';
import { DEFAULT_STAGE, stageToWorld } from '../levels/level.js';

export { DEFAULT_STAGE };

function findGoalTier(stage, tiers) {
  const id = stage.goal?.tierId;
  return tiers.find((t) => t.id === id) ?? tiers[tiers.length - 1];
}

export function initState(stage = DEFAULT_STAGE, seed = 1) {
  const { world, tiers, ladders } = stageToWorld(stage);
  const bottom = tiers[0]; // sortedTiers: index 0 is the lowest girder
  const cfg = makeConfig(PHYSICS);
  const body = makeBody(bottom.x + Math.min(40, bottom.width / 4), bottom.y);
  const goalTier = findGoalTier(stage, tiers);
  return {
    t: 0, ticks: 0, score: 0, outcome: null, seed,
    body, world, cfg, tiers, ladders, goalTier,
    timeLimitSec: stage.timeLimitSec ?? null, stageId: stage.id, bgPath: stage.bgPath ?? null,
  };
}

/** Advance a state by dt. Mutates `s`; returns the events that happened (['climb'|'jump'|'win'|'lose']). */
export function step(s, dt, input = {}) {
  const ev = [];
  if (s.outcome) return ev;
  s.t += dt; s.ticks++;
  const dx = Number.isFinite(input.dx) ? Math.max(-1, Math.min(1, input.dx)) : 0;
  const dy = Number.isFinite(input.dy) ? Math.max(-1, Math.min(1, input.dy)) : 0;
  const before = s.body.mode;
  stepBody(s.body, { dx, dy, jumpPressed: !!input.jumpPressed }, dt, s.world, s.cfg);
  if (s.body.mode !== before && (s.body.mode === 'climb' || before === 'climb')) ev.push('climb');

  if (s.goalTier && s.body.mode === 'ground' && Math.abs(s.body.y - s.goalTier.y) <= TUNING.goalTolerance) {
    s.outcome = { win: true, reason: 'reach-top' };
    s.score = Math.round(1000 - s.t * 10);
    ev.push('win');
  } else if (s.timeLimitSec && s.t >= s.timeLimitSec) {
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
      player: { x: s.body.x, y: s.body.y, hp: TUNING.playerHp, mode: s.body.mode },
      tiers: s.tiers, ladders: s.ladders, goalTier: s.goalTier,
      timeLimitSec: s.timeLimitSec, bgPath: s.bgPath, outcome: s.outcome,
    }),
    clone: () => wrap(structuredClone(s), null), // events off: the bot's lookahead must not fire sounds
    get t() { return s.t; }, get score() { return s.score; }, get outcome() { return s.outcome; }, get ticks() { return s.ticks; },
  };
}

export function createGame({ seed = 1, level = DEFAULT_STAGE, bus = null } = {}) {
  return wrap(initState(level, seed), bus);
}
