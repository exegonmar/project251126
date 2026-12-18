import { loadWorld, saveWorld, loadChunk, saveChunk } from '../db.js';
import { generateWorld, CHUNK, ZONE } from './generate.js';
import { generateChunk, indexFeatures, baseOf } from './chunk.js';
import { TILES } from './tiles.js';
import { arenaChunk, ARENA_SIZE, ARENA_SPAWN, ARENA_TOWN, ARENA_HERMIT, ARENA_LAIR, ARENA_CAVE, ARENA_VILLAGE, ARENA_LUMBER, ARENA_CRYPT, ARENA_STILTS, ARENA_NEST, ARENA_RUSTIC, ARENA_LUMBER1 } from './arena.js';
import { inTownRect } from './town.js';
import { inHermitRect } from './hermitage.js';
import { inLairRect, LAIRS } from './lairs.js';

export { CHUNK };
// Modo arena (`npm run arena`): mundo fijo de ARENA_SIZE² sin generador ni world_meta.
export const ARENA = process.env.ARENA === '1';

// Mundo en memoria; se rellena con ensureWorld() al arrancar. Los tiles viven en chunks (getChunk).
// town = ciudad de arranque ({x, y}: esquina del plano de world/town.js) o null (mundo viejo, generado sin ciudad).
// hermits = ermitas ([{x, y}, …], world/hermitage.js); vacío en un mundo generado antes de la fase 2 de muerte y resurrección.
// lairs = guaridas de monstruos ([{id, x, y, kind, tier, b, door?}], world/lairs.js; épica #70); vacío en un mundo generado antes.
// El `kind` de cada una puede cambiar al repoblarse (game/lairs.js lo pisa con el de la tabla `lairs`).
export const world = { seed: 0, width: 0, height: 0, spawn: { x: 0, y: 0 }, town: null, hermits: [], lairs: [] };

const CACHE_MAX = 4096; // chunks en memoria (4 KB cada uno ≈ 16 MB)
const cache = new Map(); // clave numérica -> Uint8Array; el orden del Map sirve de LRU
let ctx = null;          // datos para generar chunks (ver chunk.js)

// Caminable / opaco por código de carácter del tile (0–255: hay ids CP437 ≥ 128, ver tiles.js).
const WALK = new Uint8Array(256), OPAQUE = new Uint8Array(256);
for (const [id, t] of Object.entries(TILES)) {
  WALK[id.charCodeAt(0)] = t.walkable ? 1 : 0;
  OPAQUE[id.charCodeAt(0)] = t.opaque ? 1 : 0;
}

// Carga el mundo de la DB; si no existe, lo genera con los valores por defecto y lo guarda.
export function ensureWorld() {
  if (ARENA) {
    Object.assign(world, { seed: 0, width: ARENA_SIZE, height: ARENA_SIZE, spawn: ARENA_SPAWN, town: ARENA_TOWN, hermits: [ARENA_HERMIT], lairs: [{ ...ARENA_LAIR }, { ...ARENA_CAVE }, { ...ARENA_VILLAGE }, { ...ARENA_LUMBER }, { ...ARENA_CRYPT }, { ...ARENA_STILTS }, { ...ARENA_NEST }, { ...ARENA_RUSTIC }, { ...ARENA_LUMBER1 }] });
    cache.clear();
    console.log(`Arena ${ARENA_SIZE}x${ARENA_SIZE} m`);
    return;
  }
  let w = loadWorld();
  if (!w) {
    const seed = (Math.random() * 2 ** 31) | 0;
    console.log(`No hay mundo: generando (seed=${seed})...`);
    w = generateWorld(seed);
    saveWorld(w);
  }
  Object.assign(world, { seed: w.seed, width: w.width, height: w.height, spawn: w.spawn, town: w.features.town ?? null,
    hermits: w.features.hermits ?? [], lairs: (w.features.lairs ?? []).map((l) => ({ ...l })) });
  ctx = {
    seed: w.seed, macro: w.macro, mw: w.width / ZONE, mh: w.height / ZONE,
    volcanoes: w.features.volcanoes, town: world.town, hermits: world.hermits, lairs: world.lairs, ...indexFeatures(w.features),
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
      c = ARENA ? arenaChunk(cx, cy) : generateChunk(ctx, cx, cy);
      saveChunk(cx, cy, c);
    }
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  }
  cache.set(k, c);
  return c;
}

export const inBounds = (x, y) => x >= 0 && y >= 0 && x < world.width && y < world.height;

// Código del tile en (x, y); asume coordenadas dentro del mundo.
function tileCode(x, y) {
  return getChunk(Math.floor(x / CHUNK), Math.floor(y / CHUNK))[(y % CHUNK) * CHUNK + (x % CHUNK)];
}

// Id (1 carácter) del tile en (x, y), o undefined fuera del mundo.
export const tileAt = (x, y) => (inBounds(x, y) ? String.fromCharCode(tileCode(x, y)) : undefined);

// Cambia un tile en caliente (oficios) y guarda su chunk. Solo desde game.js (escribe en la DB);
// avisar a los clientes es cosa de quien lo llama.
export function setTile(x, y, id) {
  const cx = Math.floor(x / CHUNK), cy = Math.floor(y / CHUNK), c = getChunk(cx, cy);
  c[(y % CHUNK) * CHUNK + (x % CHUNK)] = id.charCodeAt(0);
  saveChunk(cx, cy, c);
}

// Código del bioma macro (B en generate.js) de la zona de 16 m que contiene (x, y); null en la arena o fuera.
export const biomeAt = (x, y) => (ctx && inBounds(x, y) ? ctx.macro[Math.floor(y / ZONE) * ctx.mw + Math.floor(x / ZONE)] : null);

// Suelo base del bioma en (x, y) (con el warp de chunk.js): lo que deja un recurso con `into: 'suelo'` (tiles.js). Arena: hierba.
export const groundAt = (x, y) => (ctx ? baseOf(ctx, x, y) : 'g');

// Zona más cercana (anillos de zonas del macro) cuyo bioma es `code`: su centro en tiles, o null (arena o no hay).
export function findBiome(x, y, code) {
  if (!ctx) return null;
  const zx = Math.floor(x / ZONE), zy = Math.floor(y / ZONE);
  for (let r = 0; r < Math.max(ctx.mw, ctx.mh); r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const mx = zx + dx, my = zy + dy;
        if (mx < 0 || my < 0 || mx >= ctx.mw || my >= ctx.mh) continue;
        if (ctx.macro[my * ctx.mw + mx] === code) return { x: mx * ZONE + ZONE / 2, y: my * ZONE + ZONE / 2 };
      }
    }
  }
  return null;
}

// ¿(x, y) es de la ciudad de arranque? (protegida: isMine en systems.js, reparación diaria en game.js)
// Lo de la ciudad y las ermitas no es de nadie (isMine, craftCheck, oficios y fauna de systems.js).
export const inTown = (x, y) => inTownRect(world.town, x, y) || world.hermits.some((h) => inHermitRect(h, x, y));
// Nombre del lugar protegido en (x, y), o null (panel del personaje: zona donde está).
export const zoneAt = (x, y) => (inTownRect(world.town, x, y) ? 'ciudad' : world.hermits.some((h) => inHermitRect(h, x, y)) ? 'ermita'
  : LAIRS[lairAt(x, y)?.kind]?.name ?? null);
// Guarida de monstruos (épica #70) que contiene (x, y), o undefined. No es zona protegida (no entra en inTown).
export const lairAt = (x, y) => world.lairs.find((l) => inLairRect(l, x, y));

export const isWalkable = (x, y) => inBounds(x, y) && WALK[tileCode(x, y)] === 1;
export const isOpaque = (x, y) => !inBounds(x, y) || OPAQUE[tileCode(x, y)] === 1; // fuera del mundo tapa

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
