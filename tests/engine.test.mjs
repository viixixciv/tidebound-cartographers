// engine.test.mjs — rules, winnability and determinism, run with
// `node --test tests/`. The split-crew policy below is the acceptance
// trace: the standard chart must be winnable, but not before turn 6.

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  announceTideShift, attackHero, attackPreview, canLock, checkEnd, createGame,
  declareTelegraphs,
  deterministicDump, endPlayerTurn, heroReachable, lighthouseContested,
  lockBeacon, lockedCount, moveHero, positionalDamage, scoreBreakdown,
} from '../game/src/engine.js';
import { MAPS, elevationCounts, mapById } from '../game/src/maps.js';
import { upgradeOffer } from '../game/src/upgrades.js';
import { hasLineOfSight, manhattan } from '../game/src/pathfinding.js';

test('standard chart matches the locked blueprint counts', () => {
  assert.deepEqual(elevationCounts(mapById('standard')), { H: 21, M: 24, L: 19 });
  const s = createGame('standard');
  assert.equal(s.units.length, 4);
  assert.equal(s.enemies.length, 6);
  assert.equal(s.enemies.reduce((sum, e) => sum + e.maxHp, 0), 26);
  assert.equal(s.turnLimit, 10);
  for (const light of s.lighthouses) assert.equal(lighthouseContested(s, light), true);
});

test('telegraphs are declared from turn 1 with a destination', () => {
  const s = createGame('standard');
  for (const foe of s.enemies) assert.ok(foe.tele && foe.tele.dest);
});

test('line of sight: high-ground interior blocks, grazing does not', () => {
  const map = mapById('standard');
  assert.equal(hasLineOfSight(map, 0, 0, 4, 0), false); // H at 1,0 in the way
  assert.equal(hasLineOfSight(map, 4, 2, 6, 2), true); // over M/L only
});

test('preview names exact damage, counter and shove outcome', () => {
  const s = createGame('standard');
  const warden = s.units.find((u) => u.kind === 'warden');
  const bulwark = s.enemies.find((e) => e.kind === 'bulwark');
  warden.x = 5; warden.y = 4; // high ground, striking down at the guard
  const p = attackPreview(s, warden, bulwark);
  assert.equal(p.ok, true);
  assert.equal(p.dmg.base, 2);
  assert.equal(p.dmg.highGround, 1);
  assert.equal(p.dmg.total, 3);
  assert.deepEqual([p.push.x, p.push.y], [7, 4]);
  assert.equal(p.opensBeacon, 'B');
  const result = attackHero(s, warden, bulwark);
  assert.equal(result.ok, true);
  assert.equal(bulwark.hp, 5);
  assert.equal(lighthouseContested(s, s.lighthouses[1]), false);
});

test('contested beacon refuses to lock and says why', () => {
  const s = createGame('standard');
  const surveyor = s.units[0];
  surveyor.x = 5; surveyor.y = 4; // beacon B, bulwark beside it
  const result = lockBeacon(s, surveyor);
  assert.equal(result.ok, false);
  assert.match(result.reason, /contested/);
});

test('locking lights the beacon and holds the phase once per cycle', () => {
  const s = createGame('standard');
  const surveyor = s.units[0];
  surveyor.x = 6; surveyor.y = 7; // beacon C
  s.enemies.forEach((e) => { if (manhattan(e.x, e.y, 6, 7) === 1) e.hp = 0; });
  const timerBefore = s.phaseTimer;
  assert.equal(lockBeacon(s, surveyor).ok, true);
  assert.equal(lockedCount(s), 1);
  assert.equal(s.phaseTimer, timerBefore + 1);
  assert.equal(surveyor.actLeft, false);
  assert.equal(surveyor.moveLeft, true); // Surveyor may still move
});

test('tide shift announces, cools down and lands two turns later', () => {
  const s = createGame('standard');
  const caller = s.units.find((u) => u.kind === 'tidecaller');
  assert.equal(announceTideShift(s, caller, -1).ok, true);
  assert.equal(s.pendingShift.applyTurn, 3);
  assert.equal(announceTideShift(s, caller, 1).ok, false);
  endPlayerTurn(s);
  endPlayerTurn(s);
  assert.equal(s.turn, 3);
  assert.equal(s.pendingShift, null);
});

test('floodwater shoves a unit caught on newly flooded ground', () => {
  const s = createGame('standard');
  const surveyor = s.units[0];
  surveyor.x = 3; surveyor.y = 0; // L tile, floods when rising arrives
  s.enemies.forEach((e) => { e.hp = 0; e.tele = null; }); // isolate the flood rule
  endPlayerTurn(s); // turn 2, still low
  endPlayerTurn(s); // turn 3, rising: L floods
  assert.equal(s.phaseId, 'rising');
  assert.ok(!(surveyor.x === 3 && surveyor.y === 0));
  assert.ok(s.damageTaken >= 1);
});

test('deterministic dump is stable for the same seed and actions', () => {
  const a = createGame('standard', 7);
  const b = createGame('standard', 7);
  endPlayerTurn(a);
  endPlayerTurn(b);
  assert.deepEqual(deterministicDump(a), deterministicDump(b));
});

test('score formula: beacons, survivors, speed, damage', () => {
  const s = createGame('standard');
  s.lighthouses.forEach((l) => { l.locked = true; });
  s.status = 'won';
  s.turn = 9;
  s.damageTaken = 11;
  assert.equal(scoreBreakdown(s).total, 3000 + 600 + 50 - 275);
});

// Split-crew acceptance policy: Surveyor+Tidecaller take C, Warden+
// Ranger take B, then whoever is free converges on A; step off
// telegraphed tiles; strike contesting guards first.
function splitCrewPolicy() {
  const s = createGame('standard');
  const assign = { surveyor: 'C', tidecaller: 'C', warden: 'B', ranger: 'B' };
  while (s.status === 'playing') {
    const tele = new Set(
      s.enemies.filter((e) => e.hp > 0 && e.tele?.target)
        .map((e) => `${e.tele.target.x},${e.tele.target.y}`),
    );
    for (const u of s.units) {
      if (u.hp <= 0) continue;
      if (canLock(s, u)) { lockBeacon(s, u); continue; }
      const light = s.lighthouses.find((l) => l.id === assign[u.kind] && !l.locked)
        || s.lighthouses.find((l) => !l.locked);
      if (!light) break;
      const foes = s.enemies.filter((e) => e.hp > 0).sort((a, b) => {
        const ca = manhattan(a.x, a.y, light.x, light.y) === 1 ? 0 : 1;
        const cb = manhattan(b.x, b.y, light.x, light.y) === 1 ? 0 : 1;
        return ca - cb || a.hp - b.hp;
      });
      for (const f of foes) if (attackPreview(s, u, f).ok) { attackHero(s, u, f); break; }
      if (canLock(s, u)) { lockBeacon(s, u); continue; }
      const reach = [...heroReachable(s, u).values()];
      const score = (t) => manhattan(t.x, t.y, light.x, light.y) * 10
        + (tele.has(`${t.x},${t.y}`) ? 25 : 0)
        + s.enemies.filter((e) => e.hp > 0 && manhattan(t.x, t.y, e.x, e.y) === 1).length * 3;
      reach.sort((a, b) => score(a) - score(b));
      if (reach.length && score(reach[0]) < score(u)) moveHero(s, u, reach[0].x, reach[0].y);
      else if (tele.has(`${u.x},${u.y}`)) {
        const safe = reach.filter((t) => !tele.has(`${t.x},${t.y}`));
        if (safe.length) moveHero(s, u, safe[0].x, safe[0].y);
      }
      if (canLock(s, u)) { lockBeacon(s, u); continue; }
      if (u.actLeft) {
        for (const f of s.enemies.filter((e) => e.hp > 0).sort((a, b) => a.hp - b.hp)) {
          if (attackPreview(s, u, f).ok) { attackHero(s, u, f); break; }
        }
      }
      if (canLock(s, u)) lockBeacon(s, u);
    }
    if (s.status === 'playing') endPlayerTurn(s);
  }
  return s;
}

test('acceptance trace: standard chart winnable, not before turn 6', () => {
  const s = splitCrewPolicy();
  assert.equal(s.status, 'won');
  assert.ok(s.turn >= 6 && s.turn <= 10, `won on turn ${s.turn}`);
});

test('idle crew loses: the chart ends and foes punish standing still', () => {
  const s = createGame('standard');
  while (s.status === 'playing') endPlayerTurn(s);
  assert.equal(s.status, 'lost');
});

test('all six campaign charts initialise legally, guards contesting', () => {
  assert.equal(MAPS.length, 6);
  for (const map of MAPS) {
    const s = createGame(map.id);
    assert.equal(s.units.length, 4);
    assert.ok(s.enemies.length >= 3);
    assert.ok(s.lighthouses.length >= 2);
    for (const light of s.lighthouses) assert.equal(lighthouseContested(s, light), true, `${map.id} beacon ${light.id}`);
    for (const foe of s.enemies) assert.ok(foe.tele && foe.tele.dest);
  }
});

test('positional damage: crossfire and guard bonus stack in preview', () => {
  const s = createGame('standard', 1, ['sharp-charts']);
  const warden = s.units.find((u) => u.kind === 'warden');
  const ranger = s.units.find((u) => u.kind === 'ranger');
  const bulwark = s.enemies.find((e) => e.kind === 'bulwark');
  warden.x = 5; warden.y = 4; // H, beside beacon B
  ranger.x = 6; ranger.y = 3; // also beside the bulwark: crossfire
  const dmg = positionalDamage(s, warden, bulwark);
  assert.equal(dmg.highGround, 1);
  assert.equal(dmg.crossfire, 1);
  assert.equal(dmg.guard, 1);
  assert.equal(dmg.total, 2 + 1 + 1 + 1);
});

test('campaign upgrades apply and offers skip owned ones', () => {
  const s = createGame('gale', 1, ['swift-boots', 'iron-rations', 'tide-charm']);
  assert.equal(s.units.find((u) => u.kind === 'surveyor').move, 4);
  assert.equal(s.units.find((u) => u.kind === 'warden').maxHp, 12);
  assert.equal(s.tokens, 1);
  const offer = upgradeOffer(1, ['swift-boots']);
  assert.equal(offer.length, 3);
  assert.ok(offer.every((u) => u.id !== 'swift-boots'));
});

test('leviathan boss: beacon burn, anchored shove, cross-splash, win gate', () => {
  const s = createGame('leviathan');
  const boss = s.enemies.find((e) => e.kind === 'leviathan');
  const surveyor = s.units.find((u) => u.kind === 'surveyor');
  const warden = s.units.find((u) => u.kind === 'warden');
  assert.equal(boss.hp, 30);
  // Anchored: Warden strike preview refuses the shove.
  warden.x = 5; warden.y = 4;
  const p = attackPreview(s, warden, boss);
  assert.equal(p.push.ok, false);
  assert.match(p.push.reason, /anchored/);
  // Beacon burn: light A, boss 30 -> 22.
  surveyor.x = 6; surveyor.y = 0;
  s.enemies.find((e) => e.kind === 'skitter').x = 0;
  s.enemies.find((e) => e.kind === 'skitter').y = 0;
  assert.equal(lockBeacon(s, surveyor).ok, true);
  assert.equal(boss.hp, 22);
  // Cross-splash telegraph covers target + orthogonal neighbours.
  surveyor.x = 5; surveyor.y = 5;
  const ranger = s.units.find((u) => u.kind === 'ranger');
  ranger.x = 6; ranger.y = 3;
  declareTelegraphs(s);
  assert.ok(boss.tele.splash.length >= 4);
  const hpBefore = s.units.map((u) => u.hp);
  endPlayerTurn(s);
  const hurt = s.units.filter((u, i) => u.hp < hpBefore[i]);
  assert.ok(hurt.length >= 2, 'cross-splash hurts clustered crew');
  // Win gate: all beacons lit is not enough while the boss lives.
  const s2 = createGame('leviathan');
  s2.lighthouses.forEach((l) => { l.locked = true; });
  checkEnd(s2);
  assert.equal(s2.status, 'playing');
  s2.enemies.find((e) => e.kind === 'leviathan').hp = 0;
  checkEnd(s2);
  assert.equal(s2.status, 'won');
});
