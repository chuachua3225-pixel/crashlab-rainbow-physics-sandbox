# crashlab-rainbow-physics-sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/chuachua3225-pixel/crashlab-rainbow-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/chuachua3225-pixel/crashlab-rainbow-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**CrashLab — Rainbow Physics Sandbox.** A build-it-tall, knock-it-down physics sandbox that runs entirely in the browser with a hand-rolled rigid-body engine (no libraries, no build step, no network calls).

Stack crates, bricks, steel, glass, planks and more from the parts rail — or drop in a whole tower, pyramid, castle, car, bridge or domino run with one click. Perch the golden stars as high as you can, then bring it all down: fire the cannon, click to blast, set off chain-reacting powder kegs, trigger an earthquake, or flip gravity and watch the yard fly. Hard impacts feed the Chaos meter; fill it for a confetti bonus. Balloons float, bouncy balls ricochet, bowling balls plough through towers, and a height ruler tracks your tallest build in metres.

Tools: Grab (drag and fling pieces), Blast, Place, Erase. Keyboard: Space fires the cannon, Q/A aim it, G cycles gravity, R resets the demo scene.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

To verify the hand-in the way the grader does (copies `game/` and `screenshots/` to the output directory and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=6nw3px4a&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
