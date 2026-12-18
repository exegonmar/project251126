// Aldeas y campamentos madereros de monstruos (G4a1, #86; formas orgánicas en #105 fase 2, #133). Recetas sobre world/shapes.js,
// como camps.js: la forma sale del lugar (no hay dos iguales) y `fort` solo cambia el cerco. Mismos puntos que siempre (los
// muertos se guardan por puesto) y la entrada al sur (los centinelas en el portón). Solo tiles que el jugador puede fabricar
// (decisión de G1): muro de piedra, puerta, suelo de piedra, empalizada, fogón, saco, cama, silla, cofre, carbonera; y los árboles
// del maderero. Cada plano se valida (planner); si una forma no sirve, se prueba la semilla siguiente (determinista).
//
// Leyenda (VILLAGE_LEGEND / LUMBER_LEGEND en world/lairs.js):
// . suelo del bioma   ' ' transparente (queda el terreno)   P empalizada   W muro de piedra (cerco)   m muro de piedra (casa)
// D puerta abierta   s suelo de piedra   ^ saco de dormir   b cama   h silla   f fogón (sin punto)   C carbonera
// A t árbol del bioma (conífera o roble)   ñ tejo, ò fresno, ó madera oscura (los árboles mejores del maderero): los talan los
// leñadores y rebrotan solo aquí
// Puntos: c centinela   G guerrero (afuera)   g guerrero (en una casa)   H hondero/arquero   R bruto (el ogro)   j jefe (en su
// casa)   J jefe (afuera)   X cofre   F fogón (comida y relevo)   B bestia   L lámpara (en un muro de piedra)   M leñador
// ? trampa (punto `trampa`: un foso oculto adentro, en el paso del cerco del jefe)
import { hash2 } from './noise.js';
import { blob, ring, hut, door, reach, planner, cheb } from './shapes.js';

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const tries = (what, l, fn) => {
  const seed = Math.floor(hash2(l.x, l.y, what === 'aldea' ? 7630 : 7650) * 1e6);
  for (let t = 0; ; t++) {
    try { return fn(seed + t * 977); } catch (e) { if (t >= 39) throw e; }
  }
};
const count = (rows, ch) => rows.join('').split(ch).length - 1;
const expect = (rows, what, want) => {
  for (const [ch, n] of want) if (count(rows, ch) !== n) throw new Error(`${what}: ${n} ${ch} (hay ${count(rows, ch)})`);
  return rows;
};
// El portón: la fila de más arriba del canal de la mancha (donde el sendero entra); dg = su distancia a la entrada.
const gateOf = (chan, dist, ex) => { const gy = Math.min(...chan.map(([, y]) => y)); return { gy, dg: dist[gy][ex] >= 0 ? dist[gy][ex] : dist[gy][ex + 1] }; };
// El cerco por `fort` que sigue la mancha (body): ch en el borde y el canal abierto (el portón y el sendero).
function fence(g, body, chan, ch) {
  const f = ring(body);
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) if (f[y][x]) g[y][x] = ch;
  for (const [x, y] of chan) g[y][x] = '.';
}

// ---------- Aldea (32×20) ----------
// Una mancha grande con su cerco (fort 0 abierta, 1 empalizada, 2 muralla de piedra, 3 muralla y la casa del jefe cercada por
// dentro, con un foso en su paso), cuatro casas orgánicas de tamaños distintos (la del jefe, la más grande y la más honda; la de
// los guerreros; dos más chicas), una plaza con el fogón y sus sillas en el medio, dos fogones más y una lámpara en un muro de
// cada casa.
export const VILLAGE_W = 32, VILLAGE_H = 20;
const V_WALK = new Set(['.', 's', 'D', '^', 'b', 'h', 'c', 'g', 'H', 'R', 'j', 'B', '?']);
const V_MARKS = ['F', 'X', 'c', 'g', 'H', 'R', 'j', 'B', 'L', '?'];
// Las casas: [ancho, alto] de la caja (con muros), de mayor a menor; qué va adentro.
const HOUSES = [
  { w: 10, h: 7, min: [8, 6], stuff: [['b', 1], ['X', 1], ['j', 1], ['h', 1]] }, // el jefe
  { w: 9, h: 6, min: [8, 6], stuff: [['^', 4], ['g', 2]] },                     // los guerreros
  { w: 7, h: 6, min: [6, 5], stuff: [['^', 2], ['g', 1]] },
  { w: 7, h: 6, min: [6, 5], stuff: [['^', 2], ['g', 1]] },
];

export const villagePlan = (l) => tries('aldea', l, (seed) => village(l, Math.max(0, Math.min(3, l.fort ?? 1)), seed));

function village(l, fort, seed) {
  const W = VILLAGE_W, H = VILLAGE_H, what = `aldea en ${l.x},${l.y}`;
  const { mask, body, dist, entry, chan } = blob(W, H, seed, { fill: 1.02, rough: 0.22 });
  const g = mask.map((row) => row.map((on) => (on ? '.' : ' ')));
  if (fort >= 1) fence(g, body, chan, fort === 1 ? 'P' : 'W');
  const ex = entry[0][0], { gy, dg } = gateOf(chan, dist, ex);
  const cells = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (body[y][x]) cells.push({ x, y, d: dist[y][x], h: hash2(l.x + x, l.y + y, 7640) });
  const mx = cells.reduce((t, p) => t + p.x, 0) / cells.length, my = cells.reduce((t, p) => t + p.y, 0) / cells.length;
  const plaza = { x: Math.round(mx), y: Math.round(my) };
  // Lo que no puede tapar una casa: la plaza (radio 2,5), el portón y lo que queda delante. La caja va dentro de la mancha; la
  // calle de 1 casilla alrededor puede ser el cerco (la casa se apoya en él), pero no otra casa ni la plaza.
  const plazaAt = (x, y) => Math.hypot(x - plaza.x, y - plaza.y) <= 2.5;
  const keep = (x, y, edge) => (edge ? !!body[y]?.[x] && (plazaAt(x, y) || dist[y][x] <= dg + 2) : !body[y]?.[x] || plazaAt(x, y) || dist[y][x] <= dg + 2);
  const used = g.map((row) => row.map(() => false));
  const houses = [];
  HOUSES.forEach((spec, i) => {
    for (let w = spec.w, h = spec.h; w >= spec.min[0] && h >= spec.min[1]; w--, h--) {
      // Cajas posibles: todo adentro, sin tocar lo reservado ni otra casa (1 casilla de calle alrededor).
      const fits = [];
      for (let y0 = 0; y0 + h <= H; y0++) {
        for (let x0 = 0; x0 + w <= W; x0++) {
          let ok = true;
          for (let y = y0 - 1; ok && y <= y0 + h; y++) {
            for (let x = x0 - 1; ok && x <= x0 + w; x++) {
              const edge = y < y0 || x < x0 || y === y0 + h || x === x0 + w;
              ok = !keep(x, y, edge) && !used[y]?.[x];
            }
          }
          if (ok) fits.push({ x0, y0, d: dist[y0 + (h >> 1)][x0 + (w >> 1)], h: hash2(l.x + x0, l.y + y0, 7641 + i) });
        }
      }
      if (!fits.length) continue;
      const at = i === 0 ? fits.sort((a, b) => b.d - a.d || a.h - b.h)[0] : fits.sort((a, b) => a.h - b.h)[0]; // el jefe, al fondo
      const { inside, wall } = hut(w, h, seed + 31 * i);
      const house = { i, x0: at.x0, y0: at.y0, w, h, floor: [], walls: [] };
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          used[at.y0 + y][at.x0 + x] = true;
          if (inside[y][x]) { g[at.y0 + y][at.x0 + x] = 's'; house.floor.push({ x: at.x0 + x, y: at.y0 + y }); }
          else if (wall[y][x]) { g[at.y0 + y][at.x0 + x] = 'm'; house.walls.push({ x: at.x0 + x, y: at.y0 + y }); }
        }
      }
      // Lo de la caja que no es casa (sus esquinas redondeadas) sigue siendo suelo de la aldea.
      const isIn = (x, y) => house.floor.some((p) => p.x === x && p.y === y);
      const d = door(house.walls, (x, y) => g[y][x] === 'm', isIn, (x, y) => g[y]?.[x] === '.', plaza);
      if (!d) throw new Error(`${what}: la puerta de la casa ${i}`);
      g[d.y][d.x] = 'D';
      house.door = d;
      houses.push(house);
      return;
    }
    throw new Error(`${what}: no entra la casa ${i}`);
  });
  // fort 3: el cerco interior de piedra alrededor de la casa del jefe (a una casilla de sus muros), con un paso frente a su
  // puerta y un foso oculto en el paso.
  const P = planner(g, (ch) => V_WALK.has(ch), V_MARKS, entry);
  if (fort === 3) {
    const chief = houses[0], core = g.map((row) => row.map(() => false));
    for (const p of [...chief.floor, ...chief.walls]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (body[p.y + dy]?.[p.x + dx]) core[p.y + dy][p.x + dx] = true;
    const f = ring(core, (x, y) => body[y][x] && g[y][x] === '.');
    const walls = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (f[y][x]) { g[y][x] = 'W'; walls.push({ x, y }); }
    const gate = door(walls, (x, y) => g[y][x] === 'W', (x, y) => core[y]?.[x] && g[y][x] === '.', (x, y) => g[y]?.[x] === '.' && !core[y][x], chief.door);
    if (!gate) throw new Error(`${what}: el paso del cerco del jefe`);
    g[gate.y][gate.x] = '?';
    P.take(gate);
  }
  // Centinelas en el portón; la plaza (fogón y dos sillas).
  for (const x of [ex, ex + 1]) if (P.put({ x, y: gy }, 'c')) P.take({ x, y: gy });
  const open8 = (p) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (g[p.y + dy]?.[p.x + dx] !== '.') return false; return true; };
  const free = cells.filter((p) => g[p.y][p.x] === '.');
  const fire = free.filter(open8).sort((a, b) => Math.hypot(a.x - plaza.x, a.y - plaza.y) - Math.hypot(b.x - plaza.x, b.y - plaza.y));
  if (!P.pick(fire, 'F', 1, 1)) throw new Error(`${what}: el fogón`);
  const F = P.taken[P.taken.length - 1];
  P.pick(free.filter((p) => cheb(p, F) === 1 && p.y === F.y).sort((a, b) => a.h - b.h), 'h', 2, 0); // sillas a los lados
  // Adentro de cada casa: lo suyo; una lámpara en un muro que da afuera.
  for (const house of houses) {
    const floor = house.floor.map((p) => ({ ...p, h: hash2(l.x + p.x, l.y + p.y, 7645) })).sort((a, b) => a.h - b.h);
    const far = [...floor].sort((a, b) => cheb(b, house.door) - cheb(a, house.door) || a.h - b.h);
    for (const [ch, n] of HOUSES[house.i].stuff) {
      const list = ch === 'X' || ch === 'b' ? far : ch === 'j' ? floor.filter((p) => cheb(p, house.door) > 1) : floor;
      const k = P.pick(list, ch, n, 0, 's');
      if (k < n) P.pick(floor, ch, n - k, -1, 's'); // casas chicas: cualquier piso libre
    }
    const lamp = house.walls.filter((p) => g[p.y][p.x] === 'm' && N4.some(([dx, dy]) => g[p.y + dy]?.[p.x + dx] === '.'))
      .sort((a, b) => hash2(l.x + a.x, l.y + a.y, 7646) - hash2(l.x + b.x, l.y + b.y, 7646))[0];
    if (lamp) g[lamp.y][lamp.x] = 'L';
  }
  // Afuera: tiradores y el bruto por la aldea, las bestias detrás del portón, dos fogones más (sin punto) lejos del principal.
  const out = () => cells.filter((p) => g[p.y][p.x] === '.').sort((a, b) => a.h - b.h);
  P.pick(out().filter((p) => p.d > dg + 3), 'H', 2, 4);
  P.pick(out().filter((p) => p.d > dg + 3 && Math.hypot(p.x - plaza.x, p.y - plaza.y) <= 6), 'R', 1, 1);
  P.pick(out().filter((p) => p.d > dg && p.d <= dg + 4), 'B', 2, 1);
  P.pick(out().filter((p) => open8(p) && cheb(p, F) >= 6), 'f', 2, 4);
  return expect(P.check(what), what, [['c', 2], ['g', 4], ['H', 2], ['R', 1], ['B', 2], ['j', 1], ['X', 1], ['F', 1], ['L', 4]]);
}

// ---------- Campamento maderero (24×16) ----------
// Un parche en el bosque (pedido del usuario): el claro talado es una mancha y todo alrededor es bosque del plano (más tupido junto
// al claro, con huecos y el borde que se funde con el terreno), con algún árbol suelto entre las tiendas. Árboles del bioma
// (roble en el bosque, conífera en los demás) y ~15 % mejores (fresno o madera oscura en el bosque, tejo en los demás): todos
// los talan los leñadores (al lado del claro) y rebrotan solo aquí. fort 0–1: abierto; 2–3: empalizada que sigue el claro
// con su franja de árboles adentro.
export const LUMBER_W = 24, LUMBER_H = 16;
const M_WALK = new Set(['.', '^', 'c', 'G', 'H', 'J', 'B', 'M']);
const M_MARKS = ['F', 'X', 'c', 'G', 'H', 'J', 'B', 'M'];

export const lumberPlan = (l) => tries('maderero', l, (seed) => lumber(l, Math.max(0, Math.min(3, l.fort ?? 1)), seed));

function lumber(l, fort, seed) {
  const W = LUMBER_W, H = LUMBER_H, what = `maderero en ${l.x},${l.y}`, oak = l.b === 'F';
  const { mask, body, dist, entry, chan } = blob(W, H, seed, { fill: 0.78, rough: 0.32 });
  const g = mask.map((row) => row.map((on) => (on ? '.' : ' ')));
  // El bosque: distancia al claro; tupido junto a él, más ralo lejos, y el borde del rectángulo se deshace con ruido.
  const open = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mask[y][x]) open.push([x, y]);
  const far = reach(W, H, () => true, open);
  const tree = (x, y) => {
    const r = hash2(l.x + x, l.y + y, 7660);
    if (!oak) return r < 0.15 ? '\u00f1' : 'A';
    return r < 0.05 ? '\u00f3' : r < 0.15 ? '\u00f2' : 't';
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (mask[y][x]) continue;
      const rim = Math.min(x, y, W - 1 - x, H - 1 - y), p = hash2(l.x + x, l.y + y, 7661);
      if (rim === 0 && p < 0.5) continue;                             // el borde se funde con el terreno
      if (p < (far[y][x] <= 2 ? 0.78 : 0.55)) g[y][x] = tree(x, y);
    }
  }
  // fort 2–3: la empalizada encierra el claro y la franja de árboles de al lado (los que talan quedan adentro): sigue la forma
  // del claro a 3 casillas, sin salirse del rectángulo (así cierra).
  if (fort >= 2) {
    const yard = mask.map((row, y) => row.map((on, x) => (on || far[y][x] <= 2) && Math.min(x, y, W - 1 - x, H - 1 - y) >= 1));
    fence(g, yard, chan, 'P');
  }
  for (const [x, y] of chan) g[y][x] = '.';                        // el sendero de entrada, sin árboles
  const ex = entry[0][0], { gy, dg } = gateOf(chan, dist, ex);
  const P = planner(g, (ch) => M_WALK.has(ch), M_MARKS, entry);
  const cells = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (body[y][x]) cells.push({ x, y, d: dist[y][x], h: hash2(l.x + x, l.y + y, 7662) });
  const maxD = Math.max(...cells.map((p) => p.d));
  const byH = (a, b) => a.h - b.h;
  const isTree = (x, y) => ['A', 't', '\u00f1', '\u00f2', '\u00f3'].includes(g[y]?.[x]);
  const open8 = (p) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (g[p.y + dy]?.[p.x + dx] !== '.') return false; return true; };

  for (const x of [ex, ex + 1]) if (P.put({ x, y: gy }, 'c')) P.take({ x, y: gy });
  const deep = [...cells].sort((a, b) => b.d - a.d || a.h - b.h)[0];
  if (!P.put(deep, 'J')) throw new Error(`${what}: el jefe`);
  P.take(deep);
  if (!P.pick(cells.filter((p) => cheb(p, deep) === 1).sort(byH), 'X', 1, 0)) throw new Error(`${what}: el cofre`);
  const mx = cells.reduce((t, p) => t + p.x, 0) / cells.length, my = cells.reduce((t, p) => t + p.y, 0) / cells.length;
  const mid = cells.filter((p) => p.d >= dg + 3 && open8(p)).sort((a, b) => Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my));
  if (!P.pick(mid, 'F', 1, 1)) throw new Error(`${what}: el fogón`);
  // Los leñadores, junto a un árbol del borde del claro, separados.
  // Cada rol en su zona y separado; si no alcanza, donde quepa (más juntos).
  const spread = (list, ch, n, r) => { const k = P.pick(list, ch, n, r); if (k < n) P.pick(list, ch, n - k, 0); };
  spread(cells.filter((p) => p.d > dg && N4.some(([dx, dy]) => isTree(p.x + dx, p.y + dy))).sort(byH), 'M', 3, 3);
  spread(cells.filter((p) => p.d >= 0.3 * maxD).sort(byH), 'G', 2, 2);
  spread(cells.filter((p) => p.d >= 0.4 * maxD).sort(byH), 'H', 2, 3);
  spread(cells.filter((p) => p.d > dg && p.d <= dg + 4).sort(byH), 'B', 2, 1);
  P.pick(cells.filter((p) => p.d >= 0.35 * maxD && !open8(p)).sort(byH), '^', 4, 2);
  spread(cells.filter((p) => p.d >= 0.3 * maxD && open8(p)).sort(byH), 'C', 1, 2);
  // Algún árbol suelto entre las tiendas (nunca uno que deje un punto sin llegar).
  for (const p of cells) if (g[p.y][p.x] === '.' && p.d > dg + 1 && open8(p) && hash2(l.x + p.x, l.y + p.y, 7663) < 0.07 && !P.taken.some((t) => cheb(t, p) <= 1)) P.put(p, tree(p.x, p.y));
  return expect(P.check(what), what, [['c', 2], ['G', 2], ['H', 2], ['J', 1], ['X', 1], ['F', 1], ['B', 2], ['M', 3], ['C', 1]]);
}
