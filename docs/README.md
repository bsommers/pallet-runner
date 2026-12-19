# Pallet Runner docs

Site: **https://bsommers.github.io/pallet-runner/** (play in the browser, browse every doc rendered). Built from this folder.

| Doc | What it covers |
|---|---|
| [TESTING.md](TESTING.md) | Playtest guide: launch, controls, what to report |
| [architecture.md](architecture.md) | Layers, game loop, cross-progression seam, verify gate |
| [BOTPLAY.md](BOTPLAY.md) | The bot-play contract behind `npm run verify` |
| [MENU.md](MENU.md) | Start / pause menu (mouse, touch, keyboard) |
| [KITS.md](KITS.md) | Engine libs and opt-in content kits |
| [SOLO.md](SOLO.md) | Solo-mode scaffold notes |
| [project/spec.md](project/spec.md) | What and why (mirror of root `spec.md`) |
| [project/plan.md](project/plan.md) | Contract-first plan and TC-01…TC-07 |

## Rebuild the site

```bash
node site-src/sync.mjs                      # catalog, docs mirror, cast thumbnails, docs/play build
cd site-src && npm ci && npm run build      # bundle the viewer into docs/assets/js
npm run shots && npm run smoke              # screenshots, then headless checks
node ../tools/brand.mjs                     # only when the logo changes (needs Inkscape)
```

Files under `project/`, `assets/catalog.json`, `assets/cast/` and `play/` are generated; edit the sources instead.
