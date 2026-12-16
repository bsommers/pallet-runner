// Node-only real-filesystem adapter for src/core/unlock-writer.js's writeUnlock(). Kept in its own file
// (mentions `node:fs`) so tools/build-web.mjs's module scan — which drops any file whose source contains
// `node:` from the browser's dynamic-import map — never ships this into a web build; the browser instead
// gets makeDownloadFsAdapter() from unlock-writer.js. Same split as src/levels/load-node.js vs level.js.
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';

/** Real filesystem writes/reads, for tools/write-unlock.mjs and any other Node-side caller. */
export function makeNodeFsAdapter() {
  return {
    ensureDir(dir) { if (!existsSync(dir)) mkdirSync(dir, { recursive: true }); },
    writeFile(path, text) { writeFileSync(path, text); },
    readFile(path) { return existsSync(path) ? readFileSync(path, 'utf8') : undefined; },
  };
}
