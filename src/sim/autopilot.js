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

export function createBot({ skill = 1, seed = 1 } = {}) {
  return {
    skill, seed,
    decide(g) {
      const { player, ladders, goalTier, hazards } = g.snapshot();
      if (!goalTier) return { dx: 0, dy: 0 };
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
    },
  };
}
