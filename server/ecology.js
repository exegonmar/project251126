// Estado de la ecología (fauna, fase 3): caché en memoria de las áreas (chunks de 64 m) con su población y su
// capacidad, avanzadas de forma perezosa (al consultarlas) con advance() de rules/ecology.js y guardadas en la
// tabla `fauna`. Solo lo usa game.js. En la arena no hay biomas: las áreas quedan vacías (K = {}).
import * as db from './db.js';
import { biomeAt, CHUNK } from './world/map.js';
import { ZONE } from './world/generate.js';
import { capacity, advance } from './rules/ecology.js';

const SAVE_MS = 30_000;  // como mucho, cada cuánto se guarda un área que solo avanzó
const CACHE_MAX = 2048;  // áreas en memoria (el orden del Map sirve de LRU)
const MIN_HOURS = 0.01;  // no avanza por menos de esto (~36 s)
const cache = new Map(); // "cx,cy" -> { cx, cy, K, n, t, savedAt }

// Capacidad del chunk (cx, cy) según el bioma de cada una de sus zonas de 16 m.
function capacityOf(cx, cy) {
  const biomes = [];
  for (let zy = 0; zy < CHUNK / ZONE; zy++) {
    for (let zx = 0; zx < CHUNK / ZONE; zx++) biomes.push(biomeAt(cx * CHUNK + zx * ZONE + ZONE / 2, cy * CHUNK + zy * ZONE + ZONE / 2));
  }
  return capacity(biomes);
}

function save(a, now) {
  if (Object.keys(a.K).length) db.saveArea(a.cx, a.cy, a.n, a.t);
  a.savedAt = now;
}

// El área como está guardada (sin avanzar): de la caché, de la DB o nueva e intacta (n = K).
function load(cx, cy, now) {
  const k = `${cx},${cy}`;
  let a = cache.get(k);
  if (a) {
    cache.delete(k); // refresca su lugar en el LRU
  } else {
    const K = capacityOf(cx, cy), rows = db.loadArea(cx, cy);
    const n = Object.fromEntries(Object.keys(K).map((kind) => [kind, rows.find((r) => r.kind === kind)?.n ?? K[kind]]));
    a = { cx, cy, K, n, t: rows[0]?.t ?? now, savedAt: rows.length ? now : 0 };
    if (cache.size >= CACHE_MAX) {
      const [oldKey, old] = cache.entries().next().value;
      save(old, now);
      cache.delete(oldKey);
    }
  }
  cache.set(k, a);
  return a;
}

// Fracción media (n/K) de cada especie en las 8 áreas vecinas que la tienen; una vecina nunca visitada
// (sin filas en la DB) cuenta como intacta. Las vecinas no se avanzan (aproximación).
function neighbors(a, now) {
  const sum = {}, cnt = {};
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const k = `${a.cx + dx},${a.cy + dy}`;
      const b = cache.get(k) ?? (db.loadArea(a.cx + dx, a.cy + dy).length ? load(a.cx + dx, a.cy + dy, now) : null);
      const K = b?.K ?? capacityOf(a.cx + dx, a.cy + dy);
      for (const kind of Object.keys(a.K)) {
        if (!K[kind]) continue;
        sum[kind] = (sum[kind] ?? 0) + (b ? b.n[kind] / K[kind] : 1);
        cnt[kind] = (cnt[kind] ?? 0) + 1;
      }
    }
  }
  return Object.fromEntries(Object.keys(sum).map((kind) => [kind, sum[kind] / cnt[kind]]));
}

// Área (cx, cy) avanzada hasta `now`: { cx, cy, K, n, t }. La primera vez nace intacta (n = K).
export function area(cx, cy, now) {
  const a = load(cx, cy, now);
  const hours = (now - a.t) / 3_600_000;
  if (hours >= MIN_HOURS && Object.keys(a.K).length) {
    advance(a.n, a.K, hours, neighbors(a, now));
    a.t = now;
  }
  if (now - a.savedAt >= SAVE_MS) save(a, now);
  return a;
}

// Murió un animal de `kind` que había aparecido en esta área (lo mate quien lo mate): uno menos.
export function kill(cx, cy, kind, now) {
  const a = area(cx, cy, now);
  if (a.n[kind] === undefined) return;
  a.n[kind] = Math.max(0, a.n[kind] - 1);
  save(a, now);
}

// Adelanta `hours` horas el reloj del área (comando /ecologia avanzar).
export function skip(cx, cy, hours, now) {
  load(cx, cy, now).t -= hours * 3_600_000;
  return area(cx, cy, now);
}
