// Generación del mapa regional (macro): cada celda cubre ZONE×ZONE metros (1 tile = 1 m²).
// Acá va toda la lógica global (cuotas de biomas, lagos, ríos, pasos, spawn). Los tiles se
// generan después por chunk, bajo demanda (ver chunk.js). Es función pura de (seed, opciones).
import { hash2, fbm, valueNoise } from './noise.js';
import { shortestPath, neighbors } from './path.js';
import { TOWN_W, TOWN_H, PIER, QUAY, townSpots, townSize, townAt, gateOf } from './town.js';
import { HERMIT_W, HERMIT_H } from './hermitage.js';
import { LAIRS, STRUCTURES, CAVE } from './lairs.js';
import { hill } from './hills.js';
import { tierAt, LAIR_RINGS } from '../rules/lairs.js';

export const CHUNK = 64;  // lado de un chunk en tiles
export const ZONE = 16;    // zona: lado de una celda macro en tiles
export const REGION = 768; // región (como en DF): 12×12 chunks; solo la usa el visor

// Porcentajes por defecto ("Tierra ajustada a juego").
export const DEFAULTS = {
  size: 13056,                                                // lado en metros (Pocket de DF)
  ocean: 35, mountains: 8, lakes: 0.5, rivers: 0.2,           // % de la superficie total
  forest: 33, grassland: 27, desert: 20, cold: 13, swamp: 7,  // % de la tierra (se normalizan)
  volcanoes: 2,
  hermits: 6,                                                 // ermitas por cada size×size de los valores por defecto
  lairs: 40,                                                  // guaridas de monstruos (como mucho) por cada size×size
};

const FEATURES = 6;  // cantidad aproximada de rasgos de ruido a lo ancho del mundo
const MAX_LAKES = 5;
const HERMIT_GAP = 3000; // m entre ermitas y de cada una a la ciudad
const HERMIT_RING = 2;   // zonas de tierra alrededor (el warp de chunk.js mueve los bordes hasta 16 m)
const LAIR_GAP = 600;    // m entre guaridas y de cada una a una ermita
const LAIR_TOWN = 300;   // m como mínimo de una guarida al centro de la ciudad
const WARP = 32;         // amplitud del domain warp de los bordes entre biomas (m; biomeOf)
const MAX_ROAD = 40;     // ciudad costera: casillas como mucho entre el puente de la puerta del mar y la orilla

// Biomas macro: se guardan como el código del carácter.
export const B = Object.fromEntries(Object.entries({
  OCEAN: 'O', LAKE: 'L', MOUNTAIN: 'M', SNOWPEAK: 'N', PASS: 'X', GLACIER: 'G', TUNDRA: 'U',
  TAIGA: 'T', FOREST: 'F', GRASS: 'P', SAVANNA: 'S', DESERT: 'D', SWAMP: 'W',
}).map(([k, c]) => [k, c.charCodeAt(0)]));

export const BIOME_NAMES = {
  [B.OCEAN]: 'océano', [B.LAKE]: 'lago', [B.MOUNTAIN]: 'montaña', [B.SNOWPEAK]: 'montaña nevada',
  [B.PASS]: 'paso', [B.GLACIER]: 'glaciar', [B.TUNDRA]: 'tundra', [B.TAIGA]: 'taiga',
  [B.FOREST]: 'bosque templado', [B.GRASS]: 'pradera', [B.SAVANNA]: 'sabana', [B.DESERT]: 'desierto',
  [B.SWAMP]: 'pantano',
};

const isWater = (b) => b === B.OCEAN || b === B.LAKE;
const TEMPERATE = new Set([B.FOREST, B.GRASS]); // ciudad costera: la zona templada

// Bioma macro de (x, y) en tiles con domain warp coherente: bordes orgánicos sin cerrar los pasos. Lo usa chunk.js para
// dibujar y placeTown para medir la costa (así coinciden). ctx = { seed, macro, mw, mh }.
export function biomeOf({ seed, macro, mw, mh }, x, y) {
  const wx = (fbm(x / 32, y / 32, seed + 9000, 2) - 0.5) * WARP;
  const wy = (fbm(x / 32, y / 32, seed + 9100, 2) - 0.5) * WARP;
  const mx = Math.min(mw - 1, Math.max(0, Math.floor((x + wx) / ZONE)));
  const my = Math.min(mh - 1, Math.max(0, Math.floor((y + wy) / ZONE)));
  return macro[my * mw + mx];
}
export const isPeak = (b) => b === B.MOUNTAIN || b === B.SNOWPEAK;
const isLand = (b) => !isWater(b) && !isPeak(b); // caminable a escala macro (0 = tierra sin bioma aún)

// Ancho de un río (m) según su caudal (cantidad de fuentes aguas arriba). h en [0,1] elige dentro del rango.
const FLOWS = [[1, 3, 4], [2, 4, 6], [4, 7, 10], [8, 10, 20], [Infinity, 20, 40]];
export function riverWidth(flow, h) {
  const [, lo, hi] = FLOWS.find((f) => flow <= f[0]);
  return lo + (hi - lo) * h;
}

const roundSize = (v) => Math.max(4 * CHUNK, Math.round(v / CHUNK) * CHUNK);
const xy = (i, w) => [i % w, Math.floor(i / w)];
const onBorder = (i, w, h) => { const [x, y] = xy(i, w); return x === 0 || y === 0 || x === w - 1 || y === h - 1; };

export function generateWorld(seed, opts = {}) {
  const p = { ...DEFAULTS, ...opts };
  const width = roundSize(p.width ?? p.size), height = roundSize(p.height ?? p.size);
  const mw = width / ZONE, mh = height / ZONE, n = mw * mh;
  const sc = FEATURES / Math.max(mw, mh);

  // 1. Campos de ruido.
  const elev = new Float32Array(n), moist = new Float32Array(n), temp = new Float32Array(n);
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const i = y * mw + x;
      const d = Math.max(Math.abs(x / (mw - 1) * 2 - 1), Math.abs(y / (mh - 1) * 2 - 1));
      elev[i] = fbm(x * sc, y * sc, seed) * (1 - 0.7 * d ** 3); // el océano rodea el continente
      moist[i] = fbm(x * sc, y * sc, seed + 1000);
      temp[i] = 0.7 * (y / mh) + 0.3 * fbm(x * sc, y * sc, seed + 2000); // norte frío, sur cálido
    }
  }

  // 2. Agua y montaña por cuota de elevación. E = percentil de elevación.
  const bio = new Uint8Array(n);
  const byElev = Array.from({ length: n }, (_, i) => i).sort((a, b) => elev[a] - elev[b]);
  const E = new Float32Array(n);
  byElev.forEach((i, r) => { E[i] = r / n; });
  const nOcean = Math.round(n * p.ocean / 100), nPeak = Math.round(n * p.mountains / 100);
  for (let r = 0; r < nOcean; r++) bio[byElev[r]] = B.OCEAN;
  for (let r = n - nPeak; r < n; r++) bio[byElev[r]] = B.MOUNTAIN;
  for (let i = 0; i < n; i++) if (onBorder(i, mw, mh)) bio[i] = B.OCEAN;

  // 3. Agua interior: los cuerpos más grandes son lagos hasta la cuota; el resto, pantano.
  const lakeTarget = Math.round(n * p.lakes / 100);
  let lakeCells = 0, preSwamp = 0;
  const interior = components(bio, mw, mh, (b) => b === B.OCEAN)
    .filter((c) => !c.some((i) => onBorder(i, mw, mh)))
    .sort((a, b) => b.length - a.length);
  for (const body of interior) {
    const asLake = lakeCells + body.length <= lakeTarget;
    for (const i of body) bio[i] = asLake ? B.LAKE : B.SWAMP;
    if (asLake) lakeCells += body.length; else preSwamp += body.length;
  }
  const lakes = mountainLakes(bio, elev, E, seed, mw, mh, lakeTarget - lakeCells);

  // 4. Biomas de tierra por cuotas exactas (los puntajes son ruido suave: las zonas quedan compactas).
  let rem = [];
  for (let i = 0; i < n; i++) if (bio[i] === 0) rem.push(i);
  const landTotal = rem.length + preSwamp;
  const shareSum = p.cold + p.swamp + p.desert + p.forest + p.grassland || 1;
  const quota = (k) => landTotal * p[k] / shareSum;
  const take = (score, count) => {
    rem.sort((a, b) => score(b) - score(a));
    const k = Math.max(0, Math.min(rem.length, Math.round(count)));
    const taken = rem.slice(0, k);
    rem = rem.slice(k);
    return taken;
  };
  const split = (cells, key, frac, first, rest) => {
    cells.sort((a, b) => key(a) - key(b));
    cells.forEach((i, r) => { bio[i] = r < cells.length * frac ? first : rest; });
  };

  const cold = take((i) => -temp[i], quota('cold'));
  split(cold, (i) => temp[i], 0.25, B.GLACIER, B.TUNDRA);
  const coldT = cold.length ? temp[cold[cold.length - 1]] : -Infinity;
  for (const i of take((i) => moist[i] - elev[i], quota('swamp') - preSwamp)) bio[i] = B.SWAMP;
  for (const i of take((i) => temp[i] - moist[i], quota('desert'))) bio[i] = B.DESERT;
  split(take((i) => moist[i], quota('forest')), (i) => temp[i], 0.4, B.TAIGA, B.FOREST);
  split(rem, (i) => -temp[i], 0.5, B.SAVANNA, B.GRASS);
  for (let i = 0; i < n; i++) if (bio[i] === B.MOUNTAIN && temp[i] <= coldT) bio[i] = B.SNOWPEAK;

  // 5. Ríos, pasos, volcanes y spawn.
  const { rivers, fords, flow } = carveRivers(bio, E, lakes, seed, mw, mh, width * height * p.rivers / 100);
  const walk = (i) => isLand(bio[i]) || flow[i] > 0; // los ríos tienen vados: no parten regiones
  carvePasses(bio, walk, mw, mh);
  const volcanoes = placeVolcanoes(bio, seed, mw, mh, p.volcanoes);
  const cell = findSpawnCell(bio, walk, flow, mw, mh);
  const town = placeTown(bio, walk, flow, mw, mh, cell, seed);
  // Se aparece en el embarcadero del puerto (llegan en barco) o, sin puerto, dentro del portón de la ciudad.
  const spawn = town ? (townSpots(town, 'llegada')[0] ?? townSpots(town, 'aparicion')[0]) : cell;
  const hermits = placeHermits(bio, walk, flow, mw, mh, town, seed, Math.round(p.hermits * width * height / DEFAULTS.size ** 2));
  const lairs = placeLairs(bio, walk, flow, mw, mh, town, hermits, seed, Math.round(p.lairs * width * height / DEFAULTS.size ** 2), width / DEFAULTS.size);

  return {
    seed, width, height,
    params: { ...p, width, height },
    macro: bio,
    features: { rivers, fords, volcanoes, town, hermits, lairs },
    spawn,
  };
}

// Componentes conexas (4 vecinos) de las celdas que cumplen test(bio).
function components(bio, mw, mh, test) {
  const seen = new Uint8Array(bio.length), out = [];
  for (let s = 0; s < bio.length; s++) {
    if (seen[s] || !test(bio[s])) continue;
    const comp = [], stack = [s];
    seen[s] = 1;
    while (stack.length) {
      const i = stack.pop();
      comp.push(i);
      for (const j of neighbors(i, mw, mh)) if (!seen[j] && test(bio[j])) { seen[j] = 1; stack.push(j); }
    }
    out.push(comp);
  }
  return out;
}

// Lagos en las alturas junto a las montañas hasta completar `budget` celdas. Devuelve los lagos (índices).
function mountainLakes(bio, elev, E, seed, mw, mh, budget) {
  if (budget <= 0) return [];
  const cands = [];
  for (let i = 0; i < bio.length; i++) {
    if (bio[i] !== 0 || E[i] <= 0.70) continue;
    const [x, y] = xy(i, mw);
    let near = false;
    for (let dy = -3; dy <= 3 && !near; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < mw && ny < mh && isPeak(bio[ny * mw + nx])) { near = true; break; }
      }
    }
    if (near) cands.push({ i, x, y, h: hash2(x, y, seed + 4000) });
  }
  cands.sort((a, b) => a.h - b.h);

  const minD2 = Math.max(8, mw / 6) ** 2, seeds = [];
  for (const c of cands) {
    if (seeds.length >= MAX_LAKES) break;
    if (seeds.every((s) => (s.x - c.x) ** 2 + (s.y - c.y) ** 2 >= minD2)) seeds.push(c);
  }
  if (!seeds.length) return [];

  const size = Math.ceil(budget / seeds.length);
  return seeds.map((s) => {
    const lake = new Set([s.i]);
    const frontier = new Set(neighbors(s.i, mw, mh).filter((j) => bio[j] === 0));
    while (lake.size < size && frontier.size) {
      let best = -1;
      for (const j of frontier) if (best === -1 || elev[j] < elev[best]) best = j; // se llena por lo más bajo
      frontier.delete(best);
      lake.add(best);
      for (const j of neighbors(best, mw, mh)) if (!lake.has(j) && bio[j] === 0) frontier.add(j);
    }
    for (const i of lake) bio[i] = B.LAKE;
    return [...lake];
  });
}

// Ríos desde lagos de montaña y manantiales hasta el océano (o hasta otro río: afluente).
// Se agregan fuentes hasta cubrir targetArea m². Devuelve polilíneas [x,y,ancho,...] en metros y vados.
function carveRivers(bio, E, lakes, seed, mw, mh, targetArea) {
  const n = bio.length;
  const flow = new Uint16Array(n);         // fuentes aguas arriba (0 = sin río)
  const next = new Int32Array(n).fill(-1); // celda aguas abajo
  const lines = [];
  let area = 0;
  const addFlow = (i) => {
    const before = flow[i] ? riverWidth(flow[i], 0.5) : 0;
    flow[i]++;
    area += ZONE * (riverWidth(flow[i], 0.5) - before);
  };
  const cost = (i) => {
    const b = bio[i];
    if (b === B.LAKE) return Infinity; // los lagos ajenos se rodean
    if (isPeak(b)) return 40;
    const [x, y] = xy(i, mw);
    return 1 + 25 * E[i] + 2 * hash2(x, y, seed + 6000); // sigue los valles y serpentea
  };

  const trace = (starts) => {
    // 4 vecinos a escala macro; a escala de tiles el ancho (≥3 m) evita cruces en diagonal.
    const path = shortestPath({
      width: mw, height: mh, starts, diagonal: false, cost,
      isGoal: (i) => bio[i] === B.OCEAN || flow[i] > 0,
    });
    if (!path) return;
    for (let k = path.length - 1; k >= 1; k--) { // path va del destino al origen
      const i = path[k];
      if (bio[i] === B.LAKE) continue;
      next[i] = path[k - 1];
      addFlow(i);
    }
    for (let j = path[0]; j !== -1 && flow[j]; j = next[j]) addFlow(j); // el caudal se suma aguas abajo
    if (path.length > 1) lines.push(path.reverse());
  };

  for (const lake of lakes) trace(lake);

  const cands = [];
  for (let i = 0; i < n; i++) {
    if (!isLand(bio[i]) || E[i] <= 0.70) continue;
    const [x, y] = xy(i, mw);
    cands.push({ i, x, y, h: hash2(x, y, seed + 4500) });
  }
  cands.sort((a, b) => a.h - b.h);
  const minD2 = Math.max(6, mw / 25) ** 2, springs = [];
  for (const c of cands) {
    if (area >= targetArea || lines.length >= 1000) break;
    if (flow[c.i] || springs.some((s) => (s.x - c.x) ** 2 + (s.y - c.y) ** 2 < minD2)) continue;
    springs.push(c);
    trace([c.i]);
  }

  // Polilíneas: centro de cada celda con un desvío, suavizadas con Chaikin.
  const rivers = lines.map((cells) => {
    const pts = [];
    cells.forEach((i, k) => {
      const [x, y] = xy(i, mw);
      const end = k === 0 || k === cells.length - 1;
      const jx = end ? 0 : (hash2(x, y, seed + 6100) - 0.5) * ZONE * 0.6;
      const jy = end ? 0 : (hash2(x, y, seed + 6200) - 0.5) * ZONE * 0.6;
      const f = flow[i] || flow[cells[k + 1]] || flow[cells[k - 1]] || 1;
      pts.push(x * ZONE + ZONE / 2 + jx, y * ZONE + ZONE / 2 + jy,
        riverWidth(f, valueNoise(x / 6, y / 6, seed + 8000)));
    });
    return chaikin(chaikin(pts)).map((v) => Math.round(v * 10) / 10);
  });

  // Vados cada ~400 m en los tramos no caminables (> 4 m), al menos uno por río ancho.
  const fords = [];
  rivers.forEach((pts, r) => {
    let dist = 0, nextAt = 100 + 300 * hash2(r, 0, seed + 7000), placed = 0, widest = -1;
    for (let k = 0; k + 3 < pts.length; k += 3) {
      dist += Math.hypot(pts[k + 3] - pts[k], pts[k + 4] - pts[k + 1]);
      if (pts[k + 5] > 4 && (widest === -1 || pts[k + 5] > pts[widest + 2])) widest = k + 3;
      if (dist >= nextAt) {
        nextAt += 400;
        if (pts[k + 5] > 4) { fords.push(pts[k + 3], pts[k + 4], Math.ceil(pts[k + 5] / 2) + 1); placed++; }
      }
    }
    if (!placed && widest !== -1) fords.push(pts[widest], pts[widest + 1], Math.ceil(pts[widest + 2] / 2) + 1);
  });

  return { rivers, fords, flow };
}

// Chaikin sobre ternas [x, y, ancho]: suaviza la línea conservando los extremos.
function chaikin(p) {
  const out = p.slice(0, 3);
  for (let k = 0; k + 3 < p.length; k += 3) {
    for (const t of [0.25, 0.75]) for (let c = 0; c < 3; c++) out.push(p[k + c] + (p[k + 3 + c] - p[k + c]) * t);
  }
  out.push(...p.slice(-3));
  return out;
}

// Etiqueta las regiones caminables (8 vecinos, igual que el movimiento).
function labelRegions(walk, mw, mh) {
  const n = mw * mh;
  const region = new Int32Array(n).fill(-1);
  const sizes = [];
  for (let s = 0; s < n; s++) {
    if (region[s] !== -1 || !walk(s)) continue;
    const id = sizes.length, stack = [s];
    let size = 0;
    region[s] = id;
    while (stack.length) {
      const i = stack.pop();
      size++;
      for (const j of neighbors(i, mw, mh, true)) if (region[j] === -1 && walk(j)) { region[j] = id; stack.push(j); }
    }
    sizes.push(size);
  }
  let main = 0;
  for (let r = 1; r < sizes.length; r++) if (sizes[r] > sizes[main]) main = r;
  return { region, sizes, main };
}

// Pasos: conectan los valles encerrados entre montañas (≥ 30 celdas) con la región principal.
function carvePasses(bio, walk, mw, mh) {
  const { region, sizes, main } = labelRegions(walk, mw, mh);
  const cells = sizes.map(() => []);
  region.forEach((r, i) => { if (r >= 0) cells[r].push(i); });
  const cost = (i) => (isPeak(bio[i]) ? 6 : walk(i) ? 1 : Infinity);
  for (let r = 0; r < sizes.length; r++) {
    if (r === main || sizes[r] < 30) continue;
    const path = shortestPath({
      width: mw, height: mh, starts: cells[r], diagonal: true, cost,
      isGoal: (i) => region[i] === main,
    });
    if (path) for (const i of path) if (isPeak(bio[i])) bio[i] = B.PASS;
  }
}

// Volcanes: celdas de montaña rodeadas de montaña, separadas entre sí. Devuelve [x, y, radio,...] en metros.
function placeVolcanoes(bio, seed, mw, mh, count) {
  const cands = [];
  for (let i = 0; i < bio.length; i++) {
    if (!isPeak(bio[i]) || onBorder(i, mw, mh)) continue;
    if (!neighbors(i, mw, mh, true).every((j) => isPeak(bio[j]))) continue;
    const [x, y] = xy(i, mw);
    cands.push({ x, y, h: hash2(x, y, seed + 5000) });
  }
  cands.sort((a, b) => a.h - b.h);
  const minD2 = (mw / 4) ** 2, chosen = [];
  for (const c of cands) {
    if (chosen.length >= count) break;
    if (chosen.every((s) => (s.x - c.x) ** 2 + (s.y - c.y) ** 2 >= minD2)) chosen.push(c);
  }
  return chosen.flatMap((c) => [
    c.x * ZONE + ZONE / 2, c.y * ZONE + ZONE / 2, 5 + Math.round(hash2(c.x, c.y, seed + 5100) * 7),
  ]);
}

// Celda de la región principal más cercana al centro (sin río), en metros.
function findSpawnCell(bio, walk, flow, mw, mh) {
  const { region, main } = labelRegions(walk, mw, mh);
  const cx = mw >> 1, cy = mh >> 1;
  let spawn = null, best = Infinity;
  for (let i = 0; i < bio.length; i++) {
    if (region[i] !== main || flow[i] || !isLand(bio[i])) continue;
    const [x, y] = xy(i, mw);
    const d = (x - cx) ** 2 + (y - cy) ** 2;
    if (d < best) { best = d; spawn = { x: x * ZONE + ZONE / 2, y: y * ZONE + ZONE / 2 }; }
  }
  return spawn ?? { x: cx * ZONE, y: cy * ZONE };
}

// Ciudad de arranque (world/town.js), ciudad costera: en la costa, con la puerta del mar (y su puerto) mirando al mar y el
// portón principal a tierra. Candidatos: cada rotación y cada bloque de zonas del cuerpo con un anillo de una zona de tierra
// alrededor (región principal, sin río); desde el puente de la puerta del mar se avanza casilla por casilla (biomeOf, como
// chunk.js) hasta tocar el océano sin cruzar lago, montaña ni río, en ≤ MAX_ROAD casillas: el malecón (QUAY filas) queda
// pegado a la orilla, el camino llena lo que sobra (al menos 1 fila) y la punta del embarcadero (con margen) cae en el océano. Gana el más cercano a una
// desembocadura (río que llega al mar; los lagos de montaña desaguan por uno). Primero sobre bosque templado o pradera;
// si no hay, en cualquier tierra; si tampoco, la ciudad de antes (la más cercana a `cell`, sin puerto).
// Devuelve {x, y, rot, road} (esquina del rectángulo, en metros) o null.
function placeTown(bio, walk, flow, mw, mh, cell, seed) {
  const { region, main } = labelRegions(walk, mw, mh);
  const ok = (i) => region[i] === main && !flow[i] && isLand(bio[i]);
  const ctx = { seed, macro: bio, mw, mh }, W = mw * ZONE, H = mh * ZONE;
  const zoneOf = (x, y) => Math.floor(y / ZONE) * mw + Math.floor(x / ZONE);
  const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const mouths = [];
  for (let i = 0; i < bio.length; i++) if (flow[i] && neighbors(i, mw, mh).some((j) => bio[j] === B.OCEAN)) mouths.push(xy(i, mw));

  const fits = (zx, zy, zw, zh, temperate) => {
    for (let y = zy - 1; y <= zy + zh; y++) {
      for (let x = zx - 1; x <= zx + zw; x++) {
        if (x < 0 || y < 0 || x >= mw || y >= mh || !ok(y * mw + x)) return false;
        if (temperate && x >= zx && x < zx + zw && y >= zy && y < zy + zh && !TEMPERATE.has(bio[y * mw + x])) return false;
      }
    }
    return true;
  };
  // Largo del camino desde el puente hasta la orilla (la primera fila con algún carril en el océano), o null.
  const roadOf = (g) => {
    for (let road = 0; road <= MAX_ROAD; road++) {
      let sea = false;
      for (let k = 0; k < 4; k++) {
        const x = g.x + g.dx * road + g.px * k, y = g.y + g.dy * road + g.py * k;
        if (!inMap(x, y)) return null;
        const b = biomeOf(ctx, x, y);
        if (b === B.OCEAN) sea = true;
        else if (b === B.LAKE || isPeak(b) || flow[zoneOf(x, y)]) return null;
      }
      if (sea) return road >= 1 ? road : null;
    }
    return null;
  };
  // ¿El embarcadero (sus últimas 6 filas: la plataforma de la punta mide 12 de ancho, con un margen de 1) cae en el océano?
  // `road` = filas de camino; después van el malecón y el embarcadero.
  const deep = (g, road) => {
    const end = road + QUAY + PIER;
    for (let r = end - 6; r <= end; r++) {
      for (let k = -5; k <= 8; k++) {
        const x = g.x + g.dx * r + g.px * k, y = g.y + g.dy * r + g.py * k;
        if (!inMap(x, y) || biomeOf(ctx, x, y) !== B.OCEAN) return false;
      }
    }
    return true;
  };

  for (const temperate of [true, false]) {
    let best = null, bestD = Infinity;
    for (let rot = 0; rot < 4; rot++) {
      const zw = Math.ceil((rot % 2 ? TOWN_H : TOWN_W) / ZONE), zh = Math.ceil((rot % 2 ? TOWN_W : TOWN_H) / ZONE);
      for (let zy = 2; zy + zh + 2 <= mh; zy++) {
        for (let zx = 2; zx + zw + 2 <= mw; zx++) {
          const bx = zx * ZONE, by = zy * ZONE, g = gateOf(bx, by, rot);
          let coast = false; // filtro barato: océano a ≤ 3 zonas del portón
          for (let k = 1; k <= 3 && !coast; k++) {
            const x = g.x + g.dx * k * ZONE, y = g.y + g.dy * k * ZONE;
            coast = inMap(x, y) && bio[zoneOf(x, y)] === B.OCEAN;
          }
          if (!coast || !fits(zx, zy, zw, zh, temperate)) continue;
          const cx = zx + zw / 2, cy = zy + zh / 2;
          let d = mouths.length ? Infinity : 0;
          for (const [mx, my] of mouths) d = Math.min(d, (mx - cx) ** 2 + (my - cy) ** 2);
          if (d >= bestD) continue;
          const shore = roadOf(g), road = shore === null ? null : Math.max(1, shore - QUAY);
          if (road === null || !deep(g, road)) continue;
          best = townAt(bx, by, rot, road);
          bestD = d;
        }
      }
    }
    if (best) return best;
  }
  return centerTown(ok, mw, mh, cell);
}

// La ciudad de antes (sin costa posible): el bloque de zonas de tierra con un anillo de una zona alrededor más cercano a la
// celda de aparición, sin rotar ni puerto. Devuelve {x, y} o null.
function centerTown(ok, mw, mh, cell) {
  const zw = Math.ceil(TOWN_W / ZONE), zh = Math.ceil(TOWN_H / ZONE);
  const cx = Math.floor(cell.x / ZONE), cy = Math.floor(cell.y / ZONE);
  let best = null, bestD = Infinity;
  for (let zy = 2; zy + zh + 2 <= mh; zy++) {
    for (let zx = 2; zx + zw + 2 <= mw; zx++) {
      const d = (zx + zw / 2 - cx) ** 2 + (zy + zh / 2 - cy) ** 2;
      if (d >= bestD) continue;
      let fits = true;
      for (let y = zy - 1; fits && y <= zy + zh; y++) for (let x = zx - 1; fits && x <= zx + zw; x++) fits = ok(y * mw + x);
      if (fits) { best = { x: zx * ZONE, y: zy * ZONE }; bestD = d; }
    }
  }
  return best;
}

// Ermitas (world/hermitage.js): hasta `count` en zonas de tierra de la región principal, sin río y con HERMIT_RING zonas de
// tierra alrededor, al menos HERMIT_GAP entre sí y de la ciudad. Orden pseudoaleatorio por la semilla: quedan repartidas en
// cualquier bioma de tierra. Devuelve [{x, y}, …] (esquina del plano, en metros).
function placeHermits(bio, walk, flow, mw, mh, town, seed, count) {
  if (count <= 0) return [];
  const { region, main } = labelRegions(walk, mw, mh);
  const ok = (i) => region[i] === main && !flow[i] && isLand(bio[i]);
  const R = HERMIT_RING, cand = [];
  for (let zy = R; zy < mh - R; zy++) {
    for (let zx = R; zx < mw - R; zx++) {
      let fits = true;
      for (let y = zy - R; fits && y <= zy + R; y++) for (let x = zx - R; fits && x <= zx + R; x++) fits = ok(y * mw + x);
      if (fits) cand.push([zx, zy, hash2(zx, zy, seed + 7000)]);
    }
  }
  cand.sort((a, b) => a[2] - b[2]);
  const out = [], far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) >= HERMIT_GAP;
  const ts = town && townSize(town), center = town && { x: town.x + ts.w / 2, y: town.y + ts.h / 2 };
  for (const [zx, zy] of cand) {
    if (out.length >= count) break;
    const h = { x: zx * ZONE + ((ZONE - HERMIT_W) >> 1), y: zy * ZONE + ((ZONE - HERMIT_H) >> 1) };
    if ((!center || far(h, center)) && out.every((o) => far(h, o))) out.push(h);
  }
  return out;
}

// Guaridas de monstruos (épica #70; world/lairs.js): hasta `count`, a ≥ LAIR_GAP entre sí y de las ermitas y a ≥ LAIR_TOWN de
// la ciudad. Dos clases de lugar, según el `site` de la estructura, mezcladas en el mismo orden (hash2, seed + 7100):
// Se turnan (la clase con menos guaridas elige primero).
// - 'land' (G1): zonas de tierra de la región principal sin río con HERMIT_RING zonas de tierra alrededor (como las ermitas).
// - 'peak_edge' (G2, cuevas): una zona de tierra de la región principal sin río (la boca) junto a roca (montaña o cerro) hacia
//   un lado; la cueva de CAVE × CAVE va metida en la roca con la boca (lado `door`: 0 N, 1 E, 2 S, 3 O) en el borde de la zona.
//   Solo vale si la roca (la misma que dibuja chunk.js: biomeOf + hill) cubre ≥ CAVE_ROCK del rectángulo, ningún río lo cruza
//   y delante de la boca hay tierra (caveFits; se mide al final, es caro).
// La tanda sale de la distancia al centro de la ciudad (tierAt, anillos escalados por `scale` = lado / lado por defecto) y el
// tipo, de los de esa tanda que viven en el bioma (decisión del usuario: distancia + bioma) y cuya estructura va en esa clase de
// lugar; si no hay ninguno, no lleva guarida. Devuelve [{id, x, y, kind, tier, b, door?}] (esquina del plano en metros; id = 1,
// 2, … estable: la tabla `lairs` lo usa; b = letra del bioma macro: el de la roca si es montaña, si no el de la boca).
const CAVE_ROCK = 0.75, CAVE_SLIDE = 32; // roca mínima del rectángulo; hasta cuántos m se corre la cueva buscando el borde de la roca
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N, E, S, O
// G3b3 (#82): cuán fortificado está un campamento (0 abierto … 3 doble cerco; planos en world/camps.js). Dentro del anillo de su
// tanda, cuanto más cerca de la ciudad más fortificado (temen a la gente), con ±1 de azar (h ∈ [0, 1)).
function campFort(d, tier, scale, h) {
  const r0 = tier === 1 ? LAIR_TOWN : LAIR_RINGS[tier - 2] * scale, r1 = (LAIR_RINGS[tier - 1] ?? LAIR_RINGS.at(-1) * 2) * scale;
  const near = 1 - Math.max(0, Math.min(1, (d - r0) / Math.max(1, r1 - r0)));
  return Math.max(0, Math.min(3, Math.round(near * 3 + (h - 0.5) * 2)));
}
function placeLairs(bio, walk, flow, mw, mh, town, hermits, seed, count, scale) {
  if (count <= 0) return [];
  const { region, main } = labelRegions(walk, mw, mh);
  const ok = (i) => region[i] === main && !flow[i] && isLand(bio[i]);
  const R = HERMIT_RING, cand = [];
  for (let zy = R; zy < mh - R; zy++) {
    for (let zx = R; zx < mw - R; zx++) {
      const h = hash2(zx, zy, seed + 7100);
      let fits = true;
      for (let y = zy - R; fits && y <= zy + R; y++) for (let x = zx - R; fits && x <= zx + R; x++) fits = ok(y * mw + x);
      if (fits) cand.push({ zx, zy, h, site: 'land' });
      // Boca de una cueva: la zona es tierra y la de al lado (del lado contrario a la boca) es montaña o cerro.
      if (!ok(zy * mw + zx)) continue;
      for (let k = 0; k < 4; k++) {
        const door = (Math.floor(h * 4) + k) % 4, [dx, dy] = DIRS[door], ri = (zy - dy) * mw + zx - dx, rb = bio[ri];
        if (flow[ri] || isWater(rb)) continue;
        if (isPeak(rb) || (rb !== B.PASS && hill((zx - dx) * ZONE + ZONE / 2, (zy - dy) * ZONE + ZONE / 2, seed) === 'm')) {
          cand.push({ zx, zy, h, site: 'peak_edge', door, b: isPeak(rb) ? rb : bio[zy * mw + zx] });
          break;
        }
      }
    }
  }
  const ctx = { seed, macro: bio, mw, mh };
  const rock = (x, y) => { const b = biomeOf(ctx, x, y); return isPeak(b) || (!isWater(b) && b !== B.PASS && hill(x, y, seed) === 'm'); };
  // ¿Entra la cueva en (x, y) con la boca al lado door? Roca ≥ CAVE_ROCK (cada 2 m), sin río en sus zonas y tierra delante.
  const caveFits = (x, y, door) => {
    let n = 0, r = 0;
    for (let ty = y; ty < y + CAVE; ty += 2) for (let tx = x; tx < x + CAVE; tx += 2) { n++; if (rock(tx, ty)) r++; }
    if (r < n * CAVE_ROCK) return false;
    for (let zy = Math.floor(y / ZONE); zy <= Math.floor((y + CAVE - 1) / ZONE); zy++) {
      for (let zx = Math.floor(x / ZONE); zx <= Math.floor((x + CAVE - 1) / ZONE); zx++) if (zx < 0 || zy < 0 || zx >= mw || zy >= mh || flow[zy * mw + zx]) return false;
    }
    const [dx, dy] = DIRS[door], c = CAVE >> 1;
    const mx = door === 1 ? x + CAVE : door === 3 ? x - 1 : x + c - 1, my = door === 2 ? y + CAVE : door === 0 ? y - 1 : y + c - 1;
    for (let i = 0; i < 3; i++) {
      for (const [ax, ay] of [[0, 0], [Math.abs(dy), Math.abs(dx)]]) { // las dos casillas de la boca, 3 m hacia afuera
        const tx = mx + ax + dx * i, ty = my + ay + dy * i, b = biomeOf(ctx, tx, ty);
        if (rock(tx, ty) || isWater(b)) return false;
      }
    }
    return true;
  };
  const out = [], dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const ts = town && townSize(town), center = town ? { x: town.x + ts.w / 2, y: town.y + ts.h / 2 } : { x: mw * ZONE / 2, y: mh * ZONE / 2 };
  // Las dos clases de lugar se turnan: cada vez se sigue con la que tiene menos guaridas (si no, los candidatos de tierra, muchos
  // más, llenan los pocos lugares del primer anillo antes de que llegue una cueva). Dentro de cada clase, el orden del hash.
  const lists = { land: cand.filter((c) => c.site === 'land'), peak_edge: cand.filter((c) => c.site === 'peak_edge') };
  const at = { land: 0, peak_edge: 0 }, placed = { land: 0, peak_edge: 0 };
  const next = () => {
    const open = Object.keys(lists).filter((k) => at[k] < lists[k].length).sort((a, b) => placed[a] - placed[b] || lists[a][at[a]].h - lists[b][at[b]].h);
    return open.length ? lists[open[0]][at[open[0]]++] : null;
  };
  for (let c = next(); c; c = next()) {
    if (out.length >= count) break;
    const zm = { x: c.zx * ZONE + ZONE / 2, y: c.zy * ZONE + ZONE / 2 };
    let x, y, w, h2;
    if (c.site === 'land') ({ x, y } = { x: zm.x, y: zm.y });
    else {
      // La cueva, metida en la roca del otro lado de la boca: se corre de a 2 m desde la mitad de la zona de la boca hacia la
      // roca hasta que entra (el borde real de la roca lo mueven el warp y el ruido de los cerros).
      const half = CAVE >> 1;
      x = c.door === 1 ? zm.x - CAVE : c.door === 3 ? zm.x + 1 : zm.x - half + 1;
      y = c.door === 2 ? zm.y - CAVE : c.door === 0 ? zm.y + 1 : zm.y - half + 1;
      w = h2 = CAVE;
    }
    const b = String.fromCharCode(c.site === 'land' ? bio[c.zy * mw + c.zx] : c.b);
    const mid = c.site === 'land' ? zm : { x: x + (w >> 1), y: y + (h2 >> 1) };
    const tier = tierAt(dist(mid, center), scale);
    const kinds = Object.keys(LAIRS).filter((k) => LAIRS[k].tier === tier && LAIRS[k].biomes.includes(b) && STRUCTURES[LAIRS[k].structure].site === c.site);
    if (!kinds.length || (town && dist(mid, center) < LAIR_TOWN)) continue;
    if (out.some((o) => dist(mid, o.mid) < LAIR_GAP) || hermits.some((e) => dist(mid, e) < LAIR_GAP)) continue;
    if (c.site === 'peak_edge') { // (caro: al final) se corre de a 2 m hacia la roca hasta que entra
      const [dx, dy] = DIRS[c.door];
      let off = 0;
      while (off <= CAVE_SLIDE && !caveFits(x - dx * off, y - dy * off, c.door)) off += 2;
      if (off > CAVE_SLIDE) continue;
      x -= dx * off;
      y -= dy * off;
    }
    // G3b3: el tipo con su propio azar (con c.h, que también ordena los candidatos, salía casi siempre el mismo)
    const kind = kinds[Math.floor(hash2(mid.x, mid.y, seed + 7700) * kinds.length)], s = STRUCTURES[LAIRS[kind].structure];
    // G4b1: una estructura con `variants` (la cripta) elige su variante al azar por el lugar (en `fort`), no por la distancia.
    const fort = s.variants ? Math.floor(hash2(mid.x, mid.y, seed + 7800) * s.variants) : campFort(dist(mid, center), tier, scale, hash2(mid.x, mid.y, seed + 7600));
    if (c.site === 'land') out.push({ id: out.length + 1, x: mid.x - (s.w >> 1), y: mid.y - (s.h >> 1), kind, tier, b, mid, fort });
    else out.push({ id: out.length + 1, x, y, kind, tier, b, door: c.door, mid });
    placed[c.site]++;
  }
  return out.map(({ mid, ...l }) => l);
}
