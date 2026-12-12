# makefun-maze-game-1212

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/skwanz001/makefun-maze-game-1212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/skwanz001/makefun-maze-game-1212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**The Brass Atlas** — chart the three wings of the Orrery Glasshouse. You are
the surveyor: every corridor you walk is inked into the parchment ATLAS map
that fills in as you go, while the clock and your step counter judge every
route against par. Find the brass key that unlocks the EXIT gate, recover the
three star charts hidden in each wing, and from Wing II onward keep clear of
the clockwork wardens — if one touches you, you wake at the entrance with
10 seconds added to your time.

Three wings, each bigger, more braided and better guarded: the Fern Court
(15×11), the Orrery Hall (19×13, one warden) and the Star Vault (23×15, two
wardens). Tools that change the route: chalk marks for dead ends you have
already tried, a golden-thread hint that draws the true route for +5 seconds,
click-to-walk pathfinding, and a stamina-limited sprint. Mazes are generated
fresh each run from a seed, so no two surveys chart the same glasshouse.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

The game is plain static files under `game/` with no build step, no library
and no network request; any static server works. Controls: WASD / arrow keys
or click a corridor to walk, Shift to sprint, H for a golden-thread hint,
C (or right-click) to chalk a cell, P pause, M sound, R restart the wing.
Sound is synthesised with Web Audio — there are no audio files.

`main.ts` (Node 22, standard library only) is the make.fun entry program: it
copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
with `buildDossier` from `vendor/makefun-game.ts`. Locally:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Layout

- `game/index.html` — the page and stage
- `game/src/maze-generator.js` — seeded maze generation, BFS solver, wing layout
- `game/src/levels.js` — the three wings and the rules constants
- `game/src/game-state.js` — movement, clock, steps, charting, wardens, scoring
- `game/src/renderer.js` — the glasshouse, surveyor, wardens, HUD and overlays
- `game/src/minimap.js` — the ATLAS map that fills as you chart
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/sound.js` — synthesised Web Audio effects
- `game/src/main.js` — boot, game loop, deterministic `?shot=` screenshot scenes

---

<sub>Entered on [make.fun](https://make.fun/?ref=20dfnrd6&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
