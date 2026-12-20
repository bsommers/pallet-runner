// Warehouse-club stage art, drawn with plain Canvas2D calls (no DOM, no images): a bright white interior
// with steel roof trusses and columns, blue-painted riveted steel girders for the tiers, and steel ladders.
// The background is the stand-in until a warehouse photo lands (src/ui/background.js draws that when the
// stage declares bgPath). Unit-tested with a recording ctx in test/ui/warehouse.test.mjs.

export const WAREHOUSE = Object.freeze({
  wall: '#f4f6f8', wallShade: '#e7ebef', truss: '#c3ccd5', column: '#d3dae1', columnEdge: '#b9c3cd',
  floor: '#dde2e7', floorLine: '#c9d0d7',
  blue: '#0067a0', blueLight: '#3d8fc6', blueDark: '#004a75', rivet: '#e6f0f7', // painted steel girders
  rail: '#5f6b78', rung: '#8b96a2', // steel ladders
  hud: '#1b2733', // HUD text: dark, the walls are white
});

export const GIRDER_DEPTH = 12; // tier.y is the walking surface; the beam hangs below it

/** Interior: white walls, roof trusses along the top, steel columns, concrete floor under the ground tier. */
export function drawWarehouse(ctx, w, h, { floorY = h - 50 } = {}) {
  const P = WAREHOUSE;
  ctx.fillStyle = P.wall; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = P.wallShade; ctx.fillRect(0, 0, w, 56); // ceiling shadow
  // Roof truss: two chords and a zigzag web.
  ctx.fillStyle = P.truss; ctx.fillRect(0, 8, w, 3); ctx.fillRect(0, 40, w, 3);
  ctx.strokeStyle = P.truss; ctx.lineWidth = 2; ctx.beginPath();
  for (let x = 0; x <= w; x += 32) { ctx.moveTo(x, 11); ctx.lineTo(x + 16, 40); ctx.lineTo(x + 32, 11); }
  ctx.stroke();
  // Columns.
  for (let x = 120; x < w; x += 240) {
    ctx.fillStyle = P.column; ctx.fillRect(x - 7, 43, 14, floorY - 43);
    ctx.fillStyle = P.columnEdge; ctx.fillRect(x - 7, 43, 2, floorY - 43); ctx.fillRect(x + 5, 43, 2, floorY - 43);
  }
  // Concrete floor with expansion joints.
  ctx.fillStyle = P.floor; ctx.fillRect(0, floorY, w, h - floorY);
  ctx.fillStyle = P.floorLine;
  for (let x = 0; x < w; x += 160) ctx.fillRect(x, floorY, 1, h - floorY);
}

/** One tier: a blue riveted lattice girder whose top edge is the walking surface (tier.y). */
export function drawGirder(ctx, tier) {
  const P = WAREHOUSE, x = tier.x, y = tier.y, w = tier.width, d = GIRDER_DEPTH;
  ctx.fillStyle = P.blueDark; ctx.fillRect(x, y, w, d); // shadowed web behind the lattice
  ctx.fillStyle = P.blue; ctx.fillRect(x, y, w, 3); ctx.fillRect(x, y + d - 3, w, 3); // flanges
  ctx.fillStyle = P.blueLight; ctx.fillRect(x, y, w, 1); // top highlight
  ctx.strokeStyle = P.blue; ctx.lineWidth = 2; ctx.beginPath(); // lattice web
  for (let i = x; i < x + w; i += 12) {
    const a = Math.min(i + 6, x + w), b = Math.min(i + 12, x + w);
    ctx.moveTo(i, y + 3); ctx.lineTo(a, y + d - 3); ctx.lineTo(b, y + 3);
  }
  ctx.stroke();
  ctx.fillStyle = P.rivet; // rivets on both flanges
  for (let i = x + 4; i < x + w - 2; i += 12) { ctx.fillRect(i, y + 1, 1, 1); ctx.fillRect(i, y + d - 2, 1, 1); }
}

// Drum stops: a low lip bolted to the girder where a drum's patrol range ends inside the girder, so the turn has a
// visible cause. Render-only (the sim turns drums at range ends either way); the runner steps over it.
export const STOP_W = 4, STOP_H = 5;
const DRUM_HALF = 8; // game half-width of a drum sprite (16 classic px, 32 detailed at px 2)

/** Stop lips for the drums in a snapshot: [{x, y, side}] (x = left edge, y = walking surface), ends inside a tier only. */
export function drumStops(hazards, tiers) {
  const out = [];
  for (const h of hazards) {
    if (!Array.isArray(h.range)) continue;
    const t = tiers.find((k) => k.y === h.y && h.x >= k.x && h.x <= k.x + k.width);
    if (!t) continue;
    const [lo, hi] = h.range, inside = (x) => x >= t.x + 2 && x + STOP_W <= t.x + t.width - 2;
    const left = lo - DRUM_HALF - STOP_W, right = hi + DRUM_HALF;
    if (inside(left)) out.push({ x: left, y: t.y, side: -1 });
    if (inside(right)) out.push({ x: right, y: t.y, side: 1 });
  }
  return out;
}

/** One drum stop lip, standing on the girder: x..x+STOP_W, y-STOP_H..y. */
export function drawStop(ctx, st) {
  ctx.fillStyle = WAREHOUSE.blueDark; ctx.fillRect(st.x, st.y - STOP_H, STOP_W, STOP_H);
  ctx.fillStyle = '#f2c230'; ctx.fillRect(st.x, st.y - STOP_H, STOP_W, 1);
}

/** One ladder: two steel rails with rungs. */
export function drawLadder(ctx, l) {
  const P = WAREHOUSE;
  ctx.fillStyle = P.rung;
  for (let y = l.top + 6; y < l.bottom; y += 10) ctx.fillRect(l.x - 6, y, 12, 2);
  ctx.fillStyle = P.rail; ctx.fillRect(l.x - 8, l.top, 2, l.bottom - l.top); ctx.fillRect(l.x + 6, l.top, 2, l.bottom - l.top);
}
