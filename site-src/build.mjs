#!/usr/bin/env node
// Bundles site-src/*.ts into docs/assets/js/ and vendors the Markdown CSS into docs/assets/css/.
// Output is committed so GitHub Pages serves docs/ directly with no CI build and no runtime CDN.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DOCS = resolve(HERE, '..', 'docs');
const JS = join(DOCS, 'assets/js');
const CSS = join(DOCS, 'assets/css');
const NM = join(HERE, 'node_modules');

rmSync(JS, { recursive: true, force: true });
await build({
  entryPoints: { 'md-viewer': join(HERE, 'md-viewer.ts'), site: join(HERE, 'site.ts') },
  bundle: true,
  format: 'esm',
  splitting: true,
  minify: true,
  target: 'es2022',
  outdir: JS,
  chunkNames: 'chunks/[name]-[hash]',
  legalComments: 'linked',
  logLevel: 'warning',
});

mkdirSync(CSS, { recursive: true });
cpSync(join(NM, 'katex/dist/katex.min.css'), join(CSS, 'katex.min.css'));
rmSync(join(CSS, 'fonts'), { recursive: true, force: true });
cpSync(join(NM, 'katex/dist/fonts'), join(CSS, 'fonts'), { recursive: true });
cpSync(join(NM, 'highlight.js/styles/github-dark.min.css'), join(CSS, 'hljs.css'));
cpSync(join(NM, 'github-markdown-css/github-markdown-dark.css'), join(CSS, 'github-markdown-dark.css'));
console.log('site built → docs/assets/js, docs/assets/css');
