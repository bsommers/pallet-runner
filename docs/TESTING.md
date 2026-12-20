# Testing Pallet Runner (playable MVP)

One stage, **High-Bay Bulk Aisle**: climb the warehouse racks to the top while pill drums roll down.

## Launch

Pick one:

- **Single file:** `npm run build`, then open `dist/pallet-runner.html` in a browser (works offline).
- **Dev server:** `npm start`, then open http://127.0.0.1:4781/.
- **Share it:** `dist/pallet-runner-<version>-web.zip` (from `npm run build`) unzips onto any static host or itch.io.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move / climb | Arrows or WASD | On-screen stick |
| Jump | Space | Jump button |
| Pause / back | Esc or P | — |
| Restart after win or loss | R | — |

The title menu has **Play**, **Controls**, **Options** (choose your runner) and **Top Scores**.

## What to test and report

- Can you reach the top? How many tries? Does a loss tell you why?
- Do drum hits feel fair (no hits that visually missed, no pass-throughs)?
- Any spot where climbing or jumping gets stuck?
- Runner sprites (Options → Runner: Neo, Kiko, Benkai): can you tell who is who, do they face the way they move, and do the run, climb, jump and stun animations match what the runner is doing?
- Art detail (Options → Art detail, or F2 in play; link `?art=detailed`): does switching keep your place, and does Detailed look sharper without anything changing size?
- Sound (needs a key press or tap first; M mutes, Options has the volumes): do jump, climb, smash, stun, win and lose each make a sound, does the tune loop cleanly, and does it stop when you pause or finish?
- Does Pause / Resume / Quit to title work from the menu and keyboard?
- On a phone or tablet: does the touch stick work and does the canvas fit the screen?
- Clearing the stage downloads `high-bay-bulk-aisle.cleared.<runner>.json` (the Shinobi Rx unlock).
  Did your browser show or block the download?

Report with: browser + OS, what you did, what you expected, what happened.
