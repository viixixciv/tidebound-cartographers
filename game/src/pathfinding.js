// pathfinding.js — grid movement (BFS, 4-directional) and line of sight.
// Movement costs 1 per tile, no diagonals. A shot at range 2+ needs a
// clear line: only the interior of a high-ground (H) tile blocks it;
// grazing a corner or an edge does not.

import { elevationAt, mapHeight, mapWidth, tileFlooded } from './maps.js';

// Fixed neighbour order keeps every BFS tie deterministic.
export const NEIGHBOURS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function key(x, y) {
  return `${x},${y}`;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function inBoard(map, x, y) {
  return x >= 0 && y >= 0 && x < mapWidth(map) && y < mapHeight(map);
}

export function isDry(map, phaseId, x, y) {
  const elev = elevationAt(map, x, y);
  return elev !== null && !tileFlooded(elev, phaseId);
}

// BFS distances and parents from (sx,sy). `blocked(x,y)` marks tiles that
// cannot be entered; the start tile is always allowed.
export function bfsField(map, phaseId, sx, sy, blocked) {
  const dist = new Map([[key(sx, sy), 0]]);
  const parent = new Map();
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift();
    const d = dist.get(key(x, y));
    for (const [dx, dy] of NEIGHBOURS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inBoard(map, nx, ny) || dist.has(key(nx, ny))) continue;
      if (!isDry(map, phaseId, nx, ny) || blocked(nx, ny)) continue;
      dist.set(key(nx, ny), d + 1);
      parent.set(key(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  return { dist, parent };
}

export function pathFromField(field, sx, sy, tx, ty) {
  if (!field.dist.has(key(tx, ty))) return null;
  const path = [[tx, ty]];
  let [x, y] = [tx, ty];
  while (x !== sx || y !== sy) {
    const prev = field.parent.get(key(x, y));
    if (!prev) return null;
    [x, y] = prev;
    path.push([x, y]);
  }
  return path.reverse();
}

// Tiles a unit may end its move on, with the step cost of each.
export function reachableTiles(map, phaseId, unit, blocked, occupied) {
  const field = bfsField(map, phaseId, unit.x, unit.y, blocked);
  const out = new Map();
  for (const [k, d] of field.dist) {
    if (d === 0 || d > unit.move) continue;
    const [x, y] = k.split(',').map(Number);
    if (occupied(x, y)) continue;
    out.set(k, { x, y, cost: d, path: pathFromField(field, unit.x, unit.y, x, y) });
  }
  return out;
}

// Segment vs open box: does the centre-to-centre line pass through the
// interior of tile (tx,ty)? Touching an edge or corner returns false.
function segmentCrossesTileInterior(ax, ay, bx, by, tx, ty) {
  const x0 = ax + 0.5;
  const y0 = ay + 0.5;
  const dx = bx - ax;
  const dy = by - ay;
  let tMin = 0;
  let tMax = 1;
  for (const [start, delta, lo, hi] of [[x0, dx, tx, tx + 1], [y0, dy, ty, ty + 1]]) {
    if (Math.abs(delta) < 1e-12) {
      if (start <= lo || start >= hi) return false;
    } else {
      let t1 = (lo - start) / delta;
      let t2 = (hi - start) / delta;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin >= tMax) return false;
    }
  }
  return tMax - tMin > 1e-9;
}

// The high-ground tile blocking a shot, or null when the line is clear.
// Endpoint tiles, mid/low ground and units never block.
export function lineOfSightBlocker(map, ax, ay, bx, by) {
  for (let y = 0; y < mapHeight(map); y += 1) {
    for (let x = 0; x < mapWidth(map); x += 1) {
      if ((x === ax && y === ay) || (x === bx && y === by)) continue;
      if (elevationAt(map, x, y) !== 'H') continue;
      if (segmentCrossesTileInterior(ax, ay, bx, by, x, y)) return { x, y };
    }
  }
  return null;
}

export function hasLineOfSight(map, ax, ay, bx, by) {
  return lineOfSightBlocker(map, ax, ay, bx, by) === null;
}

// Why a shot from `unit` at tile (tx,ty) fails, or null when it can fire.
export function shotFailure(map, unit, tx, ty) {
  const dist = manhattan(unit.x, unit.y, tx, ty);
  if (dist < unit.rangeMin) return `too close — ${unit.name} needs range ${unit.rangeMin}–${unit.rangeMax}, target is ${dist} away`;
  if (dist > unit.rangeMax) return `out of range — ${unit.name} reaches ${unit.rangeMax}, target is ${dist} away`;
  if (dist > 1) {
    const blocker = lineOfSightBlocker(map, unit.x, unit.y, tx, ty);
    if (blocker) return `line blocked by high ground at ${blocker.x},${blocker.y}`;
  }
  return null;
}

export function canShootTile(map, unit, tx, ty) {
  return shotFailure(map, unit, tx, ty) === null;
}

// Nearest dry, unoccupied tile to (sx,sy) — floodwater shoves a unit
// here. Ties break by y, then x, so the result is deterministic.
export function nearestDryTile(map, phaseId, sx, sy, occupied) {
  let best = null;
  for (let y = 0; y < mapHeight(map); y += 1) {
    for (let x = 0; x < mapWidth(map); x += 1) {
      if (!isDry(map, phaseId, x, y) || occupied(x, y)) continue;
      const d = manhattan(sx, sy, x, y);
      if (!best || d < best.d) best = { x, y, d };
    }
  }
  return best;
}
