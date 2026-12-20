# AGENTS.md - Pallet Runner

Game scaffolded by game-factory (`../../game-factory`). Drive the factory through its CLI: `../../game-factory/bin/factory <cmd> --json`.
Every call returns `{ok, data, error, next}`; read `next` for follow-ups. Exit codes: 0 ok, 1 failed, 2 bad input, 3 not found, 4 exists/conflict.

## Start here
- `../../game-factory/bin/factory guide check --project . --json` - what this project is missing, in order.
- `../../game-factory/bin/factory guide route "<goal>" --json` - ranked skills, capabilities, kits, styles.
- `../../game-factory/bin/factory capabilities --json` - everything available; `help <cmd>` for flags.
- Read `docs/LEARNINGS.md` and `docs/KITS.md` before building.

## Reuse before you write
Check what exists before writing a new system: `docs/KITS.md` (art, character, audio, fx, docs, raytrace kits and `src/lib`), then `../../game-factory/bin/factory guide route "<goal>" --json` (ranked kits, assets, skills). Kits are opt-in per game: if the one you need is not in `src/kits/`, add it with `../../game-factory/bin/factory call kits.add '{"project":".","kits":["audio"]}'` (dependencies such as art-kit and its tests come along) rather than hand-copying or reimplementing it. Only the 2D `src/lib` core ships by default; `kits.add` with `"libs":["collision3d","bvh"]` (or `"3d"`) adds the 3D engines. Fresh scaffolds: `factory new <dir> "<Title>" --web --with kits=art,audio --with libs=3d`.

## Loop
1. Pick a style: `styles recommend` then `styles apply`.
2. Write `ARCHITECTURE.md` (the contract: modules, hooks, defs).
3. `npm test`, `node tools/check-imports.mjs`, `npm start` (port 4781), `node tools/shot.mjs` for screenshots.
4. Ship: `npm run build` (single file + zip), `npm run package` (desktop archive with installer), `npm run smoke:web`, `npm run smoke:desktop`. See `../../game-factory/docs/BUILD-WEB.md`.
5. Never weaken a gate to get green. Commits are the orchestrator's job.

## Models
Haiku for searches and mechanical edits; Sonnet for integration, debugging, review, planning; Opus only for architecture or security. Keep subagent replies short.

## Keep the Game Factory Handbook current

This repo is part of the Game Factory ecosystem, documented in the [Game Factory Handbook](https://github.com/bsommers/game-factory-handbook). When you change this repo's **purpose, CLI or entry points, status (for example released, published, renamed, made private), or its integration with other ecosystem repos**, update this repo's page in the handbook (`handbook/02-repos/<repo-id>.md`) and its entry in `catalog/repos.json`, in the same working session, and note it in your checkpoint. If you cannot edit the handbook from here, write the needed change in your checkpoint or hand-off under "Handbook update needed" so the orchestrator applies it. New repos: add a catalog entry, a page, and the README backlink (see the handbook's `docs/BACKLINK.md`). Never put secrets, build-host names or home-directory paths in handbook pages.
