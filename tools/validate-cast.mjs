#!/usr/bin/env node
// Validates data/runner-cast.json against contracts/runner-cast.schema.json (mirrored in src/core/cast.js)
// and, when the shinobi-rx-assets sibling repo is checked out, that every member's libraryAssetId resolves
// to an asset folder there (plan.md §7 Task 2, acceptance #4). Soft-skips the existence check otherwise —
// the sibling repo is dev-environment data, not a build dependency (plan.md §5).
// node tools/validate-cast.mjs [path.json]  Exit 0 valid, 1 invalid, 2 usage/io.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const path = process.argv[2] || join(root, 'data/runner-cast.json');
let def;
try { def = JSON.parse(readFileSync(path, 'utf8')); } catch (e) { console.error('io/parse:', e.message || e); process.exit(2); }

const { validateRunnerCast } = await import(pathToFileURL(join(root, 'src/core/cast.js')).href);
const v = validateRunnerCast(def);
if (!v.ok) { console.error('INVALID', v.errors.join('\n')); process.exit(1); }

const assetsDir = join(root, '..', 'assets-library', 'assets');
if (existsSync(assetsDir)) {
  const missing = def.members.filter((m) => !existsSync(join(assetsDir, m.libraryAssetId, 'asset.json')));
  if (missing.length) {
    console.error('INVALID missing library assets:', missing.map((m) => m.libraryAssetId).join(', '));
    process.exit(1);
  }
  console.log('OK', def.members.length, 'members, all libraryAssetIds resolved under', assetsDir);
} else {
  console.log('OK', def.members.length, 'members (assets-library sibling not checked out; existence check skipped)');
}
