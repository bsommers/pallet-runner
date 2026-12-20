// Detailed (2x) runner sprites for the "detailed" art mode (src/ui/art-mode.js): Neo, Kiko and Benkai on a
// 40x64 rig, twice the pixels of the classic 20x32 character-kit humanoid. Same pose names and animation table
// (HUMANOID_ANIMS) as the classic rig, so the shared facing view drives both sets. Adds shading (light from the
// top-left), faces (eye glint, brow, ear, nose, mouth), boots with soles, a darker back arm, and finer costume
// detail. Pure and DOM-free. Tests: test/ui/runner-sprites-hd.test.mjs (HD-01..06).
import { humanoidPoses, HUMANOID_ANIMS, STUN_STAR, buildFacingSprites } from '../kits/character-kit/index.js';
import { shade, hash2, hex } from '../kits/art-kit/index.js';
import { OUTLINE } from './runner-sprites.js';

export const HD_SIZE = [40, 64];
export const HD_FOOT_ROW = 61;     // 2 * (classic FOOT_ROW + 1) - 1: the same game-space foot line
export const HD_PX = 2;            // sprite pixels per game pixel

const BUILDS = {
  slim: { headY: 12, hx: 14, torsoY: 24, hipY: 40, tx: 12, tw: 16, lw: 6 },
  wide: { headY: 12, hx: 14, torsoY: 24, hipY: 40, tx: 10, tw: 20, lw: 8 },
};
const HEAD = 12;
// Shading steps along fixed 4-tone ramps (deep, dim, base, lit) built from the palette colours, so every pixel is a
// palette colour (tools/sprites.mjs PALETTE check) and lit(dim(c)) comes back to c instead of drifting.
const RAMPS = new Map(); // hex -> { r: ramp, i: index }
function rampOf(c) {
  const h = hex(c);
  if (!RAMPS.has(h)) {
    const r = [hex(shade(h, 0.5)), hex(shade(h, 0.72)), h, hex(shade(h, 1.28))];
    r.forEach((x, i) => { if (!RAMPS.has(x)) RAMPS.set(x, { r, i }); });
  }
  return RAMPS.get(h);
}
const step = (c, d) => { const { r, i } = rampOf(c); return r[Math.max(0, Math.min(r.length - 1, i + d))]; };
const lit = (c) => step(c, 1), dim = (c) => step(c, -1), deep = (c) => step(c, -2);
/** Palette plus every ramp tone, under derived keys, so the palette lock covers the shading. */
function withRamps(pal) {
  const out = { ...pal };
  for (const [k, v] of Object.entries(pal)) {
    const seen = new Set([hex(v)]), queue = [hex(v)];
    while (queue.length) for (const x of rampOf(queue.shift()).r) if (!seen.has(x)) { seen.add(x); queue.push(x); }
    [...seen].forEach((x, j) => { out[`${k}~${j}`] = x; });
  }
  return out;
}

/** Filled box lit from the top-left: light left column and top row, dark right column. */
function box(p, x, y, w, h, c) {
  p.rect(x, y, w, h, c);
  if (w > 2) p.vline(x, y, h, lit(c));
  if (w > 3) p.vline(x + w - 1, y, h, dim(c));
  if (h > 3 && w > 2) p.hline(x + 1, y, w - 2, lit(c));
}

function legs(p, pal, b, o) {
  const leg = (hipX, step, lift, back) => {
    const foot = HD_FOOT_ROW - lift, len = foot - b.hipY + 1;
    const cl = back ? dim(pal.legs) : pal.legs, cb = back ? dim(pal.boot) : pal.boot;
    for (let i = 0; i < len; i++) {
      const y = b.hipY + i, x = hipX + Math.round((step * i) / len), boot = y > foot - 6;
      const c = boot ? cb : cl;
      p.hline(x, y, b.lw, c);
      p.set(x, y, lit(c)); p.set(x + b.lw - 1, y, dim(c));
      if (boot && y === foot) p.hline(x, y, b.lw, deep(pal.boot));          // sole
      if (!boot && i === Math.floor(len * 0.45)) p.hline(x + 1, y, b.lw - 2, lit(c)); // knee
    }
    if (step > 0 || (step === 0 && lift === 0)) p.rect(hipX + step + b.lw, foot - 2, 2, 3, cb), p.set(hipX + step + b.lw + 1, foot, deep(pal.boot)); // toe
  };
  leg(b.tx + 2, (o.stepB ?? 0) * 2, (o.liftB ?? 0) * 2, true);
  leg(b.tx + b.tw - b.lw - 2, (o.stepF ?? 0) * 2, (o.liftF ?? 0) * 2, false);
}

function arm(p, pal, x, y, len, back) {
  const c = back ? dim(pal.arm) : pal.arm;
  box(p, x, y, 4, len, c);
  const hand = pal.glove ?? pal.skin;
  p.rect(x, y + len, 4, 3, back ? dim(hand) : hand);
  p.hline(x, y + len, 4, back ? dim(c) : deep(c)); // cuff
}

function arms(p, pal, b, o, bob, which) {
  const sy = b.torsoY + 2 + bob, backX = b.tx - 2, frontX = b.tx + b.tw - 2;
  if (o.climb) {
    const r = (o.reach ?? 0) * 2;
    if (which === 'back') arm(p, pal, backX, sy - 10 - r, 13 + r, false);
    else arm(p, pal, frontX, sy - 10 + r, 13 - r, false);
    return;
  }
  if (o.up) { arm(p, pal, which === 'back' ? backX : frontX, sy - 9, 11, which === 'back'); return; }
  const swing = (o.swing ?? 0) * 2;
  if (which === 'back') arm(p, pal, backX - Math.max(0, swing), sy, 12, true);
  else arm(p, pal, frontX + Math.max(0, -swing), sy, 12, false);
}

function face(p, pal, o, top, b) {
  const x = b.hx;
  box(p, x, top, HEAD, HEAD, pal.skin);
  p.vline(x + HEAD - 1, top + 3, 7, dim(pal.skin)); // jaw shadow
  if (o.climb) { box(p, x, top, HEAD, HEAD, pal.hair ?? pal.skin); return; } // back of the head
  p.rect(x + 3, top + 5, 2, 3, dim(pal.skin)); p.set(x + 3, top + 6, deep(pal.skin)); // ear
  if (pal.hair) { p.rect(x, top, HEAD, 3, pal.hair); p.rect(x, top, 3, 6, pal.hair); p.hline(x + 1, top, HEAD - 2, lit(pal.hair)); }
  if (o.stun) { // dizzy X eyes
    for (const [dx, dy] of [[0, 0], [1, 1], [2, 2], [0, 2], [2, 0]]) p.set(x + 7 + dx, top + 4 + dy, pal.eye);
  } else {
    p.rect(x + 8, top + 4, 2, 3, pal.eye); p.set(x + 8, top + 4, pal.white);  // eye with glint
    p.hline(x + 7, top + 3, 4, pal.brow ?? pal.hair ?? pal.eye);              // brow
  }
  p.set(x + HEAD - 1, top + 6, dim(pal.skin)); p.set(x + HEAD - 1, top + 7, dim(pal.skin)); // nose
  p.hline(x + 8, top + 9, 3, deep(pal.skin));                                // mouth
}

function stars(p, pal, b, top) {
  const star = pal.star ?? STUN_STAR;
  for (const [dx, dy] of [[-4, -6], [6, -10], [16, -6]]) {
    const x = b.hx + dx, y = top + dy;
    p.set(x, y, pal.white); p.set(x - 1, y, star); p.set(x + 1, y, star); p.set(x, y - 1, star); p.set(x, y + 1, star);
  }
}

/** Draw function for the 40x64 rig; parts hooks as in the classic rig (back, torso, head), in 2x coordinates. */
export function hdRig(build, parts = {}) {
  const b = BUILDS[build];
  if (!b) throw new Error(`unknown hd build ${build}`);
  return (p, pal, o) => {
    const bob = (o.bob ?? 0) * 2, top = b.headY + bob;
    parts.back?.(p, pal, o, top, b);
    arms(p, pal, b, o, bob, 'back');
    legs(p, pal, b, o);
    box(p, b.tx, b.torsoY + bob, b.tw, b.hipY - b.torsoY, pal.torso);
    parts.torso?.(p, pal, o, bob, b);
    p.rect(b.tx, b.hipY - 2 + bob, b.tw, 2, pal.belt); p.hline(b.tx, b.hipY - 2 + bob, b.tw, lit(pal.belt));
    arms(p, pal, b, o, bob, 'front');
    face(p, pal, o, top, b);
    parts.head?.(p, pal, o, top, b);
    if (o.stun) stars(p, pal, b, top);
  };
}

function hdSpec(name, palette, parts, { build = 'slim' } = {}) {
  return { name, size: [...HD_SIZE], outline: OUTLINE, palette: withRamps({ star: STUN_STAR, white: '#ffffff', ...palette }), poses: humanoidPoses(hdRig(build, parts)), anims: HUMANOID_ANIMS };
}
const thick = (p, x0, y0, x1, y1, c) => { p.line(x0, y0, x1, y1, c); p.line(x0 + 1, y0, x1 + 1, y1, c); };

// Palettes match the classic set (src/ui/runner-sprites.js) so a runner is recognisable in both modes.
const NEO = hdSpec('neo', {
  skin: '#e0a882', eye: '#1a2230', hair: '#8a5a36', beard: '#8a5a36', hat: '#c8202a', trim: '#f2f2f2', glasses: '#d4af37',
  lens: '#7fe6ff', torso: '#1a2230', vest: '#1e4d8c', badge: '#e6fbff', belt: '#2c2f36', arm: '#2c2f36', glove: '#111318',
  legs: '#1a2230', boot: '#111318', sheath: '#2c2f36', hilt: '#111318', cyan: '#38e0ff',
}, {
  back: (p, pal, o, top) => {
    if (o.climb) return;
    thick(p, 8, top + 8, 17, top + 30, pal.sheath);                       // katana sheath
    box(p, 6, top + 2, 4, 7, pal.hilt); p.set(7, top + 4, pal.cyan); p.set(7, top + 6, pal.cyan); // wrapped hilt, glow
  },
  torso: (p, pal, o, bob, b) => {
    const y = b.torsoY + bob;
    box(p, b.tx, y, b.tw, 13, pal.vest);
    p.rect(b.tx + 7, y, 2, 13, pal.torso);                                  // open vest front
    for (let i = 1; i < 13; i += 2) p.set(b.tx + 6, y + i, lit(pal.vest));  // zipper teeth
    if (!o.climb) { p.rect(b.tx + 11, y + 3, 3, 2, pal.badge); p.set(b.tx + 11, y + 3, pal.white); } // NEO badge
    p.rect(b.tx + b.tw - 5, b.hipY - 2 + bob, 3, 2, pal.glasses);          // belt buckle
  },
  head: (p, pal, o, top, b) => {
    const x = b.hx;
    box(p, x, top - 7, 12, 4, pal.hat); box(p, x + 2, top - 10, 8, 3, pal.hat); // Santa hat crown
    p.rect(x - 3, top - 10, 5, 2, pal.hat);                                // tip flops back
    p.rect(x - 5, top - 11, 3, 3, pal.trim); p.set(x - 5, top - 11, lit(pal.trim)); // pom
    p.rect(x - 2, top - 3, 16, 3, pal.trim);                               // fur brim
    for (let i = 0; i < 16; i += 3) p.set(x - 2 + i, top - 1, dim(pal.trim));
    if (o.climb) return;
    p.rect(x + 6, top + 3, 6, 3, pal.glasses); p.rect(x + 7, top + 4, 4, 1, pal.lens); p.set(x + 7, top + 4, pal.white); // scanner glasses
    p.rect(x + 1, top + 4, 2, 4, pal.beard);                               // sideburn
    p.rect(x + 2, top + 8, 10, 3, pal.beard); p.rect(x + 4, top + 11, 7, 2, pal.beard); p.rect(x + 5, top + 13, 4, 1, pal.beard);
    for (let i = 0; i < 10; i++) if (hash2(i, top, 7) > 0.55) p.set(x + 2 + i, top + 9 + (i % 3), lit(pal.beard)); // texture
    p.hline(x + 8, top + 8, 3, deep(pal.beard));                           // mouth in the beard
  },
});

const KIKO = hdSpec('kiko', {
  skin: '#e8b48e', blush: '#e88a8a', eye: '#2a1a10', hair: '#4a2c1a', kanzashi: '#c8a040', gem: '#c83a3a', torso: '#24305a', green: '#2f5a3a',
  vial: '#d08a3a', vial2: '#7ac0a0', belt: '#6a4a2a', arm: '#24305a', glove: '#3a2a20', legs: '#1c1c22', boot: '#2a2f45',
  basket: '#a88050', basketD: '#7a5a34', leaf: '#5aa040',
}, {
  back: (p, pal, o, top, b) => {
    box(p, 4, top + 14, 11, 15, pal.basket);                               // herb basket with weave
    for (let y = top + 16; y < top + 29; y += 3) p.hline(4, y, 11, pal.basketD);
    for (let x = 6; x < 15; x += 3) for (let y = top + 15; y < top + 29; y += 6) p.set(x, y, lit(pal.basket));
    for (const [dx, dy] of [[5, 12], [7, 10], [9, 12], [11, 11], [6, 13]]) p.set(dx, top + dy, pal.leaf);
    p.rect(12, top + 10, 2, 4, pal.vial);
    box(p, b.hx - 2, top + 4, 5, 18, pal.hair);                            // long hair down the back
  },
  torso: (p, pal, o, bob, b) => {
    const y = b.torsoY + bob;
    box(p, b.tx, y, b.tw, 16, pal.torso);
    thick(p, b.tx + 2, y, b.tx + 12, y + 10, pal.green);                   // haori lapel
    if (o.climb) return;
    p.hline(b.tx + 1, y + 6, b.tw - 2, pal.belt);                          // bandolier
    for (let i = 0; i < 4; i++) { const vx = b.tx + 3 + i * 3; p.rect(vx, y + 4, 2, 3, i % 2 ? pal.vial2 : pal.vial); p.set(vx, y + 4, pal.white); }
  },
  head: (p, pal, o, top, b) => {
    const x = b.hx;
    box(p, x, top - 3, 12, 5, pal.hair);                                   // hair crown
    box(p, x + 2, top - 9, 6, 6, pal.hair);                                // bun
    thick(p, x - 4, top - 8, x + 9, top - 4, pal.kanzashi); p.rect(x - 5, top - 9, 2, 2, pal.gem); // hairpin + bead
    if (o.climb) return;
    p.rect(x + 6, top, 6, 3, pal.hair);                                    // bangs
    p.rect(x, top, 3, 10, pal.hair); p.vline(x, top, 10, lit(pal.hair));   // side lock
    p.set(x + 10, top + 8, pal.blush); p.set(x + 11, top + 8, pal.blush); // blush
  },
});

const BENKAI = hdSpec('benkai', {
  skin: '#c89070', eye: '#1a1410', hair: '#2a2420', brow: '#2a2420', beard: '#3a3530', beardG: '#8a8580', scar: '#a86a58',
  torso: '#22305a', plate: '#4a5068', lace: '#b8423a', rope: '#b89a60', belt: '#5a4430', arm: '#22305a', glove: '#3a2a1a',
  legs: '#1e2a4a', boot: '#2a2520', pack: '#5a5048', packD: '#3a342e', club: '#5a3a22', spike: '#a8a8b0',
}, {
  back: (p, pal, o, top) => {
    box(p, 1, top + 8, 12, 24, pal.pack);                                  // courier pack, two pouches + strap
    p.frame(1, top + 8, 12, 12, pal.packD); p.frame(1, top + 20, 12, 12, pal.packD);
    p.rect(5, top + 13, 4, 2, pal.rope); p.rect(5, top + 25, 4, 2, pal.rope);
    if (!o.climb && !o.up) {                                               // spiked club over the shoulder
      thick(p, 3, top - 6, 34, top + 18, pal.club); p.line(4, top - 7, 35, top + 17, lit(pal.club));
      for (const t of [2, 6, 10, 14]) p.rect(4 + t * 2, top - 8 + t * 2 - 2, 2, 2, pal.spike);
    }
  },
  torso: (p, pal, o, bob, b) => {
    const y = b.torsoY + bob;
    for (let r = 0; r < 3; r++) {                                          // laced lacquer plates
      box(p, b.tx, y + 2 + r * 4, b.tw, 3, pal.plate);
      for (let i = 2; i < b.tw; i += 5) p.set(b.tx + i, y + 4 + r * 4, pal.lace);
    }
    for (let i = 0; i < b.tw; i++) p.set(b.tx + i, b.hipY - 4 + bob + (i % 2), i % 2 ? dim(pal.rope) : pal.rope); // twisted rope
    box(p, b.tx - 2, y, 4, 5, pal.plate); box(p, b.tx + b.tw - 2, y, 4, 5, pal.plate); // sode
  },
  head: (p, pal, o, top, b) => {
    const x = b.hx;
    box(p, x, top - 2, 12, 4, pal.hair); box(p, x + 4, top - 7, 4, 5, pal.hair); p.hline(x + 4, top - 3, 4, pal.rope); // topknot + tie
    if (o.climb) return;
    p.rect(x + 6, top + 3, 5, 1, pal.brow);                                // heavy brow
    box(p, x + 2, top + 8, 10, 4, pal.beard); p.rect(x + 4, top + 12, 7, 2, pal.beard);
    for (const [dx, dy] of [[5, 9], [9, 10], [7, 12], [3, 9]]) p.set(x + dx, top + dy, pal.beardG); // grey streaks
    p.line(x + 6, top + 1, x + 8, top + 6, pal.scar);                       // scar
    p.hline(x + 8, top + 8, 3, deep(pal.beard));
  },
}, { build: 'wide' });

export const HD_RUNNER_SPECS = { neo: NEO, kiko: KIKO, benkai: BENKAI };
export const SPRITE_SPECS = HD_RUNNER_SPECS; // tools/sprites.mjs default export name

export const buildHdRunnerSprites = (specs = HD_RUNNER_SPECS) => buildFacingSprites(specs);
