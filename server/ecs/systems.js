import { query, removeComponent, hasComponent } from 'bitecs';
import { Position, MoveIntent, Collider } from './components.js';
import { isWalkable } from '../world/map.js';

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
