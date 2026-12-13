// render-hud.js — everything around the board: objective banner, tide
// timeline, turn-order strip, crew cards, preview panel, event log and
// the end-of-map score sheet (board still visible behind it).

import { classOf, rangeLabel } from './classes.js';
import {
  canLock, lighthouseContested, lockedCount, runningScore, scoreBreakdown,
  selectedUnit, tideTimeline, turnsUntilFlood,
} from './engine.js';
import { iconSvg } from './icons.js';
import { MAPS, phaseById } from './maps.js';

export function renderHeader(state, map) {
  const phase = phaseById(state.phaseId);
  const lit = lockedCount(state);
  const floodIn = turnsUntilFlood(state, 'M');
  return `<header class="topbar">
    <div class="title-block">
      <h1>TIDEBOUND <span>CARTOGRAPHERS</span></h1>
      <p>${map.name} · ${map.subtitle}</p>
    </div>
    <div class="objective">
      <strong>Objective: light ${lit}/${state.lighthouses.length} beacons</strong>
      <span>Defeat or shove each guard, then lock the beacon. Map ends turn ${state.turnLimit}.</span>
    </div>
    <div class="turn-clock">
      <strong>Turn ${Math.min(state.turn, state.turnLimit)}/${state.turnLimit}</strong>
      <span>${phase.icon} ${phase.name} · ${state.phaseTimer} left${floodIn ? ` · mid-shore floods in ${floodIn}` : ''}</span>
      <span>Score ${runningScore(state)}${state.campaignScore ? ` · campaign ${state.campaignScore}` : ''}</span>
    </div>
  </header>`;
}

export function renderTideTimeline(state) {
  const cells = tideTimeline(state).map(({ turn, phaseId, current }) => {
    const phase = phaseById(phaseId);
    return `<span class="tide-cell phase-${phaseId}${current ? ' current' : ''}" title="Turn ${turn}: ${phase.name}">
      <b>${turn}</b><i>${phase.icon}</i></span>`;
  }).join('');
  const shift = state.pendingShift
    ? `<span class="shift-note">Tide shift ${state.pendingShift.delta > 0 ? '+1' : '−1'} lands turn ${state.pendingShift.applyTurn}</span>`
    : '';
  const tokens = state.tokens ? `<span class="shift-note">${state.tokens} hold token stored</span>` : '';
  return `<div class="tide-timeline" aria-label="Tide timeline">
    <span class="tide-label">TIDE</span>${cells}${shift}${tokens}</div>`;
}

// Phase order, left to right: the four cartographers act in any order,
// then foes execute their telegraphs in the order shown.
export function renderTurnOrder(state) {
  const heroChips = state.units.map((u) => {
    const cls = classOf(u.kind);
    const stateClass = u.hp <= 0 ? 'down' : (!u.moveLeft && !u.actLeft ? 'spent' : 'ready');
    return `<span class="order-chip hero ${stateClass}${u.id === state.selectedId ? ' active' : ''}" title="${u.name}">
      ${iconSvg(u.kind, cls.color)}<b>${u.name.slice(0, 4).toUpperCase()}</b></span>`;
  }).join('');
  const foeChips = state.enemies.map((u) => {
    const cls = classOf(u.kind);
    return `<span class="order-chip foe ${u.hp <= 0 ? 'down' : ''}" title="${u.name} executes its telegraph in this order">
      ${iconSvg(u.kind, cls.color)}<b>${u.name.slice(0, 4).toUpperCase()}</b></span>`;
  }).join('');
  return `<div class="turn-order" aria-label="Turn order">
    <span class="order-label">YOUR CREW — any order</span>${heroChips}
    <span class="order-arrow">➜ then foes strike their ✕ tiles</span>${foeChips}</div>`;
}

export function renderCrewCards(state) {
  return `<div class="crew-cards">${state.units.map((u) => {
    const cls = classOf(u.kind);
    return `<button type="button" class="crew-card${u.id === state.selectedId ? ' active' : ''}${u.hp <= 0 ? ' down' : ''}"
        data-select="${u.id}" ${u.hp <= 0 ? 'disabled' : ''}>
      <span class="crew-icon">${iconSvg(u.kind, cls.color)}</span>
      <span class="crew-text"><b>${u.name}</b>
      <small>move ${u.move} · rng ${rangeLabel(cls)} · dmg ${u.dmg}${cls.counter ? ` (+1 vs ${classOf(cls.counter).name})` : ''}</small>
      <small>HP ${Math.max(0, u.hp)}/${u.maxHp} · ${u.moveLeft ? '● move' : '○ move'} ${u.actLeft ? '● act' : '○ act'}</small></span>
    </button>`;
  }).join('')}</div>`;
}

export function renderPreview(preview) {
  return `<section class="preview" aria-live="polite">
    <h2>${preview.title}</h2>
    ${preview.lines.map((line) => `<p>${line}</p>`).join('')}
  </section>`;
}

export function renderActions(state, ui) {
  const unit = selectedUnit(state);
  const lockReady = unit && canLock(state, unit);
  const tideReady = unit && unit.kind === 'tidecaller' && unit.actLeft
    && state.tideCooldown === 0 && !state.pendingShift;
  return `<div class="actions">
    <button type="button" data-action="lock" ${lockReady ? '' : 'disabled'}>🔒 Lock beacon (L)</button>
    <button type="button" data-action="shift-down" ${tideReady ? '' : 'disabled'}>≋ Tide −1</button>
    <button type="button" data-action="shift-up" ${tideReady ? '' : 'disabled'}>≋ Tide +1</button>
    <button type="button" data-action="undo" ${ui.undoDepth ? '' : 'disabled'}>↩ Undo</button>
    <button type="button" data-action="end" class="end-turn">End turn ➜ foes strike (E)</button>
  </div>`;
}

export function renderMapTabs(state) {
  return `<nav class="map-tabs" aria-label="Charts">
    ${MAPS.map((m) => `<button type="button" data-map="${m.id}" class="${m.id === state.mapId ? 'active' : ''}">
      ${m.id === 'standard' ? '1 · Standard 8×8' : m.id === 'tutorial' ? '2 · Tutorial 6×6' : '3 · Extreme 8×8'}</button>`).join('')}
    <button type="button" data-action="restart">↻ Restart chart</button>
    <button type="button" data-action="help">? How to play (H)</button>
    <button type="button" data-action="mute">${uiMutedLabel()}</button>
  </nav>`;
}

let mutedLabel = '🔊 Sound on';
export function setMutedLabel(label) {
  mutedLabel = label;
}
function uiMutedLabel() {
  return mutedLabel;
}

export function renderLog(state) {
  const rows = state.log.slice(-5).map(
    (entry) => `<p class="log-${entry.tone || 'plain'}"><b>T${entry.turn}</b> ${entry.text}</p>`,
  ).join('');
  return `<section class="log" aria-label="Event log">${rows}</section>`;
}

export function renderBeaconStrip(state) {
  return `<div class="beacon-strip">${state.lighthouses.map((l) => {
    const contested = !l.locked && lighthouseContested(state, l);
    return `<span class="beacon-chip ${l.locked ? 'lit' : contested ? 'contested' : ''}">
      Beacon ${l.id} ${l.locked ? '✓ LIT' : contested ? '⚠ CONTESTED' : '○ dark'}</span>`;
  }).join('')}</div>`;
}

export function renderEndSheet(state, map) {
  if (state.status === 'playing') return '';
  const score = scoreBreakdown(state);
  const won = state.status === 'won';
  const foesLeft = state.enemies.filter((e) => e.hp > 0).length;
  return `<div class="end-sheet" role="dialog" aria-label="Map complete">
    <h2>${won ? '🗺 MAP COMPLETE — every beacon lit' : '🌊 CHART LOST'}</h2>
    <p>${map.name} · ${lockedCount(state)}/${state.lighthouses.length} beacons · turn ${Math.min(state.turn, state.turnLimit)}/${state.turnLimit}
       · ${foesLeft} foe${foesLeft === 1 ? '' : 's'} still standing</p>
    <table>${score.rows.map((r) => `<tr><td>${r.label}</td><td>${r.value}</td></tr>`).join('')}
    <tr class="total"><td>Map score</td><td>${score.total}</td></tr>
    ${state.campaignScore ? `<tr><td>Campaign total</td><td>${state.campaignScore + score.total}</td></tr>` : ''}</table>
    <div class="end-buttons">
      ${won && state.mapId === 'standard' ? '<button type="button" data-map="extreme">Next chart: Extreme ➜</button>' : ''}
      ${won && state.mapId === 'tutorial' ? '<button type="button" data-map="standard">Next chart: Standard ➜</button>' : ''}
      <button type="button" data-action="restart">↻ Replay this chart</button>
    </div>
  </div>`;
}

export function renderHelp(map) {
  return `<div class="help-sheet" role="dialog" aria-label="How to play">
    <h2>How to play — Tidebound Cartographers</h2>
    <p><b>Goal.</b> ${map.briefing} A beacon cannot lock while a foe stands beside it (⚠ contested):
    defeat the guard, or let the Warden shove it away.</p>
    <ul>
      <li><b>Each turn</b> every cartographer may move once (dotted tiles) and act once, in any order:
      strike a crossed foe, lock a beacon, or shift the tide. Preview shows exact damage and every failure reason first.</li>
      <li><b>Telegraphs.</b> Foes declare their move (➤) and strike tile (✕) a full turn ahead.
      Step off the ✕ and the blow misses; shove or flood the foe and it may fizzle.</li>
      <li><b>Tide.</b> Low → Rising (L floods) → High (L+M flood) → Falling, two turns each.
      Hatched tiles flood next phase. Floodwater shoves anyone caught to dry ground for +1 damage.</li>
      <li><b>Counters.</b> Ranger +1 vs Spitter, Warden +1 vs Skitter, Tidecaller +1 vs Bulwark — and foes counter back.</li>
      <li><b>Locking.</b> Surveyor locks in one action; anyone else needs a full turn on the beacon.
      Each lit beacon holds the current phase +1 turn, once per tide cycle.</li>
      <li><b>Keys.</b> Click or arrows/WASD + Enter · Tab next crew · 1–4 select · L lock · E end turn · U undo · H help.</li>
    </ul>
    <button type="button" data-action="help">Close (H)</button>
  </div>`;
}
