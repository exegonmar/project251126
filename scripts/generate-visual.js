// `npm run generate -- visual`: página para probar los valores del generador y guardar el mundo elegido.
// Cada "Generar" crea una vista previa en memoria; solo "Guardar" escribe en la base (como `npm run generate`).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateWorld, DEFAULTS, BIOME_NAMES, ZONE } from '../server/world/generate.js';
import { LOOK } from '../server/world/chunk.js';
import { TILES } from '../server/world/tiles.js';
import { townSize } from '../server/world/town.js';
import { HERMIT_W, HERMIT_H } from '../server/world/hermitage.js';
import { saveWorld } from '../server/db.js';
import { riverMask, report } from './report.js';

const PORT = Number(process.env.GENERATE_PORT) || 3003;
const HTML = join(dirname(fileURLToPath(import.meta.url)), 'generate-visual.html');
const MAX_SIZE = 32768; // tope del deslizador: más grande tarda mucho y ocupa mucha memoria

// Valores que se pueden tocar: rango del deslizador, paso y la referencia que ve el usuario.
const PARAMS = [
  { key: 'size', name: 'Lado (m)', min: 1024, max: MAX_SIZE, step: 64, group: 'Tamaño',
    help: 'Se redondea a múltiplo de 64. 4096 = chico y rápido para probar · 13056 = normal (Pocket de DF) · 20000+ = grande (tarda varios segundos).' },
  { key: 'ocean', name: 'Océano', min: 0, max: 90, step: 1, group: '% de la superficie total',
    help: 'El borde siempre es mar. < 15 casi todo tierra · 30–45 un continente · > 60 islas sueltas.' },
  { key: 'mountains', name: 'Montañas', min: 0, max: 40, step: 0.5, group: '% de la superficie total',
    help: '3–12 normal · > 20 cordilleras que parten el mapa (se abren pasos). Océano + montañas + lagos < 100.' },
  { key: 'lakes', name: 'Lagos', min: 0, max: 10, step: 0.1, group: '% de la superficie total',
    help: '0.2–2 normal · 0 sin lagos · > 5 mucho agua interior (lo que no entra en la cuota queda pantano).' },
  { key: 'rivers', name: 'Ríos', min: 0, max: 2, step: 0.05, group: '% de la superficie total',
    help: 'Superficie de agua de río. 0.1–0.5 normal · 0 sin ríos · > 1 muchos y anchos.' },
  { key: 'forest', name: 'Bosque', min: 0, max: 100, step: 1, group: 'Peso en la tierra (se normaliza)',
    help: 'Taiga al norte, templado al sur. Pesos relativos: la tabla de abajo da el % real.' },
  { key: 'grassland', name: 'Pradera', min: 0, max: 100, step: 1, group: 'Peso en la tierra (se normaliza)',
    help: 'Sabana y pasto: lo que sobra de la tierra tras las demás cuotas.' },
  { key: 'desert', name: 'Desierto', min: 0, max: 100, step: 1, group: 'Peso en la tierra (se normaliza)',
    help: 'Lo más cálido y seco.' },
  { key: 'cold', name: 'Frío', min: 0, max: 100, step: 1, group: 'Peso en la tierra (se normaliza)',
    help: 'Glaciar y tundra, siempre al norte. También decide qué montañas son nevadas.' },
  { key: 'swamp', name: 'Pantano', min: 0, max: 100, step: 1, group: 'Peso en la tierra (se normaliza)',
    help: 'Lo más húmedo y bajo (incluye el agua interior que no fue lago).' },
  { key: 'volcanoes', name: 'Volcanes', min: 0, max: 20, step: 1, group: 'Cantidad',
    help: 'Máximo: solo en el interior de macizos grandes y separados ¼ del mapa entre sí; con pocas montañas salen menos.' },
  { key: 'hermits', name: 'Ermitas', min: 0, max: 30, step: 1, group: 'Cantidad',
    help: 'Por cada 13056×13056 m (escala con el tamaño). A ≥ 3 km entre sí y de la ciudad: en mapas chicos caben pocas.' },
  { key: 'lairs', name: 'Guaridas de monstruos', min: 0, max: 120, step: 1, group: 'Cantidad',
    help: 'Como mucho, por cada 13056×13056 m. A ≥ 600 m entre sí; solo donde hay un tipo de guarida para la tanda (distancia a la ciudad) y el bioma.' },
].map((p) => ({ ...p, def: DEFAULTS[p.key] }));

const biomes = Object.fromEntries([...LOOK].map(([code, [tile]]) => [String.fromCharCode(code), { name: BIOME_NAMES[code], color: TILES[tile].color }]));

let last = null; // último mundo generado (el que se guarda)

function preview(q) {
  const opts = {};
  for (const p of PARAMS) {
    const n = Number(q.get(p.key) ?? p.def);
    if (!Number.isFinite(n) || n < 0) throw new Error(`Valor inválido para ${p.name}`);
    opts[p.key] = Math.min(n, p.key === 'size' ? MAX_SIZE : Infinity);
  }
  if (opts.ocean + opts.mountains + opts.lakes >= 100) throw new Error('océano + montañas + lagos debe ser menor a 100 %');
  const seed = q.get('seed') ? Number(q.get('seed')) | 0 : (Math.random() * 2 ** 31) | 0;
  opts.width = opts.height = opts.size;

  const t = Date.now();
  const w = generateWorld(seed, opts);
  last = w;
  const ms = Date.now() - t;
  console.log(`Vista previa: seed=${seed} ${w.width}x${w.height} m en ${ms} ms`);
  return JSON.stringify({
    seed, ms, width: w.width, height: w.height, zone: ZONE, spawn: w.spawn,
    macro: Buffer.from(w.macro).toString('latin1'),
    rivers: Buffer.from(riverMask(w).map((r) => r + 48)).toString('latin1'), // '0' / '1'
    volcanoes: w.features.volcanoes,
    town: w.features.town ? { ...w.features.town, ...townSize(w.features.town) } : null,
    hermits: w.features.hermits.map((h) => ({ ...h, w: HERMIT_W, h: HERMIT_H })),
    ...report(w),
  });
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(await readFile(HTML));
    }
    if (req.method === 'GET' && url.pathname === '/api/params') return json(res, 200, { params: PARAMS, biomes });
    if (req.method === 'GET' && url.pathname === '/api/preview') return json(res, 200, preview(url.searchParams));
    if (req.method === 'POST' && url.pathname === '/api/save') {
      if (!last) return json(res, 400, { error: 'Primero generá una vista previa' });
      saveWorld(last);
      console.log(`Mundo GUARDADO: seed=${last.seed} ${last.width}x${last.height} m`);
      return json(res, 200, { ok: true, seed: last.seed });
    }
    json(res, 404, { error: 'No encontrado' });
  } catch (e) {
    json(res, 400, { error: e.message });
  }
});

server.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log(`Generador visual en ${url} (GENERATE_PORT). Ctrl+C para salir. Detené el servidor del juego antes de guardar.`);
  const [cmd, ...args] = process.platform === 'darwin' ? ['open'] : process.platform === 'win32' ? ['cmd', '/c', 'start', ''] : ['xdg-open'];
  spawn(cmd, [...args, url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
});
