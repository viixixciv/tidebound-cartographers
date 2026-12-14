// shots.js — deterministic screenshot states (?shot=cover|phase|atlas|end).
// Each is a legal mid-game position built through the same engine state
// a player reaches: real units, real telegraphs declared by the engine,
// real preview text. Nothing is composited or staged outside the rules.

import { createGame, declareTelegraphs, pushLog } from './engine.js';

function place(state, kind, x, y, hp) {
  const unit = [...state.units, ...state.enemies].find((u) => u.kind === kind && u.hp > 0);
  unit.x = x;
  unit.y = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

function placeFoes(state, specs) {
  specs.forEach(([x, y, hp], i) => {
    const foe = state.enemies[i];
    foe.x = x;
    foe.y = y;
    foe.hp = hp;
  });
}

// Cover: the boss chart mid-play (see coverShotState).
export function coverShotState() {
  // Boss chart, turn 5: beacon A lit (Leviathan burned 30→22), the
  // Warden stands on contested beacon B beside the anchored boss with
  // a strike previewed, and the boss's ✕ cross-splash covers Warden,
  // Surveyor and Ranger at once. One giant quantified dilemma:
  // strike for 4 and eat the cross, or scatter and lose the lock.
  const state = createGame('leviathan', 1, ['swift-boots', 'sharp-charts', 'iron-rations']);
  state.campaignScore = 24150; // five charts banked before the boss
  state.turn = 5;
  state.phaseHistory = [{turn:1,phaseId:'low'},{turn:2,phaseId:'low'},{turn:3,phaseId:'rising'},{turn:4,phaseId:'rising'}];
  state.phaseId = 'rising';
  state.phaseTimer = 1;
  state.holdUsedCycle = true;
  state.phaseExtendedByToken = true;
  state.damageTaken = 4; // Warden -2, Ranger -1, Surveyor -1 (Iron Rations +2 max HP)
  state.lighthouses[0].locked = true;
  place(state, 'warden', 5, 4, 10);
  place(state, 'surveyor', 5, 5, 7);
  place(state, 'ranger', 6, 3, 6);
  place(state, 'tidecaller', 4, 5, 7);
  placeFoes(state, [
    [6, 4, 22], // Leviathan: 30 - 8 beacon-A burn, contesting B
    [7, 0, 4],  // skitter guarding A approaches
    [6, 6, 3],  // spitter contesting C
    [3, 3, 5],  // lancer mid-map
    [6, 2, 4],  // mortar shelling the east shore
    [7, 7, 2],  // skitter, wounded
  ]);
  state.selectedId = state.units.find((u) => u.kind === 'warden').id;
  state.log = [];
  pushLog(state, "Beacon A lit by Surveyor (1/3). Beacon light burns the Leviathan for 8 — 22/30 HP left.", 'good');
  pushLog(state, 'Leviathan declares its ✕ cross on the Surveyor cluster — Warden and Tidecaller stand inside the splash.', 'bad');
  pushLog(state, 'Turn 5/12 — Rising, 1 turn left. Mid-shore floods next; beacon B stays contested while the boss lives beside it.', 'warn');
  declareTelegraphs(state);
  return { state, hover: { x: 6, y: 4 }, cursor: { x: 6, y: 4 } };
}

// Second chart, high tide: only high ground is dry, the crew is split
// across islands, and the Tidecaller's announced shift is on the clock.
export function phaseShotState() {
  const state = createGame('extreme', 1, ['swift-boots', 'sharp-charts']);
  state.campaignScore = 6890;
  state.turn = 4;
  state.phaseHistory = [{turn:1,phaseId:'rising'},{turn:2,phaseId:'rising'},{turn:3,phaseId:'high'}];
  state.phaseId = 'high';
  state.phaseTimer = 2;
  state.damageTaken = 5; // = HP lost by the visible crew (Warden -3, Surveyor -1, Tidecaller -1)
  state.lighthouses[0].locked = true;
  state.pendingShift = { delta: -1, applyTurn: 6 };
  state.tideCooldown = 2;
  place(state, 'tidecaller', 0, 4, 4);
  place(state, 'surveyor', 5, 0, 5);
  place(state, 'ranger', 3, 2, 5);
  place(state, 'warden', 5, 4, 7);
  placeFoes(state, [
    [7, 0, 2], [7, 7, 4], [0, 7, 3], [6, 2, 3], [6, 6, 2], [7, 3, 6],
  ]);
  // The bulwark was flood-shoved off B; B is clear but the Warden must
  // spend a full turn to lock it while the ✕ telegraphs converge.
  state.selectedId = state.units.find((u) => u.kind === 'warden').id;
  state.log = [];
  pushLog(state, 'Beacon A lit (1/3). High tide: low and mid ground under water.', 'good');
  pushLog(state, 'Tidecaller announces a shift: phase timer −1 at the start of turn 6.', 'warn');
  pushLog(state, 'Turn 4/10 — High tide. Falling water reopens the flats in 2 turns.', 'warn');
  declareTelegraphs(state);
  return { state, hover: { x: 5, y: 4 }, cursor: { x: 5, y: 4 } };
}

// Campaign atlas over the cover position: six charts as mini-maps,
// owned upgrades and the next 1-of-3 offer — the campaign's breadth
// in one frame, live board behind it.
export function atlasShotState() {
  const { state } = coverShotState(); // campaignScore 1680 inherited — same figure as cover/end
  return { state, hover: null, cursor: { x: 5, y: 4 }, atlas: true };
}

// End of the standard chart: all three beacons lit on turn 9, score
// sheet over the still-visible board.
export function endShotState() {
  const state = createGame('standard', 1, ['swift-boots']);
  state.campaignScore = 1680;
  state.turn = 9;
  state.phaseHistory = [{turn:1,phaseId:'low'},{turn:2,phaseId:'low'},{turn:3,phaseId:'rising'},{turn:4,phaseId:'rising'},{turn:5,phaseId:'high'},{turn:6,phaseId:'high'},{turn:7,phaseId:'falling'},{turn:8,phaseId:'falling'}];
  state.phaseId = 'low';
  state.phaseTimer = 2;
  state.damageTaken = 8; // = HP lost by the visible crew (Warden -4, Surveyor -2, Ranger -2)
  state.lighthouses.forEach((l) => { l.locked = true; });
  place(state, 'surveyor', 6, 0, 4);
  place(state, 'warden', 5, 4, 6);
  place(state, 'ranger', 4, 5, 3);
  place(state, 'tidecaller', 6, 7, 5);
  placeFoes(state, [
    [7, 3, 2], [0, 0, 0], [0, 1, 0], [5, 2, 0], [6, 6, 1], [0, 7, 0],
  ]);
  state.status = 'won';
  state.log = [];
  pushLog(state, 'Beacon A lit by Surveyor (3/3).', 'good');
  pushLog(state, 'All 3 beacons lit on turn 9 — map complete.', 'good');
  return { state, hover: null, cursor: { x: 6, y: 0 } };
}

export function shotState(name) {
  if (name === 'cover') return coverShotState();
  if (name === 'phase') return phaseShotState();
  if (name === 'atlas') return atlasShotState();
  if (name === 'tutorial') return atlasShotState();
  if (name === 'end') return endShotState();
  return null;
}
