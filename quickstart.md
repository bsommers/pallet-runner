# Quickstart: Pallet Runner

```bash
cd ../shinobi-rx-assets  # or: git clone https://github.com/bsommers/shinobi-rx-assets && node tools/library/validate-cli.mjs validate .
ls contracts/
```

## Run (after the Task 1 scaffold)

```bash
npm install        # zero runtime deps; installs nothing beyond npm's own bookkeeping
npm start           # dev server at http://127.0.0.1:4781/ (tools/serve.mjs)
npm test            # unit + system tests (node's built-in test runner), includes TC-01/TC-03/TC-06
npm run verify       # scripts/verify.mjs: lint:imports, test, lore, stage validation, botplay, menu smoke
```

Open `http://127.0.0.1:4781/` and press **Play**. Controls: **WASD / Arrows** to move and climb ladders,
**Space** to jump, **R** to restart, **Esc / P** to pause.

`?autostart=1&seed=N[&bot=1][&cast=neo|kiko|benkai]` on the URL skips the menu (used by `tools/smoke_web.sh`
and the botplay tools).

Drop warehouse photos under `data/stages/<id>/bg.png` when available (reference the file from the stage's
`bgPath`); stages must still run without them — the default stage ships with no `bgPath` and renders a
solid placeholder background (TC-06).

## Hazards + roster (Task 2)

The High-Bay stage ships two rolling pill drums (`data/hazards/pill-drum-a.json`, `pill-drum-b.json`,
contract: `contracts/hazard.schema.json`), spawned from each tier's `spawnPorts` (`contracts/stage.schema.json`).
Unknown hazard ids/kinds reject the stage at load (TC-04, `src/levels/hazards.js`). Drums roll back and forth
along their girder; stepping into one is lethal unless the current cast member can absorb it:

- **Neo** (default): speed — faster climb/jump, no hazard defenses. Must dodge.
- **Kiko**: a stun charge absorbs one hit (brief stun instead of death).
- **Benkai**: slower climb, but auto-smashes *smashable* drums (`pill-drum-a`) harmlessly on contact.

Pick a runner from the title screen's **Options → Runner** choice, or force one with `?cast=neo|kiko|benkai`
on the URL (overrides the menu choice; useful for smoke tests). The roster is `data/runner-cast.json`
(contract: `contracts/runner-cast.schema.json`), wired to `shinobi-rx-assets` character plates via
`libraryAssetId`; until those plates are installed in this project the browser draws each runner and drum
as a colored placeholder rectangle (see `src/main.js`).
