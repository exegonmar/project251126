// Criptas de no muertos (G4b1, #87; formas orgánicas en #105 fase 3, #134): recetas sobre world/shapes.js, como camps.js y
// villages.js. La forma sale del lugar (no hay dos iguales); la variante va en `fort` (placeLairs la elige al azar por el lugar,
// `variants` en STRUCTURES; en la arena, /fort 0–2) y cambia la receta, no el tamaño ni los puntos. La entrada es siempre al sur
// (los puntos `centinela` en el portón). Adentro, suelo de cueva (`dark`: noche cerrada; los no muertos ven en la oscuridad).
// Tiles: muro y columna de granito, reja de hierro y tumba se fabrican; el altar profanado no (decisión del usuario: decoración).
//
// Leyenda (CRYPT_LEGEND / CRYPT_MARKS en world/lairs.js):
// . suelo del bioma   , suelo de cueva (oscuro)   # muro de granito   C columna de granito   ! reja de hierro
// t tumba (sin nadie)   A altar profanado   ' ' transparente (queda el terreno)
// Puntos: E tumba de un esqueleto   Z tumba de un zombi (salen a su lado)   c centinela (adentro)   k centinela (afuera)
// H arquero   R bruto (adentro)   r bruto (afuera)   J jefe (el necrófago)   X cofre
import { hash2 } from './noise.js';
import { blob, ring, hut, door, tunnel, planner, cheb, retry, expect, gate } from './shapes.js';

export const CRYPT_W = 24, CRYPT_H = 16;
const W = CRYPT_W, H = CRYPT_H;
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const WALK = new Set(['.', ',', 'c', 'k', 'H', 'R', 'r', 'J']);
const MARKS = ['X', 'J', 'c', 'k', 'H', 'R', 'r', 'E', 'Z'];
const VARIANTS = [mausoleum, niches, graveyard];
export const CRYPT_VARIANTS = VARIANTS.length;
export const cryptPlan = (l) => {
  const v = Math.max(0, Math.min(VARIANTS.length - 1, l.fort ?? 0));
  return retry(Math.floor(hash2(l.x, l.y, 7810 + v) * 1e6), (seed) => VARIANTS[v](l, seed));
};
const WANT = [['E', 3], ['Z', 4], ['H', 2], ['J', 1], ['X', 1], ['A', 2]];

// Lo que va adentro de una sala con altar, sobre las casillas `floor` ({x, y, d, h}) de suelo `on`: el altar (dos casillas
// juntas contra el muro, lo más hondo posible), el jefe delante y el cofre al lado.
function altar(g, P, floor, on, what) {
  const wall = (x, y) => g[y]?.[x] === '#';
  const pairs = floor.filter((p) => g[p.y][p.x] === on && g[p.y][p.x + 1] === on && N4.some(([dx, dy]) => wall(p.x + dx, p.y + dy)) && N4.some(([dx, dy]) => wall(p.x + 1 + dx, p.y + dy)))
    .sort((a, b) => b.d - a.d || a.h - b.h);
  for (const p of pairs) {
    const q = { x: p.x + 1, y: p.y };
    if (!P.put(p, 'A')) continue;
    if (!P.put(q, 'A')) { g[p.y][p.x] = on; continue; }
    P.take(p); P.take(q);
    const front = floor.filter((f) => (cheb(f, p) === 1 || cheb(f, q) === 1) && f.d < p.d).sort((a, b) => b.d - a.d || a.h - b.h);
    if (!P.pick(front, 'J', 1, 0, on)) throw new Error(`${what}: el jefe`);
    const J = P.taken[P.taken.length - 1];
    if (!P.pick(floor.filter((f) => cheb(f, J) === 1 || cheb(f, q) === 1).sort((a, b) => a.h - b.h), 'X', 1, 0, on)) throw new Error(`${what}: el cofre`);
    return;
  }
  throw new Error(`${what}: el altar`);
}
// Tumbas contra el muro (una casilla de muro al lado), separadas: los 3 esqueletos, los 4 zombis y `empty` vacías.
function tombs(g, P, list, on, empty) {
  const byWall = list.filter((p) => N4.some(([dx, dy]) => ['#', '!'].includes(g[p.y + dy]?.[p.x + dx])));
  for (const [ch, n] of [['E', 3], ['Z', 4], ['t', empty]]) {
    const k = P.pick(byWall, ch, n, 1, on);
    if (k < n) P.pick(list, ch, n - k, 1, on); // si no alcanza el muro, sueltas
  }
}
// Columnas donde la sala es ancha (rodeadas de suelo), separadas.
function columns(g, P, list, on, n) {
  const open8 = (p) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (g[p.y + dy]?.[p.x + dx] !== on) return false; return true; };
  P.pick(list.filter(open8), 'C', n, 3, on);
}
const cellsOf = (l, mask, dist, salt) => {
  const out = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mask(x, y)) out.push({ x, y, d: dist[y][x], h: hash2(l.x + x, l.y + y, salt) });
  return out.sort((a, b) => a.h - b.h);
};
// El portón en el muro: los centinelas `ch` en la fila de arriba del canal; lo de más abajo del canal, sendero de afuera.
function entrance(g, P, chan, gy, ch, inner) {
  for (const [x, y] of chan) g[y][x] = y === gy ? inner : '.';
  for (const [x, y] of chan) if (y === gy && P.put({ x, y }, ch)) P.take({ x, y });
}

// 0. Mausoleo: una sala grande excavada con el muro de granito que sigue su forma, columnas donde es ancha, las tumbas contra el
// muro y el altar al fondo.
function mausoleum(l, seed) {
  const what = `mausoleo en ${l.x},${l.y}`;
  const { mask, body, dist, entry, chan } = blob(W, H, seed, { fill: 0.96, rough: 0.3 });
  const g = mask.map((row) => row.map((on) => (on ? ',' : ' ')));
  const wall = ring(body);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (wall[y][x]) g[y][x] = '#';
  const ex = entry[0][0], { gy, dg } = gate(chan, dist, ex);
  const P = planner(g, (ch) => WALK.has(ch), MARKS, entry);
  entrance(g, P, chan, gy, 'c', ',');
  const floor = cellsOf(l, (x, y) => body[y][x], dist, 7820);
  altar(g, P, floor, ',', what);
  columns(g, P, floor.filter((p) => p.d > dg + 2), ',', 4);
  tombs(g, P, floor.filter((p) => p.d > dg + 1), ',', 3);
  P.spread(floor.filter((p) => p.d > dg + 3), 'H', 2, 3, ',');
  P.spread(floor.filter((p) => p.d > dg + 2), 'R', 1, 2, ',');
  return expect(P.check(what), what, [...WANT, ['c', 2], ['R', 1]]);
}

// 1. Cripta de nichos: un pasillo que serpentea de la entrada a la sala del altar (al fondo) y cuatro nichos de tumbas a los
// lados, cada uno unido al pasillo; todo excavado y con el muro de granito que sigue la forma.
function niches(l, seed) {
  const what = `cripta de nichos en ${l.x},${l.y}`;
  const dug = Array.from({ length: H }, () => new Array(W).fill(false));
  const dig = (x, y) => { if (x >= 1 && y >= 1 && x < W - 1 && y < H - 1) dug[y][x] = true; };
  const stamp = (x0, y0, w, h, s) => {
    const { body } = blob(w, h, s, { fill: 1.05, rough: 0.3, passes: 1, entry: false }), cells = new Set();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (body[y][x]) { dig(x0 + x, y0 + y); cells.add(`${x0 + x},${y0 + y}`); }
    return cells;
  };
  const r = (k, n) => Math.floor(hash2(seed, k, 7830) * n);
  const ex = (W >> 1) - 1;
  // La sala del altar, arriba; el pasillo baja serpenteando hasta la entrada.
  const hall = stamp(5 + r(1, 3) - 1, 0, 14, 7, seed);
  const mid = { x: ex + r(2, 5) - 2, y: 8 + r(3, 2) };
  tunnel(dig, { x: ex, y: H - 2 }, mid);
  tunnel(dig, mid, { x: ex + r(4, 3) - 1, y: 4 });
  // Los nichos: dos a cada lado, a distinta altura, unidos al pasillo.
  const nicheAt = [[1, 5 + r(5, 2)], [1, 10 + r(6, 2)], [W - 9, 5 + r(7, 2)], [W - 9, 10 + r(8, 2)]];
  nicheAt.forEach(([x0, y0], i) => {
    stamp(x0, Math.min(y0, H - 6), 8, 5, seed + 17 * (i + 1));
    tunnel(dig, { x: x0 < ex ? x0 + 4 : x0 + 3, y: Math.min(y0, H - 6) + 2 }, { x: mid.x, y: Math.min(y0, H - 6) + 2 });
  });
  for (const x of [ex, ex + 1]) dug[H - 1][x] = true; // la entrada (en el muro de abajo)
  const dist = Array.from({ length: H }, () => new Array(W).fill(-1));
  const entry = [[ex, H - 1], [ex + 1, H - 1]];
  const g = dug.map((row) => row.map((on) => (on ? ',' : ' ')));
  const wall = ring(dug);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (wall[y][x]) g[y][x] = '#';
  const P = planner(g, (ch) => WALK.has(ch), MARKS, entry);
  // Distancia desde la entrada por lo excavado (BFS del planner: lo hondo = la sala del altar).
  const q = [...entry];
  for (const [x, y] of q) dist[y][x] = 0;
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of N4) if (dug[y + dy]?.[x + dx] && dist[y + dy][x + dx] < 0) { dist[y + dy][x + dx] = dist[y][x] + 1; q.push([x + dx, y + dy]); }
  }
  if (dug.some((row, y) => row.some((on, x) => on && dist[y][x] < 0))) throw new Error(`${what}: algo excavado no se une`);
  for (const x of [ex, ex + 1]) if (P.put({ x, y: H - 1 }, 'c')) P.take({ x, y: H - 1 });
  const floor = cellsOf(l, (x, y) => dug[y][x] && y < H - 1, dist, 7835);
  const inHall = (p) => hall.has(`${p.x},${p.y}`), inNiche = (p) => !inHall(p) && (p.x <= 8 || p.x >= W - 9);
  altar(g, P, floor.filter(inHall), ',', what);
  columns(g, P, floor.filter(inHall), ',', 2);
  tombs(g, P, floor.filter(inNiche), ',', 2);
  P.spread(floor.filter(inNiche), 'H', 2, 3, ',');
  if (P.taken.filter((p) => g[p.y][p.x] === 'H').length < 2) P.spread(floor.filter((p) => p.y > 6), 'H', 2 - P.taken.filter((p) => g[p.y][p.x] === 'H').length, 1, ',');
  P.pick(floor.filter((p) => !inNiche(p) && p.y > 6 && p.d > 2), 'R', 1, 0, ',');
  return expect(P.check(what), what, [...WANT, ['c', 2], ['R', 1]]);
}

// 2. Cementerio con panteón: una mancha al aire libre tras una reja de hierro que sigue su forma, las tumbas en hileras sueltas
// y el panteón de granito del necrófago al fondo (con su altar y su cofre; la puerta, abierta, mira a la entrada).
function graveyard(l, seed) {
  const what = `cementerio en ${l.x},${l.y}`;
  const { mask, body, dist, entry, chan } = blob(W, H, seed, { fill: 1.0, rough: 0.26 });
  const g = mask.map((row) => row.map((on) => (on ? '.' : ' ')));
  const fence = ring(body);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (fence[y][x]) g[y][x] = '!';
  const ex = entry[0][0], { gy, dg } = gate(chan, dist, ex);
  // El panteón: una casa de granito de 10×6 lo más al fondo que entre (con una casilla libre alrededor).
  let best = null;
  for (let y0 = 0; y0 + 6 <= H; y0++) {
    for (let x0 = 0; x0 + 10 <= W; x0++) {
      let ok = true;
      for (let y = y0 - 1; ok && y <= y0 + 6; y++) for (let x = x0 - 1; ok && x <= x0 + 10; x++) ok = !!body[y]?.[x] && dist[y][x] > dg + 3;
      const d = ok && dist[y0 + 3][x0 + 5];
      if (ok && (!best || d > best.d)) best = { x0, y0, d };
    }
  }
  if (!best) throw new Error(`${what}: no entra el panteón`);
  const { inside, wall } = hut(10, 6, seed + 5);
  const walls = [];
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 10; x++) {
      const X = best.x0 + x, Y = best.y0 + y;
      if (inside[y][x]) g[Y][X] = ',';
      else if (wall[y][x]) { g[Y][X] = '#'; walls.push({ x: X, y: Y }); }
    }
  }
  const d = door(walls, (x, y) => g[y][x] === '#', (x, y) => g[y]?.[x] === ',', (x, y) => g[y]?.[x] === '.', { x: ex, y: H - 1 });
  if (!d) throw new Error(`${what}: la puerta del panteón`);
  g[d.y][d.x] = ',';
  const P = planner(g, (ch) => WALK.has(ch), MARKS, entry);
  entrance(g, P, chan, gy, 'k', '.');
  const tomb = cellsOf(l, (x, y) => g[y][x] === ',' && !(x === d.x && y === d.y), dist, 7840).map((p) => ({ ...p, d: cheb(p, d) })); // lo hondo del panteón = lejos de su puerta
  altar(g, P, tomb.filter((p) => cheb(p, d) > 1), ',', what);
  columns(g, P, tomb, ',', 2);
  // Las tumbas al aire libre: en hileras (cada 3 filas, empezando por una al azar) con huecos al azar; no frente al panteón.
  const row0 = Math.floor(hash2(seed, 1, 7845) * 3);
  const yard = cellsOf(l, (x, y) => g[y][x] === '.' && dist[y][x] > dg + 1, dist, 7846);
  const rows = yard.filter((p) => (p.y + row0) % 3 === 0 && cheb(p, d) > 2 && hash2(l.x + p.x, l.y + p.y, 7847) < 0.7);
  for (const [ch, n] of [['E', 3], ['Z', 4], ['t', 5]]) {
    const k = P.pick(rows, ch, n, 1);
    if (k < n) P.pick(yard.filter((p) => cheb(p, d) > 2), ch, n - k, 1);
  }
  P.pick(yard.filter((p) => cheb(p, d) > 2), 'H', 1, 3);
  P.pick(tomb, 'H', 1, 1, ',');
  if (P.taken.filter((p) => g[p.y][p.x] === 'H').length < 2) P.pick(yard, 'H', 1, 2);
  P.spread(yard.filter((p) => p.d > dg + 2 && p.d < dg + 7), 'r', 1, 1);
  return expect(P.check(what), what, [...WANT, ['k', 2], ['r', 1]]);
}
