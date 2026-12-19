<!-- Generated from ../../data-model.md by site-src/sync.mjs. Edit the original, then run: node site-src/sync.mjs -->
# Data model: Pallet Runner

```
Stage                 GirderTier              Ladder
 id, bgPath            id, y, slope, length     fromTier, toTier, x
 hazards[]             spawnPorts[]

HazardDef             RunnerCast              ScoreRun
 id, kind, speed       id → libraryAssetId     seed, characterId, score
                       jump, climb, smash      unlocks[]
```

Unlocks serialize as Shinobi `cross-progression` objects with `sourceGame: "pallet-runner"`.
