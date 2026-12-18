// Aldea palafítica de los hombres lagarto (G4d2, #102; formas orgánicas en #105 fase 3, #134): recetas sobre world/shapes.js. La
// forma sale del lugar (no hay dos iguales); la variante va en `fort` (placeLairs la elige al azar por el lugar, `variants` en
// STRUCTURES; en la arena, /fort 0–2). Va en tierra del pantano: la tierra del plano es una mancha (afuera queda el pantano) y
// trae su propia laguna de charco turbio (`z`: se nada), con la entrada al sur (los centinelas en tierra). Solo tiles que el
// jugador puede fabricar: pasarela de madera sobre el agua (205), muro de madera, puerta, cofre, barril, fogón.
//
// Leyenda (STILT_LEGEND / STILT_MARKS en world/lairs.js):
// . suelo del bioma   ' ' transparente (queda el pantano)   z charco turbio (agua)   = pasarela de madera (sobre el agua; también
// el piso de las chozas)   # muro de madera   D puerta abierta
// Puntos: c centinela (tierra)   G guerrero (en una choza)   g guerrero (sumergido en el agua)   H cazador (en la pasarela)
// h cazador (en tierra)   B bestia (cocodrilo, en el agua)   J jefe (el chamán)   X cofre   K barril de veneno   F fogón
import { hash2 } from './noise.js';
import { blob, building, settle, door, path, planner, cheb, retry, expect, gate } from './shapes.js';

export const STILT_W = 24, STILT_H = 14;
const W = STILT_W, H = STILT_H;
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const WALK = new Set(['.', '=', 'D', 'J', 'G', 'H', 'h', 'c']);
const MARKS = ['X', 'K', 'F', 'J', 'G', 'H', 'h', 'c']; // g y B nadan: no hace falta llegar a pie
// Cada variante: la caja de la laguna [x, y, ancho, alto], la del islote (si hay) y las chozas [centro x, centro y, ancho, alto]
// (la primera, la del chamán; sin el patio). Primero se ponen las chozas, cada una con su patio, y después se conectan con
// pasarelas desde el patio.
const VARIANTS = [
  // 0. Laguna: la choza del chamán al fondo y dos a los lados, sobre el agua.
  { lagoon: [2, 1, W - 4, H - 5], huts: [[12, 3, 7, 5], [4, 6, 6, 5], [20, 6, 6, 5]] },
  // 1. Isla: la choza del chamán en un islote en medio de la laguna y dos chozas sobre pilotes a los lados.
  { lagoon: [1, 1, W - 2, H - 4], islet: [6, 1, 12, 7], huts: [[12, 4, 7, 5], [4, 6, 5, 5], [20, 6, 5, 5]] },
  // 2. Orilla: la laguna ocupa el norte; tres chozas sobre el agua junto a la orilla.
  { lagoon: [1, 1, W - 2, 8], huts: [[12, 3, 7, 5], [5, 4, 6, 5], [19, 4, 6, 5]] },
];
export const STILT_VARIANTS = VARIANTS.length;
export const stiltPlan = (l) => {
  const v = Math.max(0, Math.min(VARIANTS.length - 1, l.fort ?? 0));
  return retry(Math.floor(hash2(l.x, l.y, 7860 + v) * 1e6), (seed) => village(l, VARIANTS[v], seed));
};

function village(l, V, seed) {
  const what = `aldea lagarto en ${l.x},${l.y}`;
  const { mask, dist, entry, chan } = blob(W, H, seed, { fill: 1.05, rough: 0.22 });
  const g = mask.map((row) => row.map((on) => (on ? '.' : ' ')));
  // La laguna (y el islote): manchas sin canal dentro de su caja, solo sobre la tierra del plano.
  const patch = ([x0, y0, w, h], s, ch) => {
    const { body } = blob(w, h, s, { fill: 1.08, rough: 0.3, passes: 1, entry: false });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (body[y][x] && g[y0 + y]?.[x0 + x] !== ' ' && g[y0 + y]?.[x0 + x] !== undefined) g[y0 + y][x0 + x] = ch;
  };
  patch(V.lagoon, seed + 1, 'z');
  if (V.islet) patch(V.islet, seed + 2, '.');
  const ex = entry[0][0], { gy } = gate(chan, dist, ex);
  for (const [x, y] of chan) g[y][x] = '.';
  const shore = { x: ex, y: H - 1 };
  // Lo que se pisa desde la entrada (la orilla), para saber hasta dónde llevar cada pasarela.
  const land = () => {
    const out = [], seen = new Set(entry.map(([x, y]) => `${x},${y}`)), q = [...entry];
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      out.push([x, y]);
      for (const [dx, dy] of N4) {
        const k = `${x + dx},${y + dy}`;
        if (!seen.has(k) && WALK.has(g[y + dy]?.[x + dx])) { seen.add(k); q.push([x + dx, y + dy]); }
      }
    }
    return out;
  };
  const water = (x, y) => g[y]?.[x] === 'z';
  // Las chozas: cada una armada de antemano con su patio (shapes.building: patio + muros + interior), en su lugar o lo más cerca
  // que entre sin pisar otra (settle, como las salas de Brogue). Muro de madera y piso de pasarela; el patio no se dibuja (sobre
  // el agua sigue siendo agua): solo separa las chozas y por él sale la pasarela.
  const used = new Map(); // "x,y" → 'i' | 'w' | 'y' de las chozas ya puestas
  const huts = V.huts.map(([cx, cy, w, h], i) => {
    const b = building(w, h, seed + 41 * i);
    const prefer = { x: cx - (b.w >> 1) + Math.floor(hash2(seed, i, 7870) * 3) - 1, y: cy - (b.h >> 1) + Math.floor(hash2(seed, i, 7871) * 3) - 1 };
    const at = settle(b, prefer, Math.max(W, H), (k, x, y) => {
      const t = g[y]?.[x], was = used.get(`${x},${y}`);
      if (t === undefined) return false;                                     // dentro del plano
      if (was && (k !== 'y' || was !== 'y')) return false;                   // a lo sumo comparten patio
      if (k === 'y') return true;                                            // el patio cae donde sea (afuera queda el terreno)
      return y < H - 3 && (t === 'z' || t === '.');                         // la casa, sobre la aldea y lejos de la entrada
    });
    if (!at) throw new Error(`${what}: no entra la choza ${i}`);
    const house = { floor: [], walls: [], yard: [] };
    for (let y = 0; y < b.h; y++) {
      for (let x = 0; x < b.w; x++) {
        const k = b.at(x, y), X = at.x + x, Y = at.y + y;
        if (!k) continue;
        used.set(`${X},${Y}`, k);
        if (k === 'i') { g[Y][X] = '='; house.floor.push({ x: X, y: Y }); }
        else if (k === 'w') { g[Y][X] = '#'; house.walls.push({ x: X, y: Y }); }
        else { if (g[Y][X] === ' ') g[Y][X] = '.'; house.yard.push({ x: X, y: Y }); } // sobre el agua, el patio sigue siendo agua
      }
    }
    const is = (list) => (x, y) => list.some((p) => p.x === x && p.y === y);
    house.door = door(house.walls, (x, y) => g[y][x] === '#', is(house.floor), is(house.yard), shore);
    if (!house.door) throw new Error(`${what}: la puerta de la choza ${i}`);
    g[house.door.y][house.door.x] = 'D';
    return house;
  });
  // Después, los caminos: de la puerta de cada choza hasta lo que ya se pisa desde la orilla (la tierra o una pasarela anterior),
  // por el agua: lo que cruza el agua queda de pasarela.
  for (const house of huts) {
    const out = N4.map(([dx, dy]) => [house.door.x + dx, house.door.y + dy]).find(([x, y]) => house.yard.some((p) => p.x === x && p.y === y));
    const way = path(W, H, (x, y) => ['z', '.', '='].includes(g[y]?.[x]), out, land());
    if (!way) throw new Error(`${what}: el camino de una choza`);
    for (const [x, y] of way) if (g[y][x] === 'z') g[y][x] = '=';
  }
  const P = planner(g, (ch) => WALK.has(ch), MARKS, entry);
  for (const x of [ex, ex + 1]) if (P.put({ x, y: gy }, 'c')) P.take({ x, y: gy });
  const all = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) all.push({ x, y, d: dist[y]?.[x] ?? -1, h: hash2(l.x + x, l.y + y, 7880) });
  all.sort((a, b) => a.h - b.h);
  const inHut = (house) => all.filter((p) => house.floor.some((f) => f.x === p.x && f.y === p.y));
  // La choza del chamán: el chamán, su cofre y el barril de veneno, lejos de la puerta. Las otras: un guerrero cada una.
  const far = (house) => inHut(house).filter((p) => cheb(p, house.door) > 1);
  if (!P.pick(far(huts[0]), 'J', 1, 0, '=')) throw new Error(`${what}: el chamán`);
  if (!P.pick(far(huts[0]), 'X', 1, 0, '=')) throw new Error(`${what}: el cofre`);
  if (!P.pick(far(huts[0]), 'K', 1, 0, '=')) throw new Error(`${what}: el barril`);
  for (const house of huts.slice(1)) if (!P.pick(inHut(house), 'G', 1, 0, '=')) throw new Error(`${what}: un guerrero`);
  // En el agua honda (agua alrededor, lejos de las pasarelas): los sumergidos y los cocodrilos, separados.
  const deep = all.filter((p) => water(p.x, p.y) && N4.every(([dx, dy]) => water(p.x + dx, p.y + dy)));
  const wet = all.filter((p) => water(p.x, p.y));
  for (const [ch, n] of [['B', 2], ['g', 4]]) if (P.spread(deep, ch, n, 2, 'z') < n) P.spread(wet, ch, n - P.taken.filter((p) => g[p.y][p.x] === ch).length, 1, 'z');
  // En tierra, junto a la orilla: el fogón; los cazadores en la pasarela (o en tierra si hay poca).
  const ground = all.filter((p) => g[p.y][p.x] === '.' && p.d >= 0);
  const open8 = (p) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (g[p.y + dy]?.[p.x + dx] !== '.') return false; return true; };
  if (!P.spread(ground.filter((p) => p.y < gy - 1 && open8(p)), 'F', 1, 2) && !P.spread(ground.filter((p) => p.y < gy), 'F', 1, 1)) throw new Error(`${what}: el fogón`);
  const walk = all.filter((p) => g[p.y][p.x] === '=' && !huts.some((h) => h.floor.some((f) => f.x === p.x && f.y === p.y)));
  const k = P.pick(walk, 'H', 2, 2, '=');
  if (k < 2) P.spread(ground.filter((p) => p.y < gy), 'h', 2 - k, 2);
  const rows = expect(P.check(what), what, [['c', 2], ['J', 1], ['X', 1], ['K', 1], ['G', 2], ['g', 4], ['B', 2], ['F', 1]]);
  if (rows.join('').split(/[Hh]/).length - 1 !== 2) throw new Error(`${what}: los cazadores`);
  return rows;
}
