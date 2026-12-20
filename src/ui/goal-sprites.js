// Goal marker sprites: the supply crate the runner climbs to. A white pharmacy crate with a green cross on a wooden
// pallet, a green pennant waving on a pole. One painter, two densities: px 1 (classic, 20x24) and px 2 (detailed,
// 40x48, adds shading, plank gaps and a pole cap). Same game box as the old green placeholder
// rect: x+width-24 .. x+width-4, y-24 .. y on the goal tier. Render-only; the frame comes from snapshot time.
// Tests: test/ui/goal-sprites.test.mjs (GS-01..05).
import { PixBuf, shade, hex } from '../kits/art-kit/index.js';
import { DRUM_OUTLINE } from './drum-sprites.js';

export const GOAL_W = 20, GOAL_H = 24;      // game units
export const GOAL_INSET = 4;                // gap between the sprite's right edge and the tier end
export const GOAL_FRAMES = 4;
export const GOAL_FPS = 6;
export const GOAL_STYLE = Object.freeze({
  crate: '#eef3f6', crateEdge: '#c8d2da', cross: '#2fa84f', wood: '#a07a4c', woodDark: '#7a5a36',
  pole: '#5f6b78', flag: '#2fa84f', cap: '#f2c230',
});

const tone = (c, f) => hex(shade(c, f));

function paint(style, px, k) {
  const p = new PixBuf(GOAL_W * px, GOAL_H * px), S = style;
  const R = (x, y, w, h, c) => p.rect(Math.round(x * px), Math.round(y * px), Math.round(w * px), Math.round(h * px), c);
  // Pallet: deck boards on three blocks.
  R(1, 20, 18, 1.5, S.wood);
  for (const bx of [1.5, 8.5, 15.5]) R(bx, 21.5, 3, 2.5, S.woodDark);
  // Crate.
  R(2, 9, 16, 11, S.crate);
  R(2, 19, 16, 1, S.crateEdge); R(17, 9, 1, 11, S.crateEdge);
  R(7.5, 10.5, 4, 8, S.cross); R(4.5, 12.5, 10, 4, S.cross); // green cross, centred on the crate face (2..17)
  // Pole and pennant (waves: each column bobs with the frame).
  R(3, 0.5, 1, 8.5, S.pole);
  const cols = 7;
  for (let c = 0; c < cols; c++) {
    const bob = Math.round(Math.sin(c * 0.9 - (k * Math.PI) / 2) * (px === 1 ? 0.6 : 1.2)) / px;
    const h = 4 - (c * 2.5) / cols; // tapers to the tip
    R(4 + c, 1 + (4 - h) / 2 + bob, 1, h, S.flag);
  }
  if (px >= 2) { // detailed-only shading and texture, 0.5-unit steps
    const lit = tone(S.cross, 1.28), dim = tone(S.cross, 0.72);
    R(2, 9, 16, 0.5, '#ffffff'); R(2, 9, 0.5, 11, '#ffffff');                  // lit top and left edge
    R(7.5, 10.5, 4, 0.5, lit); R(4.5, 12.5, 3, 0.5, lit); R(11.5, 12.5, 3, 0.5, lit); // cross bevel
    R(11, 10.5, 0.5, 2, dim); R(14, 12.5, 0.5, 4, dim); R(11, 16.5, 0.5, 2, dim);
    R(7.5, 18, 4, 0.5, dim); R(4.5, 16, 3, 0.5, dim); R(11.5, 16, 3, 0.5, dim);
    R(1, 20, 18, 0.5, tone(S.wood, 1.28));
    for (const gx of [5, 9.5, 14]) R(gx, 20, 0.5, 1.5, S.woodDark);             // plank gaps
    R(3.5, 0.5, 0.5, 8.5, tone(S.pole, 0.72));
    R(2.5, 0, 2, 1, S.cap);                                                      // pole cap
  }
  return p.outline(DRUM_OUTLINE);
}

/** { frames: PixBuf[GOAL_FRAMES], w, h, px } at a sprite density (1 classic, 2 detailed). */
export function buildGoalSprites(px = 1, style = GOAL_STYLE) {
  return { frames: Array.from({ length: GOAL_FRAMES }, (_, k) => paint(style, px, k)), w: GOAL_W * px, h: GOAL_H * px, px };
}

/** Pennant frame at sim time t (seconds); never negative. */
export function goalFrame(t) {
  return ((Math.floor((t || 0) * GOAL_FPS) % GOAL_FRAMES) + GOAL_FRAMES) % GOAL_FRAMES;
}

/** Top-left of the goal sprite for a goal tier, in game units. */
export const goalPos = (tier) => ({ x: tier.x + tier.width - GOAL_W - GOAL_INSET, y: tier.y - GOAL_H });
