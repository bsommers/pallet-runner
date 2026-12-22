// Shogun Orochi sprites: the boss, an orange tabby cat warlord in a small dark-lacquer kabuto with a gold crescent
// crest. Side view, crouched on the top girder, swatting pill drums off it. Built from the art-kit PixBuf so Node
// tests check the same pixels the browser blits. px=1 is the classic 48x48 set; px=2 is the detailed 96x96 set,
// drawn (not upscaled) from the same poses with extra shading, more stripes, lamellar helmet plates and whiskers.
// Pure and DOM-free; every pixel comes from OROCHI_PALETTE. Tests: test/ui/orochi-sprites.test.mjs (OR-01..).
import { PixBuf } from '../kits/art-kit/index.js';

export const OROCHI_SIZE = 48;
export const OROCHI_STATES = Object.freeze(['idle', 'tell', 'swat', 'recover', 'hurt', 'defeated']);
export const OROCHI_OUTLINE = '#1b2733'; // same ink as the drums

export const OROCHI_PALETTE = Object.freeze({
  outline: OROCHI_OUTLINE,
  furLit: '#f6a640', fur: '#e8822a', furDim: '#c4631c', stripe: '#8a3d12',
  white: '#f6f1e6', whiteDim: '#cfc6b6',
  pink: '#e8788a', pinkDark: '#b84a5e',
  lac: '#2d2a44', lacLit: '#4a4670', lacDeep: '#1d1b30',
  gold: '#f2c744', goldLit: '#fff0a0', goldDark: '#a77d1a',
  eye: '#ffe14a', eyeRed: '#ff5a3c',
  // flash-light variants used by the hurt state
  fFurLit: '#fffbe8', fFur: '#ffe3b0', fFurDim: '#f3b878', fStripe: '#c27a45',
  fWhite: '#ffffff', fWhiteDim: '#efe9dc', fPink: '#ffc0c8', fPinkDark: '#e090a0',
  fLac: '#6a6690', fLacLit: '#9b97c4', fLacDeep: '#464266',
  fGold: '#fff7c0', fGoldLit: '#ffffff', fGoldDark: '#e8c860',
});
export const OROCHI_PALETTE_SET = new Set(Object.values(OROCHI_PALETTE));
const P = OROCHI_PALETTE;
const FLASH = {
  [P.furLit]: P.fFurLit, [P.fur]: P.fFur, [P.furDim]: P.fFurDim, [P.stripe]: P.fStripe,
  [P.white]: P.fWhite, [P.whiteDim]: P.fWhiteDim, [P.pink]: P.fPink, [P.pinkDark]: P.fPinkDark,
  [P.lac]: P.fLac, [P.lacLit]: P.fLacLit, [P.lacDeep]: P.fLacDeep,
  [P.gold]: P.fGold, [P.goldLit]: P.fGoldLit, [P.goldDark]: P.fGoldDark,
};
const FURS = new Set([P.fur, P.furLit, P.furDim]);

// ---- poses -------------------------------------------------------------------------------------------------------
// Tail: cubic bezier from the rump; c = [P1, P2, P3] in 48-space. Head offset (hx,hy), eyes, ears, paw, mouth, helmet.
const base = { hx: 0, hy: 0, sq: 1, tail: [[1, 36], [1, 22], [7, 14]], eye: 'open', ears: 'up', paw: 'rest', mouth: 'closed',
  helm: { a: 0, dx: 0, dy: 0 }, lean: 0, flash: false, stars: 0, lying: false, brow: false };
const pose = (o) => ({ ...base, ...o, helm: { ...base.helm, ...(o.helm || {}) } });

const POSES = {
  idle: [
    pose({ tail: [[1, 36], [1, 22], [7, 14]], eye: 'open' }),
    pose({ tail: [[0, 37], [3, 26], [2, 17]], eye: 'open', hy: 0.5 }),
    pose({ tail: [[0, 37], [2, 24], [4, 15]], eye: 'blink', hy: 0.5 }),
  ],
  tell: [ // tail lashes hard, haunches wiggle, eyes narrowed and glowing: the readable warning
    pose({ tail: [[0, 34], [0, 14], [10, 4]], eye: 'narrow', brow: true, lean: -1, hy: 1.5, hx: 1, ears: 'back', mouth: 'open' }),
    pose({ tail: [[0, 42], [-2, 30], [4, 40]], eye: 'narrow', brow: true, lean: 1, hy: 1.5, hx: 1, ears: 'back', mouth: 'open' }),
    pose({ tail: [[3, 32], [-2, 18], [3, 6]], eye: 'narrow', brow: true, lean: -1, hy: 1.5, hx: 1, ears: 'back', mouth: 'open' }),
  ],
  swat: [
    pose({ paw: 'raised', hx: -1, hy: -1, lean: -1.5, tail: [[0, 36], [-1, 24], [6, 18]], eye: 'narrow', brow: true, mouth: 'open' }),
    pose({ paw: 'ext', hx: 3, hy: 3, lean: 1, tail: [[0, 40], [-1, 30], [6, 22]], eye: 'narrow', brow: true, mouth: 'open' }),
  ],
  recover: [
    pose({ paw: 'lick', hx: -1, hy: 0, eye: 'closed', mouth: 'tongue', tail: [[3, 42], [-1, 40], [2, 34]], ears: 'side' }),
    pose({ paw: 'lick', hx: -1, hy: 1, eye: 'half', mouth: 'tongue', tail: [[3, 42], [-1, 41], [3, 37]], ears: 'side' }),
  ],
  hurt: [
    pose({ sq: 0.8, hx: 1, hy: 4, eye: 'ouch', ears: 'flat', mouth: 'open', flash: true, helm: { a: 0.5, dx: 3.5, dy: 1.5 }, tail: [[0, 36], [-2, 28], [3, 26]] }),
    pose({ sq: 0.84, hx: 0, hy: 3, eye: 'ouch', ears: 'flat', mouth: 'open', flash: false, helm: { a: 0.55, dx: 4, dy: 2 }, tail: [[0, 38], [-2, 32], [4, 30]] }),
  ],
  defeated: [
    pose({ lying: true, eye: 'x', ears: 'flat', mouth: 'tongue', stars: 1, helm: { off: true }, tail: [[1, 44], [-1, 40], [3, 36]] }),
    pose({ lying: true, eye: 'x', ears: 'flat', mouth: 'tongue', stars: 2, helm: { off: true }, tail: [[1, 44], [0, 42], [4, 41]] }),
  ],
};

// ---- drawing -----------------------------------------------------------------------------------------------------
const rgbHex = (p, x, y) => {
  const i = (y * p.w + x) * 4;
  if (p.rgba[i + 3] < 128) return null;
  return '#' + [0, 1, 2].map((k) => p.rgba[i + k].toString(16).padStart(2, '0')).join('');
};

function drawCat(S, o) {
  const hd = S > 1;
  const p = new PixBuf(OROCHI_SIZE * S, OROCHI_SIZE * S);
  const E = (cx, cy, rx, ry, c) => p.ellipse(cx * S, cy * S, rx * S, ry * S, c);
  const POLY = (pts, c) => p.poly(pts.map(([x, y]) => [x * S, y * S]), c);
  const dot = (x, y, r, c, onlyFur) => {
    const rr = Math.max(r * S, 0.6);
    for (let j = Math.floor(y * S - rr); j <= Math.ceil(y * S + rr); j++) for (let i = Math.floor(x * S - rr); i <= Math.ceil(x * S + rr); i++) {
      if (Math.hypot(i + 0.5 - x * S, j + 0.5 - y * S) > rr) continue;
      if (onlyFur && !FURS.has(rgbHex(p, i, j))) continue;
      p.set(i, j, c);
    }
  };
  const LINE = (x0, y0, x1, y1, th, c, onlyFur) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * S * 1.5) + 1;
    for (let k = 0; k <= n; k++) dot(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, th / 2, c, onlyFur);
  };
  const stripe = (x0, y0, x1, y1, th) => LINE(x0, y0, x1, y1, th, P.stripe, true);
  const lift = (n) => (hd ? n : 0); // extra-detail switch: counts that only the detailed set draws

  const { hx, hy, sq, lying } = o;
  const gnd = 48 - 1 / S; // last body row sits just above the outline row (the foot row)
  const L = o.lean;
  // ---- tail (behind everything): striped bezier, dark tip
  {
    const [p1, p2, p3] = o.tail, p0 = lying ? [8, 43] : [8, 39];
    const N = 40;
    for (let k = 0; k <= N; k++) {
      const t = k / N, u = 1 - t;
      const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
      const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
      const r = 2.5 - t * 0.5;
      const ring = Math.floor(t * 7) % 2 === 1;
      dot(Math.max(x, 1.6), Math.min(y, gnd - 1.6), r + 0.3, P.furDim);
      dot(Math.max(x, 1.6), Math.min(y, gnd - 1.6), r - 0.1, t > 0.88 ? P.stripe : ring ? P.stripe : P.fur);
    }
    if (hd) { // a lit edge along the tail
      for (let k = 0; k <= N; k++) {
        const t = k / N, u = 1 - t;
        const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
        const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
        if (t < 0.88 && Math.floor(t * 7) % 2 === 0) dot(Math.max(x, 1.6) + 0.6, Math.min(y, gnd - 1.6) - 0.8, 0.5, P.furLit, true);
      }
    }
  }

  // ---- body
  const tr = 9 * sq, hr = 10 * sq;
  if (lying) {
    E(23, gnd - 5, 17, 5, P.fur);                 // flopped torso
    E(24, gnd - 8, 14, 2.4, P.furLit);
    E(25, gnd - 2.4, 14, 2.4, P.furDim);
    E(30, gnd - 4, 8, 3.2, P.white);              // belly up-ish: white chest
    E(10, gnd - 5, 8, 5, P.fur);                  // haunch
    // legs poking out: two up, flopped
    LINE(15, gnd - 8, 12, gnd - 14, 3, P.fur); dot(11.6, gnd - 14.4, 2, P.white);
    LINE(33, gnd - 8, 38, gnd - 13, 3, P.fur); dot(38.4, gnd - 13.4, 2, P.white);
    if (hd) { LINE(15, gnd - 8, 12.4, gnd - 13, 1, P.furLit); LINE(33, gnd - 8, 37, gnd - 12, 1, P.furLit); }
  } else {
    // haunch + torso + chest, all grounded on the girder
    E(13 + L * 0.5, gnd - hr, 10, hr, P.fur);
    E(24, gnd - tr, 13, tr, P.fur);
    E(32, gnd - 10 * sq, 7.5, 10 * sq, P.fur);
    // underside shade and top light
    E(14 + L * 0.5, gnd - 2.6 * sq, 9, 2.6 * sq, P.furDim);
    E(24, gnd - 2 * sq, 12, 2 * sq, P.furDim);
    E(14 + L * 0.5, gnd - hr - 3 * sq, 6, 4 * sq, P.furLit);
    E(24, gnd - tr - 2.4 * sq, 9, 3.4 * sq, P.furLit);
    if (hd) { E(20, gnd - tr - 3.4 * sq, 5, 1.6 * sq, P.furLit); E(12, gnd - 4 * sq, 5, 1.2, P.furDim); }
    // white chest bib
    E(35.5, gnd - 9 * sq, 4, 6.6 * sq, P.white);
    E(35.5, gnd - 4.4 * sq, 3.8, 2.4 * sq, P.whiteDim);
    // tabby stripes: curved bars over the back and haunch
    const top = gnd - 2 * tr;
    for (const [sx, len] of [[17, 5], [21, 6], [25, 6], [29, 5]]) stripe(sx, top + 1.6 * sq, sx - 1, top + (len + 1.6) * sq, 1.2);
    stripe(9, gnd - 2 * hr + 3 * sq, 12, gnd - hr + 1 * sq, 1.4);
    stripe(8, gnd - hr + 1, 12, gnd - hr + 3.5, 1.2);
    if (hd) {
      for (const sx of [19, 23, 27]) stripe(sx, top + 2 * sq, sx - 0.5, top + 6.5 * sq, 0.9);
      stripe(6, gnd - hr - 2 * sq, 10, gnd - hr - 1 * sq, 1);
      stripe(7, gnd - 4.5 * sq, 11, gnd - 4 * sq, 1);
    }
    // hind foot
    E(8.5 + L * 0.5, gnd - 1.7, 5, 1.8, P.furDim); E(8.5 + L * 0.5, gnd - 2.4, 4.4, 1.4, P.fur);
    if (hd) { for (const x of [5.5, 8, 10.5]) LINE(x + L * 0.5, gnd - 1.2, x + L * 0.5, gnd - 2.8, 0.4, P.stripe); }
  }

  // ---- front legs / paws
  const sh = [32.5, 32 + (sq < 1 ? 5 : 0)]; // shoulder
  const pawAt = (x, y, claws) => { // a rounded mitt with toe lines, optional claws
    E(x, y, 3.6, 2.6, P.white);
    E(x, y + 1.2, 3.4, 1.4, P.whiteDim);
    LINE(x - 1, y - 1, x - 1, y + 1.6, 0.5, P.whiteDim);
    LINE(x + 1, y - 1, x + 1, y + 1.6, 0.5, P.whiteDim);
    if (claws) { for (const dx of [-2.4, -0.4, 1.6]) { dot(x + 3.4 + dx * 0.15, y + dx * 0.7, 0.55, P.goldLit); } }
  };
  if (!lying) {
    // far foreleg (stays planted, slightly darker)
    if (o.paw !== 'ext') { LINE(31, gnd - 12 * sq, 31.5, gnd - 3, 4.4, P.furDim); E(32.2, gnd - 1.8, 3.4, 1.8, P.whiteDim); }
    if (o.paw === 'rest') {
      LINE(36, gnd - 14 * sq, 37, gnd - 3, 4.6, P.fur); LINE(34.8, gnd - 13 * sq, 35.4, gnd - 4, 1, P.furLit);
      stripe(35, gnd - 9 * sq, 38.8, gnd - 8.4 * sq, 1);
      pawAt(38, gnd - 2.2, false);
    } else if (o.paw === 'raised') { LINE(36, gnd - 14 * sq, 37, gnd - 3, 4.6, P.fur); pawAt(38, gnd - 2.2, false);
    } else if (o.paw === 'ext') { // the swat itself: paw reaching forward at drum height
      LINE(33, 33, 44, 40.5, 5, P.fur); LINE(33, 31.6, 43, 38.6, 1, P.furLit);
      stripe(37, 35.5, 38.4, 38, 1);
      pawAt(44.4, 41.4, true);
      // swoosh lines
      LINE(42, 31, 46, 35, 0.6, P.goldLit); LINE(40, 28, 46.4, 30, 0.6, P.goldLit);
    } else if (o.paw === 'lick') { // sat back, paw up at the mouth
      LINE(36, gnd - 13, 41.6, gnd - 21, 4.6, P.fur);
      stripe(37.8, gnd - 15.6, 40, gnd - 14, 1);
      pawAt(42, gnd - 24, false);
    }
  } else {
    pawAt(40, gnd - 14, false);
  }

  // ---- head
  const HX = (lying ? 38 : 34.5) + hx, HY = (lying ? gnd - 12 : 21) + hy;
  const ears = o.ears;
  const earTop = ears === 'flat' ? -7 : ears === 'back' ? -9 : ears === 'side' ? -10 : -13;
  const earShift = ears === 'flat' ? 5 : ears === 'back' ? -3 : ears === 'side' ? -1 : 0;
  // ears (drawn before the head so the face overlaps their roots)
  const earBack = [[-9.5, -1], [-9.5 + earShift, earTop], [-2.5, -6]];
  const earFront = [[1.5, -8], [5.4 + earShift * 0.4, earTop], [9, -2]];
  POLY(earBack.map(([x, y]) => [HX + x, HY + y]), P.furDim);
  POLY(earFront.map(([x, y]) => [HX + x, HY + y]), P.fur);
  if (ears !== 'flat') POLY([[-8, -4], [-8.3 + earShift * 0.7, earTop + 4], [-4.6, -6.4]].map(([x, y]) => [HX + x, HY + y]), P.pinkDark);
  if (ears !== 'flat') POLY([[3.2, -8], [5.6 + earShift * 0.3, earTop + 4], [7.6, -3.4]].map(([x, y]) => [HX + x, HY + y]), P.pink);
  if (hd && ears !== 'flat') LINE(HX - 8.4, HY - 2, HX - 8.6 + earShift * 0.7, HY + earTop + 1.4, 0.5, P.furLit);
  // head + cheek ruff
  E(HX, HY, 10, 8.6, P.fur);
  E(HX + 1, HY - 3.6, 7.6, 3.4, P.furLit);
  E(HX - 0.5, HY + 6.2, 8.6, 2.6, P.furDim);
  E(HX + 6.8, HY + 3.4, 4.6, 3.6, P.white);     // muzzle
  E(HX + 6.4, HY + 5.2, 4.2, 1.8, P.whiteDim);
  E(HX + 1.2, HY + 3.8, 3.2, 2.4, P.white);      // cheek blaze
  if (hd) { // cheek tufts
    POLY([[HX - 8, HY + 4], [HX - 11.4, HY + 6.4], [HX - 7, HY + 7]], P.fur);
    POLY([[HX - 5, HY + 6.4], [HX - 8, HY + 9.4], [HX - 2, HY + 8.2]], P.furDim);
  }
  // forehead tabby "M" and cheek stripes
  stripe(HX - 1, HY - 6, HX - 1, HY - 3, 1.1); stripe(HX + 2.4, HY - 6, HX + 2.2, HY - 3.4, 1.1);
  stripe(HX - 8.4, HY + 1, HX - 4, HY + 1.6, 1.2); stripe(HX - 8.6, HY + 3.6, HX - 4.4, HY + 3.8, 1.1);
  if (hd) { stripe(HX - 4, HY - 6, HX - 3.6, HY - 4, 0.8); stripe(HX + 4.6, HY - 5.8, HX + 4.2, HY - 3.8, 0.8); stripe(HX - 8, HY + 5.6, HX - 5, HY + 5.2, 0.9); }
  // nose + mouth
  dot(HX + 10.1, HY + 1.7, 0.95, P.pinkDark);
  dot(HX + 9.9, HY + 1.3, 0.55, P.pink);
  const mY = HY + 5.6;
  if (o.mouth === 'closed') { LINE(HX + 5.2, mY, HX + 8.6, mY - 0.4, 0.5, P.stripe); }
  else if (o.mouth === 'open') { E(HX + 7.4, mY + 0.4, 2.4, 1.5, P.lacDeep); E(HX + 7.6, mY + 1.1, 1.5, 0.7, P.pink); dot(HX + 5.8, mY - 0.8, 0.45, P.white); dot(HX + 9.2, mY - 0.8, 0.45, P.white); }
  else if (o.mouth === 'tongue') { LINE(HX + 5.2, mY, HX + 8.8, mY, 0.5, P.stripe); E(HX + 8.2, mY + 1.7, 1.4, 1.8, P.pink); LINE(HX + 8.2, mY + 0.8, HX + 8.2, mY + 2.8, 0.3, P.pinkDark); }
  if (hd) { for (const dy of [-0.2, 1.2]) { LINE(HX + 8.6, HY + 3.2 + dy, HX + 13, HY + 2.4 + dy * 1.6, 0.35, P.whiteDim); } }

  // eyes (the near eye is at the front of the head)
  const ex = HX + 4.4, ey = HY + 0.3;
  switch (o.eye) {
    case 'open':
      E(ex, ey, 2.6, 2.4, P.eye); LINE(ex + 0.4, ey - 1.8, ex + 0.4, ey + 1.8, 0.9, P.outline);
      dot(ex - 1.2, ey - 1.2, 0.4, P.goldLit);
      break;
    case 'half': E(ex, ey + 0.4, 2.6, 1.3, P.eye); LINE(ex + 0.4, ey - 0.6, ex + 0.4, ey + 1.4, 0.8, P.outline); LINE(ex - 2.8, ey - 0.8, ex + 2.8, ey - 0.8, 0.8, P.stripe); break;
    case 'blink': LINE(ex - 2.4, ey + 0.4, ex + 2.4, ey + 0.4, 0.9, P.outline); break;
    case 'closed': LINE(ex - 2.4, ey + 0.2, ex, ey + 1.2, 0.8, P.outline); LINE(ex, ey + 1.2, ex + 2.6, ey + 0.2, 0.8, P.outline); break;
    case 'narrow':
      POLY([[ex - 2.8, ey - 1.2], [ex + 3, ey + 0.6], [ex - 2.4, ey + 1.1]], P.eyeRed);
      LINE(ex + 0.6, ey - 0.4, ex + 0.6, ey + 0.9, 0.7, P.outline);
      break;
    case 'ouch': LINE(ex - 2.2, ey - 1.8, ex + 1.6, ey, 0.9, P.outline); LINE(ex + 1.6, ey, ex - 2.2, ey + 1.8, 0.9, P.outline); break;
    case 'x':
      LINE(ex - 2, ey - 2, ex + 2, ey + 2, 0.9, P.outline); LINE(ex + 2, ey - 2, ex - 2, ey + 2, 0.9, P.outline); break;
    default: break;
  }
  if (o.brow) LINE(ex - 3.6, ey - 3.6, ex + 3.8, ey - 0.6, 1.1, P.stripe); // furious slanted brow
  if (hd && o.eye === 'open') LINE(ex - 3, ey - 2.8, ex + 2.6, ey - 3, 0.6, P.stripe);

  if (o.paw === 'raised') { // paw cocked up in front of the face, claws out, about to come down
    LINE(36.5, 31, 44, 19.5, 4.6, P.fur); LINE(35.6, 30, 42.6, 19, 1, P.furLit);
    stripe(38.6, 27, 40.6, 24.4, 1);
    pawAt(45, 17, true);
  }

  // ---- kabuto: dark lacquer dome, brim, neck guard, gold crescent crest. Transform = rotate around the crown + move.
  const hm = { ...o.helm, dy: (o.helm.dy || 0) - 1.3 }, ca = Math.cos(hm.a || 0), sa = Math.sin(hm.a || 0);
  const piv = [0, -4];
  const HT = ([x, y]) => { const dx = x - piv[0], dy = y - piv[1]; return [HX + (hm.dx || 0) + piv[0] + dx * ca - dy * sa, HY + (hm.dy || 0) + piv[1] + dx * sa + dy * ca]; };
  const hpoly = (pts, c) => POLY(pts.map(HT), c);
  const dome = [];
  for (let k = 0; k <= 16; k++) { const a = Math.PI + (k / 16) * Math.PI; dome.push([Math.cos(a) * 8.6, -3.4 + Math.sin(a) * 7]); }
  const crescent = (cx, cy, rOut, rIn, offy, c) => { // gold crescent as pixel test (horns up), under the helmet transform
    const [wx, wy] = HT([cx, cy]);
    for (let j = Math.floor((wy - rOut - 1) * S); j <= Math.ceil((wy + rOut + 1) * S); j++) for (let i = Math.floor((wx - rOut - 1) * S); i <= Math.ceil((wx + rOut + 1) * S); i++) {
      const dx = (i + 0.5) / S - wx, dy = (j + 0.5) / S - wy;
      const ux = dx * ca + dy * sa, uy = -dx * sa + dy * ca; // into helmet space
      if (Math.hypot(ux, uy) <= rOut && Math.hypot(ux, uy - offy) > rIn) p.set(i, j, c);
    }
  };
  const drawHelm = () => {
    crescent(1.2, -14.6, 5.8, 4.6, -2.4, P.goldDark);
    crescent(1.2, -14.6, 5.2, 4.4, -2.1, P.gold);
    hpoly([[0, -9], [2.4, -9], [2.4, -11.8], [0, -11.8]], P.gold);        // crest socket
    if (hd) { crescent(1.2, -14.6, 5.2, 4.9, -2.1, P.goldLit); hpoly([[0.2, -9], [0.9, -9], [0.9, -11.6], [0.2, -11.6]], P.goldLit); }
    hpoly([[-7, -3], [-12.4, 3.4], [-9.4, 5.2], [-5.8, 0]], P.lac);        // shikoro neck guard
    hpoly([[-7, -3], [-12.4, 3.4], [-11.4, 3.9], [-6.6, -1.6]], P.lacDeep);
    hpoly(dome, P.lac);
    hpoly(dome.filter(([x, y]) => x < 0 && y < -4.4).concat([[-3, -4.4]]), P.lacLit); // sheen on the crown
    hpoly([[-9.4, -3.6], [9.8, -3.6], [10.6, -1.4], [-9.4, -1.4]], P.lacDeep);        // brim band
    hpoly([[-9.4, -3.6], [9.8, -3.6], [9.8, -2.8], [-9.4, -2.8]], P.gold);            // gold trim
    hpoly([[9.4, -3.6], [11, -2.4], [10.4, -0.8], [8.6, -1.4]], P.goldDark);          // brow peak
    if (hd) {
      for (const x of [-5, -1.6, 1.8, 5.2]) hpoly([[x, -3.6], [x + 0.5, -3.6], [x + 0.7, -9], [x + 0.2, -9.6]], P.lacDeep); // lamellar seams
      hpoly([[-8.6, -2.8], [-2, -2.8], [-2, -2.2], [-8.6, -2.2]], P.goldDark);
      hpoly([[-0.4, -8.2], [1, -8.2], [1, -6.8], [-0.4, -6.8]], P.goldLit);
    }
    // rivets along the brim
    for (const x of lift(1) ? [-7.4, -3.4, 0.6, 4.6, 8.2] : [-6.4, -1.4, 3.6, 8]) { const [wx, wy] = HT([x, -2.4]); dot(wx, wy, 0.35, P.goldLit); }
  };
  if (!o.helm.off) drawHelm();
  else { // helmet lies on the girder beside him, upside-down and dented
    const sv = { ...hm };
    void sv;
    const bx = 12, by = gnd - 4;
    const bowl = [];
    for (let k = 0; k <= 14; k++) { const a = (k / 14) * Math.PI; bowl.push([bx + Math.cos(a) * 7, by - 1 + Math.sin(a) * 4.4]); }
    POLY(bowl, P.lac); POLY([[bx - 7, by - 1.6], [bx + 7, by - 1.6], [bx + 7, by - 0.4], [bx - 7, by - 0.4]], P.gold);
    POLY([[bx - 5, by + 1.4], [bx + 4, by + 1.2], [bx + 3, by + 2.6], [bx - 4, by + 2.8]], P.lacLit);
    // crescent knocked off, lying flat
    POLY([[bx + 7, gnd - 2.4], [bx + 13, gnd - 5], [bx + 12, gnd - 3.4], [bx + 8, gnd - 1.2]], P.gold);
    dot(bx + 13, gnd - 5, 0.8, P.goldLit);
  }
  if (!o.helm.off && !lying) { /* nothing else */ }

  // dizzy stars over the head (defeated), gold specks
  if (o.stars) {
    const pts = o.stars === 1 ? [[-6, -11], [1, -14], [8, -10]] : [[-7, -9], [-1, -14], [6, -12], [9, -7]];
    for (const [x, y] of pts) {
      const sx = HX + x, sy = HY + y;
      dot(sx, sy, 0.6, P.gold); LINE(sx - 1.8, sy, sx + 1.8, sy, 0.5, P.goldLit); LINE(sx, sy - 1.8, sx, sy + 1.8, 0.5, P.goldLit);
    }
  }

  p.outline(OROCHI_OUTLINE);
  if (o.flash) {
    p.map((x, y, c) => { const h = rgbHex(p, x, y); return h && FLASH[h] ? FLASH[h] : undefined; });
  }
  return p;
}

// ---- public ------------------------------------------------------------------------------------------------------
/** { size, foot, px, frames: { right: {state: PixBuf[]}, left: mirrored } }; px 1 = 48x48 classic, 2 = 96x96 detailed. */
export function buildOrochiSprites(px = 1) {
  const right = {}, left = {};
  for (const st of OROCHI_STATES) {
    right[st] = POSES[st].map((o) => drawCat(px, o));
    left[st] = right[st].map((f) => f.flipX());
  }
  return { size: OROCHI_SIZE * px, foot: OROCHI_SIZE * px - 1, px, frames: { right, left } };
}

const RATE = { idle: 3, tell: 12, swat: 8, recover: 3, hurt: 10, defeated: 3 };
/** Frame index for `state` at state-local time t (seconds) out of `count` frames: never negative, always < count. */
export function orochiFrame(state, t, count) {
  const n = Math.max(1, count | 0);
  if (n === 1) return 0;
  const tt = Number.isFinite(t) && t > 0 ? t : 0;
  const rate = RATE[state] ?? 4;
  if (state === 'swat') return Math.min(n - 1, Math.floor(tt * rate));          // wind-up pose, then the hit stays out
  if (state === 'idle') { const k = Math.floor(tt * rate) % 4; return Math.min(n - 1, n >= 3 ? [0, 1, 0, 2][k] : k % 2); } // sway, then a slow blink
  return Math.floor(tt * rate) % n;
}
