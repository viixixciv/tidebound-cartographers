// preview.js — the action preview panel: exact damage before a blow,
// and the precise reason an action cannot happen (range, line of sight,
// contested beacon, spent action). No silent failures anywhere.

import { classOf, rangeLabel } from './classes.js';
import {
  attackPreview, damageBreakdownText, heroReachable, lighthouseAt,
  lighthouseContested, lockFailure, tileIsFlooded, tileWillFlood,
  tideShiftFailure, unitAt,
} from './engine.js';
import { elevationAt } from './maps.js';
import { key, manhattan } from './pathfinding.js';

const ELEVATION_WORDS = { H: 'high ground', M: 'mid shore', L: 'low flats' };

export function tileDescription(state, map, x, y) {
  const elev = elevationAt(map, x, y);
  const bits = [`${ELEVATION_WORDS[elev]} ${x},${y}`];
  if (tileIsFlooded(state, x, y)) bits.push('flooded now');
  else if (tileWillFlood(state, x, y)) bits.push('hatched: floods next phase');
  const light = lighthouseAt(state, x, y);
  if (light) {
    bits.push(light.locked
      ? `beacon ${light.id} lit`
      : `beacon ${light.id}${lighthouseContested(state, light) ? ' — CONTESTED by a foe beside it' : ' — clear to lock'}`);
  }
  return bits.join(' · ');
}

// What the panel shows for the current selection + hovered tile.
export function buildPreview(state, map, hover) {
  const unit = state.units.find((u) => u.id === state.selectedId && u.hp > 0);
  if (!unit) return { title: 'No crew selected', lines: ['Click a cartographer, or press Tab.'] };
  const cls = classOf(unit.kind);
  const title = `${unit.name} — move ${unit.move} · range ${rangeLabel(cls)} · HP ${unit.hp}/${unit.maxHp}`;
  const lines = [cls.role];
  lines.push(`Actions: ${unit.moveLeft ? '● move ready' : '○ move spent'} · ${unit.actLeft ? '● act ready' : '○ act spent'}`);

  const lockWhy = lockFailure(state, unit);
  const lightHere = lighthouseAt(state, unit.x, unit.y);
  if (lightHere && !lightHere.locked) {
    lines.push(lockWhy
      ? `Lock beacon ${lightHere.id}: ✕ ${lockWhy}`
      : `Lock beacon ${lightHere.id}: ✓ ready — press L or the Lock button. Lighting it holds the tide +1 turn${state.enemies.some((e) => e.kind === 'leviathan' && e.hp > 0) ? ' and burns the Leviathan for 8' : ''}.`);
  }
  if (unit.kind === 'tidecaller') {
    const why = tideShiftFailure(state, unit);
    lines.push(why
      ? `Tide shift: ✕ ${why}`
      : 'Tide shift: ✓ announce ±1 phase turn (lands in 2 turns, cooldown 3). Buttons below.');
  }

  if (hover) {
    const foe = unitAt(state, hover.x, hover.y);
    if (foe && foe.side === 'foe') {
      const p = attackPreview(state, unit, foe);
      if (p.ok) {
        lines.push(
          `Strike ${foe.name} (${foe.hp}/${foe.maxHp} HP): ${p.dmg.total} damage`
          + ` (${damageBreakdownText(p.dmg)})`
          + ` → ${p.foeHpAfter} HP${p.kills ? ' — ROUTED' : ''}.`,
        );
        if (p.push) lines.push((p.push.ok ? `Shove: ${foe.name} pushed to ${p.push.x},${p.push.y}.` : p.push.reason + '.')
          + (p.opensBeacon ? ` Opens beacon ${p.opensBeacon}.` : ''));
        else if (p.opensBeacon) lines.push(`This opens beacon ${p.opensBeacon}: no longer contested.`);
        lines.push('Click the foe to strike.');
      } else {
        lines.push(`Strike ${foe.name}: ✕ ${p.failure}.`);
        if (p.dmg.counter) lines.push(`Counter note: ${unit.name} would deal +1 to ${foe.name} in range.`);
      }
    } else if (foe && foe.side === 'hero' && foe.id !== unit.id) {
      lines.push(`${foe.name} — HP ${foe.hp}/${foe.maxHp}. Click to select.`);
    } else {
      const reach = heroReachable(state, unit).get(key(hover.x, hover.y));
      if (reach) {
        lines.push(`Move to ${hover.x},${hover.y}: ${reach.cost} step${reach.cost === 1 ? '' : 's'} (dotted tiles). Click to move; acting afterwards is allowed.`);
      } else if (hover.x !== unit.x || hover.y !== unit.y) {
        const dist = manhattan(unit.x, unit.y, hover.x, hover.y);
        lines.push(unit.moveLeft
          ? `Move to ${hover.x},${hover.y}: ✕ unreachable (${dist} away; floodwater, foes and the ${unit.move}-step limit shape the dotted area).`
          : 'Move: ✕ already moved this turn.');
      }
      lines.push(tileDescription(state, map, hover.x, hover.y) + '.');
    }
  } else {
    lines.push('Hover a dotted tile to preview a move, a crossed foe to preview damage. High ground +1, crossfire +1 — positioning is damage.');
  }
  return { title, lines };
}
