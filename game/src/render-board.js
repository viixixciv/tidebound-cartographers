// render-board.js — the archipelago itself: elevation, floodwater,
// hatch warnings, dotted move tiles, crossed attack tiles, telegraph
// marks and unit silhouettes. Overlays are patterns, never washes, so
// the board stays readable underneath them.

import { classOf } from './classes.js';
import {
  heroAttackTiles, heroReachable, lighthouseAt, lighthouseContested,
  selectedUnit, tileIsFlooded, tileWillFlood, unitAt,
} from './engine.js';
import { iconSvg, lighthouseSvg } from './icons.js';
import { elevationAt } from './maps.js';
import { key } from './pathfinding.js';

function hpBar(unit) {
  const pct = Math.max(0, Math.round((unit.hp / unit.maxHp) * 100));
  return `<span class="hpbar"><i style="width:${pct}%"></i></span><span class="hpnum">${unit.hp}</span>`;
}

function unitFigure(unit, state) {
  const cls = classOf(unit.kind);
  const selected = unit.id === state.selectedId;
  const spent = unit.side === 'hero' && !unit.moveLeft && !unit.actLeft;
  return `<div class="unit ${unit.side}${unit.kind === 'leviathan' ? ' boss' : ''}${selected ? ' selected' : ''}${spent ? ' spent' : ''}"
      title="${unit.name} — HP ${unit.hp}/${unit.maxHp}">
    <span class="unit-icon">${iconSvg(unit.kind, cls.color)}</span>
    <span class="unit-tag" style="border-color:${cls.color}">${unit.kind === 'leviathan' ? 'LEVIATHAN' : unit.name.slice(0, 4).toUpperCase()}</span>
    ${hpBar(unit)}
    ${unit.side === 'hero' ? `<span class="ap-pips">${unit.moveLeft ? '●' : '○'}${unit.actLeft ? '●' : '○'}</span>` : ''}
  </div>`;
}

export function renderBoard(state, map, ui) {
  const unit = selectedUnit(state);
  const reachable = unit ? heroReachable(state, unit) : new Map();
  const attackTiles = unit ? heroAttackTiles(state, unit) : new Map();
  const teleTargets = new Map();
  const teleDests = new Map();
  for (const foe of state.enemies) {
    if (foe.hp <= 0 || !foe.tele) continue;
    if (foe.tele.target) teleTargets.set(key(foe.tele.target.x, foe.tele.target.y), foe);
    for (const t of foe.tele.splash || []) teleTargets.set(key(t.x, t.y), foe);
    if (foe.tele.dest.x !== foe.x || foe.tele.dest.y !== foe.y) {
      teleDests.set(key(foe.tele.dest.x, foe.tele.dest.y), foe);
    }
  }
  const width = map.rows[0].length;
  const cells = [];
  for (let y = 0; y < map.rows.length; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const elev = elevationAt(map, x, y);
      const flooded = tileIsFlooded(state, x, y);
      const hatch = !flooded && tileWillFlood(state, x, y);
      const light = lighthouseAt(state, x, y);
      const occupant = unitAt(state, x, y);
      const classes = ['tile', `elev-${elev}`];
      if (flooded) classes.push('flooded');
      if (hatch) classes.push('hatch');
      if (reachable.has(key(x, y))) classes.push('reachable');
      if (attackTiles.has(key(x, y)) && occupant && occupant.side === 'foe') classes.push('attackable');
      else if (attackTiles.has(key(x, y)) && !flooded) classes.push('in-range');
      if (teleTargets.has(key(x, y))) classes.push('tele-target');
      if (teleDests.has(key(x, y))) classes.push('tele-dest');
      if (ui.cursor.x === x && ui.cursor.y === y) classes.push('cursor');
      if (ui.hover && ui.hover.x === x && ui.hover.y === y) classes.push('hover');
      const contested = light && !light.locked && lighthouseContested(state, light);
      cells.push(`<button type="button" class="${classes.join(' ')}" data-x="${x}" data-y="${y}"
          aria-label="tile ${x},${y} ${elev}${flooded ? ' flooded' : ''}${hatch ? ' floods next phase' : ''}">
        <span class="elev-letter">${elev}</span>
        ${hatch ? '<span class="hatch-mark">≋</span>' : ''}
        ${teleTargets.has(key(x, y)) ? '<span class="tele-mark" title="Telegraphed strike lands here">✕</span>' : ''}
        ${teleDests.has(key(x, y)) ? '<span class="tele-dest-mark" title="A foe will move here">➤</span>' : ''}
        ${light ? `<span class="lighthouse ${light.locked ? 'lit' : ''}">${lighthouseSvg(light.locked)}<b>${light.id}${light.locked ? ' ✓' : contested ? ' ⚠' : ''}</b></span>` : ''}
        ${occupant ? unitFigure(occupant, state) : ''}
      </button>`);
    }
  }
  return `<div class="board cols-${width}" role="grid" aria-label="${map.name} board">${cells.join('')}</div>`;
}

export function boardLegend() {
  return `<div class="legend">
    <span><i class="sw elev-H"></i>H high — never floods, blocks shots</span>
    <span><i class="sw elev-M"></i>M mid — floods at high tide</span>
    <span><i class="sw elev-L"></i>L low — floods while rising</span>
    <span><i class="sw hatch-sw"></i>hatched = floods next phase</span>
    <span class="legend-dot">•••</span> move &nbsp;<span class="legend-cross">✕✕</span> in range
    <span class="legend-tele">✕</span> telegraphed strike — step off it
  </div>`;
}
