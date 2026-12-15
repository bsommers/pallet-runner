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

`?autostart=1&seed=N[&bot=1]` on the URL skips the menu (used by `tools/smoke_web.sh` and the botplay tools).

Drop warehouse photos under `data/stages/<id>/bg.png` when available (reference the file from the stage's
`bgPath`); stages must still run without them — the default stage ships with no `bgPath` and renders a
solid placeholder background (TC-06).
