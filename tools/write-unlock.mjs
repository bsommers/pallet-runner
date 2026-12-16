#!/usr/bin/env node
// Plays a stage headlessly (same sim + bot as tools/botplay.mjs) and, on a win, writes a cross-progression
// unlock JSON to out/unlocks/ via the real-filesystem adapter (plan.md §7 Task 3). This is the Node-side
// "botplay/tools" consumer of src/core/cross-progression.js + src/core/unlock-writer.js the acceptance
// criteria asks for; the browser gets the same buildUnlock()/writeUnlock() pair wired into src/main.js on a
// live win, via makeDownloadFsAdapter() instead of this file's makeNodeFsAdapter().
//
// node tools/write-unlock.mjs [--level id] [--seed 1] [--cast neo] [--out out/unlocks] [--earned-at ISO] [--max-t 180]
// Exit 0 + prints the written path on a win; exit 1 if the run doesn't win within --max-t; exit 2 on usage/sim errors.
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const imp = (f) => import(pathToFileURL(join(ROOT, 'src', f)).href);

const args = { level: undefined, seed: 1, cast: undefined, out: 'out/unlocks', earnedAt: undefined, maxT: 180 };
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === '--level') args.level = process.argv[++i];
  else if (a === '--seed') args.seed = Number(process.argv[++i]);
  else if (a === '--cast') args.cast = process.argv[++i];
  else if (a === '--out') args.out = process.argv[++i];
  else if (a === '--earned-at') args.earnedAt = process.argv[++i];
  else if (a === '--max-t') args.maxT = Number(process.argv[++i]);
}

let loadLevel, createGame, createBot, DT, buildUnlock, writeUnlock, makeNodeFsAdapter;
try {
  ({ loadLevel } = await imp('levels/load-node.js'));
  ({ createGame } = await imp('sim/game.js'));
  ({ createBot } = await imp('sim/autopilot.js'));
  ({ DT } = await imp('core/defs.js'));
  ({ buildUnlock } = await imp('core/cross-progression.js'));
  ({ writeUnlock } = await imp('core/unlock-writer.js'));
  ({ makeNodeFsAdapter } = await imp('core/unlock-writer-node.js'));
} catch (e) {
  console.error('write-unlock: missing module: ' + (e.message || e));
  process.exit(2);
}

let level;
try { level = loadLevel(args.level); } catch (e) { console.error(e.message || e); process.exit(2); }

const g = createGame({ seed: args.seed, level, castId: args.cast });
const bot = createBot({ skill: 1, seed: args.seed });
for (let i = 0, n = Math.floor(args.maxT / DT); i < n && !g.outcome; i++) g.update(DT, bot.decide(g));

if (!g.outcome?.win) {
  console.error(`write-unlock: did not clear "${args.level ?? level.id}" seed=${args.seed} within ${args.maxT}s (outcome=${JSON.stringify(g.outcome)})`);
  process.exit(1);
}

const snap = g.snapshot();
const record = buildUnlock({
  stageId: snap.stageId, characterId: snap.cast.id, score: g.score, seed: args.seed,
  earnedAt: args.earnedAt, // undefined -> buildUnlock's own now() clock
});
const path = writeUnlock(join(ROOT, args.out), record, makeNodeFsAdapter());
console.log(`wrote ${path}`);
console.log(JSON.stringify(record));
process.exitCode = 0;
