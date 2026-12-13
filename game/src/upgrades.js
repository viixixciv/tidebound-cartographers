// upgrades.js — campaign upgrades: after each chart the crew picks one
// of three chartwright upgrades, and it stays for every later chart.
// Six upgrades, offered three at a time in rotation, so two campaigns
// rarely build the same crew.

export const UPGRADES = [
  {
    id: 'swift-boots', name: 'Swift Boots', icon: '➤',
    text: 'Surveyor & Ranger +1 move on every chart.',
  },
  {
    id: 'sharp-charts', name: 'Sharp Charts', icon: '◎',
    text: '+1 damage against beacon guards (foes beside an unlit beacon).',
  },
  {
    id: 'tide-charm', name: 'Tide Charm', icon: '≋',
    text: 'Tide shift cooldown 3 → 2, and start each chart with a hold token.',
  },
  {
    id: 'iron-rations', name: 'Iron Rations', icon: '✚',
    text: 'Whole crew +2 max HP on every chart.',
  },
  {
    id: 'long-lens', name: 'Long Lens', icon: '➶',
    text: 'Ranger & Tidecaller +1 max range.',
  },
  {
    id: 'warden-plate', name: 'Warden Plate', icon: '⛨',
    text: 'Warden +4 max HP; the shove also deals +1 damage.',
  },
];

export function upgradeById(id) {
  return UPGRADES.find((u) => u.id === id) || null;
}

// The three offered after chart number `chartIndex` (0-based), skipping
// any already owned so the choice is always a real one.
export function upgradeOffer(chartIndex, owned = []) {
  const pool = UPGRADES.filter((u) => !owned.includes(u.id));
  if (!pool.length) return [];
  const start = (chartIndex * 3) % pool.length;
  return [0, 1, 2].map((i) => pool[(start + i) % pool.length]);
}

// Apply owned upgrades to a freshly created game state, in place.
export function applyUpgrades(state) {
  const owned = state.upgrades || [];
  for (const unit of state.units) {
    if (owned.includes('swift-boots') && (unit.kind === 'surveyor' || unit.kind === 'ranger')) unit.move += 1;
    if (owned.includes('long-lens') && (unit.kind === 'ranger' || unit.kind === 'tidecaller')) unit.rangeMax += 1;
    if (owned.includes('iron-rations')) { unit.maxHp += 2; unit.hp += 2; }
    if (owned.includes('warden-plate') && unit.kind === 'warden') { unit.maxHp += 4; unit.hp += 4; }
  }
  if (owned.includes('tide-charm')) state.tokens += 1;
  return state;
}

export function tideCooldownTurns(state) {
  return (state.upgrades || []).includes('tide-charm') ? 2 : 3;
}

export function guardBonus(state, attacker, defender) {
  if (attacker.side !== 'hero') return 0;
  if (!(state.upgrades || []).includes('sharp-charts')) return 0;
  const besideBeacon = state.lighthouses.some(
    (l) => !l.locked && Math.abs(defender.x - l.x) + Math.abs(defender.y - l.y) === 1,
  );
  return besideBeacon ? 1 : 0;
}

export function shoveBonus(state, attacker) {
  return attacker.kind === 'warden' && (state.upgrades || []).includes('warden-plate') ? 1 : 0;
}
