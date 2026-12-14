// classes.js — ten unit classes: four cartographers, five reef foes, one boss.
// Counter pairs deal +1 damage, in both directions, and are named in the
// preview panel before any blow lands.

export const HERO_CLASSES = {
  surveyor: {
    kind: 'surveyor', name: 'Surveyor', glyph: '◎', color: '#ffd166',
    move: 3, rangeMin: 1, rangeMax: 1, hp: 6, dmg: 2, counter: null,
    role: 'Locks a beacon with one action — may still move that turn.',
    ability: 'Swift lock',
  },
  ranger: {
    kind: 'ranger', name: 'Ranger', glyph: '➶', color: '#7be0a3',
    move: 3, rangeMin: 2, rangeMax: 3, hp: 5, dmg: 3, counter: 'spitter',
    role: 'Long shot, range 2–3. High ground blocks the line. +1 vs Spitter.',
    ability: 'Long shot',
  },
  warden: {
    kind: 'warden', name: 'Warden', glyph: '⛨', color: '#6ec6ff',
    move: 2, rangeMin: 1, rangeMax: 1, hp: 10, dmg: 2, counter: 'skitter',
    role: 'Shoves the target 1 tile. Shove a guard away to un-contest a beacon. +1 vs Skitter.',
    ability: 'Shove',
  },
  tidecaller: {
    kind: 'tidecaller', name: 'Tidecaller', glyph: '≋', color: '#c39bff',
    move: 3, rangeMin: 2, rangeMax: 2, hp: 5, dmg: 2, counter: 'bulwark',
    role: 'Announces a tide shift (±1 phase turn, lands in 2 turns). +1 vs Bulwark.',
    ability: 'Tide shift',
  },
};

export const FOE_CLASSES = {
  skitter: {
    kind: 'skitter', name: 'Skitter', glyph: '✦', color: '#ff8a7a',
    move: 3, rangeMin: 1, rangeMax: 1, hp: 4, dmg: 2, counter: 'tidecaller',
    role: 'Fast reef crab. +1 vs Tidecaller.',
  },
  spitter: {
    kind: 'spitter', name: 'Spitter', glyph: '◉', color: '#ffab5e',
    move: 2, rangeMin: 2, rangeMax: 3, hp: 3, dmg: 2, counter: 'surveyor',
    role: 'Spits brine at range 2–3. +1 vs Surveyor.',
  },
  lancer: {
    kind: 'lancer', name: 'Lancer', glyph: '†', color: '#e879f9',
    move: 2, rangeMin: 1, rangeMax: 1, hp: 5, dmg: 3, counter: 'ranger',
    role: 'Reef lancer. Fast for a guard, hits hard. +1 vs Ranger.',
  },
  mortar: {
    kind: 'mortar', name: 'Mortar', glyph: '✸', color: '#fbbf24',
    move: 1, rangeMin: 3, rangeMax: 4, hp: 4, dmg: 2, counter: 'warden',
    role: 'Brine mortar, range 3–4. Dead zone up close. +1 vs Warden.',
  },
  leviathan: {
    kind: 'leviathan', name: 'Leviathan', glyph: '≋', color: '#ff3860',
    move: 0, rangeMin: 1, rangeMax: 2, hp: 30, dmg: 4, counter: null, boss: true,
    role: 'BOSS — anchored to the reef (never moves, cannot be shoved), tentacle range 2. Its telegraphed strike splashes the ✕ tile plus every orthogonal neighbour for 4. Each beacon lit burns it for 8. Rout it AND light every beacon.',
  },
  bulwark: {
    kind: 'bulwark', name: 'Bulwark', glyph: '⬟', color: '#ff6b81',
    move: 1, rangeMin: 1, rangeMax: 1, hp: 8, dmg: 3, counter: 'warden',
    role: 'Armoured beacon guard. Slow, hits hard. +1 vs Warden.',
  },
};

export const HERO_ORDER = ['surveyor', 'ranger', 'warden', 'tidecaller'];

export function classOf(kind) {
  return HERO_CLASSES[kind] || FOE_CLASSES[kind];
}

// Damage one class deals to another, counter bonus included.
export function damageBetween(attackerKind, defenderKind) {
  const atk = classOf(attackerKind);
  const counter = atk.counter === defenderKind;
  return { base: atk.dmg, counter, total: atk.dmg + (counter ? 1 : 0) };
}

export function rangeLabel(cls) {
  return cls.rangeMin === cls.rangeMax ? `${cls.rangeMax}` : `${cls.rangeMin}–${cls.rangeMax}`;
}
