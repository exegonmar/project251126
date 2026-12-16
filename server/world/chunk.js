// Tiles de un chunk (CHUNK×CHUNK, 1 tile = 1 m²) a partir del mapa macro y sus rasgos.
// Función pura: el mismo mundo y el mismo (cx, cy) dan siempre los mismos bytes (código del id del tile: ASCII o CP437 ≥ 128).
import { hash2, fbm } from './noise.js';
import { B, CHUNK, isPeak, biomeOf } from './generate.js';
import { townTile, townSize } from './town.js';
import { hermitTile, HERMIT_W, HERMIT_H } from './hermitage.js';
import { lairTile, structureOf } from './lairs.js';

const GORGE = 3; // metros de paso a cada lado de un río que cruza montañas

// Bioma macro -> [tile base, decoración, probabilidad de decoración].
export const LOOK = new Map([
  [B.OCEAN, ['w']], [B.LAKE, ['l']], [B.MOUNTAIN, ['m']], [B.SNOWPEAK, ['K']], [B.PASS, ['x']],
  [B.GLACIER, ['i', 'n', 0.10]], [B.TUNDRA, ['n', 'o', 0.03]], [B.TAIGA, ['j', 'A', 0.25]],
  [B.FOREST, ['g', 't', 0.22]], [B.GRASS, ['p', 'f', 0.03]], [B.SAVANNA, ['y', 'q', 0.02]],
  [B.DESERT, ['s', 'c', 0.02]], [B.SWAMP, ['b', 'u', 0.20]],
]);

// Vetas (industria, fase 1): dentro de la montaña (m) y la cumbre (K), manchas de ruido por mineral. La primera fila
// que cumple gana (lo raro primero). [tile, seed, escala (m), umbral en la montaña, umbral en la cumbre (null = no hay)].
const VEINS = [
  ['\u00ef', 9760, 3, null, 0.88], // adamantina (grados, fase 4.2): solo en las cumbres, la más rara
  ['\u00ee', 9740, 3, null, 0.87], // mithral: solo en las cumbres, más rara que las gemas
  ['J', 9700, 4, null, 0.83],  // gemas: solo en las cumbres, muy raras
  ['G', 9600, 5, 0.84, 0.80],  // oro: raro, más en las cumbres
  ['^', 9650, 6, 0.81, 0.80],  // plata (ciudad, fase 2): entre el oro y el hierro
  ['I', 9500, 7, 0.76, 0.78],  // hierro
  ['d', 9400, 7, 0.77, 0.80],  // cobre
  ['k', 9800, 9, 0.72, 0.78],  // carbón: el más común, menos en la cumbre
  // Grados, fase 4.4 (#55): piedras de experto y de maestro en manchas grandes (después de los minerales, que ganan).
  ['\u00f7', 9830, 14, 0.80, 0.76], // mármol: raro, más en las cumbres
  ['\u00f6', 9820, 16, 0.74, 0.74], // granito
];
function vein(t, x, y, seed) {
  for (const [id, s, scale, inM, inK] of VEINS) {
    const th = t === 'm' ? inM : inK;
    if (th !== null && fbm(x / scale, y / scale, seed + s, 2) > th) return id;
  }
  return t;
}

// Objetos sueltos a la vista (armas a distancia): sobre el suelo base de un bioma, muy pocas casillas tienen ramas,
// piedras o plumas (tiles 1–8 de world/tiles.js, se recogen con c). Suelo → [[tile, probabilidad], …].
// Recursos por bioma: arbustos (fibra), huesos, piedras y ramas en todo suelo (ids CP437 ≥ 128 de tiles.js: dejan el suelo
// del bioma, `into: 'suelo'`). Para que en cualquier bioma haya fibra, piedra o madera (salvo el glaciar, sin fibra ni madera).
const BUSH = '\u00e7', STONES = '\u00f9', TWIGS = '\u00f4', DRIFT = '\u00f0', BONES = '\u00c5'; // 231 τ, 249 ∙, 244 ⌠, 240 ≡, 197 ┼
// Granja silvestre, fase 2: cultivos silvestres en su bioma natural (CROPS.biomes de rules/farming.js): de ahí salen las semillas.
const WHEAT = '\u00e8', BARLEY = '\u00e3', RICE = '\u00f5', ALFALFA = '\u00fb', TURNIP = '\u00e5'; // 232 Φ, 227 π, 245 ⌡, 251 √, 229 σ
const LOOSE = {
  g: [['1', 0.006], ['7', 0.002], ['*', 0.0005], [BUSH, 0.01], [STONES, 0.002], [WHEAT, 0.002], [TURNIP, 0.002]], // hierba (bosque): ramas, plumas, panales, arbustos, piedras, trigo y nabo
  j: [['2', 0.006], [BUSH, 0.006], [STONES, 0.003], [BARLEY, 0.002], [TURNIP, 0.002]], // musgo (taiga): ramas, arbustos, piedras, cebada y nabo
  y: [['3', 0.004], [BUSH, 0.008], [STONES, 0.003], [BONES, 0.001], [WHEAT, 0.0015], [ALFALFA, 0.002]], // pasto seco (sabana): …, trigo y alfalfa
  p: [['8', 0.002], ['*', 0.0008], [BUSH, 0.008], [STONES, 0.002], [TWIGS, 0.002], [WHEAT, 0.0015], [BARLEY, 0.002], [ALFALFA, 0.002]], // pasto (pradera): …, trigo, cebada y alfalfa
  x: [['4', 0.01]],                // paso de montaña: piedras
  s: [['5', 0.003], [TWIGS, 0.002], [BONES, 0.002]], // arena: piedras, ramas secas, huesos (la fibra sale del cactus)
  n: [['6', 0.003], [BUSH, 0.004], [TWIGS, 0.001], [BONES, 0.001], [TURNIP, 0.0015]], // nieve (tundra): piedras, arbustos enanos, ramas, huesos, nabo
  i: [[STONES, 0.003], [BONES, 0.001]], // hielo (glaciar): piedras, huesos
  b: [[TWIGS, 0.006], [STONES, 0.001], [RICE, 0.004]], // barro (pantano): ramas, piedras, arroz (la fibra sale de los juncos)
};
function loose(t, x, y, seed) {
  let r = hash2(x, y, seed + 9900);
  for (const [id, p] of LOOSE[t] ?? []) {
    if (r < p) return id;
    r -= p;
  }
  return t;
}

// Madera a la deriva: en las orillas (a ≤ SHORE m de un río o arroyo, o del mar o un lago), una casilla de suelo de cada DRIFT_P.
const SHORE = 2, DRIFT_P = 0.03;

// Mini biomas (como los de Dwarf Fortress): manchas locales dentro del bioma macro, para que en todos lados haya algo de
// madera cerca y para variar el paisaje. No cambian el bioma macro (fauna, agricultura y ciudad lo siguen leyendo igual).
// Bioma → [[nombre, seed, escala (m), umbral de fbm, look con la forma de LOOK]]; la primera que cumple gana.
const PATCHES = new Map([
  [B.GRASS, [['soto de robles', 9200, 40, 0.68, ['g', 't', 0.35]]]],
  [B.SAVANNA, [['bosquecillo de acacias', 9200, 35, 0.68, ['y', 'q', 0.25]]]],
  [B.DESERT, [['oasis', 9200, 25, 0.75, ['y', 'q', 0.20]]]],
  [B.TUNDRA, [['bosquecillo de coníferas', 9200, 35, 0.68, ['j', 'A', 0.30]]]],
  [B.SWAMP, [['isla de robles', 9200, 30, 0.70, ['g', 't', 0.30]]]],
  [B.GLACIER, [['manchón de tundra', 9200, 40, 0.70, ['n', 'o', 0.03]]]],
  [B.FOREST, [['claro', 9200, 30, 0.70, ['p', 'f', 0.03]]]],
  [B.TAIGA, [['claro de musgo', 9200, 30, 0.70, ['j', BUSH, 0.03]]]],
]);
// Look de (x, y): el del bioma macro (con warp) o el de su mancha. Lo usan generateChunk y baseOf (mismo suelo).
function lookAt(ctx, x, y) {
  const biome = biomeOf(ctx, x, y);
  for (const [, s, scale, th, look] of PATCHES.get(biome) ?? []) {
    if (fbm(x / scale, y / scale, ctx.seed + s, 2) > th) return { biome, look, patch: true };
  }
  return { biome, look: LOOK.get(biome), patch: false };
}

// Grados, fase 4.3 (#54): maderas por grado entre los árboles comunes. Tejo (experto) entre las coníferas de la taiga, fresno
// (experto) entre los robles del bosque y madera oscura (maestro) solo en los bosques viejos (manchas de fbm, seed + 9420).
const YEW = '\u00f1', ASH = '\u00f2', DARK = '\u00f3';
function rareTree(t, biome, patch, x, y, seed) {
  const h = hash2(x, y, seed + 9450);
  if (t === 'A') return biome === B.TAIGA && !patch && h < 0.10 ? YEW : t;
  if (biome !== B.FOREST || patch) return t;
  if (fbm(x / 50, y / 50, seed + 9420, 2) > 0.72 && h < 0.15) return DARK; // bosque viejo
  return h > 0.88 ? ASH : t;
}

// Cerros: elevaciones de roca (montaña 'm', con las vetas de VEINS) en cualquier tierra. Dos capas: cerros grandes y raros
// y peñascos chicos, estos solo donde la máscara (ruido de baja frecuencia) los deja, para que salgan dispersos.
// [seed, escala (m), umbral, seed de la máscara, escala de la máscara, umbral de la máscara (null = sin máscara)].
const HILLS = [
  [9250, 60, 0.74, null, 0, 0],      // cerros grandes (40–80 m)
  [9260, 8, 0.74, 9270, 90, 0.60],   // peñascos chicos (5–15 m)
];
const HILL_RIM = 0.02, RIM_P = 0.10; // al pie del cerro grande (umbral − HILL_RIM), piedras sueltas
const HILL_GAP = 16;                 // m libres de cerros alrededor de la ciudad y las ermitas (no tapar las puertas)
function hill(x, y, seed) {
  for (const [s, scale, th, ms, mscale, mth] of HILLS) {
    if (ms !== null && fbm(x / mscale, y / mscale, seed + ms, 2) <= mth) continue;
    const v = fbm(x / scale, y / scale, seed + s, 2);
    if (v > th) return 'm';
    if (ms === null && v > th - HILL_RIM && hash2(x, y, seed + 9280) < RIM_P) return STONES;
  }
  return null;
}

// biomeOf (bioma macro con domain warp) vive en generate.js: placeTown mide la costa con el mismo.
// Suelo base en (x, y) (el de su mancha si la hay): lo que queda al recoger un recurso con `into: 'suelo'` (groundAt de map.js).
export const baseOf = (ctx, x, y) => lookAt(ctx, x, y).look[0];
const WET = new Set([B.OCEAN, B.LAKE]);
const nearSea = (ctx, x, y) => [[SHORE, 0], [-SHORE, 0], [0, SHORE], [0, -SHORE]].some(([dx, dy]) => WET.has(biomeOf(ctx, x + dx, y + dy)));

const key = (cx, cy) => cy * 65536 + cx;

// Índice por chunk de los segmentos de río y los vados (se arma al cargar el mundo).
export function indexFeatures({ rivers, fords }) {
  const segs = new Map(), fordIdx = new Map();
  const add = (map, x0, y0, x1, y1, item) => {
    for (let cy = Math.floor(y0 / CHUNK); cy <= Math.floor(y1 / CHUNK); cy++) {
      for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) {
        const k = key(cx, cy);
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(item);
      }
    }
  };
  for (const p of rivers) {
    for (let k = 0; k + 3 < p.length; k += 3) {
      const s = p.slice(k, k + 6); // [x1, y1, w1, x2, y2, w2]
      const m = Math.max(s[2], s[5]) / 2 + GORGE;
      add(segs, Math.min(s[0], s[3]) - m, Math.min(s[1], s[4]) - m, Math.max(s[0], s[3]) + m, Math.max(s[1], s[4]) + m, s);
    }
  }
  for (let k = 0; k < fords.length; k += 3) {
    const [x, y, r] = fords.slice(k, k + 3);
    add(fordIdx, x - r, y - r, x + r, y + r, [x, y, r]);
  }
  return { segs, fords: fordIdx };
}

// ctx = { seed, macro, mw, mh, segs, fords, volcanoes, town, hermits, lairs } (ver map.js). La ciudad (world/town.js), las
// ermitas (world/hermitage.js) y las guaridas de monstruos (world/lairs.js) pisan todo lo demás.
export function generateChunk(ctx, cx, cy) {
  const { seed, volcanoes } = ctx;
  const segs = ctx.segs.get(key(cx, cy)) ?? [];
  const fords = ctx.fords.get(key(cx, cy)) ?? [];
  const x0 = cx * CHUNK, y0 = cy * CHUNK;
  const vols = [];
  for (let k = 0; k < volcanoes.length; k += 3) {
    const [vx, vy, r] = volcanoes.slice(k, k + 3);
    if (vx + r >= x0 && vx - r < x0 + CHUNK && vy + r >= y0 && vy - r < y0 + CHUNK) vols.push([vx, vy, r]);
  }
  const t0 = ctx.town, ts = t0 && townSize(t0);
  const town = t0 && t0.x < x0 + CHUNK && t0.x + ts.w > x0 && t0.y < y0 + CHUNK && t0.y + ts.h > y0 ? t0 : null;
  const hermits = (ctx.hermits ?? []).filter((h) => h.x < x0 + CHUNK && h.x + HERMIT_W > x0 && h.y < y0 + CHUNK && h.y + HERMIT_H > y0);
  const lairs = (ctx.lairs ?? []).filter((l) => { const s = structureOf(l); return l.x < x0 + CHUNK && l.x + s.w > x0 && l.y < y0 + CHUNK && l.y + s.h > y0; });
  // Rectángulos (con margen) donde no hay cerros: la ciudad y las ermitas que tocan el chunk o su margen.
  const G = HILL_GAP, rects = [];
  if (t0) rects.push([t0.x, t0.y, ts.w, ts.h]);
  for (const h of ctx.hermits ?? []) rects.push([h.x, h.y, HERMIT_W, HERMIT_H]);
  for (const l of ctx.lairs ?? []) { const s = structureOf(l); rects.push([l.x, l.y, s.w, s.h]); }
  const clear = rects.filter(([rx, ry, w, h]) => rx - G < x0 + CHUNK && rx + w + G > x0 && ry - G < y0 + CHUNK && ry + h + G > y0);

  const out = new Uint8Array(CHUNK * CHUNK);
  for (let ly = 0; ly < CHUNK; ly++) {
    for (let lx = 0; lx < CHUNK; lx++) {
      const x = x0 + lx, y = y0 + ly, px = x + 0.5, py = y + 0.5;

      const { biome, look, patch } = lookAt(ctx, x, y);
      const [base, deco, prob] = look;
      let t = deco && hash2(x, y, seed + 3000) < prob ? deco : base;
      if (t === base) t = loose(t, x, y, seed);
      else if (t === 'A' || t === 't') t = rareTree(t, biome, patch, x, y, seed);
      if (biome === B.SWAMP && !patch && fbm(x / 6, y / 6, seed + 9300, 2) > 0.68) t = 'z'; // charcos turbios
      // Cerros en la tierra (no en el agua, la montaña ni los pasos, que no deben cerrarse), lejos de la ciudad y las ermitas; el río los atraviesa.
      if (!WET.has(biome) && !isPeak(biome) && biome !== B.PASS && !clear.some(([rx, ry, w, h]) => x >= rx - G && x < rx + w + G && y >= ry - G && y < ry + h + G)) {
        t = hill(x, y, seed) ?? t;
      }

      // Ríos: distancia al segmento más cercano menos su medio ancho.
      let gap = Infinity, width = 0;
      for (const [x1, y1, w1, x2, y2, w2] of segs) {
        const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy;
        const u = len2 ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2)) : 0;
        const w = w1 + (w2 - w1) * u;
        const g = Math.hypot(px - x1 - dx * u, py - y1 - dy * u) - w / 2;
        if (g < gap) { gap = g; width = w; }
      }
      if (gap <= 0 && biome !== B.OCEAN && biome !== B.LAKE) {
        t = width <= 4 ? 'a' : 'r';
        if (t === 'r' && fords.some(([fx, fy, r]) => (px - fx) ** 2 + (py - fy) ** 2 <= r * r)) t = 'v';
      } else if (gap <= GORGE && isPeak(biome)) {
        t = 'x'; // garganta: orillas caminables
      }
      // Madera a la deriva en las orillas (solo sobre el suelo base; el mar se mira solo en las candidatas: es caro).
      if (t === base && !isPeak(biome) && !WET.has(biome) && hash2(x, y, seed + 9950) < DRIFT_P && (gap <= SHORE || nearSea(ctx, x, y))) t = DRIFT;

      if (t === 'm' || t === 'K') t = vein(t, x, y, seed);
      if (vols.some(([vx, vy, r]) => (px - vx) ** 2 + (py - vy) ** 2 <= r * r)) t = 'L';
      if (town) t = townTile(town, x, y) ?? t;
      for (const h of hermits) t = hermitTile(h, x, y) ?? t;
      for (const l of lairs) { const lt = lairTile(l, x, y); if (lt !== null) t = lt || base; } // '' = el suelo del bioma
      out[ly * CHUNK + lx] = t.charCodeAt(0);
    }
  }
  return out;
}
