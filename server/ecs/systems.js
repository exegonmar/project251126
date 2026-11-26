import { query, removeComponent, hasComponent } from 'bitecs';
import { Position, MoveIntent, Collider } from './components.js';
import { world as gameMap, isWalkable, isOpaque, inBounds } from '../world/map.js';
import { computeFov } from '../../public/fov.js';

export const FOV_RADIUS = 20; // metros (tiles)

const key = (x, y) => `${x},${y}`;

// Índice espacial de ocupación: "x,y" -> eid. Se mantiene en el mundo.
export function occupy(world, eid) {
  world.occupancy.set(key(Position.x[eid], Position.y[eid]), eid);
}
export function vacate(world, eid) {
  const k = key(Position.x[eid], Position.y[eid]);
  if (world.occupancy.get(k) === eid) world.occupancy.delete(k);
}
export function isOccupied(world, x, y) {
  return world.occupancy.has(key(x, y));
}

// Aplica intenciones de movimiento con detección de colisiones.
// Devuelve la lista de entidades que se movieron.
export function movementSystem(world) {
  const moved = [];
  for (const eid of query(world, [Position, MoveIntent])) {
    const nx = Position.x[eid] + MoveIntent.dx[eid];
    const ny = Position.y[eid] + MoveIntent.dy[eid];
    removeComponent(world, eid, MoveIntent);

    if (!isWalkable(nx, ny)) continue;
    const blocker = world.occupancy.get(key(nx, ny));
    if (blocker !== undefined && blocker !== eid && hasComponent(world, blocker, Collider)) continue;

    vacate(world, eid);
    Position.x[eid] = nx;
    Position.y[eid] = ny;
    occupy(world, eid);
    moved.push(eid);
  }
  return moved;
}

// Campo de visión: world.vision guarda por eid el Set de casillas visibles (clave y*width+x).
// Se recalcula cuando el jugador se mueve o entra (los jugadores no tapan la vista).
export function updateVision(world, eid) {
  const visible = new Set(), w = gameMap.width;
  computeFov(Position.x[eid], Position.y[eid], FOV_RADIUS, isOpaque, (x, y) => {
    if (inBounds(x, y)) visible.add(y * w + x);
  });
  world.vision.set(eid, visible);
}

// ¿a ve a b? (el FOV es simétrico: equivale a que b vea a a).
export function sees(world, a, b) {
  if (Math.max(Math.abs(Position.x[a] - Position.x[b]), Math.abs(Position.y[a] - Position.y[b])) > FOV_RADIUS) return false;
  return world.vision.get(a)?.has(Position.y[b] * gameMap.width + Position.x[b]) ?? false;
}
