// Visor del mundo en el navegador (solo lectura): columnas Región → Chunk → Zona → Tile.
// Uso: npm run viewer                     muestra el mundo guardado en data/game.db
//      npm run viewer -- --seed 7 ...     vista previa en memoria con los flags de `generate` (no guarda nada)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateWorld, BIOME_NAMES, CHUNK, ZONE, REGION } from '../server/world/generate.js';
import { generateChunk, indexFeatures, LOOK } from '../server/world/chunk.js';
import { TILES } from '../server/world/tiles.js';
import { townSize } from '../server/world/town.js';
import { LAIRS, structureOf } from '../server/world/lairs.js';
import { loadWorld, loadChunk } from '../server/db.js';
import { parseWorldArgs } from './args.js';
import { riverMask } from './report.js';

const PORT = Number(process.env.VIEWER_PORT) || 3001;
const HTML = join(dirname(fileURLToPath(import.meta.url)), 'viewer.html');

const { seed, opts, given } = parseWorldArgs();
let w;
if (given) {
  console.log(`Vista previa (no se guarda): seed=${seed}...`);
  w = generateWorld(seed, opts);
} else {
  w = loadWorld();
  if (!w) {
    console.error('No hay mundo guardado: corré `npm run generate` o pasá flags para una vista previa.');
    process.exit(1);
  }
}

const mw = w.width / ZONE, mh = w.height / ZONE;
const ctx = { seed: w.seed, macro: w.macro, mw, mh, volcanoes: w.features.volcanoes, town: w.features.town ?? null, hermits: w.features.hermits ?? [], lairs: w.features.lairs ?? [], ...indexFeatures(w.features) };
const chunkAt = (cx, cy) => (given ? null : loadChunk(cx, cy)) ?? generateChunk(ctx, cx, cy);

const rivers = riverMask(w);

const latin1 = (bytes) => Buffer.from(bytes).toString('latin1');
const biomes = Object.fromEntries([...LOOK].map(([code, [tile]]) => [String.fromCharCode(code), { name: BIOME_NAMES[code], tile }]));
const worldJson = JSON.stringify({
  seed: w.seed, width: w.width, height: w.height, params: w.params, spawn: w.spawn, preview: given,
  sizes: { region: REGION, chunk: CHUNK, zone: ZONE },
  tileset: TILES, biomes,
  macro: latin1(w.macro), rivers: latin1(rivers.map((r) => r + 48)), // '0' / '1'
  volcanoes: w.features.volcanoes,
  town: w.features.town ? { ...w.features.town, ...townSize(w.features.town) } : null, // ciudad de arranque (rectángulo en m)
  // Guaridas de monstruos (#105: para encontrarlas y ver sus formas): rectángulo en m, tipo, nombre, tanda y variante.
  lairs: (w.features.lairs ?? []).map((l) => ({ id: l.id, x: l.x, y: l.y, w: structureOf(l).w, h: structureOf(l).h, kind: l.kind, name: LAIRS[l.kind]?.name ?? l.kind, tier: l.tier, fort: l.fort ?? null })),
});

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method !== 'GET') return json(res, 405, { error: 'Método no permitido' });
  if (url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(await readFile(HTML));
  }
  if (url.pathname === '/api/world') return json(res, 200, worldJson);
  if (url.pathname === '/api/chunk') {
    const cx = Number(url.searchParams.get('cx')), cy = Number(url.searchParams.get('cy'));
    if (!Number.isInteger(cx) || !Number.isInteger(cy) || cx < 0 || cy < 0 || cx >= w.width / CHUNK || cy >= w.height / CHUNK) {
      return json(res, 400, { error: 'Chunk fuera de rango' });
    }
    return json(res, 200, { data: latin1(chunkAt(cx, cy)) });
  }
  json(res, 404, { error: 'No encontrado' });
});

server.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log(`Visor en ${url} (mundo ${w.width}x${w.height} m, seed=${w.seed})`);
  const [cmd, ...args] = process.platform === 'darwin' ? ['open'] : process.platform === 'win32' ? ['cmd', '/c', 'start', ''] : ['xdg-open'];
  spawn(cmd, [...args, url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
});
