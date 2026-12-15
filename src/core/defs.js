// Shared definitions (the contract every module imports). Replace/extend per game; keep the names below, tools depend on them.
export const DT = 1 / 60;            // fixed simulation step in seconds (botplay, balance and the browser loop all use it)
export const ART = [];               // art rows {module,name,w,h,frames,kind,desc}; read by the library adapter (empty = none yet)

// Girder-climb physics tuning (src/lib/platformer-physics.js). Pixel units, canvas is 960x540.
export const PHYSICS = Object.freeze({
  gravity: 900, jumpV: 280, runSpeed: 140, airSpeed: 100, airAccel: 300, climbSpeed: 90,
  hitW: 16, hitH: 28, grabR: 8, grabCooldown: 0.35, swingBlend: 0.12,
  edgeL: -1e9, edgeR: 1e9, stride: 1, // no screen-wrap: Pallet Runner is a single scrolling stage
});

export const TUNING = Object.freeze({
  playerHp: 1,
  goalTolerance: 3, // px: how close to a goal tier's y counts as "reached"
});
