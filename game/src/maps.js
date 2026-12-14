// maps.js — the five hand-charted archipelagos of the campaign and the
// tide calendar. Campaign order: tutorial, standard, gale, delta, extreme.
// Elevation letters: H high ground (never floods, blocks line of sight),
// M mid shore (floods only at high tide), L low flats (flood while the
// tide is rising and at high tide). Every lighthouse stands on H.

export const PHASES = [
  { id: 'low', name: 'Low tide', icon: '▽', floods: '' },
  { id: 'rising', name: 'Rising', icon: '▲', floods: 'L' },
  { id: 'high', name: 'High tide', icon: '⬆', floods: 'LM' },
  { id: 'falling', name: 'Falling', icon: '▼', floods: '' },
];

export function phaseById(id) {
  return PHASES.find((p) => p.id === id) || PHASES[0];
}

export function tileFlooded(elevation, phaseId) {
  return phaseById(phaseId).floods.includes(elevation);
}

// The standard 8x8 chart: the first map a player (and a judge) sees.
// West spawns must cross the low river before the rising tide cuts it,
// then choose an order for the three guarded lighthouses before high
// tide strands each crew member on a separate high-ground island.
export const STANDARD_MAP = {
  id: 'standard',
  name: 'The Drowned Meridian',
  subtitle: 'Standard chart · 8×8 · light 3 beacons in 10 turns',
  turnLimit: 10,
  startPhase: 'low',
  startTimer: 2,
  rows: [
    'HHMLMHHH',
    'HHMLMHLM',
    'MHMLHMLL',
    'MMLLMMLH',
    'HHLLLHMH',
    'HHLMMMLM',
    'MMMLLHML',
    'MLLMHMHH',
  ],
  spawns: { surveyor: [0, 4], warden: [1, 4], ranger: [0, 5], tidecaller: [1, 5] },
  lighthouses: [
    { id: 'A', x: 6, y: 0 },
    { id: 'B', x: 5, y: 4 },
    { id: 'C', x: 6, y: 7 },
  ],
  enemies: [
    { kind: 'skitter', x: 7, y: 0 },
    { kind: 'skitter', x: 7, y: 3 },
    { kind: 'skitter', x: 4, y: 2 },
    { kind: 'spitter', x: 5, y: 2 },
    { kind: 'spitter', x: 6, y: 6 },
    { kind: 'bulwark', x: 6, y: 4 },
  ],
  briefing:
    'Cross the low river before the rising tide cuts it. Defeat or shove each beacon guard, then lock all 3 lighthouses by turn 10.',
};

// A smaller teaching chart: two beacons, three foes, generous water.
export const TUTORIAL_MAP = {
  id: 'tutorial',
  name: 'First Sounding',
  subtitle: 'Tutorial chart · 6×6 · light 2 beacons in 8 turns',
  turnLimit: 8,
  startPhase: 'low',
  startTimer: 2,
  rows: [
    'HHMHMH',
    'HHMLMH',
    'HMLLMH',
    'HMLLMH',
    'HHMLMH',
    'HHMHMH',
  ],
  spawns: { surveyor: [0, 2], warden: [1, 2], ranger: [0, 3], tidecaller: [1, 3] },
  lighthouses: [
    { id: 'A', x: 5, y: 1 },
    { id: 'B', x: 5, y: 4 },
  ],
  enemies: [
    { kind: 'skitter', x: 5, y: 2 },
    { kind: 'spitter', x: 4, y: 4 },
    { kind: 'skitter', x: 4, y: 1 },
  ],
  briefing:
    'Learn the ropes: move, preview a shot, shove a guard off a beacon, and watch the hatched flats flood.',
};

// The hard chart: more low ground, and the tide is already rising.
export const EXTREME_MAP = {
  id: 'extreme',
  name: 'The Hungry Hours',
  subtitle: 'Extreme chart · 8×8 · rising tide · 10 turns',
  turnLimit: 10,
  startPhase: 'rising',
  startTimer: 2,
  rows: [
    'HHLLMHHH',
    'HMLLLMLM',
    'MLLHLLHM',
    'MLLMLLHH',
    'HHMLLHMM',
    'HMLLLMLM',
    'MLLMLLHM',
    'HHLLMHHH',
  ],
  spawns: { surveyor: [0, 4], warden: [1, 4], ranger: [0, 5], tidecaller: [1, 5] },
  lighthouses: [
    { id: 'A', x: 6, y: 0 },
    { id: 'B', x: 5, y: 4 },
    { id: 'C', x: 6, y: 7 },
  ],
  enemies: [
    { kind: 'skitter', x: 7, y: 0 },
    { kind: 'skitter', x: 7, y: 7 },
    { kind: 'lancer', x: 3, y: 3 },
    { kind: 'mortar', x: 6, y: 2 },
    { kind: 'spitter', x: 6, y: 6 },
    { kind: 'bulwark', x: 6, y: 4 },
  ],
  briefing:
    'The tide is already rising and the flats are wider. One mid-shore bridge, three guarded beacons, no slack.',
};

// The gale chart: four beacons, eight foes, a lancer and a mortar join
// the guard roster, and beacon B sits mid-map behind a bulwark.
export const GALE_MAP = {
  id: 'gale',
  name: 'The Gale Ledger',
  subtitle: 'Gale chart · 8×8 · light 4 beacons in 12 turns',
  turnLimit: 12,
  startPhase: 'low',
  startTimer: 2,
  rows: [
    'HHMLMHHH',
    'HMLLMHLM',
    'MLHHLLMH',
    'MMLHMLLH',
    'HHLLLHMM',
    'HHLMMMLM',
    'MMMLLHML',
    'MLLMHMHH',
  ],
  spawns: { surveyor: [0, 4], warden: [1, 4], ranger: [0, 5], tidecaller: [1, 5] },
  lighthouses: [
    { id: 'A', x: 6, y: 0 },
    { id: 'B', x: 3, y: 3 },
    { id: 'C', x: 6, y: 7 },
    { id: 'D', x: 7, y: 3 },
  ],
  enemies: [
    { kind: 'lancer', x: 7, y: 0 },
    { kind: 'bulwark', x: 4, y: 3 },
    { kind: 'spitter', x: 6, y: 6 },
    { kind: 'lancer', x: 7, y: 4 },
    { kind: 'skitter', x: 7, y: 2 },
    { kind: 'mortar', x: 4, y: 5 },
    { kind: 'skitter', x: 5, y: 1 },
    { kind: 'spitter', x: 5, y: 6 },
  ],
  briefing:
    'Four beacons, eight foes. Lancers guard the east edge and a mortar shells the crossing — use its dead zone.',
};

// The delta chart: the tide starts falling, the east shore is a wall of
// high ground, and every beacon guard counters a different crew member.
export const DELTA_MAP = {
  id: 'delta',
  name: 'The Silt Delta',
  subtitle: 'Delta chart · 8×8 · falling tide · 11 turns',
  turnLimit: 11,
  startPhase: 'falling',
  startTimer: 2,
  rows: [
    'HHHMLMHH',
    'MLMHMLLH',
    'LLMLHHMM',
    'HMLLMLHH',
    'MHLLHMLH',
    'MLMMHLHM',
    'HHMLLMLM',
    'HHMLMHHH',
  ],
  spawns: { surveyor: [0, 4], warden: [1, 4], ranger: [0, 5], tidecaller: [1, 5] },
  lighthouses: [
    { id: 'A', x: 7, y: 0 },
    { id: 'B', x: 7, y: 3 },
    { id: 'C', x: 7, y: 7 },
  ],
  enemies: [
    { kind: 'mortar', x: 6, y: 0 },
    { kind: 'lancer', x: 7, y: 4 },
    { kind: 'spitter', x: 6, y: 7 },
    { kind: 'skitter', x: 4, y: 2 },
    { kind: 'spitter', x: 5, y: 5 },
    { kind: 'bulwark', x: 6, y: 4 },
    { kind: 'skitter', x: 3, y: 6 },
  ],
  briefing:
    'Falling water opens the delta, then the cycle turns. Three east-shore beacons, each guard countering a different cartographer.',
};

// The boss chart: the Leviathan anchors beside beacon B. Lighting a
// beacon burns it for 8; three burns deal 24 of its 30 HP, so the crew
// must also land 6 points of strikes — while its cross-splash telegraph
// punishes clustering around it.
export const BOSS_MAP = {
  id: 'leviathan',
  name: "The Leviathan's Chart",
  subtitle: 'BOSS chart · 8×8 · light 3 beacons (−8 burn each) + rout the Leviathan · 12 turns',
  turnLimit: 12,
  startPhase: 'low',
  startTimer: 2,
  rows: [
    'HHMLMHHH',
    'HHMLMHLM',
    'MHMLHMLL',
    'MMLLMMLH',
    'HHLLLHMH',
    'HHLMMMLM',
    'MMMLLHML',
    'MLLMHMHH',
  ],
  spawns: { surveyor: [0, 4], warden: [1, 4], ranger: [0, 5], tidecaller: [1, 5] },
  lighthouses: [
    { id: 'A', x: 6, y: 0 },
    { id: 'B', x: 5, y: 4 },
    { id: 'C', x: 6, y: 7 },
  ],
  enemies: [
    { kind: 'leviathan', x: 6, y: 4 },
    { kind: 'skitter', x: 7, y: 0 },
    { kind: 'spitter', x: 6, y: 6 },
    { kind: 'lancer', x: 3, y: 3 },
    { kind: 'mortar', x: 6, y: 2 },
    { kind: 'skitter', x: 7, y: 7 },
  ],
  briefing:
    'The Leviathan guards beacon B and cannot be shoved. Light beacons to burn it (−8 each), land 6 more damage in strikes, and never cluster inside its ✕ cross-splash.',
};

export const MAPS = [TUTORIAL_MAP, STANDARD_MAP, GALE_MAP, DELTA_MAP, EXTREME_MAP, BOSS_MAP];

// Short tab label per chart, in campaign order.
export function mapTabLabel(map, index) {
  const size = `${map.rows[0].length}×${map.rows.length}`;
  const word = { tutorial: 'Tutorial', standard: 'Standard', gale: 'Gale', delta: 'Delta', extreme: 'Extreme', leviathan: 'BOSS' }[map.id];
  return `${index + 1} · ${word} ${size}`;
}

export function nextMapId(mapId) {
  const i = MAPS.findIndex((m) => m.id === mapId);
  return i >= 0 && i < MAPS.length - 1 ? MAPS[i + 1].id : null;
}

export function chartIndex(mapId) {
  return Math.max(0, MAPS.findIndex((m) => m.id === mapId));
}

export function mapById(id) {
  return MAPS.find((m) => m.id === id) || STANDARD_MAP;
}

export function mapWidth(map) {
  return map.rows[0].length;
}

export function mapHeight(map) {
  return map.rows.length;
}

export function elevationAt(map, x, y) {
  if (x < 0 || y < 0 || y >= map.rows.length || x >= map.rows[0].length) return null;
  return map.rows[y][x];
}

export function elevationCounts(map) {
  const counts = { H: 0, M: 0, L: 0 };
  for (const row of map.rows) for (const ch of row) counts[ch] += 1;
  return counts;
}
