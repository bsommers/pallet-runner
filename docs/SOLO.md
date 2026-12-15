# Solo mode

This game was scaffolded with `--solo`: one author, no agent swarm. There is no swarm tracker, `docs/swarm/SWARM.md` or PLAYBOOK, and `package.json` has `"game": {"solo": true}`.
`factory guide check` reports swarm gaps (tracker, ARCHITECTURE.md, manifest) as info instead of warnings.

To go multi-agent later: remove `game.solo` from package.json, run `factory sync .`, copy `swarm/templates/SWARM.md` to `docs/swarm/SWARM.md`, and read `PLAYBOOK.md`.
