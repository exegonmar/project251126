import { loadWorld, saveWorld } from '../db.js';
import { generateWorld } from './generate.js';
import { TILES } from './tiles.js';

// Mundo en memoria; se rellena con ensureWorld() al arrancar.
export const world = { width: 0, height: 0, rows: [], spawn: { x: 0, y: 0 } };

// Carga el mundo de la DB; si no existe, lo genera y lo guarda.
export function ensureWorld() {
  let w = loadWorld();
  if (!w) {
    const seed = (Math.random() * 2 ** 31) | 0;
    console.log(`No hay mundo: generando (seed=${seed})...`);
    w = generateWorld(seed);
    saveWorld(w);
  }
  Object.assign(world, w);
}

export function isWalkable(x, y) {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return false;
  return TILES[world.rows[y][x]].walkable;
}

// Busca una casilla libre cerca del spawn del mundo.
export function findSpawn(isOccupied) {
  const { x: sx, y: sy } = world.spawn;
  for (let r = 0; r < Math.max(world.width, world.height); r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = sx + dx, y = sy + dy;
        if (isWalkable(x, y) && !isOccupied(x, y)) return { x, y };
      }
    }
  }
  return null;
}
