// Game sound on the factory audio-kit: an SFX table for the sim's events, and an original looping warehouse tune
// rendered offline once (renderSong) and played as a looping buffer, so drums are included and the loop is seamless.
// Browsers block audio until a user gesture: nothing is created until unlock() runs from a key or pointer event,
// so headless runs (smoke, botplay) never open an AudioContext. Volumes come from the core settings
// (master, sfx, music, mute). Render-only: the sim never imports this. Tests: test/ui/sound.test.mjs (SN-01..05).
import { describeSfx, renderSong, scheduleVoices } from '../kits/audio-kit/index.js';

/** One recipe per sim event (src/sim/game.js step(): climb, jump, win, lose, stun, smash, and the boss's tell, swat, bop). */
export const PALLET_SFX = Object.freeze({
  jump: (v) => { v({ src: 'square', dur: 0.13, gain: 0.12, f: [300, 720], filters: [{ type: 'lp', f: 2800, q: 0.7 }] }); v({ src: 'triangle', dur: 0.13, gain: 0.1, f: [150, 360] }); },
  climb: (v) => v({ src: 'triangle', dur: 0.06, gain: 0.12, f: [880, 660] }), // a rung clank
  attack: (v) => { v({ src: 'noise', dur: 0.08, gain: 0.08, f: [2400, 900] }); },
  smash: (v) => {
    v({ src: 'sine', dur: 0.2, gain: 0.35, f: [150, 45] });                                                  // thump
    v({ src: 'noise', dur: 0.3, gain: 0.22, f: 1, filters: [{ type: 'lp', f: [2400, 400], q: 0.8 }] });     // fibre burst
    v({ src: 'noise', t: 0.05, dur: 0.12, gain: 0.08, f: 1, filters: [{ type: 'bp', f: 3200, q: 2 }] });    // pills scattering
  },
  stun: (v) => { v({ src: 'square', dur: 0.28, gain: 0.12, f: [1400, 260], fm: { ratio: 0.5, depth: 120 } }); v({ src: 'noise', dur: 0.08, gain: 0.08, f: 1 }); },
  tell: (v) => v({ src: 'triangle', dur: 0.18, gain: 0.09, f: [520, 560], fm: { ratio: 6, depth: 40 } }),   // a low growl-chirp: he is about to swat
  swat: (v) => { v({ src: 'noise', dur: 0.12, gain: 0.18, f: 1, filters: [{ type: 'bp', f: [1800, 600], q: 1.2 }] }); v({ src: 'sine', dur: 0.15, gain: 0.2, f: [220, 90] }); },
  bop: (v) => { v({ src: 'square', dur: 0.1, gain: 0.14, f: [880, 1320] }); v({ src: 'square', t: 0.08, dur: 0.2, gain: 0.12, f: [1100, 500] }); }, // a yowl
  win: (v, { arp }) => { arp(v, [72, 76, 79, 84], 0.08, { src: 'square', dur: 0.16, gain: 0.12 }); v({ src: 'triangle', t: 0.32, dur: 0.5, gain: 0.16, f: [523, 1047] }); },
  lose: (v) => { v({ src: 'square', dur: 0.7, gain: 0.13, f: [440, 98], filters: [{ type: 'lp', f: [2000, 300], q: 1 }] }); v({ src: 'noise', dur: 0.15, gain: 0.12, f: 1, filters: [{ type: 'lp', f: 900, q: 0.7 }] }); },
});
export const SFX_EVENTS = Object.freeze(Object.keys(PALLET_SFX));

const stab = (a, b) => `.:2 ${a}:2 .:2 ${b}:2 .:2 ${a}:2 .:2 ${b}:2`;
const walk = (r, f) => `${r}:3 .:1 ${r}:2 ${f}:2 ${r}:3 .:1 ${r}:2 ${f}:2`;
/** "High-Bay Shuffle": A minor, Am - G - F - E, four bars, loops. Original for this game. */
export const PALLET_THEME = Object.freeze({
  bpm: 120, bars: 4, loop: true,
  channels: {
    lead: { wave: 'pulse', duty: 0.25, vel: 0.22, gate: 0.7, sus: 0.3, pat: [
      'A4:2 C5:2 E5:2 A5:2 G5:2 E5:2 C5:2 D5:2', 'E5:3 D5:1 C5:2 A4:2 G4:4 .:4',
      'F4:2 A4:2 C5:2 F5:2 E5:2 C5:2 A4:2 B4:2', 'C5:2 B4:2 A4:2 G#4:2 A4:6 .:2'] },
    harm: { wave: 'pulse', duty: 0.125, vel: 0.08, gate: 0.5, sus: 0.2, pat: [stab('E4', 'C4'), stab('D4', 'B3'), stab('C4', 'A3'), stab('B3', 'G#3')] },
    bass: { wave: 'tri', vel: 0.34, gate: 0.85, sus: 0.8, pat: [walk('A2', 'E3'), walk('G2', 'D3'), walk('F2', 'C3'), walk('E2', 'B2')] },
  },
  drums: { vel: 0.7, pat: ['k.h.s.h.k.h.s.hh', 'k.h.s.h.k.h.s.hh', 'k.h.s.h.k.h.s.hh', 'k.h.s.h.k.k.s.ss'] },
});
const MUSIC_LEVEL = 0.28; // the tune sits well under the effects (halved 2026-12-20: user found it too loud)

const vol = (x, d) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : d);
/** Output gains for a settings object: { sfx, music } in 0..1; mute zeroes both. */
export function gainsFor(s = {}) {
  if (s.mute) return { sfx: 0, music: 0 };
  const m = vol(s.master, 0.8);
  return { sfx: m * vol(s.sfx, 1), music: m * vol(s.music, 0.7) * MUSIC_LEVEL };
}

/**
 * Sound player. `AudioCtx` defaults to the browser's AudioContext; without one every call is a no-op.
 * unlock() from a user gesture, apply(settings) on load and on change, play(event), music(on) every frame.
 */
export function createSound({ AudioCtx = globalThis.AudioContext ?? globalThis.webkitAudioContext, sfx = PALLET_SFX, theme = PALLET_THEME } = {}) {
  let ctx = null, sfxBus = null, musicBus = null, musicBuf = null, musicSrc = null, gains = gainsFor();
  const voices = new Map();
  const setGain = (node, g) => { if (node) node.gain.setTargetAtTime(g, ctx.currentTime, 0.02); };
  return {
    get ready() { return !!ctx; },
    get musicOn() { return !!musicSrc; },
    unlock() {
      if (!AudioCtx) return;
      if (!ctx) {
        ctx = new AudioCtx();
        sfxBus = ctx.createGain(); sfxBus.gain.value = gains.sfx; sfxBus.connect(ctx.destination);
        musicBus = ctx.createGain(); musicBus.gain.value = gains.music; musicBus.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume?.();
    },
    apply(settings) { gains = gainsFor(settings); if (ctx) { setGain(sfxBus, gains.sfx); setGain(musicBus, gains.music); } },
    play(name) {
      if (!ctx || gains.sfx <= 0 || !Object.hasOwn(sfx, name)) return;
      if (!voices.has(name)) voices.set(name, describeSfx(sfx, name));
      scheduleVoices(ctx, sfxBus, voices.get(name), ctx.currentTime + 0.005);
    },
    /** Start or stop the looping tune; repeated calls with the same value do nothing. */
    music(on) {
      if (!ctx || on === !!musicSrc) return;
      if (!on) { try { musicSrc.stop(); } catch { /* already stopped */ } musicSrc = null; return; }
      if (!musicBuf) {
        const pcm = renderSong(theme, ctx.sampleRate);
        musicBuf = ctx.createBuffer(1, pcm.length, ctx.sampleRate);
        musicBuf.copyToChannel(pcm, 0);
      }
      musicSrc = ctx.createBufferSource(); musicSrc.buffer = musicBuf; musicSrc.loop = true;
      musicSrc.connect(musicBus); musicSrc.start(ctx.currentTime + 0.02);
    },
  };
}
