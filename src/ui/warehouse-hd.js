// Detailed (2x) warehouse backdrop for the "detailed" art mode (src/ui/art-mode.js): a generic big-box warehouse,
// mostly white, with pallet racking along the back wall (boxes, shrink-wrapped loads, wooden pallets), bar-joist
// roof trusses, high-bay lamps with soft light, numbered aisle signs, steel columns with striped base guards and a
// polished concrete floor with reflections and a painted safety line. No real store photo, logo or name: the
// site is public. Drawn in game units; detail goes down to 0.5 units (one device pixel at 2x).
// Static, so drawWarehouseHd paints it once into an OffscreenCanvas and blits that each frame when one exists.
// Tests: test/ui/warehouse-hd.test.mjs (WD-01..05).
import { hash2 } from '../kits/art-kit/index.js';
import { WAREHOUSE } from './warehouse.js';

export const WAREHOUSE_HD = Object.freeze({
  wall: WAREHOUSE.wall, panel: '#e9edf1', panelEdge: '#dde3e9', skylight: '#e6f3fb',
  truss: '#b4bec8', trussLight: '#d3dae1',
  upright: '#8f9aa6', uprightHole: '#6f7a86', beam: '#e07b2a', beamDark: '#b55f1c',
  pallet: '#a07a4c', palletDark: '#7a5a36', box: '#c99a62', boxDark: '#a87c48', boxTape: '#e2c49a',
  wrap: '#eef3f6', wrapShine: '#ffffff', wrapEdge: '#c8d2da', tote: '#3f7fb5',
  lampShade: '#7d8893', lampGlow: '#fff8e6', cord: '#5f6b78',
  sign: WAREHOUSE.blue, signText: '#ffffff',
  column: '#cfd6dd', columnLight: '#e6ebef', columnDark: '#a9b3bd', guard: '#f2c230', guardStripe: '#1b2733',
  floor: '#d9dee3', floorDark: '#c7cdd3', joint: '#bfc6cd', safety: '#f2c230',
});
export const FADE = 0.5; // white veil over the racking so the play field reads first

const P = WAREHOUSE_HD;
const SHELF_LEVELS = [170, 250, 330, 410]; // beam heights (game units); the floor is the bottom level
const BAY = 96;

function trusses(ctx, w) {
  ctx.fillStyle = '#e4e9ee'; ctx.fillRect(0, 0, w, 60);
  for (const y0 of [6, 30]) { // two bar joists
    ctx.fillStyle = P.truss; ctx.fillRect(0, y0, w, 2); ctx.fillRect(0, y0 + 18, w, 2);
    ctx.fillStyle = P.trussLight; ctx.fillRect(0, y0, w, 0.5);
    ctx.strokeStyle = P.truss; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = (y0 === 6 ? 0 : 12); x <= w + 24; x += 24) { ctx.moveTo(x, y0 + 2); ctx.lineTo(x + 12, y0 + 18); ctx.lineTo(x + 24, y0 + 2); }
    ctx.stroke();
  }
  ctx.fillStyle = P.skylight; // skylight strips between joists
  for (let x = 40; x < w; x += 240) ctx.fillRect(x, 1, 80, 4);
}

function wallPanels(ctx, w, floorY) {
  ctx.fillStyle = P.wall; ctx.fillRect(0, 60, w, floorY - 60);
  ctx.fillStyle = P.panel;
  for (let x = 0; x < w; x += 8) ctx.fillRect(x, 60, 3, floorY - 60);   // corrugated steel ribs
  ctx.fillStyle = P.panelEdge;
  for (let x = 3; x < w; x += 8) ctx.fillRect(x, 60, 0.5, floorY - 60);
}

function load(ctx, x, y, wd, kind, seed) {
  // A pallet with its load; (x, y) = left end of the pallet top, loads stack upward from y.
  ctx.fillStyle = P.pallet; ctx.fillRect(x, y, wd, 2.5);
  ctx.fillStyle = P.palletDark;
  for (let i = 0; i < 3; i++) ctx.fillRect(x + i * (wd - 4) / 2, y + 2.5, 4, 2.5);       // pallet blocks
  const h = 22 + Math.floor(hash2(seed, 3) * 30);
  if (kind < 0.5) { // stacked cartons
    const cols = 3, cw = wd / cols, rows = Math.max(1, Math.floor(h / 12)), rh = h / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (r === rows - 1 && hash2(seed + c, r) < 0.3) continue;                          // ragged top
      const bx = x + c * cw, by = y - (r + 1) * rh;
      ctx.fillStyle = hash2(seed, c + r * 7) < 0.5 ? P.box : P.boxDark; ctx.fillRect(bx + 0.5, by + 0.5, cw - 1, rh - 1);
      ctx.fillStyle = P.boxTape; ctx.fillRect(bx + cw / 2 - 0.5, by + 0.5, 1, rh - 1);
    }
  } else if (kind < 0.8) { // shrink-wrapped load
    ctx.fillStyle = P.wrap; ctx.fillRect(x + 1, y - h, wd - 2, h);
    ctx.fillStyle = P.wrapEdge; ctx.fillRect(x + 1, y - h, 0.5, h); ctx.fillRect(x + wd - 1.5, y - h, 0.5, h);
    for (let i = 4; i < h; i += 7) ctx.fillRect(x + 1, y - i, wd - 2, 0.5);             // wrap bands
    ctx.fillStyle = P.wrapShine; ctx.fillRect(x + wd * 0.3, y - h + 2, 2, h - 4);
  } else { // stacked totes
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = P.tote; ctx.fillRect(x + 2, y - (i + 1) * 9, wd - 4, 8);
      ctx.fillStyle = WAREHOUSE.blueLight; ctx.fillRect(x + 2, y - (i + 1) * 9, wd - 4, 1);
    }
  }
}

function racking(ctx, w, floorY) {
  const levels = [...SHELF_LEVELS, floorY];
  for (let bx = 0, bay = 0; bx < w; bx += BAY, bay++) {
    for (let li = 0; li < levels.length; li++) {
      const top = li === 0 ? 120 : levels[li - 1] + 4, y = levels[li];
      if (y - top < 30) continue;
      for (let k = 0; k < 2; k++) {
        const seed = bay * 31 + li * 7 + k;
        if (hash2(seed, 11) < 0.15) continue;                                                 // empty slot
        load(ctx, bx + 6 + k * (BAY / 2 - 2), y - 5, BAY / 2 - 10, hash2(seed, 5), seed);
      }
    }
    // uprights with punched holes, orange step beams
    for (const ux of [bx, bx + BAY - 3]) {
      ctx.fillStyle = P.upright; ctx.fillRect(ux, 112, 3, floorY - 112);
      ctx.fillStyle = P.uprightHole; for (let y = 116; y < floorY; y += 6) ctx.fillRect(ux + 1, y, 1, 2);
    }
    for (const y of SHELF_LEVELS) {
      ctx.fillStyle = P.beam; ctx.fillRect(bx, y, BAY, 4);
      ctx.fillStyle = P.beamDark; ctx.fillRect(bx, y + 3, BAY, 1);
    }
  }
  ctx.globalAlpha = FADE; ctx.fillStyle = P.wall; ctx.fillRect(0, 100, w, floorY - 100); ctx.globalAlpha = 1; // push it back
}

function lamps(ctx, w, floorY) {
  for (let x = 80; x < w; x += 160) {
    ctx.fillStyle = P.cord; ctx.fillRect(x - 0.25, 50, 0.5, 18);
    const g = ctx.createLinearGradient(0, 74, 0, floorY);                 // soft light cone
    g.addColorStop(0, 'rgba(255,244,214,0.55)'); g.addColorStop(1, 'rgba(255,244,214,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 9, 74); ctx.lineTo(x + 9, 74); ctx.lineTo(x + 70, floorY); ctx.lineTo(x - 70, floorY); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.lampShade; ctx.beginPath(); ctx.moveTo(x - 4, 68); ctx.lineTo(x + 4, 68); ctx.lineTo(x + 10, 74); ctx.lineTo(x - 10, 74); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.lampGlow; ctx.fillRect(x - 9, 74, 18, 1.5);
  }
}

function signs(ctx, w) {
  ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0, x = 240; x < w; x += 240, i++) {
    ctx.fillStyle = P.cord; ctx.fillRect(x - 10, 50, 0.5, 34); ctx.fillRect(x + 10, 50, 0.5, 34);
    ctx.fillStyle = P.sign; ctx.fillRect(x - 16, 84, 32, 14);
    ctx.fillStyle = WAREHOUSE.blueLight; ctx.fillRect(x - 16, 84, 32, 1);
    ctx.fillStyle = P.signText; ctx.fillText(String(12 + i), x, 91.5);
  }
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}

function columns(ctx, w, floorY) {
  for (let x = 120; x < w; x += 240) {
    ctx.fillStyle = P.column; ctx.fillRect(x - 7, 50, 14, floorY - 50);
    ctx.fillStyle = P.columnLight; ctx.fillRect(x - 7, 50, 2, floorY - 50);
    ctx.fillStyle = P.columnDark; ctx.fillRect(x + 5, 50, 2, floorY - 50); ctx.fillRect(x - 0.25, 50, 0.5, floorY - 50);
    ctx.fillStyle = P.guard; ctx.fillRect(x - 9, floorY - 22, 18, 22);           // base guard
    ctx.fillStyle = P.guardStripe;
    for (let y = floorY - 22; y < floorY; y += 6) ctx.fillRect(x - 9, y, 18, 2);
  }
}

function floor(ctx, w, h, floorY) {
  const g = ctx.createLinearGradient(0, floorY, 0, h);
  g.addColorStop(0, P.floorDark); g.addColorStop(1, P.floor);
  ctx.fillStyle = g; ctx.fillRect(0, floorY, w, h - floorY);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';                                       // lamp reflections
  for (let x = 80; x < w; x += 160) ctx.fillRect(x - 6, floorY + 3, 12, h - floorY - 3);
  ctx.fillStyle = P.joint; for (let x = 0; x < w; x += 160) ctx.fillRect(x, floorY, 0.5, h - floorY);
  ctx.fillRect(0, floorY + 28, w, 0.5);
  ctx.fillStyle = P.safety; ctx.fillRect(0, floorY + 14, w, 2);                    // painted safety line
}

/** Paint the whole backdrop directly into ctx (game units). */
export function paintWarehouseHd(ctx, w, h, { floorY = h - 50 } = {}) {
  ctx.fillStyle = P.wall; ctx.fillRect(0, 0, w, h);
  wallPanels(ctx, w, floorY);
  racking(ctx, w, floorY);
  lamps(ctx, w, floorY);
  trusses(ctx, w);
  signs(ctx, w);
  columns(ctx, w, floorY);
  floor(ctx, w, h, floorY);
}

const cache = { key: '', canvas: null };
/** Art-set backdrop: blit a cached 2x render when OffscreenCanvas exists, else paint directly. */
export function drawWarehouseHd(ctx, w, h, opts = {}, { Canvas = globalThis.OffscreenCanvas } = {}) {
  if (typeof Canvas !== 'function') { paintWarehouseHd(ctx, w, h, opts); return; }
  const key = `${w}x${h}`;
  if (cache.key !== key) {
    const cv = new Canvas(w * 2, h * 2), c2 = cv.getContext('2d');
    c2.scale(2, 2); paintWarehouseHd(c2, w, h, opts);
    cache.key = key; cache.canvas = cv;
  }
  ctx.drawImage(cache.canvas, 0, 0, w, h);
}
