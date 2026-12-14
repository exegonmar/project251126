// Efectos de los vehículos y muebles arrastrados: guardar, carga, filas de embarcaciones.
// Arquitectura, fase 4 (#39): código movido tal cual desde game.js.
import { query } from 'bitecs';
import * as db from '../db.js';
import { Furniture, Position, Vehicle } from '../ecs/components.js';
import { freeTileNear, isDragged, isOccupied, mainOf, piecesOf, pileAt, spawnFurniture, spawnVehicle } from '../ecs/systems.js';
import { changeTile, chests, despawn } from '../game.js';
import { WATER } from '../rules/traits.js';
import { VEHICLES } from '../rules/vehicles.js';
import { isWalkable, tileAt } from '../world/map.js';
import { TILES } from '../world/tiles.js';
import { chestAt, locks, place, setIntegrity, setLock, setOwner } from './items.js';
import { world } from './state.js';

// Vehículos: cambió la carga de v (mirar la muestra; quien lo empuja ve su peso en la barra y en su carga).
export function cargoChanged(v) {
  world.dirty.add(v);
  if (Vehicle.by[v] >= 0) world.dirtySelf.add(Vehicle.by[v]);
}

// Crea un vehículo nuevo (fabricado o /vehiculo) en una casilla transitable y libre cerca de (x, y): su fila en la tabla
// `vehicles` y su entidad. owner = id de personaje (0 = nadie). Devuelve el eid o null si no hay sitio.
// Uno de varias piezas (carreta, embarcaciones) necesita además casillas libres en fila detrás (rowSpots).
export function newVehicle(kind, x, y, owner = 0) {
  const free = (tx, ty) => afloat(kind, tx, ty) && !isOccupied(world, tx, ty) && pileAt(world, tx, ty) === undefined;
  const n = VEHICLES[kind].segments ?? 1;
  const at = freeTileNear(world, x, y, 4, (tx, ty) => free(tx, ty) && !!rowSpots(tx, ty, n, free));
  if (!at) return null;
  const rest = rowSpots(at.x, at.y, n, free);
  return spawnVehicle(world, kind, at.x, at.y, db.createVehicle(kind, owner, at.x, at.y, rest), owner, [], rest);
}
// Las casillas de las piezas 2..n detrás de (x, y), cada una vecina (en cruz) de la anterior y libre (ok), sin repetir: primero
// en línea recta y, si no hay, como se pueda. [] para una pieza; null si no caben.
export function rowSpots(x, y, n, ok) {
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [dx, dy] of steps) {
    const line = Array.from({ length: n - 1 }, (_, i) => [x + dx * (i + 1), y + dy * (i + 1)]);
    if (line.every(([px, py]) => ok(px, py))) return line;
  }
  const out = [], used = new Set([`${x},${y}`]);
  for (let [px, py] = [x, y]; out.length < n - 1;) {
    const next = steps.map(([dx, dy]) => [px + dx, py + dy]).find(([qx, qy]) => !used.has(`${qx},${qy}`) && ok(qx, qy));
    if (!next) return null;
    out.push(next);
    used.add(`${next[0]},${next[1]}`);
    [px, py] = next;
  }
  return out;
}
// Dónde puede estar un vehículo: tierra transitable; una embarcación, también el agua (se arma en la orilla).
export const afloat = (kind, x, y) => isWalkable(x, y) || (!!VEHICLES[kind].boat && WATER[tileAt(x, y)] !== undefined);
// Vehículos, fase 4: levanta el mueble o estación de (x, y) como entidad (Furniture) con su dueño, su integridad y lo que tenía
// (cofre o comedero); la casilla queda en lo que deja al desmontarlo (work.into). Sus objetos siguen en la DB en (x, y) hasta que
// se asienta (si el servidor se cae mientras se arrastra, quedan ahí en el suelo).
export function liftFurniture(x, y) {
  const k = `${x},${y}`, tile = tileAt(x, y), items = chests.get(k) ?? [];
  chests.delete(k);
  const owner = world.builds.get(k) ?? null, hp = world.integrity.get(k) ?? null, lock = locks.get(k) ?? null;
  setOwner(x, y, null);
  setIntegrity(x, y, null);
  setLock(x, y, null);
  changeTile(x, y, TILES[tile].work.into);
  const f = spawnFurniture(world, x, y, tile, owner, hp, items);
  Furniture.lock[f] = lock; // cerrajería: el cofre arrastrado sigue cerrado con llave
  return f;
}
// Cada tick: el mueble que nadie arrastra vuelve a ser tile donde quedó, con su dueño, su integridad y su contenido.
export function settleFurniture() {
  for (const f of [...query(world, [Furniture])]) {
    if (isDragged(world, f)) continue;
    const x = Position.x[f], y = Position.y[f], tile = Furniture.tile[f], items = Furniture.items[f], owner = Furniture.owner[f], hp = Furniture.hp[f], lock = Furniture.lock[f];
    despawn(f);
    place(x, y, tile, owner);
    if (lock) setLock(x, y, lock);
    if (TILES[tile].chest && items.length) {
      chestAt(x, y).push(...items);
      db.groundItems(items.map((i) => i.id), x, y);
    }
    if (hp !== null) setIntegrity(x, y, hp);
  }
}

// Guarda la posición del vehículo v (todas sus piezas: la carreta, las embarcaciones).
export function saveVehicle(v) {
  const m = mainOf(v);
  if (Vehicle.id[m]) db.moveVehicle(Vehicle.id[m], Position.x[m], Position.y[m], piecesOf(world, m).slice(1).map((p) => [Position.x[p], Position.y[p]]));
}
