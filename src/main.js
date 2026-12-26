// Entry point: menu -> climb sim (src/sim/game.js) on a canvas. Runners are pixel-art rigs from src/ui/runner-sprites.js
// (drawn from the shinobi-rx-assets plates); girders, ladders and the warehouse interior come from src/ui/warehouse.js;
// pill drums are sprites from src/ui/drum-sprites.js. Keep the shapes in docs/BOTPLAY.md.
// Smoke convention (docs/BOTPLAY.md): `?autostart=1[&seed=N][&bot=1]` skips the menu and starts at once, and every
// running game is published as `window.__game` = { t, ticks, outcome, seed, snapshot() } so tools/smoke_web.sh can assert the sim advanced.
// menu:begin
import { createStartMenu, DEFAULT_OPTIONS } from './ui/startmenu.js';
// menu:end
import { loadSettings, saveSettings, extendSettings } from './core/settings.js';
import { createBus } from './core/events.js';
import { DT } from './core/defs.js';
import { createTouch } from './ui/touch.js';
import { createGame } from './sim/game.js';
import { STAGES } from './levels/level.js';
import { createBot } from './sim/autopilot.js';
import { createBackground, drawBackground } from './ui/background.js';
import { DEFAULT_CAST } from './core/cast.js';
import { buildUnlock } from './core/cross-progression.js';
import { writeUnlock, makeDownloadFsAdapter } from './core/unlock-writer.js';
import { WAREHOUSE, drumStops } from './ui/warehouse.js';
import { goalPos, goalFrame, GOAL_W, GOAL_H } from './ui/goal-sprites.js';
import { createSound, SFX_EVENTS } from './ui/sound.js';
import { createRunnerView } from './ui/runner-sprites.js';
import { resolveArtMode, nextArtMode, applyArtMode, getArtSet, ART_CHOICES, DEFAULT_ART, LOGICAL_W, LOGICAL_H } from './ui/art-mode.js';

const CAST_COLOR = { neo: '#fc0', kiko: '#6cf', benkai: '#f66' }; // fallback rect if a cast id has no sprite rig
const spriteCanvas = new WeakMap(); // PixBuf -> OffscreenCanvas, filled on first draw
const CAN_SPRITE = typeof OffscreenCanvas === 'function' && typeof ImageData === 'function'; // not in Node tests: rect fallback
function toCanvas(pb) {
  let cv = spriteCanvas.get(pb);
  if (!cv) {
    cv = new OffscreenCanvas(pb.w, pb.h);
    cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pb.rgba), pb.w, pb.h), 0, 0);
    spriteCanvas.set(pb, cv);
  }
  return cv;
}
const runnerView = createRunnerView();
// Blit a sprite whose top-left is (x, y) in game units; px = sprite pixels per game pixel (the art set's density).
function blit(pb, x, y, px) {
  g2.drawImage(toCanvas(pb), Math.round(x * px) / px, Math.round(y * px) / px, pb.w / px, pb.h / px);
}

const c = document.getElementById('game'), g2 = c.getContext('2d');
const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
const autostart = params.get('autostart') === '1';
const seedParam = Number(params.get('seed'));
const stageParam = STAGES.some((st) => st.id === params.get('stage')) ? params.get('stage') : null; // ?stage=orochi-roost jumps to the boss
const castParam = DEFAULT_CAST.members.some((m) => m.id === params.get('cast')) ? params.get('cast') : null;

extendSettings({ cast: DEFAULT_CAST.members[0].id, art: DEFAULT_ART }); // registers the 'cast' settings key's default before the first loadSettings()
let settings = loadSettings();
let artMode = 'classic', artScale = 1, art = null; // art detail mode (src/ui/art-mode.js): render-only
function setArtMode(id) {
  artMode = resolveArtMode({ setting: id }); artScale = applyArtMode(c, artMode); art = getArtSet(artMode);
  if (c.dataset) c.dataset.art = artMode; // tests run main.js against a fake canvas without dataset
}
setArtMode(resolveArtMode({ param: params.get('art'), setting: settings.art }));
let stageIdx = 0; // index into STAGES: the aisle, then Orochi's roost
let game = null, bot = null, seed = 1, castId = DEFAULT_CAST.members[0].id, started = false, acc = 0, last = 0;
let dtDraw = 0; // wall-clock seconds since the last drawn frame (sprite animation only, never the sim)
let unlockWritten = false; // guards the one-shot download below from firing on every frame while outcome stays 'win'
let menu = null; // start/pause menu handle (see docs/MENU.md); stays null without a menu
let bg = null; // current stage background handle (src/ui/background.js); placeholder until a bg.png exists (TC-06)
const keys = new Set();
const touch = createTouch(c, { buttons: [{ id: 'hit', label: 'HIT' }, { id: 'jump', label: 'JUMP' }] });
let strikeKey = false; // one strike per X / J press, consumed by the next sim step
const bus = createBus();
// Sound (src/ui/sound.js): no AudioContext until the first key or tap (browser autoplay rule); sim events play effects.
const sound = createSound();
sound.apply(settings);
for (const ev of SFX_EVENTS) bus.on(ev, () => sound.play(ev));
addEventListener('pointerdown', () => sound.unlock());

function publish(gm, sd) {
  // Getters, not a snapshot copy: smoke reads live values. Never put the DOM or functions with side effects on this object.
  const handle = { seed: sd, snapshot: () => gm.snapshot() };
  for (const k of ['t', 'ticks', 'outcome']) Object.defineProperty(handle, k, { get: () => gm[k], enumerable: true });
  window.__game = handle;
}

function startGame(opts = {}) {
  seed = Number.isFinite(opts.seed) && opts.seed > 0 ? opts.seed : (Date.now() % 100000) + 1;
  castId = castParam ?? opts.castId ?? settings.cast ?? DEFAULT_CAST.members[0].id;
  if (opts.stageId) stageIdx = Math.max(0, STAGES.findIndex((st) => st.id === opts.stageId));
  const stage = STAGES[stageIdx];
  game = createGame({ seed, level: stage, bus, castId });
  bot = opts.bot ? createBot({ skill: 1, seed }) : null;
  bg = createBackground(stage.bgPath); // undefined bgPath -> placeholder immediately (TC-06)
  acc = 0; started = true; unlockWritten = false; runnerView.reset();
  publish(game, seed);
}

// plan.md §7 Task 3: on a cleared stage, drop a cross-progression unlock for Shinobi Rx. In the browser
// there is no writable filesystem, so this triggers a same-shape JSON download (makeDownloadFsAdapter)
// instead of a real file write (see tools/write-unlock.mjs for the Node-side equivalent used by botplay).
// Best-effort and non-fatal: a failure here must never interrupt play or the win screen.
function maybeWriteUnlock(gm, sd, cast) {
  if (unlockWritten || !gm.outcome?.win) return;
  unlockWritten = true;
  try {
    const snap = gm.snapshot();
    const record = buildUnlock({ stageId: snap.stageId, characterId: cast, score: gm.score, seed: sd });
    writeUnlock('out/unlocks', record, makeDownloadFsAdapter());
  } catch (e) { console.warn('unlock write failed (non-fatal):', e.message || e); }
}

/** After a cleared stage that is not the last one: on to the next (N, Enter or a tap). */
const canAdvance = () => !!game?.outcome?.win && stageIdx < STAGES.length - 1;
function nextStage() { if (canAdvance()) startGame({ stageId: STAGES[stageIdx + 1].id, bot: !!bot }); }
addEventListener('pointerdown', () => { if (!(menu && menu.isOpen)) nextStage(); });

function input() {
  if (bot) return bot.decide(game);
  const dx = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
  const dy = (keys.has('ArrowDown') || keys.has('s') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('w') ? 1 : 0); // up = negative dy (climb up)
  const t = touch.sample(); // touch overrides the keyboard while a finger is on the stick
  const jumpPressed = keys.has(' ') || !!t.pressed.jump;
  const attackPressed = strikeKey || !!t.pressed.hit;
  strikeKey = false;
  return { ...(t.active ? { dx: t.dx, dy: t.dy } : { dx, dy }), jumpPressed, attackPressed };
}

function draw() {
  g2.setTransform(artScale, 0, 0, artScale, 0, 0); // game units are LOGICAL_W x LOGICAL_H in every art mode
  g2.imageSmoothingEnabled = false;
  if (bg?.ready) drawBackground(g2, bg, LOGICAL_W, LOGICAL_H); // warehouse photo, when the stage declares one
  else art.scene.backdrop(g2, LOGICAL_W, LOGICAL_H);
  if (!game) { g2.fillStyle = WAREHOUSE.blue; g2.font = '32px monospace'; g2.fillText('Pallet Runner', 40, 80); return; }
  const s = game.snapshot();
  // Ladders behind the girders, then blue painted-steel girder tiers.
  for (const l of s.ladders) art.scene.ladder(g2, l);
  for (const t of s.tiers) art.scene.girder(g2, t);
  for (const st of drumStops(s.hazards, s.tiers)) art.scene.stop(g2, st); // lips where drums turn mid-girder
  // Goal marker: supply crate with a waving pennant (src/ui/goal-sprites.js); plain green box without sprites.
  if (s.goalTier && s.goalKind !== 'defeat-boss') {
    const gp = goalPos(s.goalTier);
    if (CAN_SPRITE) blit(art.goal.frames[goalFrame(s.t)], gp.x, gp.y, art.goal.px);
    else { g2.fillStyle = '#3a3'; g2.fillRect(gp.x, gp.y, GOAL_W, GOAL_H); }
  }
  // Rolling pill drums: end-on sprites from the art set, frame from x so they spin as they roll.
  const D = art.drum;
  for (const h of s.hazards) {
    const frames = CAN_SPRITE && D.sprites[h.hazardId];
    if (frames) blit(frames[D.frame(h.x)], h.x - D.size / D.px / 2, h.y - (D.foot + 1) / D.px, D.px);
    else {
      g2.fillStyle = h.smashable ? '#c8963c' : '#8a3030'; // no sprite for this hazard id: placeholder box
      g2.fillRect(h.x - h.w / 2, h.y - h.h, h.w, h.h);
    }
  }
  if (s.boss) drawBoss(s.boss);
  // Cast member: pixel-art rig from the art set, feet on player.y.
  const R = art.runner, set = CAN_SPRITE && R.sprites[s.cast?.id];
  if (set) {
    const v = runnerView.update(s.player, dtDraw);
    blit(set[v.facing][v.anim][v.index], s.player.x - R.w / R.px / 2, s.player.y - (R.foot + 1) / R.px, R.px);
  } else {
    g2.fillStyle = CAST_COLOR[s.cast?.id] ?? '#fc0';
    g2.fillRect(s.player.x - 8, s.player.y - 28, 16, 28);
  }
  if (s.player.strikeT > 0) { // slash arc in front of the runner
    const f = s.player.facing;
    g2.strokeStyle = '#fff'; g2.lineWidth = 4; g2.beginPath();
    g2.arc(s.player.x + f * 8, s.player.y - 14, 24, f > 0 ? -1.1 : Math.PI - 1.1, f > 0 ? 1.1 : Math.PI + 1.1); g2.stroke();
  }
  g2.fillStyle = WAREHOUSE.hud; g2.font = '16px monospace';
  if (s.boss && !s.outcome) g2.fillText('X / J: strike. Hit Orochi while he is off guard; strikes also break tan drums.', 12, 22);
  const stun = s.player.stunned ? ' STUNNED' : '';
  const charges = s.cast?.stunCharges ? ` stun×${s.cast.stunCharges}` : '';
  const next = canAdvance() ? ' - press N for ' + STAGES[stageIdx + 1].title : ' - press R';
  const status = s.outcome ? '  ' + (s.outcome.win ? (s.outcome.reason === 'boss-defeated' ? 'OROCHI DEFEATED' : 'CLEARED') : s.outcome.reason.toUpperCase()) + next : '';
  g2.fillText(`t=${s.t.toFixed(1)} [${s.cast?.id ?? ''}]${charges}${stun}${status}`, 12, LOGICAL_H - 12);
}

// Shogun Orochi: sprite from the art set (src/ui/orochi-sprites.js) when it has one, else a box; hp pips over him.
function drawBoss(b) {
  const B = art.boss;
  const frames = CAN_SPRITE && B?.frames?.[b.facing >= 0 ? 'right' : 'left']?.[b.state];
  if (frames?.length) blit(frames[B.frame(b.state, b.st, frames.length)], b.x - B.size / B.px / 2, b.y - (B.foot + 1) / B.px, B.px);
  else {
    g2.fillStyle = b.state === 'tell' ? '#ffb347' : b.state === 'recover' ? '#c9822e' : b.state === 'hurt' ? '#fff' : '#e8892b';
    g2.fillRect(b.x - b.w / 2, b.y - b.h, b.w, b.h);
  }
  if (b.state === 'recover') { // the opening: say so
    g2.fillStyle = '#e33'; g2.font = 'bold 18px monospace'; g2.fillText('HIT!', b.x - 22, b.y - 66);
  }
  for (let i = 0; i < b.maxHp; i++) {
    g2.fillStyle = i < b.hp ? '#e33' : '#444';
    g2.fillRect(b.x - (b.maxHp * 10) / 2 + i * 10 + 1, b.y - 58, 8, 6);
  }
}

function frame(now) {
  if (game && !(menu && menu.isOpen) && !game.outcome) { // the menu doubles as pause
    acc = Math.min(acc + (now - last) / 1000, 0.25); // clamp: a background tab must not fast-forward the sim
    while (acc >= DT && !game.outcome) { game.update(DT, input()); acc -= DT; }
  }
  if (game) maybeWriteUnlock(game, seed, castId);
  sound.music(!!game && !game.outcome && !(menu && menu.isOpen)); // the tune plays during a run, stops on pause and at the end
  dtDraw = game && !(menu && menu.isOpen) ? Math.min((now - last) / 1000, 0.25) : 0; // sprite animation pauses with the menu
  last = now; draw();
  requestAnimationFrame(frame);
}

addEventListener('keydown', (e) => {
  keys.add(e.key);
  if (!e.repeat && ['x', 'X', 'j', 'J'].includes(e.key)) strikeKey = true;
  sound.unlock();
// menu:begin
  if (menu && e.key === 'Escape' && menu.handleKey(e)) e.preventDefault(); // Esc: pause / back / resume (ignored on the title screen)
  else if (menu && (e.key === 'p' || e.key === 'P')) menu.toggle();
// menu:end
  if ((e.key === 'r' || e.key === 'R') && started) startGame({ seed });
  if (e.key === 'n' || e.key === 'N' || e.key === 'Enter') nextStage();
  if (e.key === 'F2') { // cycle art detail mode and remember it
    e.preventDefault();
    settings = { ...settings, art: nextArtMode(artMode) }; saveSettings(settings); setArtMode(settings.art);
  }
  if (e.key === 'm' || e.key === 'M') { settings = { ...settings, mute: !settings.mute }; saveSettings(settings); sound.apply(settings); }
});
addEventListener('keyup', (e) => keys.delete(e.key));

if (autostart) {
  startGame({ seed: seedParam, bot: params.get('bot') === '1', stageId: stageParam ?? undefined });
} else {
// menu:begin
  menu = createStartMenu({
    title: 'Pallet Runner',
    tagline: 'climb the high-bay aisle',
    // logo: 'assets/logo.png', levels: ['a','b'], titles: { a: 'First' }, items: ['resume','play','options','quit'], onExit: () => window.close(),
    levels: STAGES.map((st) => st.id), titles: Object.fromEntries(STAGES.map((st) => [st.id, st.title])),
    controls: [['W A S D / Arrows', 'Move / Climb'], ['Space', 'Jump'], ['X / J', 'Strike'], ['R', 'Restart'], ['N / Enter', 'Next stage'], ['F2', 'Art detail'], ['M', 'Mute'], ['Esc / P / pause button', 'Pause / resume']],
    options: [...DEFAULT_OPTIONS, {
      type: 'choice', key: 'cast', label: 'Runner',
      values: DEFAULT_CAST.members.map((m) => [m.id, m.id[0].toUpperCase() + m.id.slice(1)]),
    }, { type: 'choice', key: 'art', label: 'Art detail', values: ART_CHOICES }],
    getSettings: () => settings,
    onSettings: (s) => { settings = s; saveSettings(s); setArtMode(s.art); sound.apply(s); },
    onPlay: (id) => { startGame({ stageId: id ?? STAGES[0].id }); menu.close(true); },
    onResume: () => {},
    canResume: () => started,
    onQuit: () => { game = null; bot = null; started = false; bg = null; delete window.__game; }, // quit to title: the menu reopens on its title view
  });
  menu.open('main');
// menu:end
//! startGame(); // scaffolded with --menu none: no start screen, the game starts at once
}
requestAnimationFrame((t) => { last = t; frame(t); });
