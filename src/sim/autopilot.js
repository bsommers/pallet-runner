// Reference bot: ladder-seeking, not force-sum (see docs/BOTPLAY.md). decide(g) -> {dx, dy}.
// It walks to the x of the next ladder that climbs away from the current tier toward the goal, then climbs.
// skill is accepted for contract compatibility (createBot({skill, seed})) but is otherwise unused: hazard
// positions (src/sim/game.js) are a pure function of time, not of seed, so the same reactive dodge clears
// every seed identically (see test/system/botplay-contract.test.mjs).
// Hazard dodge (Task 2): while standing on a girder ('ground' mode — ladders are a safe zone, see game.js),
// if a rolling drum on the same tier gets within DANGER px, step directly away from it instead of toward the
// ladder. It is purely reactive (no lookahead/prediction) — simple, and sufficient because every shipped
// drum's patrol range leaves regular gaps wide enough to cross (plan.md §7 Task 2 botplay bar: >=80%).
const DANGER = 34; // px: roughly drum half-width (7) + player half-width (8) + a safety margin
// Boss stage (src/sim/boss.js): swatted drums chase down the tiers, so retreating does not work; jump them instead
// when one would reach us within JUMP_TTC seconds. On the roost, wait on the ladder (a safe zone) just under the
// top until Orochi is recovering after a swat, then run in and bop him; otherwise go back to the ladder.
const CONTACT = 15;    // px: drum half-width + player half-width
const JUMP_TTC = 0.16; // s
const HOLD_BELOW = 6;  // px under the roost where the bot waits on the ladder

function jumpThreat(player, hazards) {
  for (const h of hazards ?? []) {
    if ( h.falling || Math.abs(h.y - player.y) > 3) continue;
    const gap = Math.abs(h.x - player.x) - CONTACT, toward = Math.sign(player.x - h.x) === h.dir;
    if (gap <= 0) return true;
    if (toward && gap / 140 < JUMP_TTC) return true; // closing speed: drum speed (90..130) + some slack
  }
  return false;
}

function bossMove(player, boss, ladders) {
  const roostY = boss.y, onRoost = Math.abs(player.y - roostY) <= 3;
  const lad = (ladders ?? []).find((l) => Math.abs(l.top - roostY) < 1);
  if (!lad) return null;
  if (player.mode === 'climb' && player.x === lad.x) {
    if (boss.state === 'swat' || boss.state === 'recover') return { dx: 0, dy: -1 }; // leave as the drum flies: the opening is short
    if (player.y > roostY + HOLD_BELOW + 3) return { dx: 0, dy: -1 };
    if (player.y < roostY + HOLD_BELOW) return { dx: 0, dy: 1 }; // the very top would step off onto the roost
    return { dx: 0, dy: 0 };
  }
  if (!onRoost || player.mode !== 'ground') return null;
  if (boss.state === 'swat' || boss.state === 'recover') return { dx: boss.x > player.x ? 1 : -1, dy: 0 };
  if (Math.abs(player.x - lad.x) > 2) return { dx: lad.x > player.x ? 1 : -1, dy: 0 }; // back to the ladder
  return { dx: 0, dy: 1 }; // step down onto it
}

// The plain plan above reacts to one drum at a time. With drums on every girder that is not enough, so decide()
// plays the plan ahead on a clone and, if it gets hit, takes the first alternative that does not.
const DT_LOOK = 1 / 60, LOOK_STEPS = 90;
const ALTERNATIVES = [
  { dx: 0, dy: 0, jumpPressed: true }, { dx: 1, dy: 0, jumpPressed: true }, { dx: -1, dy: 0, jumpPressed: true },
  { dx: 0, dy: 0 }, { dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: -1 }, { dx: 0, dy: 1 },
];

function survives(g, first) {
  const c = g.clone(), charges = c.snapshot().cast.stunCharges;
  c.update(DT_LOOK, first);
  for (let i = 0; i < LOOK_STEPS && !c.outcome; i++) c.update(DT_LOOK, plan(c));
  return c.outcome ? c.outcome.win : c.snapshot().cast.stunCharges === charges;
}

export function createBot({ skill = 1, seed = 1 } = {}) {
  return {
    skill, seed,
    decide(g) {
      const want = plan(g);
      if (survives(g, want)) return want;
      return ALTERNATIVES.find((a) => survives(g, a)) ?? want;
    },
  };
}

function plan(g) {
  const { player, ladders, goalTier, hazards, boss } = g.snapshot();
  if (!goalTier) return { dx: 0, dy: 0 };
  if (boss) {
    // Strike when he is open and in reach ahead of us.
    const dist = boss.x - player.x;
    if (player.mode === 'ground' && boss.state === 'recover' && Math.abs(boss.y - player.y) <= 3 && Math.abs(dist) < 44) {
      return { dx: Math.sign(dist) || 1, dy: 0, attackPressed: true };
    }
    const m = bossMove(player, boss, ladders);
    // Jump drums without stopping: the openings are too short to give up the run at him.
    if (player.mode === 'ground' && jumpThreat(player, hazards)) return { dx: m?.dy === 0 ? m.dx : 0, dy: 0, jumpPressed: true };
    if (m) return m;
  }
  // Already climbing: keep going up until stepClimb lands us on solid ground and exits climb mode.
  // Checking y alone (without mode) stops the climb input a few px below the ladder's top and strands
  // the body stuck in 'climb' mode forever (platformer-physics ignores dx there, so it never recovers).
  if (player.mode === 'climb') return { dx: 0, dy: -1 };
  if (player.mode === 'ground' && Math.abs(player.y - goalTier.y) <= 3) return { dx: 0, dy: 0 }; // on the goal tier

  if (player.mode === 'ground') {
    const threat = (hazards ?? [])
      .filter((h) => Math.abs(h.y - player.y) < 10)
      .reduce((best, h) => (!best || Math.abs(h.x - player.x) < Math.abs(best.x - player.x) ? h : best), null);
    if (threat && Math.abs(threat.x - player.x) < DANGER) return { dx: threat.x >= player.x ? -1 : 1, dy: 0 };
  }

  // A ladder "climbs away" from here if its top is strictly above (smaller y) our current height.
  const up = (ladders ?? []).filter((l) => l.top < player.y - 1);
  if (!up.length) return { dx: 0, dy: 0 }; // no route up: stand (never happens on a well-formed stage)

  // Prefer the ladder whose bottom is nearest our current tier (i.e. reachable from here without
  // another ladder first); among those, the one that climbs highest makes the most progress per hop.
  const reachable = up.filter((l) => Math.abs(l.bottom - player.y) < 6);
  const pool = reachable.length ? reachable : up;
  const target = pool.reduce((best, l) => (l.top < best.top ? l : best), pool[0]);

  if (Math.abs(player.x - target.x) > 2) return { dx: player.x < target.x ? 1 : -1, dy: 0 };
  return { dx: 0, dy: -1 }; // aligned with the ladder: climb up
}
