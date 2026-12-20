<!-- Generated from ../../plan.md by site-src/sync.mjs. Edit the original, then run: node site-src/sync.mjs -->
# Implementation Plan: Mam's Club — Pallet Runner (MVP stage)

## 1. Goal

Ship a **playable single-stage arcade vertical slice** (High-Bay Bulk Aisle) with Neo, rolling pill drums, ladders/girders, timer, and a high-score → `CrossUnlock` writer for Shinobi Rx. Consume shared characters from [shinobi-rx-assets](https://github.com/bsommers/shinobi-rx-assets).

## 2. Motivation (Measured)

- Observed: companion game existed only as Gemini prose; no directory, no stage contract, no unlock seam.
- Expected: contract folder lets an agent scaffold a web arcade (factory 2D/2.5D) without re-reading the HTML export.

## 3. Architecture Changes

```
Current:  pitch only
Proposed: pallet-runner/
            → web arcade scaffold (Canvas2D or factory brawler/platformer-adjacent)
            → data/stages/*.json (girder graph)
            → sprites from shinobi-rx-assets character plates (temp) → later pixel sheets
            → out/unlocks/*.json  → Shinobi cross-progression
```

## 4. Contracts & Schemas

| Contract | Path |
|---|---|
| Stage graph | `contracts/stage.schema.json` |
| Hazard def | `contracts/hazard.schema.json` |
| Runner roster | `contracts/runner-cast.schema.json` |
| Unlock emit | reuses `../shinobi-rx/contracts/cross-progression.schema.json` |

## 5. Global Constraints

- Same shinobi-rx-assets library; do not fork character bibles
- Photo backgrounds are data (`stages/*/bg.png`); code must run with solid-color placeholder if photo missing
- Deterministic botplay seed for climb success
- No dependency on Shinobi Rx binary at runtime — unlock files are JSON drop

## 6. Pre-Build Exhaustive Test Matrix

| ID | Dimension | Scenario | Expected | Tier |
|---|---|---|---|---|
| TC-01 | Happy | Stage JSON with 3 tiers + 2 ladders validates | OK | unit |
| TC-02 | Happy | Bot Neo reaches top in seed=1 under time | `cleared` | system |
| TC-03 | Boundary | Zero-width girder | Validation error | unit |
| TC-04 | Negative | Hazard type unknown | Reject load | unit |
| TC-05 | Idempotency | Same seed scoreboard twice | Identical score JSON | integration |
| TC-06 | Fault | Missing bg.png | Placeholder bg; play continues | integration |
| TC-07 | Concurrency | Two unlock writes same key | Last-write-wins or merge by earnedAt | integration |

## 7. Tasks

### Task 1: Scaffold arcade + placeholder stage — DONE
**Produces:** Runnable climb loop with solid bg
- [x] Failing-then-passing TC-01, TC-03, TC-06 (`test/levels/level.test.mjs`, `test/ui/background.test.mjs`)
- [x] Scaffold (`factory new --web --solo`, merged in; no genre overlay — plain climb loop on `src/lib/platformer-physics.js`)
- [x] Verify smoke (`npm run verify` green: unit/system tests, stage validation, botplay, menu smoke)

### Task 2: Hazards + roster — DONE
**Produces:** Rolling drums + Neo/Kiko/Benkai selectable
- [x] Failing-then-passing TC-04 (`test/levels/hazards.test.mjs`; unknown hazard id/kind rejects stage load via `resolveStageHazards`/`validateLevel`)
- [x] Wire `runner-cast` to library asset ids (`src/core/cast.js`; `tools/validate-cast.mjs` confirms each `libraryAssetId` resolves in `../assets-library` when that sibling repo is checked out)
- [x] Verify (`npm run verify` green: unit/system tests including hazard + cast contract tests, lore, cast validation, stage validation, botplay 5/5, menu smoke)

### Task 3: Score → cross-progression — DONE
**Produces:** Unlock JSON Shinobi can read
- [x] Failing-then-passing TC-02, TC-05, TC-07 (`test/system/unlock-system.test.mjs`: TC-02, TC-05;
      `test/core/unlock-writer.test.mjs`: TC-07)
- [x] Emit `cross-progression` records (`src/core/cross-progression.js`'s `buildUnlock`/`validateUnlock`,
      a runtime mirror of `../shinobi-rx/contracts/cross-progression.schema.json`; written via
      `src/core/unlock-writer.js`'s `writeUnlock` to `out/unlocks/<key>.json`, last-write-wins per key —
      see that file's docblock for why merge-by-earnedAt was not chosen. Node path: `tools/write-unlock.mjs`
      (real fs, `src/core/unlock-writer-node.js`). Browser path: `src/main.js` on a live win, via a Blob
      download (`makeDownloadFsAdapter`) — no Shinobi Rx binary dependency at runtime)
- [x] Verify (`npm run verify` green: unit/system tests including TC-02/05/07, lore, cast validation, stage
      validation, botplay 5/5, unlock emit + schema validation per stage, menu smoke)

## 8. Threat & Failure Model

| Threat | Mitigation |
|---|---|
| Warehouse photos delayed | Placeholder backgrounds required (TC-06) |
| Sprite quality from photo plates | Done: runners are character-kit pixel rigs (`src/ui/runner-sprites.js`, preview `node tools/sprites.mjs`) |
| Unlock cheating | Treat unlock files as local/dev until signed saves exist |

## 9. Verification Plan

```bash
cd ../shinobi-rx-assets  # or: git clone https://github.com/bsommers/shinobi-rx-assets && node tools/library/validate-cli.mjs validate .
cd ../pallet-runner && scripts/verify.sh   # post-scaffold
```
