// src/core/unlock-writer.js: the fs-adapter DI seam, last-write-wins (TC-07), and the browser download adapter.
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeUnlock, unlockPath, makeDownloadFsAdapter } from '../../src/core/unlock-writer.js';
import { buildUnlock } from '../../src/core/cross-progression.js';

/** Headless in-memory fs: no real disk, so tests never touch out/ (plan.md §3: out/ is .gitignore'd anyway). */
function makeMemoryFsAdapter() {
  const files = new Map();
  const dirs = new Set();
  return { files, adapter: { ensureDir: (d) => dirs.add(d), writeFile: (p, t) => files.set(p, t), readFile: (p) => files.get(p) } };
}

test('unlockPath joins outDir and the record key, tolerating a trailing slash', () => {
  const record = { key: 'a.cleared.neo' };
  assert.equal(unlockPath('out/unlocks', record), 'out/unlocks/a.cleared.neo.json');
  assert.equal(unlockPath('out/unlocks/', record), 'out/unlocks/a.cleared.neo.json');
});

test('writeUnlock writes valid JSON text at the key-derived path and returns that path', () => {
  const { files, adapter } = makeMemoryFsAdapter();
  const record = buildUnlock({ stageId: 'high-bay-bulk-aisle', characterId: 'neo', score: 900, seed: 1, earnedAt: 'T0' });
  const path = writeUnlock('out/unlocks', record, adapter);
  assert.equal(path, 'out/unlocks/high-bay-bulk-aisle.cleared.neo.json');
  assert.deepEqual(JSON.parse(files.get(path)), record);
});

test('writeUnlock throws instead of writing an invalid record', () => {
  const { adapter } = makeMemoryFsAdapter();
  assert.throws(() => writeUnlock('out/unlocks', { sourceGame: 'pallet-runner', key: 'a', kind: 'not-a-kind' }, adapter));
});

// TC-07: two unlock writes for the same key — last-write-wins (see src/core/unlock-writer.js's docblock for
// why this project picked overwrite-by-filename over a merge-by-earnedAt step).
test('TC-07: two writes for the same key overwrite — the file holds only the second record', () => {
  const { files, adapter } = makeMemoryFsAdapter();
  const first = buildUnlock({ stageId: 'high-bay-bulk-aisle', characterId: 'neo', score: 500, seed: 1, earnedAt: 'T1' });
  const second = buildUnlock({ stageId: 'high-bay-bulk-aisle', characterId: 'neo', score: 950, seed: 2, earnedAt: 'T2' });
  assert.equal(first.key, second.key, 'precondition: same key');
  const p1 = writeUnlock('out/unlocks', first, adapter);
  const p2 = writeUnlock('out/unlocks', second, adapter);
  assert.equal(p1, p2);
  assert.equal(files.size, 1, 'one file per key, not one per write');
  const onDisk = JSON.parse(files.get(p2));
  assert.deepEqual(onDisk, second, 'last write wins outright (no merge of score/seed/earnedAt from the first write)');
  assert.notDeepEqual(onDisk, first);
});

test('TC-07: writes for different keys do not collide', () => {
  const { files, adapter } = makeMemoryFsAdapter();
  const neo = buildUnlock({ stageId: 'high-bay-bulk-aisle', characterId: 'neo', score: 1, seed: 1, earnedAt: 'T' });
  const kiko = buildUnlock({ stageId: 'high-bay-bulk-aisle', characterId: 'kiko', score: 1, seed: 1, earnedAt: 'T' });
  writeUnlock('out/unlocks', neo, adapter);
  writeUnlock('out/unlocks', kiko, adapter);
  assert.equal(files.size, 2);
});

test('makeDownloadFsAdapter: writeFile creates an object URL and clicks a temporary anchor, then revokes it (DI document/URL)', () => {
  const created = [];
  const appended = [];
  const anchor = { set href(v) { this._href = v; }, get href() { return this._href; }, download: undefined, click: () => { clicked = true; }, remove: () => { removed = true; } };
  let clicked = false, removed = false, revoked = null;
  const fakeDocument = {
    createElement: (tag) => { assert.equal(tag, 'a'); return anchor; },
    body: { append: (el) => appended.push(el) },
  };
  const fakeURL = {
    createObjectURL: (blob) => { created.push(blob); return 'blob:fake-1'; },
    revokeObjectURL: (u) => { revoked = u; },
  };
  const adapter = makeDownloadFsAdapter({ document: fakeDocument, URL: fakeURL });
  adapter.ensureDir('out/unlocks'); // no-op, must not throw
  adapter.writeFile('out/unlocks/a.cleared.neo.json', '{"k":1}');
  assert.equal(created.length, 1);
  assert.equal(appended[0], anchor);
  assert.equal(anchor.download, 'a.cleared.neo.json');
  assert.equal(clicked, true);
  assert.equal(removed, true);
  assert.equal(revoked, 'blob:fake-1');
  assert.equal(adapter.readFile('anything'), undefined);
});
