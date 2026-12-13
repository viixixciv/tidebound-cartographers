// main.js — wiring: input (mouse + keyboard), undo snapshots, campaign
// score across charts, sound cues and the render loop. The first screen
// is the standard chart, already playable — no menu gate.

import { isMuted, playCue, setMuted } from './audio.js';
import {
  announceTideShift, attackHero, createGame, deterministicDump,
  endPlayerTurn, lockBeacon, mapOf, moveHero, selectedUnit, unitAt,
} from './engine.js';
import { buildPreview } from './preview.js';
import { boardLegend, renderBoard } from './render-board.js';
import {
  renderActions, renderAtlas, renderBeaconStrip, renderCrewCards,
  renderEndSheet, renderFoeIntents, renderHeader, renderHelp, renderLog,
  renderMapTabs, renderPreview, renderTideTimeline, renderTurnOrder,
  renderUpgradeStrip, setMutedLabel,
} from './render-hud.js';
import { nextMapId } from './maps.js';
import { scoreBreakdown } from './engine.js';
import { shotState } from './shots.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const shot = shotState(params.get('shot'));

let state = shot ? shot.state : createGame(params.get('map') || 'standard', 1);
let campaignScore = shot ? (shot.state.campaignScore || 0) : 0;
let campaignUpgrades = shot ? [...(shot.state.upgrades || [])] : [];
const ui = {
  hover: shot ? shot.hover : null,
  cursor: shot ? shot.cursor : { x: 0, y: 4 },
  help: Boolean(shot && shot.help),
  atlas: Boolean(shot && shot.atlas),
  undoDepth: 0,
};
const undoStack = [];

function snapshot() {
  undoStack.push(JSON.stringify(state));
  if (undoStack.length > 60) undoStack.shift();
  ui.undoDepth = undoStack.length;
}

function restoreUndo() {
  const raw = undoStack.pop();
  if (!raw) return;
  state = JSON.parse(raw);
  ui.undoDepth = undoStack.length;
  playCue('select');
  render();
}

function startChart(mapId) {
  state = createGame(mapId, 1, campaignUpgrades);
  state.campaignScore = campaignScore;
  ui.atlas = false;
  undoStack.length = 0;
  ui.undoDepth = 0;
  ui.hover = null;
  ui.cursor = { x: state.units[0].x, y: state.units[0].y };
  render();
}

function floatersFromEvents() {
  const events = state.events.splice(0);
  const notes = [];
  for (const e of events) {
    if (e.type === 'damage') notes.push({ x: e.x, y: e.y, text: `-${e.amount}`, cls: 'hurt' });
    if (e.type === 'lock') { notes.push({ x: e.x, y: e.y, text: `BEACON ${e.lightId} LIT`, cls: 'good' }); playCue('lock'); }
    if (e.type === 'miss') notes.push({ x: e.x, y: e.y, text: 'MISS', cls: 'good' });
    if (e.type === 'fizzle') notes.push({ x: e.x, y: e.y, text: 'FIZZLE', cls: 'good' });
    if (e.type === 'phase') playCue('phase');
    if (e.type === 'move') playCue('move');
    if (e.type === 'attack' || e.type === 'foeattack') playCue('attack');
    if (e.type === 'end') playCue(e.status === 'won' ? 'win' : 'lose');
  }
  return notes;
}

export function render() {
  const map = mapOf(state);
  const notes = floatersFromEvents();
  const width = map.rows[0].length;
  const height = map.rows.length;
  const floaterHtml = notes.map((n) => `<span class="floater ${n.cls}" style="left:${((n.x + 0.5) / width) * 100}%;top:${((n.y + 0.2) / height) * 100}%">${n.text}</span>`).join('');
  app.innerHTML = `
    ${renderHeader(state, map)}
    ${renderTideTimeline(state)}
    <main class="layout">
      <section class="board-wrap">
        ${renderBoard(state, map, ui)}
        ${floaterHtml}
        ${renderEndSheet(state, map)}
        ${ui.atlas ? renderAtlas(state) : ''}
        ${ui.help ? renderHelp(map) : ''}
      </section>
      <aside class="side">
        ${renderBeaconStrip(state)}
        ${renderTurnOrder(state)}
        ${renderFoeIntents(state)}
        ${renderUpgradeStrip(state)}
        ${renderCrewCards(state)}
        ${renderPreview(buildPreview(state, map, ui.hover))}
        ${renderActions(state, ui)}
        ${renderLog(state)}
      </aside>
    </main>
    ${boardLegend()}
    ${renderMapTabs(state)}
    <p class="keys">Click tiles &amp; foes · arrows/WASD + Enter · Tab next crew · 1–4 select · L lock · E end turn · U undo · H help</p>`;
  document.getElementById('status').textContent =
    `Turn ${state.turn} of ${state.turnLimit}. ${state.log[state.log.length - 1]?.text || ''}`;
}

function selectUnit(unit) {
  if (!unit || unit.hp <= 0) return;
  state.selectedId = unit.id;
  ui.cursor = { x: unit.x, y: unit.y };
  playCue('select');
  render();
}

function deny(reason) {
  if (reason) {
    state.log.push({ turn: state.turn, text: `✕ ${reason}.`, tone: 'warn' });
  }
  playCue('denied');
  render();
}

// One click does the obvious thing: select a hero, strike a foe, or
// move to a dotted tile. Anything else explains itself in the log.
export function clickTile(x, y) {
  if (state.status !== 'playing') return;
  ui.cursor = { x, y };
  ui.hover = { x, y };
  const occupant = unitAt(state, x, y);
  const unit = selectedUnit(state);
  if (occupant && occupant.side === 'hero') return selectUnit(occupant);
  if (!unit) return render();
  if (occupant && occupant.side === 'foe') {
    snapshot();
    const result = attackHero(state, unit, occupant);
    if (!result.ok) { undoStack.pop(); ui.undoDepth = undoStack.length; return deny(result.reason); }
    return render();
  }
  snapshot();
  const result = moveHero(state, unit, x, y);
  if (!result.ok) { undoStack.pop(); ui.undoDepth = undoStack.length; return deny(result.reason); }
  render();
}

function doAction(action) {
  const unit = selectedUnit(state);
  if (action === 'help') { ui.help = !ui.help; return render(); }
  if (action === 'atlas') { ui.atlas = !ui.atlas; return render(); }
  if (action === 'mute') {
    setMuted(!isMuted());
    setMutedLabel(isMuted() ? '🔇 Sound off' : '🔊 Sound on');
    return render();
  }
  if (action === 'restart') return startChart(state.mapId);
  if (action === 'undo') return restoreUndo();
  if (state.status !== 'playing') return;
  if (action === 'end') {
    snapshot();
    endPlayerTurn(state);
    const ready = state.units.find((u) => u.hp > 0);
    if (ready) { state.selectedId = ready.id; ui.cursor = { x: ready.x, y: ready.y }; }
    return render();
  }
  if (!unit) return;
  snapshot();
  let result = { ok: false, reason: 'unknown action' };
  if (action === 'lock') result = lockBeacon(state, unit);
  if (action === 'shift-up') result = announceTideShift(state, unit, 1);
  if (action === 'shift-down') result = announceTideShift(state, unit, -1);
  if (!result.ok) { undoStack.pop(); ui.undoDepth = undoStack.length; return deny(result.reason); }
  render();
}

app.addEventListener('click', (event) => {
  const tile = event.target.closest('[data-x]');
  if (tile) return clickTile(Number(tile.dataset.x), Number(tile.dataset.y));
  const select = event.target.closest('[data-select]');
  if (select) return selectUnit(state.units.find((u) => u.id === Number(select.dataset.select)));
  const upgradePick = event.target.closest('[data-upgrade]');
  if (upgradePick && state.status === 'won') {
    campaignScore += scoreBreakdown(state).total;
    if (!campaignUpgrades.includes(upgradePick.dataset.upgrade)) {
      campaignUpgrades.push(upgradePick.dataset.upgrade);
    }
    const next = nextMapId(state.mapId);
    if (next) return startChart(next);
    return render();
  }
  const mapTab = event.target.closest('[data-map]');
  if (mapTab) {
    if (state.status === 'won' && mapTab.dataset.map !== state.mapId) {
      campaignScore += scoreBreakdown(state).total;
    }
    return startChart(mapTab.dataset.map);
  }
  const action = event.target.closest('[data-action]');
  if (action) return doAction(action.dataset.action);
});

app.addEventListener('pointermove', (event) => {
  const tile = event.target.closest('[data-x]');
  if (!tile) return;
  const x = Number(tile.dataset.x);
  const y = Number(tile.dataset.y);
  if (ui.hover && ui.hover.x === x && ui.hover.y === y) return;
  ui.hover = { x, y };
  render();
});

document.addEventListener('keydown', (event) => {
  const map = mapOf(state);
  const keyName = event.key.toLowerCase();
  const moves = {
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  };
  if (moves[keyName]) {
    event.preventDefault();
    ui.cursor.x = Math.min(map.rows[0].length - 1, Math.max(0, ui.cursor.x + moves[keyName][0]));
    ui.cursor.y = Math.min(map.rows.length - 1, Math.max(0, ui.cursor.y + moves[keyName][1]));
    ui.hover = { ...ui.cursor };
    return render();
  }
  if (keyName === 'enter' || keyName === ' ') {
    event.preventDefault();
    return clickTile(ui.cursor.x, ui.cursor.y);
  }
  if (keyName === 'tab') {
    event.preventDefault();
    const ready = state.units.filter((u) => u.hp > 0);
    const i = ready.findIndex((u) => u.id === state.selectedId);
    return selectUnit(ready[(i + 1) % ready.length]);
  }
  if (['1', '2', '3', '4'].includes(keyName)) return selectUnit(state.units[Number(keyName) - 1]);
  if (keyName === 'l') return doAction('lock');
  if (keyName === 'e') return doAction('end');
  if (keyName === 'u') return doAction('undo');
  if (keyName === 'h' || keyName === 'escape') return doAction('help');
});

// Deterministic state dump for graders and tests.
window.__tideboundDump = () => deterministicDump(state);
window.__tideboundState = () => state;

render();
