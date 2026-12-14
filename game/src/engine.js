// engine.js — the whole ruleset: turn phases, tide calendar, beacon
// locks, counter + positional damage (high ground, crossfire, guard
// bonus), the Warden's shove, the Tidecaller's announced shift, flood
// displacement, campaign upgrades and scoring. Pure state in, events
// out: the renderer and the tests both drive this same code.

import { FOE_CLASSES, HERO_CLASSES, HERO_ORDER, classOf, damageBetween } from './classes.js';
import { PHASES, elevationAt, mapById, phaseById, tileFlooded } from './maps.js';
import { applyUpgrades, guardBonus, shoveBonus, tideCooldownTurns } from './upgrades.js';
import {
  bfsField, canShootTile, isDry, key, manhattan, nearestDryTile,
  pathFromField, reachableTiles, shotFailure,
} from './pathfinding.js';

let nextId = 1;

function makeUnit(kind, side, x, y) {
  const cls = classOf(kind);
  return {
    id: nextId++, kind, side, name: cls.name, x, y,
    hp: cls.hp, maxHp: cls.hp, move: cls.move,
    rangeMin: cls.rangeMin, rangeMax: cls.rangeMax, dmg: cls.dmg,
    moveLeft: true, actLeft: true, tele: null,
  };
}

export function createGame(mapId = 'standard', seed = 1, upgrades = []) {
  nextId = 1;
  const map = mapById(mapId);
  const state = {
    mapId: map.id, seed, turn: 1, turnLimit: map.turnLimit,
    phaseId: map.startPhase, phaseTimer: map.startTimer,
    phaseExtendedByToken: false, holdUsedCycle: false, tokens: 0,
    pendingShift: null, tideCooldown: 0,
    units: HERO_ORDER.map((kind) => makeUnit(kind, 'hero', ...map.spawns[kind])),
    enemies: map.enemies.map((e) => makeUnit(e.kind, 'foe', e.x, e.y)),
    lighthouses: map.lighthouses.map((l) => ({ ...l, locked: false })),
    damageTaken: 0, campaignScore: 0, upgrades: [...upgrades], status: 'playing',
    selectedId: null, log: [], events: [],
    phaseHistory: [{ turn: 1, phaseId: map.startPhase }],
  };
  applyUpgrades(state);
  state.selectedId = state.units[0].id;
  pushLog(state, `Turn 1 — ${phaseById(state.phaseId).name}. ${map.briefing}`);
  declareTelegraphs(state);
  return state;
}

export function mapOf(state) {
  return mapById(state.mapId);
}

export function allUnits(state) {
  return [...state.units, ...state.enemies];
}

export function unitAt(state, x, y) {
  return allUnits(state).find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

export function selectedUnit(state) {
  return state.units.find((u) => u.id === state.selectedId && u.hp > 0) || null;
}

export function pushLog(state, text, tone = '') {
  state.log.push({ turn: state.turn, text, tone });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

function emit(state, type, data = {}) {
  state.events.push({ type, ...data });
}

// ---- tide calendar -------------------------------------------------------

export function nextPhaseId(phaseId) {
  const i = PHASES.findIndex((p) => p.id === phaseId);
  return PHASES[(i + 1) % PHASES.length].id;
}

export function tileIsFlooded(state, x, y) {
  return tileFlooded(elevationAt(mapOf(state), x, y), state.phaseId);
}

// Hatched warning: dry now, flooded when the next phase arrives.
export function tileWillFlood(state, x, y) {
  const elev = elevationAt(mapOf(state), x, y);
  return !tileFlooded(elev, state.phaseId) && tileFlooded(elev, nextPhaseId(state.phaseId));
}

// Project the phase for each remaining turn, for the tide timeline.
// Includes the announced Tidecaller shift; future beacon tokens are
// the player's to earn, so they are not projected.
export function tideTimeline(state) {
  const out = (state.phaseHistory || [])
    .filter((h) => h.turn < state.turn)
    .map((h) => ({ turn: h.turn, phaseId: h.phaseId, current: false, past: true }));
  let phaseId = state.phaseId;
  let timer = state.phaseTimer;
  for (let turn = state.turn; turn <= state.turnLimit; turn += 1) {
    out.push({ turn, phaseId, current: turn === state.turn });
    if (state.pendingShift && state.pendingShift.applyTurn === turn + 1) {
      timer += state.pendingShift.delta;
    }
    timer -= 1;
    if (timer <= 0) {
      phaseId = nextPhaseId(phaseId);
      timer = 2;
    }
  }
  return out;
}

export function turnsUntilFlood(state, elevation) {
  let phaseId = state.phaseId;
  let timer = state.phaseTimer;
  for (let ahead = 0; ahead <= state.turnLimit; ahead += 1) {
    if (tileFlooded(elevation, phaseId)) return ahead;
    timer -= 1;
    if (timer <= 0) {
      phaseId = nextPhaseId(phaseId);
      timer = 2;
    }
  }
  return null;
}

// ---- movement overlays ---------------------------------------------------

function heroBlocked(state, mover) {
  return (x, y) => {
    const u = unitAt(state, x, y);
    return Boolean(u && u.side === 'foe' && u.id !== mover.id);
  };
}

export function heroReachable(state, unit) {
  if (!unit || !unit.moveLeft || state.status !== 'playing') return new Map();
  return reachableTiles(
    mapOf(state), state.phaseId, unit, heroBlocked(state, unit),
    (x, y) => Boolean(unitAt(state, x, y)),
  );
}

// Every tile the selected hero could shoot, and every foe standing on one.
export function heroAttackTiles(state, unit) {
  const out = new Map();
  if (!unit || !unit.actLeft || state.status !== 'playing') return out;
  const map = mapOf(state);
  for (let y = 0; y < map.rows.length; y += 1) {
    for (let x = 0; x < map.rows[0].length; x += 1) {
      if (canShootTile(map, unit, x, y)) out.set(key(x, y), { x, y });
    }
  }
  return out;
}

// ---- beacons -------------------------------------------------------------

export function lighthouseAt(state, x, y) {
  return state.lighthouses.find((l) => l.x === x && l.y === y) || null;
}

// A beacon is contested while any living foe stands orthogonally beside
// it. Diagonal foes do not contest. The guard must die or be shoved away.
export function lighthouseContested(state, light) {
  return state.enemies.some(
    (e) => e.hp > 0 && manhattan(e.x, e.y, light.x, light.y) === 1,
  );
}

export function contestingFoes(state, light) {
  return state.enemies.filter(
    (e) => e.hp > 0 && manhattan(e.x, e.y, light.x, light.y) === 1,
  );
}

export function lockedCount(state) {
  return state.lighthouses.filter((l) => l.locked).length;
}

// Why this hero cannot lock the beacon under them right now, or null.
export function lockFailure(state, unit) {
  const light = lighthouseAt(state, unit.x, unit.y);
  if (!light) return 'stand on a lighthouse tile to lock it';
  if (light.locked) return `beacon ${light.id} is already lit`;
  if (lighthouseContested(state, light)) {
    const names = contestingFoes(state, light).map((e) => e.name).join(' + ');
    return `beacon ${light.id} is contested by ${names} beside it — defeat or shove the guard first`;
  }
  if (unit.kind === 'surveyor') {
    if (!unit.actLeft) return 'Surveyor has already acted this turn';
  } else if (!unit.moveLeft || !unit.actLeft) {
    return `${unit.name} needs a full turn on the beacon (move + action); only the Surveyor locks in one action`;
  }
  return null;
}

export function canLock(state, unit) {
  return state.status === 'playing' && unit.hp > 0 && lockFailure(state, unit) === null;
}

// ---- player actions ------------------------------------------------------

export function moveHero(state, unit, tx, ty) {
  const reach = heroReachable(state, unit);
  const dest = reach.get(key(tx, ty));
  if (!dest) return { ok: false, reason: 'that tile is not reachable this turn' };
  const from = { x: unit.x, y: unit.y };
  unit.x = tx;
  unit.y = ty;
  unit.moveLeft = false;
  emit(state, 'move', { unitId: unit.id, from, to: { x: tx, y: ty }, path: dest.path });
  pushLog(state, `${unit.name} moves to ${tx},${ty} (${dest.cost} step${dest.cost === 1 ? '' : 's'}).`);
  return { ok: true };
}

function applyDamage(state, target, amount, sourceName) {
  const dealt = Math.min(amount, target.hp);
  target.hp -= dealt;
  if (target.side === 'hero') state.damageTaken += dealt;
  emit(state, 'damage', { unitId: target.id, amount: dealt, x: target.x, y: target.y });
  if (target.hp <= 0) {
    emit(state, 'death', { unitId: target.id, x: target.x, y: target.y });
    pushLog(state, `${target.name} is ${target.side === 'foe' ? 'routed' : 'down'} by ${sourceName}.`, target.side === 'foe' ? 'good' : 'bad');
  }
  return dealt;
}

// Full damage breakdown for one blow: base + counter, plus positional
// bonuses that reward where units stand — high ground (+1 striking
// down at a tile that is not high), crossfire (+1 when an ally of the
// attacker also stands beside the target), the Sharp Charts guard
// bonus and the Warden Plate shove bonus. Foes earn high-ground and
// crossfire the same way, so positioning cuts both directions.
export function positionalDamage(state, attacker, defender) {
  const map = mapOf(state);
  const base = damageBetween(attacker.kind, defender.kind);
  const highGround = elevationAt(map, attacker.x, attacker.y) === 'H'
    && elevationAt(map, defender.x, defender.y) !== 'H' ? 1 : 0;
  const allies = attacker.side === 'hero' ? state.units : state.enemies;
  const crossfire = allies.some(
    (a) => a.id !== attacker.id && a.hp > 0
      && manhattan(a.x, a.y, defender.x, defender.y) === 1,
  ) ? 1 : 0;
  const guard = guardBonus(state, attacker, defender);
  const shove = shoveBonus(state, attacker);
  return {
    ...base, highGround, crossfire, guard, shove,
    total: base.total + highGround + crossfire + guard + shove,
  };
}

export function damageBreakdownText(dmg) {
  const bits = [`${dmg.base} base`];
  if (dmg.counter) bits.push('+1 counter');
  if (dmg.highGround) bits.push('+1 high ground');
  if (dmg.crossfire) bits.push('+1 crossfire');
  if (dmg.guard) bits.push('+1 vs guard');
  if (dmg.shove) bits.push('+1 plate');
  return bits.join(' ');
}

export function attackPreview(state, unit, foe) {
  const dmg = positionalDamage(state, unit, foe);
  const failure = !unit.actLeft
    ? `${unit.name} has already acted this turn`
    : shotFailure(mapOf(state), unit, foe.x, foe.y);
  let push = null;
  if (unit.kind === 'warden' && foe.kind === 'leviathan') {
    push = { ok: false, reason: 'shove fails — the Leviathan is anchored to the reef; damage still lands' };
  } else if (unit.kind === 'warden') {
    const dx = Math.sign(foe.x - unit.x);
    const dy = Math.sign(foe.y - unit.y);
    const px = foe.x + dx;
    const py = foe.y + dy;
    const map = mapOf(state);
    const inside = px >= 0 && py >= 0 && px < map.rows[0].length && py < map.rows.length;
    if (!inside) push = { ok: false, reason: 'shove fails — board edge behind the target; damage still lands' };
    else if (unitAt(state, px, py)) push = { ok: false, reason: `shove fails — ${unitAt(state, px, py).name} occupies ${px},${py}; damage still lands` };
    else if (!isDry(map, state.phaseId, px, py)) push = { ok: false, reason: 'shove fails — flooded tile behind the target; damage still lands' };
    else push = { ok: true, x: px, y: py };
  }
  const light = state.lighthouses.find(
    (l) => !l.locked && manhattan(foe.x, foe.y, l.x, l.y) === 1,
  );
  const opensBeacon = Boolean(
    light && (dmg.total >= foe.hp || (push && push.ok && manhattan(push.x, push.y, light.x, light.y) !== 1)),
  );
  return {
    ok: !failure, failure, dmg, kills: dmg.total >= foe.hp,
    foeHpAfter: Math.max(0, foe.hp - dmg.total), push,
    opensBeacon: opensBeacon ? light.id : null,
  };
}

export function attackHero(state, unit, foe) {
  const preview = attackPreview(state, unit, foe);
  if (!preview.ok) return { ok: false, reason: preview.failure };
  unit.actLeft = false;
  emit(state, 'attack', { unitId: unit.id, targetId: foe.id, x: foe.x, y: foe.y });
  const dealt = applyDamage(state, foe, preview.dmg.total, unit.name);
  pushLog(
    state,
    `${unit.name} hits ${foe.name} for ${dealt} (${damageBreakdownText(preview.dmg)}) — ${foe.name} ${Math.max(0, foe.hp)}/${foe.maxHp} HP.`,
    'good',
  );
  if (foe.hp > 0 && preview.push) {
    if (preview.push.ok) {
      foe.x = preview.push.x;
      foe.y = preview.push.y;
      emit(state, 'shove', { unitId: foe.id, x: foe.x, y: foe.y });
      pushLog(state, `Shoved to ${foe.x},${foe.y}${preview.opensBeacon ? ` — beacon ${preview.opensBeacon} is no longer contested` : ''}.`, 'good');
    } else {
      pushLog(state, preview.push.reason + '.', 'warn');
    }
  }
  checkEnd(state);
  return { ok: true, preview };
}

export function lockBeacon(state, unit) {
  const failure = lockFailure(state, unit);
  if (failure) return { ok: false, reason: failure };
  const light = lighthouseAt(state, unit.x, unit.y);
  light.locked = true;
  if (unit.kind === 'surveyor') unit.actLeft = false;
  else { unit.moveLeft = false; unit.actLeft = false; }
  emit(state, 'lock', { unitId: unit.id, lightId: light.id, x: light.x, y: light.y });
  pushLog(state, `Beacon ${light.id} lit by ${unit.name} (${lockedCount(state)}/${state.lighthouses.length}).`, 'good');
  const boss = state.enemies.find((e) => e.kind === 'leviathan' && e.hp > 0);
  if (boss) {
    const burned = applyDamage(state, boss, 8, `beacon ${light.id}'s light`);
    pushLog(state, `Beacon light burns the Leviathan for ${burned} — ${Math.max(0, boss.hp)}/${boss.maxHp} HP left.`, 'good');
  }
  // A lit beacon holds the tide: +1 turn on the current phase, once per
  // tide cycle. A second token waits for the next low tide.
  if (!state.holdUsedCycle) {
    state.holdUsedCycle = true;
    state.phaseTimer += 1;
    state.phaseExtendedByToken = true;
    pushLog(state, `Hold token: ${phaseById(state.phaseId).name} lasts 1 extra turn.`, 'good');
  } else {
    state.tokens += 1;
    pushLog(state, 'Hold token stored — it will stretch the next low tide.', 'good');
  }
  checkEnd(state);
  return { ok: true };
}

// The Tidecaller announces a shift now; it lands at the start of the
// turn after next, adjusting that phase's timer by ±1. It never stacks
// onto a token-stretched phase — then it waits for the next phase.
export function tideShiftFailure(state, unit) {
  if (unit.kind !== 'tidecaller') return 'only the Tidecaller shifts the tide';
  if (!unit.actLeft) return 'Tidecaller has already acted this turn';
  if (state.tideCooldown > 0) return `tide shift cooling down (${state.tideCooldown} turn${state.tideCooldown === 1 ? '' : 's'} left)`;
  if (state.pendingShift) return 'a tide shift is already announced';
  return null;
}

export function announceTideShift(state, unit, delta) {
  const failure = tideShiftFailure(state, unit);
  if (failure) return { ok: false, reason: failure };
  unit.actLeft = false;
  state.tideCooldown = tideCooldownTurns(state);
  state.pendingShift = { delta, applyTurn: state.turn + 2 };
  emit(state, 'tideshift', { unitId: unit.id, delta });
  pushLog(
    state,
    `Tidecaller announces a shift: the phase timer ${delta > 0 ? '+1' : '−1'} at the start of turn ${state.turn + 2}. Hatch marks already show the new flood line.`,
    'warn',
  );
  return { ok: true };
}

// ---- enemy telegraphs ----------------------------------------------------
// At setup and after each enemy phase, every foe declares where it will
// move and which tile it will strike. The declaration is locked for a
// full player turn: step off the marked tile and the blow misses.

function nearestHero(state, foe) {
  const heroes = state.units.filter((u) => u.hp > 0);
  heroes.sort((a, b) =>
    manhattan(foe.x, foe.y, a.x, a.y) - manhattan(foe.x, foe.y, b.x, b.y)
    || a.y - b.y || a.x - b.x || a.id - b.id);
  return heroes[0] || null;
}

export function declareTelegraphs(state) {
  const map = mapOf(state);
  const reserved = new Set();
  for (const foe of state.enemies) {
    if (foe.hp <= 0) { foe.tele = null; continue; }
    let target = nearestHero(state, foe);
    if (foe.kind === 'leviathan' && target) {
      // The boss aims its cross where the crew clusters: the hero tile
      // whose splash catches the most cartographers (ties: nearest).
      const heroes = state.units.filter((u) => u.hp > 0);
      const victimsAt = (h) => heroes.filter(
        (u) => manhattan(u.x, u.y, h.x, h.y) <= 1,
      ).length;
      target = [...heroes].sort((a, b) =>
        victimsAt(b) - victimsAt(a)
        || manhattan(foe.x, foe.y, a.x, a.y) - manhattan(foe.x, foe.y, b.x, b.y)
        || a.y - b.y || a.x - b.x)[0];
    }
    if (!target) { foe.tele = { dest: { x: foe.x, y: foe.y }, target: null }; continue; }
    const blocked = (x, y) => {
      const u = unitAt(state, x, y);
      if (reserved.has(key(x, y))) return true;
      return Boolean(u && u.id !== foe.id);
    };
    const field = bfsField(map, state.phaseId, foe.x, foe.y, blocked);
    // Best firing tile reachable within move: fewest steps, then closest
    // to the target, then y, then x.
    let dest = null;
    for (const [k, d] of field.dist) {
      if (d > foe.move) continue;
      const [x, y] = k.split(',').map(Number);
      if (!canShootTile(map, { ...foe, x, y }, target.x, target.y)) continue;
      const score = [d, manhattan(x, y, target.x, target.y), y, x];
      if (!dest || score.join() < dest.score.join()) dest = { x, y, score };
    }
    if (!dest) {
      // No firing tile: walk the BFS path toward the target as far as
      // move allows (the target's own tile is never entered).
      const openField = bfsField(map, state.phaseId, foe.x, foe.y, (x, y) => {
        if (x === target.x && y === target.y) return false;
        const u = unitAt(state, x, y);
        return Boolean((u && u.id !== foe.id) || reserved.has(key(x, y)));
      });
      const path = pathFromField(openField, foe.x, foe.y, target.x, target.y);
      if (!path) {
        foe.tele = { dest: { x: foe.x, y: foe.y }, target: null };
        reserved.add(key(foe.x, foe.y));
        continue;
      }
      const step = path[Math.min(foe.move, path.length - 2)] || [foe.x, foe.y];
      dest = { x: step[0], y: step[1] };
      // A foe advances toward its target or holds its ground: when
      // reservations box it in so the only BFS route first retreats
      // (a beacon guard wandering off its post), it stays and guards.
      if (manhattan(dest.x, dest.y, target.x, target.y) > manhattan(foe.x, foe.y, target.x, target.y)) {
        dest = { x: foe.x, y: foe.y };
      }
    }
    reserved.add(key(dest.x, dest.y));
    const strike = canShootTile(map, { ...foe, x: dest.x, y: dest.y }, target.x, target.y)
      ? { x: target.x, y: target.y }
      : null;
    // The Leviathan's strike splashes the marked tile and every
    // orthogonal neighbour — the whole cross is declared a turn ahead.
    const splash = strike && foe.kind === 'leviathan'
      ? [strike, { x: strike.x + 1, y: strike.y }, { x: strike.x - 1, y: strike.y },
         { x: strike.x, y: strike.y + 1 }, { x: strike.x, y: strike.y - 1 }]
        .filter((t) => t.x >= 0 && t.y >= 0 && t.x < map.rows[0].length && t.y < map.rows.length)
      : null;
    foe.tele = { dest: { x: dest.x, y: dest.y }, target: strike, splash };
  }
}

// Execute one foe's locked telegraph: move first (BFS re-planned from
// where it actually stands), then strike the declared tile if it is
// still in range and line from the final position.
export function executeTelegraph(state, foe) {
  const map = mapOf(state);
  if (foe.hp <= 0 || !foe.tele) return;
  const { dest, target } = foe.tele;
  const destOccupied = unitAt(state, dest.x, dest.y);
  if ((dest.x !== foe.x || dest.y !== foe.y)
    && isDry(map, state.phaseId, dest.x, dest.y)
    && !(destOccupied && destOccupied.id !== foe.id)) {
    const field = bfsField(map, state.phaseId, foe.x, foe.y, (x, y) => {
      const u = unitAt(state, x, y);
      return Boolean(u && u.id !== foe.id);
    });
    const path = pathFromField(field, foe.x, foe.y, dest.x, dest.y);
    if (path) {
      const steps = path.slice(1, 1 + foe.move);
      for (const [x, y] of steps) {
        if (unitAt(state, x, y) || !isDry(map, state.phaseId, x, y)) break;
        foe.x = x;
        foe.y = y;
      }
      emit(state, 'foemove', { unitId: foe.id, x: foe.x, y: foe.y });
    }
  }
  if (!target) return;
  const failure = shotFailure(map, foe, target.x, target.y);
  if (failure) {
    pushLog(state, `${foe.name}'s telegraphed strike fizzles — ${failure}.`, 'good');
    emit(state, 'fizzle', { unitId: foe.id, x: target.x, y: target.y });
    return;
  }
  const splashTiles = foe.tele.splash || [target];
  const victims = state.units.filter(
    (u) => u.hp > 0 && splashTiles.some((t) => t.x === u.x && t.y === u.y),
  );
  emit(state, 'foeattack', { unitId: foe.id, x: target.x, y: target.y });
  if (foe.kind === 'leviathan' && victims.length > 1) {
    for (const v of victims) {
      const d = positionalDamage(state, foe, v);
      const dealt = applyDamage(state, v, d.total, foe.name);
      pushLog(state, `Leviathan cross-splash hits ${v.name} for ${dealt} — ${v.name} ${Math.max(0, v.hp)}/${v.maxHp} HP.`, 'bad');
    }
    return;
  }
  const victim = victims[0] || null;
  if (!victim) {
    pushLog(state, `${foe.name} strikes the marked tile ${target.x},${target.y} — empty. Stepping off a telegraph works.`, 'good');
    emit(state, 'miss', { unitId: foe.id, x: target.x, y: target.y });
    return;
  }
  const dmg = positionalDamage(state, foe, victim);
  const dealt = applyDamage(state, victim, dmg.total, foe.name);
  pushLog(
    state,
    `${foe.name} hits ${victim.name} for ${dealt} (${damageBreakdownText(dmg)}) — ${victim.name} ${Math.max(0, victim.hp)}/${victim.maxHp} HP.`,
    'bad',
  );
}

// ---- turn flow -----------------------------------------------------------

function resolveFlood(state) {
  const map = mapOf(state);
  for (const unit of allUnits(state).sort((a, b) => a.id - b.id)) {
    if (unit.hp <= 0 || isDry(map, state.phaseId, unit.x, unit.y)) continue;
    const refuge = nearestDryTile(map, state.phaseId, unit.x, unit.y,
      (x, y) => Boolean(unitAt(state, x, y)));
    if (refuge) {
      pushLog(state, `Floodwater shoves ${unit.name} from ${unit.x},${unit.y} to ${refuge.x},${refuge.y} (+1 damage).`, 'warn');
      unit.x = refuge.x;
      unit.y = refuge.y;
      emit(state, 'floodpush', { unitId: unit.id, x: unit.x, y: unit.y });
    } else {
      pushLog(state, `${unit.name} is caught by the flood with no dry refuge (+1 damage).`, 'bad');
    }
    applyDamage(state, unit, 1, 'the flood');
  }
}

function advancePhase(state) {
  state.phaseId = nextPhaseId(state.phaseId);
  state.phaseTimer = 2;
  state.phaseExtendedByToken = false;
  if (state.phaseId === 'low') {
    state.holdUsedCycle = false;
    if (state.tokens > 0) {
      state.tokens -= 1;
      state.holdUsedCycle = true;
      state.phaseTimer += 1;
      state.phaseExtendedByToken = true;
      pushLog(state, 'Stored hold token stretches this low tide by 1 turn.', 'good');
    }
  }
  pushLog(state, `The tide turns: ${phaseById(state.phaseId).name}.`, 'warn');
  emit(state, 'phase', { phaseId: state.phaseId });
  resolveFlood(state);
}

// Enemy phase, then the next player turn: phase transition and flood
// first, then the announced shift, then fresh actions and telegraphs.
export function endPlayerTurn(state) {
  if (state.status !== 'playing') return { ok: false };
  for (const foe of [...state.enemies].sort((a, b) => a.id - b.id)) {
    executeTelegraph(state, foe);
    if (checkEnd(state)) return { ok: true };
  }
  state.turn += 1;
  if (state.turn > state.turnLimit) {
    state.status = 'lost';
    pushLog(state, `Turn ${state.turnLimit} ends with ${lockedCount(state)}/${state.lighthouses.length} beacons lit — the chart is lost.`, 'bad');
    emit(state, 'end', { status: 'lost' });
    return { ok: true };
  }
  state.phaseTimer -= 1;
  if (state.phaseTimer <= 0) advancePhase(state);
  if (state.pendingShift && state.pendingShift.applyTurn <= state.turn) {
    if (state.phaseExtendedByToken) {
      state.pendingShift.applyTurn = state.turn + state.phaseTimer;
      pushLog(state, `Announced shift waits out the token-stretched phase — now lands turn ${state.pendingShift.applyTurn}.`, 'warn');
    } else {
      state.phaseTimer += state.pendingShift.delta;
      pushLog(state, `The announced tide shift lands: phase timer now ${Math.max(0, state.phaseTimer)}.`, 'warn');
      state.pendingShift = null;
      if (state.phaseTimer <= 0) advancePhase(state);
    }
  }
  if (state.tideCooldown > 0) state.tideCooldown -= 1;
  for (const unit of state.units) {
    unit.moveLeft = true;
    unit.actLeft = true;
  }
  const firstReady = state.units.find((u) => u.hp > 0);
  if (firstReady && !selectedUnit(state)) state.selectedId = firstReady.id;
  pushLog(state, `Turn ${state.turn}/${state.turnLimit} — ${phaseById(state.phaseId).name}, ${state.phaseTimer} turn${state.phaseTimer === 1 ? '' : 's'} of this phase left.`);
  state.phaseHistory = [...(state.phaseHistory || []), { turn: state.turn, phaseId: state.phaseId }];
  declareTelegraphs(state);
  checkEnd(state);
  return { ok: true };
}

export function checkEnd(state) {
  if (state.status !== 'playing') return true;
  const bossAlive = state.enemies.some((e) => e.kind === 'leviathan' && e.hp > 0);
  if (lockedCount(state) === state.lighthouses.length && !bossAlive) {
    state.status = 'won';
    pushLog(state, `All ${state.lighthouses.length} beacons lit on turn ${state.turn} — map complete.`, 'good');
    emit(state, 'end', { status: 'won' });
    return true;
  }
  if (state.units.every((u) => u.hp <= 0)) {
    state.status = 'lost';
    pushLog(state, 'The whole crew is down — the chart is lost.', 'bad');
    emit(state, 'end', { status: 'lost' });
    return true;
  }
  return false;
}

// ---- scoring and the deterministic dump ----------------------------------

export function scoreBreakdown(state) {
  const lit = lockedCount(state);
  const survivors = state.units.filter((u) => u.hp > 0).length;
  const won = state.status === 'won';
  const rows = [
    { label: `Beacons lit ${lit}/${state.lighthouses.length}`, value: lit * 1000 },
    { label: `Crew standing ${survivors}/4`, value: survivors * 150 },
  ];
  const boss = state.enemies.find((e) => e.kind === 'leviathan');
  if (boss && boss.hp <= 0) rows.push({ label: 'Leviathan routed', value: 1500 });
  if (won) rows.push({ label: `Speed bonus (${state.turnLimit} − turn ${state.turn}) × 50`, value: (state.turnLimit - state.turn) * 50 });
  rows.push({ label: `Damage taken ${state.damageTaken} × −25`, value: -25 * state.damageTaken });
  const total = Math.max(0, rows.reduce((sum, r) => sum + r.value, 0));
  return { rows, total, won };
}

export function runningScore(state) {
  return scoreBreakdown(state).total;
}

// A stable, ordered snapshot: same seed and same actions, same dump.
export function deterministicDump(state) {
  const map = mapOf(state);
  const tiles = [];
  for (let y = 0; y < map.rows.length; y += 1) {
    for (let x = 0; x < map.rows[0].length; x += 1) {
      tiles.push({
        x, y, elevation: elevationAt(map, x, y),
        flooded: tileIsFlooded(state, x, y), willFlood: tileWillFlood(state, x, y),
      });
    }
  }
  const unitRow = (u) => ({
    id: u.id, kind: u.kind, x: u.x, y: u.y, hp: u.hp,
    moveLeft: u.moveLeft, actLeft: u.actLeft,
    telegraph: u.tele
      ? { dest: u.tele.dest, target: u.tele.target, splash: u.tele.splash || null }
      : null,
  });
  return {
    schema: 1, seed: state.seed, map: state.mapId, turn: state.turn,
    turnLimit: state.turnLimit, phase: state.phaseId, phaseTimer: state.phaseTimer,
    tokens: state.tokens, holdUsedCycle: state.holdUsedCycle,
    pendingShift: state.pendingShift, tideCooldown: state.tideCooldown,
    status: state.status, damageTaken: state.damageTaken, upgrades: state.upgrades,
    score: runningScore(state),
    heroes: state.units.map(unitRow),
    foes: state.enemies.map(unitRow),
    lighthouses: state.lighthouses.map((l) => ({
      id: l.id, x: l.x, y: l.y, locked: l.locked, contested: lighthouseContested(state, l),
    })),
    tiles,
  };
}

export { HERO_CLASSES, FOE_CLASSES };
