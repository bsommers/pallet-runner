// GitHub Pages site (docs/): every local link resolves, generated files are in sync with the repo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DOCS = join(ROOT, 'docs');
const html = readFileSync(join(DOCS, 'index.html'), 'utf8');

test('docs/.nojekyll exists so Pages serves docs/ verbatim', () => {
  assert.ok(existsSync(join(DOCS, '.nojekyll')));
});

test('every local src/href/data-zoom in docs/index.html resolves on disk', () => {
  const refs = [...html.matchAll(/(?:src|href|data-zoom)="([^"]+)"/g)].map((m) => m[1]);
  const local = refs.filter((r) => !/^(https?:|mailto:|#|\?|\.\/(#|$))/.test(r)).map((r) => r.split(/[?#]/)[0]);
  assert.ok(local.includes('assets/js/md-viewer.js'), 'md-viewer.js is referenced');
  const missing = local.filter((r) => !existsSync(join(DOCS, r)));
  assert.deepEqual(missing, []);
});

test('every hub data-md document exists inside docs/', () => {
  const docs = [...html.matchAll(/data-md="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(docs.length >= 10);
  assert.deepEqual(docs.filter((d) => !existsSync(join(DOCS, d))), []);
});

test('the hosted single-file game is linked and present', () => {
  assert.match(html, /href="play\/"/);
  assert.ok(existsSync(join(DOCS, 'play/index.html')));
});

test('favicon and OpenGraph metadata are present', () => {
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="assets\/icon\.svg">/);
  assert.match(html, /property="og:image" content="https:\/\/bsommers\.github\.io\/pallet-runner\/assets\/logo\.png"/);
});

test('catalog, docs mirror, thumbnails and play/ build are in sync with the repo (site-src/sync.mjs --check)', () => {
  try {
    execFileSync(process.execPath, [join(ROOT, 'site-src/sync.mjs'), '--check'], { stdio: 'pipe', encoding: 'utf8' });
  } catch (err) {
    assert.fail(err.stderr || String(err));
  }
});
