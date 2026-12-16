#!/usr/bin/env node
// Post-build gate: nonzero on any failure. Levels discovered from src/levels/*.json (no hardcoding).
// No shell required (RN-10). Exit 1 = below botplay bar; 2 = sim contract missing/broken.
import { spawnSync } from 'node:child_process';
import { readdirSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

function run(cmd, args, { inherit = true } = {}) {
  const r = spawnSync(cmd, args, {
    cwd: root,
    encoding: 'utf8',
    stdio: inherit ? 'inherit' : ['ignore', 'pipe', 'pipe'],
    env: process.env,
    shell: process.platform === 'win32', // npm is npm.cmd on Windows (args here are static)
  });
  return { status: r.status ?? 1, stdout: r.stdout || '', stderr: r.stderr || '' };
}

console.log('== lint:imports ==');
if (run('npm', ['run', '--silent', 'lint:imports']).status) process.exit(1);
console.log('== test ==');
if (run('npm', ['test', '--silent']).status) process.exit(1);

if (existsSync(join(root, 'src/lore/lore.json'))) {
  console.log('== lore ==');
  if (run(process.execPath, ['tools/validate-lore.mjs']).status) process.exit(1);
}

if (existsSync(join(root, 'data/runner-cast.json')) && existsSync(join(root, 'tools/validate-cast.mjs'))) {
  console.log('== validate cast ==');
  if (run(process.execPath, ['tools/validate-cast.mjs']).status) process.exit(1);
}

// Pallet Runner's stage data is contract-owned under data/stages/ (contracts/stage.schema.json), not src/levels/.
const levelsDir = join(root, 'data/stages');
const levels = existsSync(levelsDir)
  ? readdirSync(levelsDir).filter((f) => f.endsWith('.json')).map((f) => join(levelsDir, f)).sort()
  : [];

if (levels.length) {
  console.log('== validate levels ==');
  for (const f of levels) {
    if (run(process.execPath, ['tools/validate-level.mjs', f]).status) process.exit(1);
  }
  if (existsSync(join(root, 'src/sim/game.js'))) {
    console.log('== botplay (>=80% bar per level) ==');
    for (const f of levels) {
      const id = basename(f, '.json');
      console.log(`-- ${id}`);
      const b = run(process.execPath, ['tools/botplay.mjs', '--level', id, '--seeds', '1,2,3,4,5'], { inherit: false });
      const out = (b.stdout + b.stderr).trimEnd();
      const lines = out.split('\n');
      console.log(lines.slice(-3).join('\n'));
      if (b.status !== 0) {
        console.error(`VERIFY FAILED: botplay level ${id} exited ${b.status} (1 = below the 80% clear bar, 2 = sim contract missing/broken)`);
        process.exit(b.status);
      }
    }
  }
  // plan.md §7 Task 3: a cleared stage must emit a schema-valid cross-progression unlock
  // (contracts/cross-progression.schema.json, mirrored at src/core/cross-progression.js).
  if (existsSync(join(root, 'tools/write-unlock.mjs')) && existsSync(join(root, 'src/core/cross-progression.js'))) {
    console.log('== unlock emit (cross-progression) ==');
    for (const f of levels) {
      const id = basename(f, '.json');
      const u = run(process.execPath, ['tools/write-unlock.mjs', '--level', id, '--seed', '1'], { inherit: false });
      if (u.status !== 0) {
        console.error(`VERIFY FAILED: write-unlock level ${id} exited ${u.status}\n${u.stdout}${u.stderr}`);
        process.exit(1);
      }
      const last = u.stdout.trim().split('\n').pop();
      let record;
      try { record = JSON.parse(last); } catch (e) { console.error(`VERIFY FAILED: write-unlock level ${id} did not print a JSON record: ${e.message}`); process.exit(1); }
      console.log(`-- ${id}: wrote ${record.key} (${record.kind})`);
    }
  }
}
if (existsSync(join(root, 'src/ui/startmenu.js')) && existsSync(join(root, 'tools/menu-smoke.mjs'))) {
  console.log('== menu click-through ==');
  if (run(process.execPath, ['tools/menu-smoke.mjs']).status) process.exit(1);
}
console.log('VERIFY OK');
process.exitCode = 0;
