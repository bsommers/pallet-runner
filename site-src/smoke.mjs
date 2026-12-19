#!/usr/bin/env node
// Headless smoke test for the Pages site. Serves docs/ over HTTP with site-src/fixtures/ overlaid
// (the fidelity fixture never ships in docs/), then checks the Markdown viewer against the
// fidelity contract, the landing page behaviour, and that every hub document renders.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOTS = [join(HERE, 'fixtures'), resolve(HERE, '..', 'docs')];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain' };

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  const rel = path.endsWith('/') ? path + 'index.html' : path;
  for (const root of ROOTS) {
    const file = join(root, rel);
    if (!file.startsWith(root)) break;
    try {
      if ((await stat(file)).isFile()) {
        res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
        return res.end(await readFile(file));
      }
    } catch {}
  }
  res.writeHead(404).end('not found');
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

const failures = [];
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
  if (!cond) failures.push(msg);
};

const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
let dialogs = 0;
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(`console: ${m.text()}`));
// The fixture's XSS probe <img src=x> is expected to 404 once its onerror is stripped.
page.on('response', (r) => r.status() >= 400 && r.url() !== `${BASE}x` && errors.push(`http ${r.status()}: ${r.url().replace(BASE, '')}`));
page.on('dialog', async (d) => { dialogs++; await d.dismiss(); });

try {
  /* ---- fidelity fixture ---- */
  await page.goto(`${BASE}index.html?doc=md-fidelity-fixture.md`);
  await page.waitForSelector('#md-body pre.mermaid svg', { timeout: 30000 });
  const n = (sel) => page.locator(`#md-body ${sel}`).count();
  check((await n('table.front-matter tr')) >= 1, 'front matter rendered as a table');
  check((await n('th[align], th[style]')) >= 3, 'table column alignment');
  check((await n('del')) >= 1, 'strikethrough');
  check((await n('kbd')) >= 2 && (await n('sub')) >= 1 && (await n('sup')) >= 1, 'kbd / sub / sup kept');
  check((await n('input[type=checkbox][disabled]')) === 2, 'task list checkboxes');
  check((await n('.markdown-alert-warning svg')) >= 1, 'WARNING alert with icon');
  check((await n('section[data-footnotes] li')) >= 1, 'footnotes');
  check((await n('code.language-python span.hljs-keyword')) >= 1, 'python syntax highlighting');
  check((await n('pre.mermaid svg')) >= 1, 'mermaid diagram rendered');
  check((await n('.katex-display')) >= 1 && (await n('math')) >= 1, 'KaTeX block + MathML');
  check((await n('details summary')) >= 1, 'details/summary kept');
  check((await n('button.md-copy-code')) >= 1, 'code copy button');
  check((await n('img[src="img/dot.svg"]')) === 1, 'relative image resolved against the doc');
  check((await n('script')) === 0 && (await n('[onerror]')) === 0 && (await n('a[href^="javascript"]')) === 0, 'XSS payloads stripped');
  check((await page.evaluate(() => window.PWNED)) === undefined && dialogs === 0, 'no script executed');
  check((await page.locator('#md-body a', { hasText: 'Guide' }).getAttribute('href')) === '?doc=guide%2Fintro.md#step-two', 'relative .md link → ?doc= deep link');
  check(/^https:\/\/github\.com\/bsommers\/pallet-runner\/blob\/main\/src\/main\.rs$/.test(await page.locator('#md-body a', { hasText: 'source' }).getAttribute('href')), '../ link → GitHub blob URL');
  check((await page.getAttribute('#md-raw', 'href')).startsWith('https://raw.githubusercontent.com/bsommers/pallet-runner/main/docs/'), 'View raw → raw.githubusercontent.com');
  check((await page.getAttribute('#md-download', 'download')) === 'md-fidelity-fixture.md', 'Download .md has download attribute');
  check((await page.getAttribute('#md-github', 'href')).includes('/blob/main/docs/md-fidelity-fixture.md'), 'View on GitHub link');

  await page.locator('#md-body a', { hasText: 'Guide' }).click();
  await page.waitForSelector('#md-body h2#step-two');
  check(page.url().includes('doc=guide%2Fintro.md'), 'in-viewer navigation to linked doc');
  await page.goBack();
  await page.waitForSelector('#md-body table.front-matter');
  check(page.url().includes('doc=md-fidelity-fixture.md'), 'back button restores previous doc');

  await page.goto(`${BASE}index.html?doc=../../etc/passwd.md`);
  await page.waitForTimeout(300);
  check(await page.locator('#md-viewer').isHidden(), 'path traversal rejected (viewer stays hidden)');

  /* ---- landing page ---- */
  await page.goto(`${BASE}index.html`);
  await page.waitForSelector('#explorer-list .entry');
  const catalog = JSON.parse(await readFile(resolve(HERE, '..', 'docs/assets/catalog.json'), 'utf8'));
  check((await page.locator('#explorer-list .entry').count()) === catalog.entries.length, `explorer lists all ${catalog.entries.length} catalog entries`);
  check((await page.locator('#counters .counter').count()) >= 4, 'hero counters rendered');
  check((await page.locator('#cast-grid .cast-card').count()) === catalog.counts.cast, 'cast grid matches catalog');
  await page.fill('#explorer-search', 'TC-07');
  check((await page.locator('#explorer-list .entry').count()) === 1, 'search narrows to TC-07');
  await page.fill('#explorer-search', '');
  await page.click('#explorer-pills button[data-cat="tool"]');
  check((await page.locator('#explorer-list .entry').count()) === catalog.counts.tool, 'category pill filters to tools');
  await page.click('button[data-zoom="screenshots/play.png"]');
  check(await page.locator('#lightbox[open]').isVisible(), 'gallery lightbox opens');
  await page.click('#lightbox [data-close]');
  const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute('src')));
  check(broken.length === 0, `no broken images${broken.length ? ': ' + broken.join(', ') : ''}`);

  /* ---- the hosted game boots and runs ---- */
  await page.goto(`${BASE}play/index.html?autostart=1&bot=1&seed=1`);
  await page.waitForFunction(() => window.__game, null, { timeout: 15000 }).catch(() => {});
  check(await page.evaluate(() => !!window.__game && !!document.querySelector('canvas')), 'play/ boots the game with a canvas');
  await page.goto(`${BASE}index.html`);
  check((await page.locator('a[href="play/"]').count()) >= 1, 'landing page links to play/');

  /* ---- every hub document renders ---- */
  const docs = await page.$$eval('#docs [data-md]', (els) => els.map((e) => e.dataset.md));
  for (const doc of docs) {
    await page.goto(`${BASE}index.html?doc=${encodeURIComponent(doc)}`);
    await page.waitForFunction(() => !document.querySelector('#md-viewer')?.hasAttribute('aria-busy') && !document.querySelector('#md-body .md-status:not(.md-error)'));
    const ok = (await page.locator('#md-body .md-error').count()) === 0 && (await page.locator('#md-body h1, #md-body h2').count()) > 0;
    check(ok, `hub doc renders: ${doc}`);
    const diagrams = await page.locator('#md-body pre.mermaid').count();
    if (diagrams) {
      await page.waitForFunction(() => [...document.querySelectorAll('#md-body pre.mermaid')].every((p) => p.querySelector('svg') || p.dataset.processed), null, { timeout: 30000 }).catch(() => {});
      const bad = await page.evaluate(() => [...document.querySelectorAll('#md-body pre.mermaid')].filter((p) => !p.querySelector('svg') || /Syntax error|Parse error/i.test(p.textContent ?? '')).length);
      check(bad === 0, `all ${diagrams} mermaid diagram(s) render without syntax errors: ${doc}`);
    }
  }
  check(errors.length === 0, `no page or console errors${errors.length ? ':\n    ' + errors.join('\n    ') : ''}`);
} finally {
  await browser.close();
  server.close();
}

console.log(failures.length ? `\nSMOKE FAILED (${failures.length})` : '\nSMOKE OK');
process.exit(failures.length ? 1 : 0);
