// Pixel-art runner sprites for the cast in data/runner-cast.json, drawn on the character-kit humanoid rig from the
// shinobi-rx-assets reference plates (shinobi.<id>.reference). Pure and DOM-free: Node tests and tools/sprites.mjs
// build the same PixBufs the browser blits. Check: node tools/sprites.mjs src/ui/runner-sprites.js --bg '#f4f6f8'
import {
  humanoidSpec, buildFacingSprites, createFacingView, pickPlatformerAnim, HUMANOID_SIZE, HUMANOID_FOOT_ROW, HUMANOID_ANIM_NAMES,
} from '../kits/character-kit/index.js';

export const SPRITE_W = HUMANOID_SIZE[0], SPRITE_H = HUMANOID_SIZE[1];
export const FOOT_ROW = HUMANOID_FOOT_ROW;
export const OUTLINE = '#1b2733'; // dark rim: the warehouse interior is white (src/ui/warehouse.js), a light rim vanishes on it
export const ANIMS = HUMANOID_ANIM_NAMES;

// Palettes follow each asset.json palette and the plate colours.
const NEO = humanoidSpec('neo', {
  skin: '#e0a882', eye: '#1a2230', hair: '#8a5a36', beard: '#8a5a36', hat: '#c8202a', trim: '#f2f2f2', glasses: '#d4af37',
  torso: '#1a2230', vest: '#1e4d8c', badge: '#e6fbff', belt: '#2c2f36', arm: '#2c2f36', glove: '#111318',
  legs: '#1a2230', boot: '#111318', sheath: '#2c2f36', hilt: '#111318', cyan: '#38e0ff',
}, {
  back: (p, pal, o, top) => { if (!o.climb) { p.line(4, top + 3, 8, top + 14, pal.sheath); p.rect(3, top + 1, 2, 3, pal.hilt); p.set(4, top + 4, pal.cyan); } },
  torso: (p, pal, o, bob, b) => {
    p.rect(b.tx, b.torsoY + bob, b.tw, 6, pal.vest);
    p.vline(b.tx + 4, b.torsoY + bob, 6, pal.torso);                     // open vest front
    if (!o.climb) p.set(b.tx + 6, b.torsoY + 2 + bob, pal.badge);       // NEO name badge
  },
  head: (p, pal, o, top, b) => {
    p.rect(b.hx - 1, top - 2, 8, 2, pal.trim);                            // Santa hat: brim, crown, pom
    p.rect(b.hx, top - 4, 6, 2, pal.hat); p.rect(b.hx + 1, top - 5, 3, 1, pal.hat);
    p.set(b.hx - 1, top - 5, pal.trim);
    if (o.climb) return;
    p.hline(b.hx + 3, top + 2, 3, pal.glasses);                           // ocular scanner glasses
    p.rect(b.hx, top + 3, 6, 3, pal.beard); p.rect(b.hx + 1, top + 6, 4, 2, pal.beard);
  },
}, { outline: OUTLINE });

const KIKO = humanoidSpec('kiko', {
  skin: '#e8b48e', eye: '#2a1a10', hair: '#4a2c1a', kanzashi: '#c8a040', torso: '#24305a', green: '#2f5a3a', vial: '#d08a3a',
  belt: '#6a4a2a', arm: '#24305a', glove: '#3a2a20', legs: '#1c1c22', boot: '#2a2f45',
  basket: '#a88050', basketD: '#7a5a34', leaf: '#5aa040',
}, {
  back: (p, pal, o, top, b) => {
    p.rect(3, top + 7, 5, 7, pal.basket); p.hline(3, top + 9, 5, pal.basketD); p.hline(3, top + 12, 5, pal.basketD);
    p.set(3, top + 6, pal.leaf); p.set(5, top + 5, pal.leaf); p.set(6, top + 6, pal.vial);
    p.rect(b.hx - 1, top + 2, 3, 9, pal.hair);                            // long hair down the back
  },
  torso: (p, pal, o, bob, b) => {
    p.rect(b.tx, b.torsoY + bob, b.tw, 9, pal.torso);
    p.line(b.tx + 1, b.torsoY + bob, b.tx + 6, b.torsoY + 5 + bob, pal.green); // haori lapel
    if (!o.climb) p.hline(b.tx + 2, b.torsoY + 3 + bob, 4, pal.vial);         // vial bandolier
  },
  head: (p, pal, o, top, b) => {
    p.rect(b.hx, top - 2, 6, 3, pal.hair); p.rect(b.hx + 1, top - 4, 3, 2, pal.hair); // bun
    p.hline(b.hx - 1, top - 3, 6, pal.kanzashi);
    if (!o.climb) p.vline(b.hx, top, 4, pal.hair);
  },
}, { outline: OUTLINE });

const BENKAI = humanoidSpec('benkai', {
  skin: '#c89070', eye: '#1a1410', hair: '#2a2420', beard: '#3a3530', beardG: '#8a8580', scar: '#a86a58',
  torso: '#22305a', plate: '#4a5068', rope: '#b89a60', belt: '#5a4430', arm: '#22305a', glove: '#3a2a1a',
  legs: '#1e2a4a', boot: '#2a2520', pack: '#5a5048', packD: '#3a342e', club: '#5a3a22', spike: '#a8a8b0',
}, {
  back: (p, pal, o, top) => {
    p.rect(1, top + 4, 6, 12, pal.pack); p.frame(1, top + 4, 6, 6, pal.packD); p.frame(1, top + 10, 6, 6, pal.packD);
    if (!o.climb && !o.up) { p.line(2, top - 3, 17, top + 9, pal.club); for (const t of [3, 6, 9]) p.set(2 + t + 1, top - 3 + t - 1, pal.spike); }
  },
  torso: (p, pal, o, bob, b) => {
    for (let r = 0; r < 3; r++) p.hline(b.tx, b.torsoY + 1 + r * 2 + bob, b.tw, pal.plate); // lacquer plate rows
    p.hline(b.tx, b.hipY - 2 + bob, b.tw, pal.rope);
    p.rect(b.tx - 1, b.torsoY + bob, 2, 2, pal.plate); p.rect(b.tx + b.tw - 1, b.torsoY + bob, 2, 2, pal.plate); // sode
  },
  head: (p, pal, o, top, b) => {
    p.rect(b.hx, top - 1, 6, 2, pal.hair); p.rect(b.hx + 2, top - 3, 2, 2, pal.hair); // topknot
    if (o.climb) return;
    p.rect(b.hx + 1, top + 4, 5, 3, pal.beard); p.set(b.hx + 3, top + 5, pal.beardG); p.set(b.hx + 5, top + 4, pal.beardG);
    p.set(b.hx + 3, top + 1, pal.scar);
  },
}, { build: 'wide', outline: OUTLINE });

export const RUNNER_SPECS = { neo: NEO, kiko: KIKO, benkai: BENKAI };
export const SPRITE_SPECS = RUNNER_SPECS; // tools/sprites.mjs default export name

/** Build every runner once: { [castId]: { right: {anim: PixBuf[]}, left: {anim: PixBuf[]}, fps, loop } }. */
export const buildRunnerSprites = (specs = RUNNER_SPECS) => buildFacingSprites(specs);
/** Which animation a player snapshot should show. `dx` is horizontal movement since the last frame (px). */
export const pickAnim = pickPlatformerAnim;
/** Render-side facing + animation state driven by successive snapshots: update(player, dt) -> { anim, facing, index }. */
export const createRunnerView = () => createFacingView();
