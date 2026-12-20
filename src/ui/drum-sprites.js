// Pill-drum sprites: a drum rolling along a girder, seen end-on (round lid, rim, a printed capsule that
// turns as it rolls). Built from the art-kit PixBuf so Node tests check the same pixels the browser blits.
// Render-only: the frame comes from the drum's x (it rolls without slipping), so rolling left spins it
// back the other way and the sim needs no rotation state. Tests: test/ui/drum-sprites.test.mjs (DS-01..05).
import { PixBuf } from '../kits/art-kit/index.js';

export const DRUM_SIZE = 16;      // sprite is 16x16; the sim box is 14x12, the rim overhangs it by a pixel or two
export const DRUM_FOOT_ROW = 15;  // lowest outline row: sits on the girder (drawn at y - DRUM_FOOT_ROW - 1)
export const DRUM_FRAMES = 8;     // 45-degree steps
export const DRUM_OUTLINE = '#1b2733';
const CX = 7.5, CY = 8.5, R = 6.2, RIM = 1.3; // lid circle inside the 16x16 box

// a: fibre drum (smashable: Benkai bursts it); b: steel drum (not smashable). Colours keep the old placeholder
// hues so players who learned "tan = breakable, red = deadly" are not retrained.
export const DRUM_STYLES = Object.freeze({
  'pill-drum-a': { lid: '#d9a54e', rim: '#a8762c', shine: '#f0cd86', capA: '#ffffff', capB: '#2f7fd0' },
  'pill-drum-b': { lid: '#a83a3a', rim: '#6e2222', shine: '#d46a6a', capA: '#ffffff', capB: '#3fa34d' },
});

function drawFrame(style, k) {
  const p = new PixBuf(DRUM_SIZE, DRUM_SIZE);
  const a = (k / DRUM_FRAMES) * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a);
  for (let y = 0; y < DRUM_SIZE; y++) for (let x = 0; x < DRUM_SIZE; x++) {
    const dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy);
    if (d > R) continue;
    let c = d > R - RIM ? style.rim : style.lid;
    if (d <= R - RIM) {
      const along = dx * ux + dy * uy, across = Math.abs(-dx * uy + dy * ux);
      if (across <= 1.1 && Math.abs(along) <= 3.6) c = along < 0 ? style.capA : style.capB; // the capsule
      else if (dx < -1.5 && dy < -1.5 && d > R - RIM - 1.4) c = style.shine;        // fixed top-left glint
    }
    p.set(x, y, c);
  }
  return p.outline(DRUM_OUTLINE);
}

/** { hazardId: PixBuf[DRUM_FRAMES] } for every drum style. */
export function buildDrumSprites(styles = DRUM_STYLES) {
  const out = {};
  for (const [id, style] of Object.entries(styles)) out[id] = Array.from({ length: DRUM_FRAMES }, (_, k) => drawFrame(style, k));
  return out;
}

/** Roll frame for a drum at x: one full turn per lid circumference, never negative. */
export function drumFrame(x) {
  const turn = (2 * Math.PI * R) / DRUM_FRAMES; // px rolled per frame
  return ((Math.floor(x / turn) % DRUM_FRAMES) + DRUM_FRAMES) % DRUM_FRAMES;
}
