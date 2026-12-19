#!/usr/bin/env node
// Generates the Pallet Runner brand kit (hero banner, square icon, category icons)
// as dependency-free SVGs, then rasterizes PNGs with Inkscape when available.
//
//   node tools/brand.mjs            # write SVGs + PNGs
//   node tools/brand.mjs --svg-only # skip rasterizing
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const C = {
  bg: '#050a14',
  panel: '#070d1c',
  steel: '#0a1a2e',
  cyan: '#00e5ff',
  sky: '#38bdf8',
  amber: '#ffb020',
  ink: '#e6fbff',
};
const MONO = "'DejaVu Sans Mono', Consolas, 'Liberation Mono', monospace";

function grid(w, h, step, color, opacity, width) {
  const lines = [];
  for (let x = step; x < w; x += step) lines.push(`M${x} 0V${h}`);
  for (let y = step; y < h; y += step) lines.push(`M0 ${y}H${w}`);
  return `<path d="${lines.join('')}" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${width}" fill="none"/>`;
}

const glowFilter = (id, sd) => `
    <filter id="${id}" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur in="SourceGraphic" stdDeviation="${sd}" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>`;

// Rack frame + three staggered girders + ladder + a rolling pill drum, drawn in a 512x512 frame.
// Every stroke is >= 12px so the mark survives a 32px downscale.
function emblem() {
  const rungs = [208, 240, 272].map((y) => `M300 ${y}H348`).join('');
  return `
  <g filter="url(#glow)" stroke-linejoin="round" stroke-linecap="round">
    <rect x="72" y="72" width="368" height="368" rx="36" fill="none" stroke="${C.cyan}" stroke-width="14"/>
    <path d="M112 152H400M112 304H400M112 400H400" stroke="${C.sky}" stroke-width="14"/>
    <path d="M152 152V400M360 152V400" stroke="${C.sky}" stroke-width="12" stroke-opacity="0.55" stroke-dasharray="26 18"/>
    <path d="M300 160V296M348 160V296${rungs}" stroke="${C.cyan}" stroke-width="12"/>
    <g transform="rotate(-24 200 256)">
      <rect x="140" y="226" width="124" height="60" rx="30" fill="${C.steel}" stroke="${C.amber}" stroke-width="12"/>
      <path d="M202 226V286" stroke="${C.amber}" stroke-width="12"/>
      <rect x="146" y="232" width="56" height="48" rx="24" fill="${C.amber}" fill-opacity="0.35"/>
    </g>
    <circle cx="232" cy="360" r="14" fill="${C.amber}"/>
    <circle cx="276" cy="360" r="14" fill="${C.amber}" fill-opacity="0.6"/>
  </g>`;
}

function squareIcon() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <title>Pallet Runner</title>
  <defs>${glowFilter('glow', 7)}
  </defs>
  <rect width="512" height="512" rx="96" fill="${C.bg}"/>
  ${grid(512, 512, 32, C.cyan, 0.07, 2)}
  <rect x="8" y="8" width="496" height="496" rx="90" fill="none" stroke="${C.cyan}" stroke-opacity="0.35" stroke-width="4"/>
  ${emblem()}
</svg>
`;
}

function heroBanner() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="360" viewBox="0 0 1200 360">
  <title>Mam's Club: Pallet Runner — High-Rack Havoc</title>
  <defs>${glowFilter('glow', 7)}${glowFilter('textglow', 4)}
    <linearGradient id="fade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.amber}" stop-opacity="0.9"/>
      <stop offset="1" stop-color="${C.amber}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="360" fill="${C.bg}"/>
  ${grid(1200, 360, 40, C.cyan, 0.08, 1)}
  <rect x="6" y="6" width="1188" height="348" rx="18" fill="none" stroke="${C.cyan}" stroke-opacity="0.3" stroke-width="2"/>
  <g transform="translate(36 36) scale(0.5625)">${emblem()}
  </g>
  <g font-family="${MONO}" font-weight="bold">
    <text x="360" y="102" font-size="20" letter-spacing="8" fill="${C.sky}">MAM'S CLUB</text>
    <text x="356" y="196" font-size="80" letter-spacing="8" fill="${C.ink}" stroke="${C.cyan}" stroke-width="2" filter="url(#textglow)">PALLET RUNNER</text>
    <rect x="360" y="222" width="640" height="3" fill="url(#fade)"/>
    <text x="360" y="262" font-size="26" letter-spacing="8" fill="${C.sky}">HIGH-RACK HAVOC</text>
    <text x="360" y="306" font-size="16" letter-spacing="3" fill="${C.amber}" font-weight="normal">CLIMB · DODGE · UNLOCK  //  WEB CANVAS2D  //  APACHE-2.0</text>
  </g>
</svg>
`;
}

// 64x64 category badges sharing one frame and stroke system.
const GLYPHS = {
  climb: `<path d="M24 12V52M40 12V52M24 20H40M24 30H40M24 40H40"/><path d="M40 48H50" stroke="${C.amber}"/>`,
  hazard: `<g transform="rotate(-24 32 32)"><rect x="16" y="24" width="32" height="16" rx="8"/><path d="M32 24V40" stroke="${C.amber}"/></g>`,
  stage: `<path d="M10 20H54M10 34H54M10 48H54"/><path d="M42 20V34" stroke="${C.amber}"/>`,
  cast: `<circle cx="32" cy="32" r="17"/><path d="M15 30H49"/><circle cx="26" cy="30" r="1.5" fill="${C.amber}" stroke="${C.amber}"/><circle cx="38" cy="30" r="1.5" fill="${C.amber}" stroke="${C.amber}"/>`,
  unlocks: `<circle cx="22" cy="32" r="8"/><path d="M30 32H51M45 32V39M51 32V38"/><circle cx="22" cy="32" r="2" stroke="${C.amber}"/>`,
  verify: `<path d="M32 12L48 18V32C48 42 41 49 32 52C23 49 16 42 16 32V18Z"/><path d="M24 32L30 38L41 26" stroke="${C.amber}"/>`,
};

function categoryIcon(name, glyph) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <title>Pallet Runner — ${name}</title>
  <rect x="4" y="4" width="56" height="56" rx="12" fill="${C.panel}" stroke="${C.cyan}" stroke-width="2"/>
  <path d="M20 4V60M36 4V60M52 4V60M4 20H60M4 36H60M4 52H60" stroke="${C.cyan}" stroke-opacity="0.08" stroke-width="1"/>
  <g fill="none" stroke="${C.cyan}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>
</svg>
`;
}

function write(rel, text) {
  const p = join(ROOT, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text);
  return p;
}

function rasterize(svg, png, width) {
  execFileSync('inkscape', [svg, '--export-type=png', `--export-filename=${png}`, `--export-width=${width}`], { stdio: 'ignore' });
}

const icon = squareIcon();
const outputs = {
  hero: write('docs/assets/logo.svg', heroBanner()),
  icon: write('docs/assets/icon.svg', icon),
};
for (const [name, glyph] of Object.entries(GLYPHS)) {
  write(`docs/assets/icons/icon-${name}.svg`, categoryIcon(name, glyph));
}

if (!process.argv.includes('--svg-only')) {
  try {
    execFileSync('inkscape', ['--version'], { stdio: 'ignore' });
  } catch {
    console.error('inkscape not found; wrote SVGs only');
    process.exit(0);
  }
  rasterize(outputs.hero, join(ROOT, 'docs/assets/logo.png'), 1200);
  rasterize(outputs.icon, join(ROOT, 'docs/assets/icon.png'), 512);
}
console.log(`brand kit written (${Object.keys(GLYPHS).length} category icons)`);
for (const rel of ['docs/assets/logo.png', 'docs/assets/icon.png']) {
  if (existsSync(join(ROOT, rel))) console.log(`  ${rel}`);
}
