// render-hud.js — everything around the board: objective banner, tide
// timeline, turn-order strip, foe-intent panel, crew cards, upgrade
// strip, preview panel, event log, campaign atlas and the end-of-map
// score sheet with its upgrade choice (board visible behind it).

import { classOf, rangeLabel } from './classes.js';
import {
  canLock, lighthouseContested, lockedCount, positionalDamage, runningScore,
  scoreBreakdown, selectedUnit, tideTimeline, turnsUntilFlood, unitAt,
} from './engine.js';
import { iconSvg } from './icons.js';
import { MAPS, chartIndex, mapTabLabel, nextMapId, phaseById } from './maps.js';
import { upgradeById, upgradeOffer } from './upgrades.js';

function bossOf(state) {
  return state.enemies.find((e) => e.kind === 'leviathan') || null;
}

function bossObjective(state, lit) {
  const boss = bossOf(state);
  if (!boss) return `<strong>Objective: light all ${state.lighthouses.length} beacons — ${lit} lit</strong>
      <span>Defeat or shove each guard, then lock the beacon.</span>`;
  return `<strong>⚠ BOSS: light ${state.lighthouses.length} beacons (−8 burn each) + rout the Leviathan — ${lit} lit, ${Math.max(0, boss.hp)}/${boss.maxHp} HP</strong>
      <span>Anchored, cannot be shoved. ✕ cross-splash: marked tile + neighbours, 4 dmg — never cluster.</span>`;
}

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
      ${bossObjective(state, lit)}
      <span>Map ends turn ${state.turnLimit}. Chart ${chartIndex(state.mapId) + 1}/${MAPS.length} of the campaign.</span>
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
  return `<div class="turn-order" aria-label="Turn order">
    <span class="order-label">YOUR CREW — any order</span>${heroChips}
    <span class="order-arrow">➜ then foes strike their ✕ tiles</span></div>`;
}

// Every foe's declared intent in one glance: where it moves, whose
// tile it strikes, and the exact damage if that hero stays put.
export function renderFoeIntents(state) {
  const alive = state.enemies.filter((e) => e.hp > 0 && e.tele);
  const strikers = alive.filter((e) => e.tele.target)
    .sort((a, b) => (b.kind === 'leviathan') - (a.kind === 'leviathan'));
  const shown = strikers.slice(0, 5);
  const rows = shown.map((foe) => {
    const cls = classOf(foe.kind);
    const tiles = foe.tele.splash || [foe.tele.target];
    const victims = state.units.filter(
      (u) => u.hp > 0 && tiles.some((t) => t.x === u.x && t.y === u.y),
    );
    const hit = victims.length
      ? victims.map((v) => `<b>${v.name.slice(0, 4).toUpperCase()} −${positionalDamage(state, foe, v).total}</b>`).join(' ')
      : '(empty — step off works)';
    const cross = foe.tele.splash ? ' ✕CROSS' : ' ✕';
    return `<span class="intent-chip${foe.kind === 'leviathan' ? ' boss' : ''}" title="${foe.name} HP ${foe.hp}/${foe.maxHp}">
      ${iconSvg(foe.kind, cls.color)}<b>${foe.name.toUpperCase()} ${foe.hp}♥</b>${cross} ${hit}</span>`;
  }).join('');
  const holding = alive.length - shown.length;
  return `<div class="foe-intents" aria-label="Enemy intents">
    <span class="order-label">FOE INTENT — step off the ✕</span>${rows}${holding > 0 ? `<span class="intent-chip holding">+${holding} holding / no strike</span>` : ''}</div>`;
}

export function renderUpgradeStrip(state) {
  const owned = (state.upgrades || []).map(upgradeById).filter(Boolean);
  const chips = owned.length
    ? owned.map((u) => `<span class="upgrade-chip" title="${u.text}">${u.icon} ${u.name}</span>`).join('')
    : '<span class="upgrade-none">none yet — win a chart, pick 1 of 3</span>';
  return `<div class="upgrade-strip" aria-label="Campaign upgrades">
    <span class="order-label">UPGRADES</span>${chips}</div>`;
}

export function renderCrewCards(state) {
  return `<div class="crew-cards">${state.units.map((u) => {
    const cls = classOf(u.kind);
    const pct = Math.max(0, Math.round((u.hp / u.maxHp) * 100));
    return `<button type="button" class="crew-card${u.id === state.selectedId ? ' active' : ''}${u.hp <= 0 ? ' down' : ''}"
        data-select="${u.id}" ${u.hp <= 0 ? 'disabled' : ''}>
      <span class="crew-icon">${iconSvg(u.kind, cls.color)}</span>
      <span class="crew-text"><b>${u.name}</b> <span class="crew-hp">HP ${Math.max(0, u.hp)}/${u.maxHp}</span>
      <span class="crew-bar"><i style="width:${pct}%;background:${cls.color}"></i></span>
      <small>${u.moveLeft ? '● move' : '○ move'} ${u.actLeft ? '● act' : '○ act'} · ${cls.ability} · dmg ${u.dmg}</small></span>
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
    ${MAPS.map((m, i) => `<button type="button" data-map="${m.id}" class="${m.id === state.mapId ? 'active' : ''}">
      ${mapTabLabel(m, i)}</button>`).join('')}
    <button type="button" data-action="atlas">🗺 Campaign atlas</button>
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
  const rows = state.log.slice(-2).map(
    (entry) => `<p class="log-${entry.tone || 'plain'}"><b>T${entry.turn}</b> ${entry.text}</p>`,
  ).join('');
  return `<section class="log" aria-label="Event log">${rows}</section>`;
}

export function renderBeaconStrip(state) {
  const boss = bossOf(state);
  const bossBar = boss ? `<div class="boss-bar">
      <span class="boss-name">⚠ LEVIATHAN</span>
      <span class="boss-track"><i style="width:${Math.max(0, Math.round((boss.hp / boss.maxHp) * 100))}%"></i></span>
      <b>${Math.max(0, boss.hp)}/${boss.maxHp} HP</b>
      <span class="boss-note">${boss.hp > 0 ? `next beacon burn −8 → ${Math.max(0, boss.hp - 8)}` : 'ROUTED ✓'}</span>
    </div>` : '';
  return `${bossBar}<div class="beacon-strip">${state.lighthouses.map((l) => {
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
    ${won && nextMapId(state.mapId) ? `<p class="upgrade-pick-label"><b>Chartwright upgrade — pick 1, it stays for every later chart:</b></p>
    <div class="upgrade-offer">${upgradeOffer(chartIndex(state.mapId), state.upgrades).map((u) => `
      <button type="button" class="upgrade-card" data-upgrade="${u.id}">
        <b>${u.icon} ${u.name}</b><small>${u.text}</small></button>`).join('')}
    </div>` : ''}
    <div class="end-buttons">
      ${won && nextMapId(state.mapId) ? `<button type="button" data-map="${nextMapId(state.mapId)}">Next chart ➜</button>` : ''}
      ${won && !nextMapId(state.mapId) ? '<span class="campaign-done">🏆 Campaign complete — all ${MAPS.length} charts lit, Leviathan routed.</span>' : ''}
      <button type="button" data-action="restart">↻ Replay this chart</button>
    </div>
  </div>`;
}

// Campaign atlas: all five charts as mini-maps with beacon/foe counts,
// the crew's upgrades, and the next upgrade offer — the whole campaign
// on one sheet, board still visible behind it.
export function renderAtlas(state) {
  const cards = MAPS.map((m, i) => {
    const cells = m.rows.map((row, y) => [...row].map((ch, x) => {
      const light = m.lighthouses.some((l) => l.x === x && l.y === y);
      const foe = m.enemies.some((e) => e.x === x && e.y === y);
      return `<i class="mini elev-${ch}${light ? ' mini-light' : ''}${foe ? ' mini-foe' : ''}">${light ? '⚑' : foe ? '✕' : ''}</i>`;
    }).join('')).join('');
    return `<div class="atlas-card${m.id === state.mapId ? ' current' : ''}">
      <b>${i + 1} · ${m.name}</b>
      <div class="mini-map" style="grid-template-columns:repeat(${m.rows[0].length},1fr)">${cells}</div>
      <small>${m.lighthouses.length} beacons · ${m.enemies.length} foes · ${m.turnLimit} turns</small>
    </div>`;
  }).join('');
  const owned = (state.upgrades || []).map(upgradeById).filter(Boolean);
  const offer = upgradeOffer(chartIndex(state.mapId), state.upgrades);
  return `<div class="atlas-sheet" role="dialog" aria-label="Campaign atlas">
    <h2>🗺 Campaign atlas — ${MAPS.length} charts, one crew, one boss</h2>
    <p>Light every beacon before the chart ends. Win a chart, pick <b>1 of 3 upgrades</b>,
    and it stays for every later chart. Campaign score so far: <b>${state.campaignScore || 0}</b>.</p>
    <div class="atlas-grid">${cards}</div>
    <p><b>Crew upgrades:</b> ${owned.length ? owned.map((u) => `${u.icon} ${u.name}`).join(' · ') : 'none yet'}</p>
    <p><b>Next offer:</b> ${offer.map((u) => `${u.icon} <b>${u.name}</b> — ${u.text}`).join(' &nbsp;|&nbsp; ')}</p>
    <button type="button" data-action="atlas">Close atlas</button>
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
      <li><b>Counters + position.</b> Ranger +1 vs Spitter, Warden +1 vs Skitter, Tidecaller +1 vs Bulwark — and foes counter back.
      Striking down from high ground is +1; an ally beside your target adds +1 crossfire. Foes earn both too.</li>
      <li><b>Campaign.</b> Six charts in order, ending in a boss chart: the Leviathan (30 HP, anchored, ✕ cross-splash for 4) burns −8 per beacon lit, so three burns (24) plus 6 strike damage rout it. Win a chart and win one and pick 1 of 3 upgrades (Swift Boots, Sharp Charts, Tide Charm…)
      that stay for every later chart. The atlas (🗺) shows the whole campaign.</li>
      <li><b>Locking.</b> Surveyor locks in one action; anyone else needs a full turn on the beacon.
      Each lit beacon holds the current phase +1 turn, once per tide cycle.</li>
      <li><b>Keys.</b> Click or arrows/WASD + Enter · Tab next crew · 1–4 select · L lock · E end turn · U undo · H help.</li>
    </ul>
    <button type="button" data-action="help">Close (H)</button>
  </div>`;
}
