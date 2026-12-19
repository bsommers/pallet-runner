#!/usr/bin/env node
// Captures the gallery screenshots from the hosted build (docs/play/index.html, made by sync.mjs):
//   docs/screenshots/title.png   title menu
//   docs/screenshots/play.png    the stage mid-climb, driven by the built-in bot (seed 1)
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const DOCS = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const PLAY = pathToFileURL(join(DOCS, 'play/index.html')).href;
const OUT = join(DOCS, 'screenshots');
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(PLAY);
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(OUT, 'title.png') });

  await page.goto(`${PLAY}?autostart=1&bot=1&seed=1`);
  await page.waitForFunction(() => window.__game && window.__game.t > 3.5, null, { timeout: 20000 });
  await page.screenshot({ path: join(OUT, 'play.png') });
  console.log('wrote docs/screenshots/title.png, docs/screenshots/play.png');
} finally {
  await browser.close();
}
