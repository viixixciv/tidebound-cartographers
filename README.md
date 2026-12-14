# tidebound-cartographers

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/viixixciv/tidebound-cartographers/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/viixixciv/tidebound-cartographers/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Tidebound Cartographers** — a turn-based tactics campaign on a
flooding archipelago. Four cartographers (Surveyor, Ranger, Warden,
Tidecaller) cross low flats before the rising tide cuts the river,
defeat or shove the reef foes guarding each lighthouse, and lock every
beacon before the chart ends. The tide is the clock and the terrain:
low → rising (low flats flood) → high (mid shore floods too) → falling,
two turns each, hatched warnings a phase ahead, floodwater shoving
anyone caught to dry ground. Foes telegraph their move and strike tile
a full turn ahead — step off the ✕ and the blow misses; the foe-intent
panel lists every declared strike and its exact damage. Positioning is
damage: striking down from high ground is +1, an ally beside your
target adds +1 crossfire, and counter pairs add +1 — every bonus named
in the preview before a blow lands, foes earning the same bonuses.
Six hand-charted maps in campaign order (tutorial 6×6, standard,
gale with four beacons, silt delta, extreme rising-tide, and a boss
chart), ten classes (five foe kinds plus the Leviathan boss), and a chartwright
upgrade choice after every won chart — pick 1 of 3, it stays for every
later chart. Undo, synthesized sound, keyboard + mouse, fully offline
static files.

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
  Spitter→Surveyor, Bulwark→Warden, Lancer→Ranger, Mortar→Warden).
- Positional damage: +1 striking down from high ground, +1 crossfire
  when an ally stands beside the target — both sides earn both.
- Boss chart: the Leviathan (30 HP) anchors beside beacon B — it never
  moves and cannot be shoved, its telegraphed ✕ cross-splash hits the
  marked tile plus every orthogonal neighbour for 4 (aimed at your
  tightest cluster), and each beacon lit burns it for 8. Three burns
  deal 24, so land 6 more damage in strikes; win needs every beacon
  lit AND the Leviathan routed (+1500 score).
- Campaign: six charts; after each win pick 1 of 3 upgrades (Swift
  Boots, Sharp Charts, Tide Charm, Iron Rations, Long Lens, Warden
  Plate) that persist into later charts. The atlas shows all six.
- Score per map: 1000 per beacon + 150 per crew standing
  + 50 per turn to spare on a win − 25 per damage taken, floored at 0.
- Keys: click, or arrows/WASD + Enter · Tab next crew · 1–4 select ·
  L lock · E end turn · U undo · H help.

## Layout

- `game/index.html` + `game/styles.css` — page, board, HUD
- `game/src/maps.js` — the six campaign charts and the tide calendar
- `game/src/classes.js` — ten classes and counter pairs
- `game/src/upgrades.js` — six chartwright upgrades, 1-of-3 offers
- `game/src/pathfinding.js` — BFS movement and line of sight
- `game/src/engine.js` — turn flow, telegraphs, flood, locks, scoring,
  deterministic dump (`window.__tideboundDump()`)
- `game/src/preview.js` — exact damage / failure-reason previews
- `game/src/render-board.js`, `game/src/render-hud.js` — board and panels
- `game/src/icons.js`, `game/src/audio.js` — drawn silhouettes, synth cues
- `game/src/shots.js` — deterministic screenshot states (`?shot=cover|phase|atlas|end`)
- `game/src/main.js` — input, undo, campaign wiring
- `main.ts` — hand-in program; `vendor/makefun-game.ts` — kit library, unchanged
- `tests/engine.test.mjs` — rules, winnability and determinism tests

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
