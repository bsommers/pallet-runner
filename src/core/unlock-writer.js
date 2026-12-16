// Writes cross-progression unlock records (src/core/cross-progression.js) as `out/unlocks/<key>.json` drop
// files for Shinobi Rx to read later (plan.md §3: no runtime dependency on the Shinobi Rx binary — just JSON
// on disk). The filesystem itself is a DI seam (`fsAdapter`, same pattern as src/core/scores.js's injectable
// `storage`) so headless tests never touch a real disk and this module stays import-safe in the browser
// (no `node:` anywhere here — the real-filesystem adapter lives in src/core/unlock-writer-node.js instead,
// the same way src/levels/load-node.js keeps Node-only code out of the browser bundle; see tools/build-web.mjs,
// which drops any module whose source mentions `node:` from the browser's dynamic-import map). Adapters:
//
//   - makeNodeFsAdapter()      (src/core/unlock-writer-node.js) - real files; tools/write-unlock.mjs, Node callers
//   - makeDownloadFsAdapter()  (this file)                      - browser seam: "writing" triggers a Blob download
//   - a plain in-memory object (see test/core/unlock-writer.test.mjs)   - what headless tests inject
//
// Last-write-wins (TC-07): the file name is the unlock's `key`, so a second write for the same key
// overwrites the first file outright. No merge-by-earnedAt step. This was chosen over merging because (a)
// buildUnlock() already keys one unlock per (stage, character) — a later clear is strictly the record the
// player wants kept, never a sibling to reconcile with an earlier one — and (b) it keeps writeUnlock() a
// trivial, allocation-free "serialize and overwrite" with no read-modify-write race across processes.
import { validateUnlock } from './cross-progression.js';

/**
 * Browser seam: there is no writable filesystem in a plain web page, so "writing" an unlock triggers a
 * download of the same JSON a Node run would have written to disk, named after the unlock's key. Accepts
 * `document`/`URL` so tests can inject fakes instead of needing a real browser DOM.
 */
export function makeDownloadFsAdapter({ document = globalThis.document, URL = globalThis.URL } = {}) {
  return {
    ensureDir() { /* no directories to make in a browser download */ },
    writeFile(path, text) {
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = path.split('/').pop();
      document.body.append(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },
    readFile() { return undefined; }, // a browser can't read back what it just downloaded
  };
}

/** Path an unlock record would be written to under `outDir`, given its (schema-validated) `key`. */
export function unlockPath(outDir, record) {
  const dir = String(outDir).replace(/\/+$/, '');
  return `${dir}/${record.key}.json`;
}

/**
 * Validate `record` (src/core/cross-progression.js) and write it to `${outDir}/${record.key}.json` via
 * `fsAdapter` ({ ensureDir(dir), writeFile(path, text) } — see the adapters above). Last-write-wins per key
 * (see module docblock). Returns the path written. Throws on an invalid record instead of writing garbage.
 */
export function writeUnlock(outDir, record, fsAdapter) {
  const v = validateUnlock(record);
  if (!v.ok) throw new Error('writeUnlock: refusing to write an invalid unlock record: ' + v.errors.join('; '));
  const path = unlockPath(outDir, record);
  fsAdapter.ensureDir(outDir);
  fsAdapter.writeFile(path, JSON.stringify(record, null, 2) + '\n');
  return path;
}
