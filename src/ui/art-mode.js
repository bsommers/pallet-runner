// Art detail modes. Render-only: the sim, hitboxes and bot never see this.
//   classic  - the canvas is LOGICAL_W x LOGICAL_H, one sprite pixel per game pixel.
//   detailed - the canvas backing store is twice that, the renderer scales by 2, and detailed art sets draw
//              sprites at 2x pixel density, so things keep their on-screen size with four times the pixels.
// Pick order: ?art=<id> URL param, then the saved 'art' setting, then classic. F2 cycles in play.
// An art set is { runner: {sprites, w, foot, px}, drum: {sprites, size, foot, px, frame}, goal: {frames, w, h, px}, boss: {frames, size, foot, px, frame}, scene: {backdrop, girder, ladder, stop} }:
// `px` is the set's sprite pixels per game pixel, so the renderer draws any set at the same game size.
// Tests: test/ui/art-mode.test.mjs (AM-01..06).
import { buildRunnerSprites, SPRITE_W, FOOT_ROW } from './runner-sprites.js';
import { buildDrumSprites, drumFrame, DRUM_SIZE, DRUM_FOOT_ROW } from './drum-sprites.js';
import { drawWarehouse, drawGirder, drawLadder, drawStop } from './warehouse.js';
import { drawWarehouseHd } from './warehouse-hd.js';
import { buildHdDrumSprites, HD_DRUM_SIZE, HD_DRUM_FOOT_ROW, HD_DRUM_PX } from './drum-sprites-hd.js';
import { drawGirderHd, drawLadderHd, drawStopHd } from './girders-hd.js';
import { buildGoalSprites } from './goal-sprites.js';
import { buildOrochiSprites, orochiFrame } from './orochi-sprites.js';
import { buildHdRunnerSprites, HD_SIZE, HD_FOOT_ROW, HD_PX } from './runner-sprites-hd.js';

export const LOGICAL_W = 960, LOGICAL_H = 540;
export const ART_MODES = Object.freeze({
  classic: Object.freeze({ id: 'classic', label: 'Classic', scale: 1 }),
  detailed: Object.freeze({ id: 'detailed', label: 'Detailed', scale: 2 }),
});
export const DEFAULT_ART = 'classic';
export const ART_CHOICES = Object.values(ART_MODES).map((m) => [m.id, m.label]); // for the Options menu

const isMode = (id) => typeof id === 'string' && Object.hasOwn(ART_MODES, id);

/** URL param beats the saved setting; anything unknown falls back to classic. */
export function resolveArtMode({ param, setting } = {}) {
  return isMode(param) ? param : isMode(setting) ? setting : DEFAULT_ART;
}

/** Next mode in menu order (F2). */
export function nextArtMode(id) {
  const ids = Object.keys(ART_MODES), i = ids.indexOf(id);
  return ids[(i + 1) % ids.length];
}

/** Size the canvas backing store for a mode; returns the draw scale. Leaves the canvas alone if already sized. */
export function applyArtMode(canvas, id) {
  const { scale } = ART_MODES[isMode(id) ? id : DEFAULT_ART];
  const w = LOGICAL_W * scale, h = LOGICAL_H * scale;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  return scale;
}

function classicSet() {
  return {
    runner: { sprites: buildRunnerSprites(), w: SPRITE_W, foot: FOOT_ROW, px: 1 },
    drum: { sprites: buildDrumSprites(), size: DRUM_SIZE, foot: DRUM_FOOT_ROW, px: 1, frame: drumFrame },
    goal: buildGoalSprites(1),
    boss: { ...buildOrochiSprites(1), frame: orochiFrame },
    scene: { backdrop: drawWarehouse, girder: drawGirder, ladder: drawLadder, stop: drawStop },
  };
}

const BUILDERS = {
  classic: classicSet,
  detailed: () => ({
    runner: { sprites: buildHdRunnerSprites(), w: HD_SIZE[0], foot: HD_FOOT_ROW, px: HD_PX },
    drum: { sprites: buildHdDrumSprites(), size: HD_DRUM_SIZE, foot: HD_DRUM_FOOT_ROW, px: HD_DRUM_PX, frame: drumFrame },
    goal: buildGoalSprites(2),
    boss: { ...buildOrochiSprites(2), frame: orochiFrame },
    scene: { backdrop: drawWarehouseHd, girder: drawGirderHd, ladder: drawLadderHd, stop: drawStopHd },
  }),
};
const cache = new Map();

/** The art set for a mode, built on first use and cached. */
export function getArtSet(id) {
  const key = isMode(id) ? id : DEFAULT_ART;
  if (!cache.has(key)) cache.set(key, BUILDERS[key]());
  return cache.get(key);
}
