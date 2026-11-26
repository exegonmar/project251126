import { loadWorld, saveWorld, loadChunk, saveChunk } from '../db.js';
import { generateWorld, CHUNK, ZONE } from './generate.js';
import { generateChunk, indexFeatures } from './chunk.js';
import { TILES } from './tiles.js';

export { CHUNK };

// Mundo en memoria; se rellena con ensureWorld() al arrancar. Los tiles viven en chunks (getChunk).
export const world = { seed: 0, width: 0, height: 0, spawn: { x: 0, y: 0 } };

const CACHE_MAX = 4096; // chunks en memoria (4 KB cada uno ≈ 16 MB)
const cache = new Map(); // clave numérica -> Uint8Array; el orden del Map sirve de LRU
let ctx = null;          // datos para generar chunks (ver chunk.js)

// Caminable por código de carácter del tile.
const WALK = new Uint8Array(128);
for (const [id, t] of Object.entries(TILES)) WALK[id.charCodeAt(0)] = t.walkable ? 1 : 0;

// Carga el mundo de la DB; si no existe, lo genera con los valores por defecto y lo guarda.
export function ensureWorld() {
  let w = loadWorld();
  if (!w) {
    const seed = (Math.random() * 2 ** 31) | 0;
    console.log(`No hay mundo: generando (seed=${seed})...`);
    w = generateWorld(seed);
    saveWorld(w);
  }
  Object.assign(world, { seed: w.seed, width: w.width, height: w.height, spawn: w.spawn });
  ctx = {
    seed: w.seed, macro: w.macro, mw: w.width / ZONE, mh: w.height / ZONE,
    volcanoes: w.features.volcanoes, ...indexFeatures(w.features),
  };
  cache.clear();
  console.log(`Mundo ${w.width}x${w.height} m (seed=${w.seed})`);
}

// Chunk (cx, cy): memoria -> DB -> se genera y se guarda.
export function getChunk(cx, cy) {
  const k = cy * 65536 + cx;
  let c = cache.get(k);
  if (c) {
    cache.delete(k); // refresca su posición en el LRU
  } else {
    c = loadChunk(cx, cy);
    if (!c) {
      c = generateChunk(ctx, cx, cy);
      saveChunk(cx, cy, c);
    }
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  }
  cache.set(k, c);
  return c;
}

export function isWalkable(x, y) {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return false;
  const c = getChunk(Math.floor(x / CHUNK), Math.floor(y / CHUNK));
  return WALK[c[(y % CHUNK) * CHUNK + (x % CHUNK)]] === 1;
}

// Busca una casilla libre cerca del spawn del mundo.
export function findSpawn(isOccupied) {
  const { x: sx, y: sy } = world.spawn;
  for (let r = 0; r < Math.max(world.width, world.height); r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; // solo el anillo nuevo
        const x = sx + dx, y = sy + dy;
        if (isWalkable(x, y) && !isOccupied(x, y)) return { x, y };
      }
    }
  }
  return null;
}
