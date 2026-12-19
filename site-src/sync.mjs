#!/usr/bin/env node
// Derives every generated input of the Pages site from the repository itself:
//   docs/assets/catalog.json   explorer entries + counters (cast, stages, hazards, contracts, tests, tools)
//   docs/project/*.md          root docs mirrored inside the Pages root, links rewritten
//   docs/assets/cast/*.jpg     runner thumbnails from the sibling shinobi-rx-assets checkout
//   docs/play/index.html       the single-file web build (tools/build-web.mjs), playable on Pages
//
//   node site-src/sync.mjs           write
//   node site-src/sync.mjs --check   exit 1 if any generated file is stale
//                                    (images: presence only; play build: source hash in docs/play/SOURCE_HASH)
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, statSync, copyFileSync } from 'node:fs';
import { dirname, join, relative, resolve, posix } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = join(ROOT, 'docs');
const LIBRARY = resolve(ROOT, '../assets-library/assets');
const REPO = 'bsommers/pallet-runner';
const BRANCH = 'main';
const CHECK = process.argv.includes('--check');

/** Root docs mirrored into docs/project/ so the in-page viewer can fetch them. */
export const PROJECT_DOCS = ['README.md', 'spec.md', 'plan.md', 'research.md', 'data-model.md', 'quickstart.md', 'tasks.md'];

const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const readJson = (rel) => JSON.parse(read(rel));
const list = (rel, re) => (existsSync(join(ROOT, rel)) ? readdirSync(join(ROOT, rel)).filter((n) => re.test(n)).sort() : []);
const blob = (p) => `https://github.com/${REPO}/blob/${BRANCH}/${p}`;

function walk(rel) {
  const out = [];
  for (const name of readdirSync(join(ROOT, rel)).sort()) {
    const p = posix.join(rel, name);
    if (statSync(join(ROOT, p)).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

/* ---------- catalog ---------- */

function castEntries() {
  return readJson('data/runner-cast.json').members.map((m) => {
    const biblePath = join(LIBRARY, m.libraryAssetId, 'bible.json');
    const bible = existsSync(biblePath) ? JSON.parse(readFileSync(biblePath, 'utf8')) : null;
    const stats = `climb ×${m.climbMul}, jump ×${m.jumpMul}${m.autoSmashSmall ? ', smashes small drums' : ''}${m.startingStunCharges ? `, ${m.startingStunCharges} stun charge` : ''}`;
    return {
      category: 'cast',
      id: m.id,
      title: bible ? `${bible.name} — ${bible.title}` : m.id,
      summary: `${bible?.playstyle?.palletRunner ?? m.archetype}. ${stats}.`,
      tags: [m.archetype, 'playable'],
      image: `assets/cast/${m.id}.jpg`,
      href: blob('data/runner-cast.json'),
    };
  });
}

function stageEntries() {
  return list('data/stages', /\.json$/).map((f) => {
    const s = readJson(`data/stages/${f}`);
    return {
      category: 'stage',
      id: s.id,
      title: s.title ?? s.id,
      summary: `${s.tiers.length} tiers, ${s.ladders.length} ladders, ${(s.hazards ?? []).length} hazard types, goal ${s.goal.kind} in ${s.timeLimitSec}s`,
      tags: ['stage', `goal:${s.goal.kind}`, ...(s.hazards ?? [])],
      href: blob(`data/stages/${f}`),
    };
  });
}

function hazardEntries() {
  return list('data/hazards', /\.json$/).map((f) => {
    const h = readJson(`data/hazards/${f}`);
    return {
      category: 'hazard',
      id: h.id,
      title: h.id,
      summary: `${h.kind}: speed ${h.speed}, damage ${h.damage}, ${h.smashable ? 'smashable' : 'not smashable'}`,
      tags: [h.kind, h.smashable ? 'smashable' : 'solid'],
      href: blob(`data/hazards/${f}`),
    };
  });
}

function contractEntries() {
  return list('contracts', /\.schema\.json$/).map((f) => {
    const s = readJson(`contracts/${f}`);
    return { category: 'contract', id: f.replace('.schema.json', ''), title: s.title ?? f, summary: `JSON Schema: contracts/${f}`, tags: ['schema'], href: blob(`contracts/${f}`) };
  });
}

function testEntries() {
  const files = walk('test').filter((p) => p.endsWith('.test.mjs'));
  const rows = [...read('plan.md').matchAll(/^\|\s*(TC-\d+)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|/gm)];
  return rows.map(([, id, kind, scenario, expected, tier]) => {
    const where = files.filter((f) => read(f).includes(id));
    return {
      category: 'test',
      id,
      title: `${id} · ${scenario}`,
      summary: expected.replace(/`/g, ''),
      tags: [...new Set([kind.toLowerCase(), tier, ...where])],
      href: where[0] ? blob(where[0]) : blob('plan.md'),
    };
  });
}

function toolSummary(src) {
  for (const raw of src.split('\n').slice(0, 8)) {
    const line = raw.replace(/^#!.*$/, '').replace(/^\s*(\/\*\*|\/\/|\*|#)\s?/, '').trim();
    if (line && !line.startsWith('*/')) return line.replace(/^usage:\s*/i, '');
  }
  return '';
}

function toolEntries() {
  return list('tools', /\.(mjs|sh)$/).map((f) => ({
    category: 'tool',
    id: f,
    title: `tools/${f}`,
    summary: toolSummary(read(`tools/${f}`)),
    tags: [f.endsWith('.sh') ? 'bash' : 'node'],
    href: blob(`tools/${f}`),
  }));
}

function buildCatalog() {
  const entries = [...castEntries(), ...stageEntries(), ...hazardEntries(), ...contractEntries(), ...testEntries(), ...toolEntries()];
  const counts = {};
  for (const e of entries) counts[e.category] = (counts[e.category] ?? 0) + 1;
  return { repo: REPO, branch: BRANCH, version: readJson('package.json').version, engine: 'Web Canvas2D', license: 'Apache-2.0', counts, entries };
}

/* ---------- project doc mirror ---------- */

/** Rewrite a relative link in a root doc so it still resolves from docs/project/<doc>. */
export function rewriteRootLink(href) {
  if (/^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(href)) return href;
  const [path, hash] = href.split('#', 2);
  const suffix = hash ? `#${hash}` : '';
  const target = posix.normalize(path).replace(/\/$/, '');
  if (target.startsWith('..')) return href;
  if (PROJECT_DOCS.includes(target)) return target + suffix;
  if (target.startsWith('docs/')) return `../${target.slice(5)}${suffix}`;
  const isDir = path.endsWith('/') || (existsSync(join(ROOT, target)) && statSync(join(ROOT, target)).isDirectory());
  return `https://github.com/${REPO}/${isDir ? 'tree' : 'blob'}/${BRANCH}/${target}${suffix}`;
}

function mirrorDoc(name) {
  const body = read(name)
    .replace(/(\]\()([^)\s]+)(\))/g, (_, a, href, b) => a + rewriteRootLink(href) + b)
    .replace(/(src=")([^"]+)(")/g, (_, a, src, b) => a + rewriteRootLink(src).replace(`/blob/${BRANCH}/`, `/raw/${BRANCH}/`) + b);
  return `<!-- Generated from ../../${name} by site-src/sync.mjs. Edit the original, then run: node site-src/sync.mjs -->\n${body}`;
}

/* ---------- playable build ---------- */

/** Hash of everything the single-file web build is made from. */
function playSourceHash() {
  const h = createHash('sha256');
  for (const p of [...walk('src'), 'index.html', 'style.css', 'package.json'].filter((p) => existsSync(join(ROOT, p)))) {
    h.update(p).update('\0').update(readFileSync(join(ROOT, p))).update('\0');
  }
  return h.digest('hex') + '\n';
}

async function buildPlay() {
  const { buildWeb } = await import('../tools/build-web.mjs');
  const outDir = join(ROOT, 'out/site-play');
  buildWeb({ outDir, log: () => {} });
  const slug = readJson('package.json').name;
  mkdirSync(join(DOCS, 'play'), { recursive: true });
  copyFileSync(join(outDir, `${slug}.html`), join(DOCS, 'play/index.html'));
  writeFileSync(join(DOCS, 'play/SOURCE_HASH'), playSourceHash());
  console.log('wrote docs/play/index.html');
}

/* ---------- main ---------- */

function emit(rel, text, stale) {
  const p = join(ROOT, rel);
  const current = existsSync(p) ? readFileSync(p, 'utf8') : null;
  if (current === text) return;
  if (CHECK) stale.push(rel);
  else {
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, text);
    console.log(`wrote ${rel}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const stale = [];
  emit('docs/assets/catalog.json', JSON.stringify(buildCatalog(), null, 2) + '\n', stale);
  for (const name of PROJECT_DOCS) emit(`docs/project/${name}`, mirrorDoc(name), stale);
  for (const m of readJson('data/runner-cast.json').members) {
    const dst = `docs/assets/cast/${m.id}.jpg`;
    if (existsSync(join(ROOT, dst))) continue;
    const src = join(LIBRARY, m.libraryAssetId, 'preview.png');
    if (CHECK) stale.push(dst);
    else if (!existsSync(src)) console.warn(`skip ${dst}: ${relative(ROOT, src)} missing (check out shinobi-rx-assets as ../assets-library)`);
    else {
      mkdirSync(dirname(join(ROOT, dst)), { recursive: true });
      execFileSync('magick', [src, '-resize', '384x384>', '-strip', '-quality', '82', join(ROOT, dst)]);
      console.log(`wrote ${dst}`);
    }
  }
  const hashFile = join(DOCS, 'play/SOURCE_HASH');
  const playFresh = existsSync(join(DOCS, 'play/index.html')) && existsSync(hashFile) && readFileSync(hashFile, 'utf8') === playSourceHash();
  if (!playFresh) {
    if (CHECK) stale.push('docs/play/index.html');
    else await buildPlay();
  }
  if (stale.length) {
    console.error(`stale generated site files (run: node site-src/sync.mjs):\n  ${stale.join('\n  ')}`);
    process.exit(1);
  }
  if (CHECK) console.log(`site sync OK (${relative(ROOT, DOCS)}/)`);
}
