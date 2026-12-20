// Detailed (2x) girders and ladders for the "detailed" art mode (src/ui/art-mode.js). A tier is a blue painted
// steel I-beam seen side-on: top flange, recessed web with a lattice, bottom flange, bolted splice plates,
// worn-paint specks (fixed per position via hash2) and yellow/black caution stripes at the ends. Same box as the
// classic drawGirder: x..x+width, y..y+GIRDER_DEPTH; tier.y is the walking surface. Ladders: rails with a
// highlight and shadow edge, rungs with a shadow and end bolts. Detail goes down to 0.5 units (one device pixel
// at 2x). Drum stop lips: drawStopHd. Tests: test/ui/girders-hd.test.mjs (GH-01..05).
import { hash2 } from '../kits/art-kit/index.js';
import { WAREHOUSE, GIRDER_DEPTH, STOP_W, STOP_H } from './warehouse.js';

export const GIRDER_HD = Object.freeze({
  blue: WAREHOUSE.blue, blueLight: WAREHOUSE.blueLight, blueDark: WAREHOUSE.blueDark, web: '#003a5c',
  plate: '#0b5a8a', bolt: WAREHOUSE.rivet, boltShadow: '#002b44', worn: '#7d8c98',
  caution: '#f2c230', cautionDark: '#1b2733',
  rail: WAREHOUSE.rail, railLight: '#8794a2', railDark: '#434c56', rung: WAREHOUSE.rung, rungLight: '#b3bcc6', rungShadow: '#6a7581',
});
const G = GIRDER_HD;
const FLANGE = 3, STRIPE_W = 6, STRIPE_PERIOD = 4, SPLICE = 64;

function caution(ctx, x0, y, d) { // yellow plate with diagonal black bands, merged into runs per half-unit row
  ctx.fillStyle = G.caution; ctx.fillRect(x0, y, STRIPE_W, d);
  ctx.fillStyle = G.cautionDark;
  for (let r = 0; r < d * 2; r++) {
    const yy = y + r / 2;
    for (let s = -STRIPE_PERIOD * 4; s < STRIPE_W + d; s += STRIPE_PERIOD) {
      const a = Math.max(0, s - r / 2), b = Math.min(STRIPE_W, s - r / 2 + STRIPE_PERIOD / 2);
      if (b > a) ctx.fillRect(x0 + a, yy, b - a, 0.5);
    }
  }
}

/** One tier: a blue I-beam whose top edge is the walking surface (tier.y). */
export function drawGirderHd(ctx, tier) {
  const x = tier.x, y = tier.y, w = tier.width, d = GIRDER_DEPTH, webY = y + FLANGE, webH = d - 2 * FLANGE;
  ctx.fillStyle = G.web; ctx.fillRect(x, webY, w, webH); // recessed web
  ctx.strokeStyle = G.blueDark; ctx.lineWidth = 1.5; ctx.beginPath(); // lattice
  for (let i = x; i < x + w; i += 12) {
    const a = Math.min(i + 6, x + w), b = Math.min(i + 12, x + w);
    ctx.moveTo(i, webY); ctx.lineTo(a, webY + webH); ctx.lineTo(b, webY);
  }
  ctx.stroke();
  ctx.fillStyle = G.blue; ctx.fillRect(x, y, w, FLANGE); ctx.fillRect(x, y + d - FLANGE, w, FLANGE); // flanges
  ctx.fillStyle = G.blueLight; ctx.fillRect(x, y, w, 0.5); ctx.fillRect(x, y + d - FLANGE, w, 0.5); // lit top edges
  ctx.fillStyle = G.blueDark; ctx.fillRect(x, y + FLANGE - 0.5, w, 0.5); ctx.fillRect(x, y + d - 0.5, w, 0.5); // undersides
  ctx.fillStyle = G.web; ctx.fillRect(x, webY, w, 0.5); // flange shadow on the web
  // Splice plates with four bolts each.
  for (let i = x + SPLICE / 2; i + 8 < x + w - STRIPE_W; i += SPLICE) {
    ctx.fillStyle = G.plate; ctx.fillRect(i, y + 1.5, 8, d - 3);
    ctx.fillStyle = G.blueLight; ctx.fillRect(i, y + 1.5, 8, 0.5); ctx.fillRect(i, y + 1.5, 0.5, d - 3);
    for (const [bx, by] of [[i + 1.5, y + 3], [i + 5.5, y + 3], [i + 1.5, y + d - 4.5], [i + 5.5, y + d - 4.5]]) {
      ctx.fillStyle = G.boltShadow; ctx.fillRect(bx + 0.5, by + 0.5, 1, 1);
      ctx.fillStyle = G.bolt; ctx.fillRect(bx, by, 1, 1);
    }
  }
  // Flange rivets and worn-paint specks (fixed by position, so they do not shimmer).
  for (let i = x + 4; i < x + w - 2; i += 12) {
    ctx.fillStyle = G.bolt; ctx.fillRect(i, y + 1, 0.5, 0.5); ctx.fillRect(i, y + d - 2, 0.5, 0.5);
  }
  ctx.fillStyle = G.worn;
  for (let i = 0; i < w - 1; i++) {
    const h = hash2(Math.round(x + i), Math.round(y), 31);
    if (h > 0.9) ctx.fillRect(x + i, y + 0.5 + (h > 0.95 ? 0 : d - FLANGE), 0.5 + (h > 0.97 ? 0.5 : 0), 0.5);
  }
  if (w >= STRIPE_W * 3) { caution(ctx, x, y, d); caution(ctx, x + w - STRIPE_W, y, d); }
}

/** One drum stop lip (see drumStops in warehouse.js): a bolted steel block with a caution cap, x..x+STOP_W, y-STOP_H..y. */
export function drawStopHd(ctx, st) {
  const x = st.x, y = st.y - STOP_H;
  ctx.fillStyle = G.plate; ctx.fillRect(x, y, STOP_W, STOP_H);
  ctx.fillStyle = G.blueLight; ctx.fillRect(x, y, 0.5, STOP_H);
  ctx.fillStyle = G.web; ctx.fillRect(x + STOP_W - 0.5, y, 0.5, STOP_H);
  ctx.fillStyle = G.caution; ctx.fillRect(x, y, STOP_W, 1);
  ctx.fillStyle = G.cautionDark; ctx.fillRect(x + (st.side > 0 ? 0 : STOP_W - 1), y, 1, 1); // stripe on the drum side
  ctx.fillStyle = G.bolt; ctx.fillRect(x + 1.75, y + 2.5, 0.5, 0.5); ctx.fillRect(x + 1.75, y + 3.75, 0.5, 0.5);
}

/** One ladder: two shaded steel rails with bolted rungs, exactly l.top..l.bottom. */
export function drawLadderHd(ctx, l) {
  const h = l.bottom - l.top;
  for (let y = l.top + 6; y + 2.5 <= l.bottom; y += 10) {
    ctx.fillStyle = G.rungShadow; ctx.fillRect(l.x - 6, y + 2, 12, 0.5);
    ctx.fillStyle = G.rung; ctx.fillRect(l.x - 6, y, 12, 2);
    ctx.fillStyle = G.rungLight; ctx.fillRect(l.x - 6, y, 12, 0.5);
  }
  for (const rx of [l.x - 8, l.x + 6]) {
    ctx.fillStyle = G.rail; ctx.fillRect(rx, l.top, 2, h);
    ctx.fillStyle = G.railLight; ctx.fillRect(rx, l.top, 0.5, h);
    ctx.fillStyle = G.railDark; ctx.fillRect(rx + 1.5, l.top, 0.5, h);
  }
}
