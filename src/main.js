// Entry point: menu -> climb sim (src/sim/game.js) on a canvas. Neo is a placeholder rectangle until
// real sprites land from shinobi-rx-assets (plan.md §4). Replace the sim and draw() together; keep the shapes in docs/BOTPLAY.md.
// Smoke convention (docs/BOTPLAY.md): `?autostart=1[&seed=N][&bot=1]` skips the menu and starts at once, and every
// running game is published as `window.__game` = { t, ticks, outcome, seed, snapshot() } so tools/smoke_web.sh can assert the sim advanced.
// menu:begin
import { createStartMenu, DEFAULT_OPTIONS } from './ui/startmenu.js';
// menu:end
import { loadSettings, saveSettings } from './core/settings.js';
import { createBus } from './core/events.js';
import { DT } from './core/defs.js';
import { createTouch } from './ui/touch.js';
import { createGame, DEFAULT_STAGE } from './sim/game.js';
import { createBot } from './sim/autopilot.js';
import { createBackground, drawBackground } from './ui/background.js';

const c = document.getElementById('game'), g2 = c.getContext('2d');
const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
const autostart = params.get('autostart') === '1';
const seedParam = Number(params.get('seed'));

let settings = loadSettings();
let game = null, bot = null, seed = 1, started = false, acc = 0, last = 0;
let menu = null; // start/pause menu handle (see docs/MENU.md); stays null without a menu
let bg = null; // current stage background handle (src/ui/background.js); placeholder until a bg.png exists (TC-06)
const keys = new Set();
const touch = createTouch(c); // pass { buttons: [{ id: 'action', label: 'ACT' }] } for one-shot taps; read sample().pressed / .hold in input()
const bus = createBus();

function publish(gm, sd) {
  // Getters, not a snapshot copy: smoke reads live values. Never put the DOM or functions with side effects on this object.
  const handle = { seed: sd, snapshot: () => gm.snapshot() };
  for (const k of ['t', 'ticks', 'outcome']) Object.defineProperty(handle, k, { get: () => gm[k], enumerable: true });
  window.__game = handle;
}

function startGame(opts = {}) {
  seed = Number.isFinite(opts.seed) && opts.seed > 0 ? opts.seed : (Date.now() % 100000) + 1;
  const stage = DEFAULT_STAGE;
  game = createGame({ seed, level: stage, bus });
  bot = opts.bot ? createBot({ skill: 1, seed }) : null;
  bg = createBackground(stage.bgPath); // undefined bgPath -> placeholder immediately (TC-06)
  acc = 0; started = true;
  publish(game, seed);
}

function input() {
  if (bot) return bot.decide(game);
  const dx = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
  const dy = (keys.has('ArrowDown') || keys.has('s') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('w') ? 1 : 0); // up = negative dy (climb up)
  const jumpPressed = keys.has(' ');
  const t = touch.sample(); // touch overrides the keyboard while a finger is on the stick
  return t.active ? { dx: t.dx, dy: t.dy, jumpPressed } : { dx, dy, jumpPressed };
}

function draw() {
  drawBackground(g2, bg, c.width, c.height);
  if (!game) { g2.fillStyle = '#fc0'; g2.font = '32px monospace'; g2.fillText('Pallet Runner', 40, 80); return; }
  const s = game.snapshot();
  // Girder tiers.
  g2.fillStyle = '#5a4a3a';
  for (const t of s.tiers) g2.fillRect(t.x, t.y - 6, t.width, 10);
  // Ladders.
  g2.strokeStyle = '#caa24a'; g2.lineWidth = 4;
  for (const l of s.ladders) { g2.beginPath(); g2.moveTo(l.x, l.top); g2.lineTo(l.x, l.bottom); g2.stroke(); }
  // Goal marker.
  if (s.goalTier) { g2.fillStyle = '#3a3'; g2.fillRect(s.goalTier.x + s.goalTier.width - 24, s.goalTier.y - 30, 20, 24); }
  // Neo (placeholder rectangle until shinobi-rx-assets sprites land).
  g2.fillStyle = '#fc0'; g2.fillRect(s.player.x - 8, s.player.y - 28, 16, 28);
  g2.fillStyle = '#fff'; g2.font = '16px monospace';
  const status = s.outcome ? '  ' + (s.outcome.win ? 'CLEARED' : s.outcome.reason.toUpperCase()) + ' - press R' : '';
  g2.fillText(`t=${s.t.toFixed(1)}${status}`, 12, c.height - 12);
}

function frame(now) {
  if (game && !(menu && menu.isOpen) && !game.outcome) { // the menu doubles as pause
    acc = Math.min(acc + (now - last) / 1000, 0.25); // clamp: a background tab must not fast-forward the sim
    while (acc >= DT && !game.outcome) { game.update(DT, input()); acc -= DT; }
  }
  last = now; draw();
  requestAnimationFrame(frame);
}

addEventListener('keydown', (e) => {
  keys.add(e.key);
// menu:begin
  if (menu && e.key === 'Escape' && menu.handleKey(e)) e.preventDefault(); // Esc: pause / back / resume (ignored on the title screen)
  else if (menu && (e.key === 'p' || e.key === 'P')) menu.toggle();
// menu:end
  if ((e.key === 'r' || e.key === 'R') && started) startGame({ seed });
});
addEventListener('keyup', (e) => keys.delete(e.key));

if (autostart) {
  startGame({ seed: seedParam, bot: params.get('bot') === '1' });
} else {
// menu:begin
  menu = createStartMenu({
    title: 'Pallet Runner',
    tagline: 'climb the high-bay aisle',
    // logo: 'assets/logo.png', levels: ['a','b'], titles: { a: 'First' }, items: ['resume','play','options','quit'], onExit: () => window.close(),
    controls: [['W A S D / Arrows', 'Move / Climb'], ['Space', 'Jump'], ['R', 'Restart'], ['Esc / P / pause button', 'Pause / resume']],
    options: [...DEFAULT_OPTIONS],
    getSettings: () => settings,
    onSettings: (s) => { settings = s; saveSettings(s); },
    onPlay: () => { startGame(); menu.close(true); },
    onResume: () => {},
    canResume: () => started,
    onQuit: () => { game = null; bot = null; started = false; bg = null; delete window.__game; }, // quit to title: the menu reopens on its title view
  });
  menu.open('main');
// menu:end
//! startGame(); // scaffolded with --menu none: no start screen, the game starts at once
}
requestAnimationFrame((t) => { last = t; frame(t); });
