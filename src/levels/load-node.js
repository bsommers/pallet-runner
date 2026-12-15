// Node-side stage loader for tools (botplay, balance, validate-level). Reads data/stages/<id>.json
// (the contract-owned asset location, see ../../contracts/stage.schema.json and ../../data-model.md);
// no id = the first stage (sorted). The browser does NOT use this: src/levels/level.js ships
// DEFAULT_STAGE as a module so the single-file build needs no fetch() (see docs/LEARNINGS.md).
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../../data/stages/', import.meta.url));

export function listLevels() {
  return readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
}

export function loadLevel(id) {
  const want = id ?? listLevels()[0];
  if (!want) throw new Error('no stages: add data/stages/<id>.json');
  if (!/^[A-Za-z0-9_-]+$/.test(want)) throw new Error(`bad stage id "${want}"`);
  let text;
  try { text = readFileSync(DIR + want + '.json', 'utf8'); } catch { throw new Error(`stage "${want}" not found in data/stages (have: ${listLevels().join(', ') || 'none'})`); }
  return JSON.parse(text);
}
