// Game sound (src/ui/sound.js). SN-01 every sim event has a short, non-empty effect, SN-02 the theme renders as a
// loud-enough seamless loop, SN-03 volume settings map to gains (mute zeroes everything), SN-04 without an
// AudioContext (Node, headless smoke) every call is a safe no-op, SN-05 with one: nothing before unlock, effects
// schedule after, the tune starts once, stops, and mute silences the buses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PALLET_SFX, SFX_EVENTS, PALLET_THEME, gainsFor, createSound } from '../../src/ui/sound.js';
import { describeSfx, voicesDuration, renderSong, describeSong, pcmStats } from '../../src/kits/audio-kit/index.js';

test('SN-01 every sim event has a short effect', () => {
  const src = readFileSync(new URL('../../src/sim/game.js', import.meta.url), 'utf8');
  const simEvents = new Set([...src.matchAll(/ev\.push\('(\w+)'\)/g)].map((m) => m[1]));
  assert.ok(simEvents.size >= 5);
  for (const ev of simEvents) assert.ok(SFX_EVENTS.includes(ev), `no sound for sim event ${ev}`);
  for (const name of Object.keys(PALLET_SFX)) {
    const v = describeSfx(PALLET_SFX, name);
    assert.ok(v.length > 0, name);
    assert.ok(voicesDuration(v) > 0.03 && voicesDuration(v) < 1.5, `${name} ${voicesDuration(v)}s`);
  }
});

test('SN-02 the theme is a loud-enough loop', () => {
  const T = describeSong(PALLET_THEME);
  assert.ok(T.loop && T.events.length > 50);
  const pcm = renderSong(PALLET_THEME, 8000), st = pcmStats(pcm);
  assert.equal(pcm.length, Math.round(T.length * 8000));
  assert.ok(st.peak > 0.2 && st.peak <= 1 && st.rms > 0.02, JSON.stringify(st));
});

test('SN-03 settings map to gains', () => {
  assert.deepEqual(gainsFor({ mute: true, master: 1, sfx: 1, music: 1 }), { sfx: 0, music: 0 });
  const g = gainsFor({ master: 0.5, sfx: 0.8, music: 1 });
  assert.ok(Math.abs(g.sfx - 0.4) < 1e-9);
  assert.ok(g.music > 0 && g.music < 0.5);
  assert.equal(gainsFor({ master: 0, sfx: 1, music: 1 }).sfx, 0);
  const d = gainsFor({ master: 'x', sfx: -3, music: 9 });
  assert.ok(d.sfx === 0 && d.music > 0 && d.music <= 1);
});

test('SN-04 no AudioContext: safe no-op', () => {
  const s = createSound({ AudioCtx: undefined });
  s.unlock(); s.apply({ mute: false }); s.play('jump'); s.music(true);
  assert.equal(s.ready, false); assert.equal(s.musicOn, false);
});

function fakeCtx() {
  const log = { ctx: 0, started: 0, stopped: 0, oscs: 0, gains: [] };
  const param = () => { const p = { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime(v) { p.value = v; } }; return p; };
  const node = (extra = {}) => ({ connect() {}, ...extra });
  class Ctx {
    constructor() { log.ctx++; this.currentTime = 0; this.sampleRate = 8000; this.state = 'running'; this.destination = node(); }
    createGain() { const g = node({ gain: param() }); log.gains.push(g); return g; }
    createOscillator() { log.oscs++; return node({ frequency: param(), start() {}, stop() {} }); }
    createBiquadFilter() { return node({ frequency: param(), Q: param() }); }
    createBuffer(ch, len, sr) { return { len, sr, copyToChannel(pcm) { this.pcm = pcm; } }; }
    createBufferSource() { return node({ start() { log.started++; }, stop() { log.stopped++; } }); }
  }
  return { Ctx, log };
}

test('SN-05 unlock, play, music once, stop, mute', () => {
  const { Ctx, log } = fakeCtx(), s = createSound({ AudioCtx: Ctx });
  s.apply({ master: 1, sfx: 1, music: 1 });
  s.play('jump'); s.music(true);
  assert.equal(log.ctx, 0, 'nothing before a user gesture');
  s.unlock(); s.unlock();
  assert.equal(log.ctx, 1);
  s.play('jump'); assert.ok(log.oscs > 0, 'effect scheduled');
  s.music(true); s.music(true);
  assert.equal(log.started, 1, 'one looping source'); assert.ok(s.musicOn);
  s.music(false); assert.equal(log.stopped, 1); assert.ok(!s.musicOn);
  s.apply({ mute: true, master: 1, sfx: 1, music: 1 });
  assert.deepEqual(log.gains.slice(0, 2).map((g) => g.gain.value), [0, 0]);
  const before = log.oscs; s.play('smash'); assert.equal(log.oscs, before, 'muted: nothing scheduled');
});
