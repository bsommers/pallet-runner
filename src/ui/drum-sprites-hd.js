// Detailed (2x) pill-drum sprites for the "detailed" art mode (src/ui/art-mode.js): the same end-on drums as
// src/ui/drum-sprites.js at 32x32, twice the pixels. Adds a shaded steel rim with six rivets, a groove ring, a
// pressed lid with light from the top-left, a printed tick ring and a shaded capsule that turn as the drum rolls,
// and a fixed specular glint. Same hazard ids and base colours as the classic set (tan fibre = smashable,
// red steel = deadly). The roll frame comes from classic drumFrame (game units), so both sets turn in step.
// Pure and DOM-free. Tests: test/ui/drum-sprites-hd.test.mjs (DH-01..05).
import { PixBuf, shade, hex } from '../kits/art-kit/index.js';
import { DRUM_STYLES, DRUM_FRAMES, DRUM_OUTLINE } from './drum-sprites.js';

export const HD_DRUM_SIZE = 32;
export const HD_DRUM_FOOT_ROW = 31; // 2 * (classic DRUM_FOOT_ROW + 1) - 1: the same game-space foot line
export const HD_DRUM_PX = 2;
const CX = 15.5, CY = 17, R = 13.4, RIM = 2.8, RIVETS = 6; // six rivets: 8 frames of 45 degrees visibly move them

const tone = (c, f) => hex(shade(c, f));
const ramp = (c) => ({ deep: tone(c, 0.5), dim: tone(c, 0.72), base: hex(c), lit: tone(c, 1.28) });

function drawFrame(style, k) {
  const p = new PixBuf(HD_DRUM_SIZE, HD_DRUM_SIZE);
  const lid = ramp(style.lid), rim = ramp(style.rim), A = ramp(style.capA), B = ramp(style.capB);
  const a = (k / DRUM_FRAMES) * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a);
  const inner = R - RIM;
  for (let y = 0; y < HD_DRUM_SIZE; y++) for (let x = 0; x < HD_DRUM_SIZE; x++) {
    const dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy);
    if (d > R) continue;
    const light = d > 0 ? (-dx - dy) / (d * Math.SQRT2) : 0; // +1 facing the top-left light, -1 away
    let c;
    if (d > inner) { // steel rim, shaded round its edge, rivets turning with the drum
      c = light > 0.45 ? rim.lit : light < -0.75 ? rim.deep : light < -0.2 ? rim.dim : rim.base;
      const mid = R - RIM / 2;
      for (let j = 0; j < RIVETS; j++) {
        const t = a + (j * 2 * Math.PI) / RIVETS, rx = CX + Math.cos(t) * mid, ry = CY + Math.sin(t) * mid;
        const e = Math.hypot(x - rx, y - ry);
        if (e <= 1.2) c = (x - rx) + (y - ry) < 0 ? rim.lit : rim.deep; // domed head: lit top-left, shadow bottom-right
      }
    } else if (d > inner - 1) { // groove just inside the rim
      c = light > 0.3 ? lid.dim : rim.deep;
    } else {
      const along = dx * ux + dy * uy, cross = -dx * uy + dy * ux;
      const seg = Math.max(0, Math.abs(along) - 4.2), cap = Math.hypot(seg, cross);
      if (cap <= 2.7) { // capsule, split at the seam, shaded across its body in screen space
        const half = along < 0 ? A : B;
        const side = cross * (ux - uy); // offset from the capsule axis toward bottom-right (+) or top-left (-)
        c = Math.abs(along) < 0.6 ? A.dim : side < -1.2 ? half.lit : side > 1.2 ? half.dim : half.base;
      } else if (Math.abs(d - 8.6) < 0.6 && ((Math.atan2(dy, dx) - a + 8 * Math.PI) % (Math.PI / 6)) < 0.22) {
        c = lid.dim; // printed tick ring
      } else if (Math.abs(d - (inner - 2.6)) < 0.5) {
        c = light > 0 ? lid.dim : lid.lit; // pressed ring: lit on the side away from the light
      } else if (d > inner - 3.6 && light > 0.55) {
        c = style.shine; // fixed specular glint, top-left
      } else {
        c = light > 0.6 && d > 5 ? lid.lit : light < -0.7 && d > 9 ? lid.dim : lid.base;
      }
    }
    p.set(x, y, c);
  }
  return p.outline(DRUM_OUTLINE);
}

/** { hazardId: PixBuf[DRUM_FRAMES] } for every drum style, 32x32. */
export function buildHdDrumSprites(styles = DRUM_STYLES) {
  const out = {};
  for (const [id, style] of Object.entries(styles)) out[id] = Array.from({ length: DRUM_FRAMES }, (_, k) => drawFrame(style, k));
  return out;
}
