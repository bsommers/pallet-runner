<!-- Generated from ../../research.md by site-src/sync.mjs. Edit the original, then run: node site-src/sync.mjs -->
# Research: Pallet Runner runtime

## Options

| Option | Fit |
|---|---|
| Custom Canvas2D single-screen platformer in factory `--web` scaffold | Best match for DK-style single screen |
| `brawler-2.5d` genre | Wrong combat model; lane depth unused |
| Godot 2D | Fine if team standardizes on Godot; heavier for one-screen arcade |

## Decision (locked, Task 1)

**Web Canvas2D**, scaffolded with `factory new --web --solo` and merged into this repo. Confirmed fit:
climb loop (girder tiers + ladders) runs on `src/lib/platformer-physics.js`'s ground/air/climb modes with
no genre overlay (brawler-2.5d/fighter-2.5d were wrong fits — no lane depth, no versus combat). Verify is
green (`scripts/verify.mjs`): unit tests, stage validation, a ladder-seeking bot clearing the shipped
stage, and headless menu click-through. Revisit only if Shinobi locks a Godot-only toolchain.

## Pending assets

User will supply warehouse/girder photos for girder path authoring over real plates.
