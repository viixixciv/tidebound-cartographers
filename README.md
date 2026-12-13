# tidebound-cartographers

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/viixixciv/tidebound-cartographers/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/viixixciv/tidebound-cartographers/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Tidebound Cartographers** — a turn-based tactics game on a flooding
archipelago. Four cartographers (Surveyor, Ranger, Warden, Tidecaller)
cross low flats before the rising tide cuts the river, defeat or shove
the reef foes guarding three lighthouses, and lock every beacon before
the chart ends on turn 10. The tide is the clock and the terrain:
low → rising (low flats flood) → high (mid shore floods too) → falling,
two turns each, hatched warnings a phase ahead, floodwater shoving
anyone caught to dry ground. Foes telegraph their move and strike tile
a full turn ahead — step off the ✕ and the blow misses. Every action
previews its exact damage, counter bonus, shove result and failure
reason (range, line of sight past high ground, contested beacon)
before it happens. Three hand-charted maps — standard 8×8, tutorial
6×6, extreme rising-tide 8×8 — seven classes with counter pairs, undo,
synthesized sound, keyboard + mouse, fully offline static files.

## Run it

```sh
node serve.ts
# open http://localhost:8080 — the standard chart, playable at once
```

Hand in / verify the dossier exactly as the grader builds it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node --test tests/engine.test.mjs
```

## How it plays

- Each turn every cartographer may move once (dotted tiles) and act
  once, in any order: strike a crossed foe, lock a beacon, or — the
  Tidecaller — announce a tide shift (±1 phase turn, lands in 2 turns).
- A beacon cannot lock while a foe stands beside it (contested).
  Kill the guard, or let the Warden shove it away. The Surveyor locks
  in one action; anyone else needs a full turn on the beacon. Each lit
  beacon holds the current phase one extra turn, once per tide cycle.
- Counters deal +1: Ranger→Spitter, Warden→Skitter,
  Tidecaller→Bulwark, and foes counter back (Skitter→Tidecaller,
  Spitter→Surveyor, Bulwark→Warden).
- Score per map: 1000 per beacon + 150 per crew standing
  + 50 per turn to spare on a win − 25 per damage taken, floored at 0.
- Keys: click, or arrows/WASD + Enter · Tab next crew · 1–4 select ·
  L lock · E end turn · U undo · H help.

## Layout

- `game/index.html` + `game/styles.css` — page, board, HUD
- `game/src/maps.js` — the three charts and the tide calendar
- `game/src/classes.js` — seven classes and counter pairs
- `game/src/pathfinding.js` — BFS movement and line of sight
- `game/src/engine.js` — turn flow, telegraphs, flood, locks, scoring,
  deterministic dump (`window.__tideboundDump()`)
- `game/src/preview.js` — exact damage / failure-reason previews
- `game/src/render-board.js`, `game/src/render-hud.js` — board and panels
- `game/src/icons.js`, `game/src/audio.js` — drawn silhouettes, synth cues
- `game/src/shots.js` — deterministic screenshot states (`?shot=cover|phase|tutorial|end`)
- `game/src/main.js` — input, undo, campaign wiring
- `main.ts` — hand-in program; `vendor/makefun-game.ts` — kit library, unchanged
- `tests/engine.test.mjs` — rules, winnability and determinism tests

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
