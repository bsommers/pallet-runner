// Shogun Orochi, the boss of the roost stage. Pure and deterministic (no rng, no DOM): the same inputs give the
// same fight, so botplay and tests run it headless. src/sim/game.js owns the instance and calls these.
//
// The fight: Orochi sits on the stage's boss tier (the roost) at one of two perches and loops
//   idle -> tell (tail twitch: the warning) -> swat (a drum leaves his paw) -> recover (off guard) -> idle ...
// Touching him while he is idle, telling or swatting is a hit on the player. Touching him while he recovers
// (standing on the roost, not on a ladder) is a bop: hp-1, he is hurt for a moment, then he leaps to the other
// perch. Three bops win. Each bop moves him to the next phase: shorter idle and tell, faster drums, and from
// phase 2 on he aims at the player instead of the nearer edge. In phase 3 he swats with both paws: two drums,
// one each way.
//
// Swatted drums roll along their tier; past a tier's end they fall to the next tier below that is under them,
// land, turn round and roll on, so they zigzag down the stage. Off the end of the lowest tier they are gone.
// Like the patrol drums they only hurt a player standing on a girder: ladders stay a safe zone.

export const BOSS_KINDS = Object.freeze(['orochi']);
export const BOSS_W = 30, BOSS_H = 36; // contact box, feet on the roost (the sprite is 48x48 around it)
export const DRUM_W = 14, DRUM_H = 12;  // same box as the patrol drums
const FALL_G = 900;                     // px/s^2, same as the player's gravity
const HURT_SEC = 1.0;

/** Timings and drum speed per phase (index = phase - 1). */
export const OROCHI_PHASES = Object.freeze([
  Object.freeze({ idle: 1.3, tell: 0.6, swat: 0.25, recover: 1.0, speed: 110, maxDrums: 3, volley: 1, aim: 'edge', hazardId: 'pill-drum-a' }),
  Object.freeze({ idle: 0.95, tell: 0.45, swat: 0.25, recover: 0.85, speed: 135, maxDrums: 4, volley: 1, aim: 'player', hazardId: 'pill-drum-b' }),
  Object.freeze({ idle: 0.7, tell: 0.38, swat: 0.25, recover: 0.75, speed: 155, maxDrums: 6, volley: 2, aim: 'player', hazardId: 'pill-drum-b' }),
]);

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Validate a stage's `boss` block against its tiers. Returns error strings (empty = ok). */
export function validateBoss(boss, tiers = []) {
  const errors = [];
  if (boss === null || typeof boss !== 'object' || Array.isArray(boss)) return ['boss must be an object'];
  if (!BOSS_KINDS.includes(boss.kind)) errors.push(`boss.kind must be one of ${BOSS_KINDS.join('|')}`);
  const tier = tiers.find((t) => t && t.id === boss.tierId);
  if (typeof boss.tierId !== 'string' || !tier) errors.push('boss.tierId must name a tier');
  if (!(Array.isArray(boss.perches) && boss.perches.length === 2 && boss.perches.every(isNum))) errors.push('boss.perches must be two x positions');
  else if (tier && boss.perches.some((x) => x - BOSS_W / 2 < tier.x || x + BOSS_W / 2 > tier.x + tier.width)) errors.push('boss.perches must sit on the boss tier');
  if (boss.hp !== undefined && !(Number.isInteger(boss.hp) && boss.hp >= 1 && boss.hp <= OROCHI_PHASES.length)) errors.push(`boss.hp must be an integer 1..${OROCHI_PHASES.length}`);
  return errors;
}

/** Fresh boss state for a stage `boss` block and the sorted (bottom-first) tiers. */
export function createBoss(def, tiers) {
  const tier = tiers.find((t) => t.id === def.tierId);
  const hp = def.hp ?? OROCHI_PHASES.length;
  return {
    kind: def.kind, tierId: tier.id, y: tier.y, perches: [...def.perches], perch: 0, x: def.perches[0],
    hp, maxHp: hp, state: 'idle', st: 0, facing: 1, swats: 0, bops: 0,
  };
}

/** 1-based phase: the first bop moves the fight to phase 2, and so on. */
export const bossPhase = (b) => Math.min(OROCHI_PHASES.length, b.maxHp - b.hp + 1);
const phaseOf = (b) => OROCHI_PHASES[bossPhase(b) - 1];

/** Player's feet box overlaps Orochi's box. */
export function touchesBoss(b, p, hitW, hitH) {
  return p.x + hitW / 2 > b.x - BOSS_W / 2 && p.x - hitW / 2 < b.x + BOSS_W / 2 && p.y > b.y - BOSS_H && p.y - hitH < b.y;
}

/** Bop him (call only while state is 'recover'). Returns true when that was the last hit point. */
export function bopBoss(b) {
  b.hp = Math.max(0, b.hp - 1); b.bops++;
  b.state = b.hp === 0 ? 'defeated' : 'hurt'; b.st = 0;
  return b.hp === 0;
}

function enter(b, state) { b.state = state; b.st = 0; }

/**
 * Advance Orochi by dt. `ctx` = {player:{x,y}, tiers (bottom-first), drums (array, swatted drums are pushed here)}.
 * Returns the events this step: 'tell' when the tail starts twitching, 'swat' when a drum is launched.
 */
export function stepBoss(b, dt, ctx) {
  const ev = [];
  if (b.state === 'defeated') return ev;
  b.st += dt;
  const P = phaseOf(b);
  if (b.state !== 'hurt') b.facing = ctx.player.x >= b.x ? 1 : -1; // watches the player
  if (b.state === 'idle' && b.st >= P.idle) {
    if (liveDrums(ctx.drums) < P.maxDrums) { enter(b, 'tell'); ev.push('tell'); }
  } else if (b.state === 'tell' && b.st >= P.tell) {
    enter(b, 'swat');
    const dir = swatDir(b, ctx, P);
    ctx.drums.push(makeDrum(b.x + dir * (BOSS_W / 2 + DRUM_W / 2), b.y, dir, P));
    if (P.volley > 1) ctx.drums.push(makeDrum(b.x - dir * (BOSS_W / 2 + DRUM_W / 2), b.y, -dir, P)); // both paws
    b.swats++; b.facing = dir; ev.push('swat');
  } else if (b.state === 'swat' && b.st >= P.swat) enter(b, 'recover');
  else if (b.state === 'recover' && b.st >= P.recover) enter(b, 'idle');
  else if (b.state === 'hurt' && b.st >= HURT_SEC) { b.perch = 1 - b.perch; b.x = b.perches[b.perch]; enter(b, 'idle'); }
  return ev;
}

function swatDir(b, ctx, P) {
  const tier = ctx.tiers.find((t) => t.id === b.tierId);
  if (P.aim === 'player' && Math.abs(ctx.player.y - b.y) <= 3) return ctx.player.x >= b.x ? 1 : -1; // on the roost: at you
  // Otherwise toward the nearer edge of the roost, so the drum drops down the stage at once.
  return b.x - tier.x <= tier.x + tier.width - b.x ? -1 : 1;
}

function makeDrum(x, y, dir, P) {
  return { x, y, w: DRUM_W, h: DRUM_H, dir, speed: P.speed, vy: 0, falling: false, dist: 0, hazardId: P.hazardId, smashable: P.hazardId === 'pill-drum-a', dead: false };
}
const liveDrums = (drums) => drums.reduce((n, d) => n + (d.dead ? 0 : 1), 0);

/** Is there girder under x at height y? */
const onGirder = (tiers, x, y) => tiers.some((t) => Math.abs(t.y - y) < 0.5 && x >= t.x && x <= t.x + t.width);

/** Roll, fall and land every swatted drum. Drums gone off the lowest tier are marked dead and removed. */
export function stepSwatDrums(drums, dt, tiers) {
  for (const d of drums) {
    if (d.dead) continue;
    if (d.falling) {
      d.vy += FALL_G * dt;
      const ny = d.y + d.vy * dt;
      const land = tiers.find((t) => d.y <= t.y && ny >= t.y && d.x >= t.x && d.x <= t.x + t.width);
      if (land) { d.y = land.y; d.vy = 0; d.falling = false; d.dir = -d.dir; }
      else { d.y = ny; if (d.y > tiers[0].y + 200) d.dead = true; }
      continue;
    }
    const dx = d.dir * d.speed * dt;
    d.x += dx; d.dist += Math.abs(dx);
    if (!onGirder(tiers, d.x, d.y)) d.falling = true; // rolled off the end of its girder
  }
  for (let i = drums.length - 1; i >= 0; i--) if (drums[i].dead) drums.splice(i, 1);
}

/** Render/bot view of the boss. */
export function bossView(b) {
  return { kind: b.kind, x: b.x, y: b.y, w: BOSS_W, h: BOSS_H, hp: b.hp, maxHp: b.maxHp, phase: bossPhase(b), state: b.state, st: b.st, facing: b.facing, tierId: b.tierId, perches: b.perches };
}
