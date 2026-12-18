// Campamentos de monstruos (G3b3, #82; formas orgánicas en #105 fase 1, #132). Cada campamento es un claro con forma propia
// (blob de world/shapes.js, semilla = su lugar): no hay dos iguales. `fort` (0–3; placeLairs lo calcula al ubicarlo: más cerca de
// la ciudad, más fortificado; sin `fort`, 1) solo cambia los parámetros del cerco, no el dibujo:
//   0 abierto: sin empalizada, el claro y su sendero de entrada
//   1 empalizada que sigue la forma del claro, con el portón donde llega el sendero
//   2 empalizada con embudo: el claro queda más adentro y la entrada es un pasillo entre empalizadas (con un foso adentro)
//   3 doble cerco: la empalizada y un cerco interior alrededor del jefe y el cofre, con su paso (y un foso en el paso)
// Mismos puntos que siempre (c centinela ×2, G guerrero ×4, H hondero/arquero ×2, J jefe, X cofre, F fogón, B bestia ×2) y la
// entrada al sur (los centinelas en el portón: lairPits pone los fosos de afuera frente a ellos). Cada plano se valida (se llega
// a todos los puntos desde la entrada); si una forma no sirve, se prueba la semilla siguiente (determinista).
// Leyenda en world/lairs.js (CAMP_LEGEND, CAMP_MARKS): # empalizada   . suelo del bioma   ^ saco de dormir   ' ' transparente
// (queda el terreno)   ? trampa (punto `trampa`: un foso oculto adentro, lo suma lairPits)
import { hash2 } from './noise.js';
import { blob, ring, planner, cheb } from './shapes.js';

export const CAMP_W = 24, CAMP_H = 14;
const WALK = new Set(['.', '^', 'c', 'G', 'H', 'J', 'B', '?']);
const MARKS = ['c', 'G', 'H', 'J', 'X', 'F', 'B', '?'];

// El plano del campamento l (lo llama planOf de world/lairs.js, con caché por lugar y `fort`).
export function campPlan(l) {
  const fort = Math.max(0, Math.min(3, l.fort ?? 1)), seed = Math.floor(hash2(l.x, l.y, 7610) * 1e6);
  for (let t = 0; ; t++) {
    try { return camp(l, fort, seed + t * 977); } catch (e) { if (t >= 39) throw e; }
  }
}

function camp(l, fort, seed) {
  const W = CAMP_W, H = CAMP_H;
  const { mask, body, dist, entry, chan } = blob(W, H, seed, { fill: 0.95, foot: fort === 2 ? 4 : 0 });
  const g = mask.map((row) => row.map((on) => (on ? '.' : ' ')));
  // El cerco: sigue la mancha (con el embudo, también el canal); el canal queda abierto (el portón y el sendero).
  if (fort >= 1) {
    const fence = ring(fort === 2 ? mask : body);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (fence[y][x]) g[y][x] = '#';
    for (const [x, y] of chan) g[y][x] = '.';
  }
  // El portón: la fila de más arriba del canal (donde el sendero entra al claro; el canal tiene al menos la fila del borde).
  // dg = su distancia a la entrada (con embudo, el claro empieza más adentro).
  const gy = Math.min(...chan.map(([, y]) => y)), ex = entry[0][0], dg = dist[gy][ex] >= 0 ? dist[gy][ex] : dist[gy][ex + 1];
  const P = planner(g, (ch) => WALK.has(ch), MARKS, entry);
  const floor = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (body[y][x]) floor.push({ x, y, d: dist[y][x], h: hash2(l.x + x, l.y + y, 7620) });
  const maxD = Math.max(...floor.map((p) => p.d));
  const byH = (a, b) => a.h - b.h;
  const open8 = (p) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (g[p.y + dy]?.[p.x + dx] !== '.') return false; return true; };
  const edge = (p) => !open8(p);

  // Centinelas en el portón.
  for (const x of [ex, ex + 1]) if (P.put({ x, y: gy }, 'c')) P.take({ x, y: gy });
  // Lo más hondo: el jefe, y el cofre a su lado. Con doble cerco, un cerco interior alrededor de los dos, con un paso.
  const deep = [...floor].sort((a, b) => b.d - a.d || a.h - b.h)[0];
  if (fort === 3) inner(g, body, dist, deep, P);
  if (!P.put(deep, 'J')) throw new Error('campamento: el jefe');
  P.take(deep);
  if (!P.pick(floor.filter((p) => cheb(p, deep) === 1).sort(byH), 'X', 1, 0)) throw new Error('campamento: el cofre');
  // El fogón, en el centro del claro (rodeado de suelo, lejos de la entrada).
  const mx = floor.reduce((t, p) => t + p.x, 0) / floor.length, my = floor.reduce((t, p) => t + p.y, 0) / floor.length;
  const mid = floor.filter((p) => p.d >= dg + 3 && open8(p)).sort((a, b) => Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my));
  if (!P.pick(mid, 'F', 1, 1)) throw new Error('campamento: el fogón');
  // Los demás, repartidos: guerreros y tiradores por el claro, sacos contra el borde, bestias detrás del portón.
  const between = (lo, hi) => floor.filter((p) => p.d >= lo * maxD && p.d <= hi * maxD).sort(byH);
  // Cada rol en su zona y separado; si no alcanza (claro chico, con embudo), donde quepa.
  const spread = (list, ch, n, r) => { const k = P.pick(list, ch, n, r); if (k < n) P.pick(list, ch, n - k, 0); };
  spread(between(0.3, 0.9), 'G', 4, 2);
  spread(between(0.4, 0.95), 'H', 2, 3);
  spread(floor.filter((p) => p.d > dg && p.d <= dg + 4).sort(byH), 'B', 2, 1);
  P.pick(between(0.35, 1).filter(edge), '^', 6, 2);
  // G3a/#105: con embudo, un foso dentro del pasillo, debajo de los centinelas.
  if (fort === 2) P.pick(chan.filter(([, y]) => y > gy + 1 && y < H - 1).map(([x, y]) => ({ x, y })).sort((a, b) => a.y - b.y), '?', 1, 0);
  const out = P.check(`campamento en ${l.x},${l.y}`);
  const count = (ch) => out.join('').split(ch).length - 1;
  for (const [ch, n] of [['c', 2], ['G', 4], ['H', 2], ['J', 1], ['X', 1], ['F', 1], ['B', 2]]) {
    if (count(ch) !== n) throw new Error(`campamento en ${l.x},${l.y}: ${n} ${ch} (hay ${count(ch)})`);
  }
  return out;
}

// El cerco interior del doble cerco: una mancha de radio ~3 alrededor de lo más hondo (`deep`), su borde de empalizada dentro del
// claro y un paso de 1 casilla en el lado más cercano a la entrada (con un foso oculto).
function inner(g, body, dist, deep, P) {
  const H = g.length, W = g[0].length;
  const core = body.map((row, y) => row.map((on, x) => on && Math.hypot(x - deep.x, (y - deep.y) * 1.2) <= 3.2));
  const fence = ring(core, (x, y) => body[y][x]);
  const cells = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (fence[y][x]) { g[y][x] = '#'; cells.push({ x, y }); }
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const gate = cells.filter((p) => N4.some(([dx, dy]) => core[p.y + dy]?.[p.x + dx]) && N4.some(([dx, dy]) => g[p.y + dy]?.[p.x + dx] === '.' && !core[p.y + dy][p.x + dx]))
    .sort((a, b) => dist[a.y][a.x] - dist[b.y][b.x])[0];
  if (!gate) throw new Error('campamento: el paso del cerco interior');
  g[gate.y][gate.x] = '?';
  P.take(gate);
}
