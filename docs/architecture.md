# Architecture

Pallet Runner is a single-page Web Canvas2D game with no runtime dependencies. The simulation is pure and DOM-free, so the same code runs in the browser, in the headless bot (`npm run verify`), and in Node tests.

## Layers

```mermaid
flowchart LR
  subgraph Data["Contracts + data"]
    C1[contracts/*.schema.json]
    D1[data/stages/*.json]
    D2[data/hazards/*.json]
    D3[data/runner-cast.json]
  end
  subgraph Core["src/core + src/levels (pure)"]
    L[levels/level.js<br/>validateLevel, stageToWorld]
    H[levels/hazards.js]
    K[core/cast.js]
    X[core/cross-progression.js<br/>buildUnlock]
  end
  subgraph Sim["src/sim (pure, deterministic)"]
    G[sim/game.js<br/>createGame]
    B[sim/autopilot.js<br/>createBot]
  end
  subgraph Browser["src/main.js + src/ui"]
    M[main.js<br/>loop, input, render]
    UI[ui/startmenu.js, touch.js, fit.js, background.js]
    W[core/unlock-writer.js<br/>download adapter]
  end
  D1 --> L
  D2 --> H
  D3 --> K
  C1 -. mirrored in .-> L & H & K & X
  L & H & K --> G
  G --> B
  G --> M
  UI --> M
  M -- stage cleared --> X --> W
  W -- "<key>.json" --> Shinobi[(Shinobi Rx<br/>consume-unlocks)]
```

| Layer | Modules | Rule |
|---|---|---|
| Contracts | `contracts/stage`, `hazard`, `runner-cast` schemas | Source of truth; mirrored as plain JS validators (no AJV). |
| Data | `data/stages/`, `data/hazards/`, `data/runner-cast.json` | Also bundled as JS defaults, so the single-file build needs no `fetch()`. |
| Core | `src/levels/level.js`, `hazards.js`, `src/core/cast.js`, `cross-progression.js`, `scores.js`, `settings.js` | Pure; storage and clock are injected. |
| Sim | `src/sim/game.js`, `src/sim/autopilot.js` | Deterministic per seed. Drums only hit while the runner is on a girder; ladders are safe. |
| Browser | `src/main.js`, `src/ui/*`, `src/core/unlock-writer.js` | The only code that touches the DOM, canvas or downloads. |
| Node-only | `src/levels/load-node.js`, `src/core/unlock-writer-node.js` | Kept separate so the web bundle never pulls in `node:fs`. |
| Engine libs | `src/lib/*` (platformer-physics, hazard-kit, collision2d, ...) | Shared game-factory kits, unit-tested in `test/lib/`. |

## Game loop

```mermaid
sequenceDiagram
  participant Menu as startmenu.js
  participant Main as main.js
  participant Sim as sim/game.js
  participant Bot as sim/autopilot.js
  participant Out as unlock-writer.js
  Menu->>Main: Play (runner from Options)
  Main->>Sim: createGame({ seed, level, bus, castId })
  loop every frame (fixed DT)
    Main->>Bot: decide(g) when ?bot=1
    Main->>Sim: update(dt, { dx, dy, jumpPressed })
    Sim-->>Main: snapshot (tiers, ladders, drums, outcome)
  end
  Sim-->>Main: outcome { win, reason: reach-top / hazard / timeout }
  Main->>Out: buildUnlock → download <stage>.cleared.<runner>.json
```

## Cross-progression seam

Clearing a stage emits one cosmetic unlock, `<stageId>.cleared.<characterId>`, that matches `shinobi-rx/contracts/cross-progression.schema.json`. In the browser it downloads as a file; headless, `tools/write-unlock.mjs` writes `out/unlocks/<key>.json`. The same key overwrites (last-write-wins, TC-07). Shinobi Rx reads the folder with `node tools/consume-unlocks.mjs`; there is no runtime dependency between the two games.

## Verify gate

`npm run verify` runs, in order: import lint, every `test/**/*.test.mjs`, lore and cast validation, stage validation, botplay (bot must clear at least 80% of seeds), unlock emit, and a headless menu click-through. The Pages site adds `test/site/pages-site.test.mjs` (links and generated files in sync) and `site-src` smoke (`npm run smoke`).
