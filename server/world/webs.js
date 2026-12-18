// La madriguera del ettercap (G4c #109, «la arboleda silenciosa»): un claro del bosque tomado por la tela, con forma orgánica
// (blob de world/shapes.js, #105), sin muros. Puro: el plano sale de (l.x, l.y) con hash2; planOf (world/lairs.js) lo cachea.
// Fuera de la mancha queda ' ' (transparente: el bosque natural). La entrada es un canal al sur entre árboles.
//
// Leyenda (NEST_LEGEND / NEST_MARKS en world/lairs.js):
// . suelo del bioma   ' ' transparente   T roble   w telaraña visible (punto `tela`: se vuelve a tejer)
// Puntos: c centinela (sobre un árbol del canal: la araña vigía en la copa)   J jefe (el ettercap, en lo más hondo)
// X cofre (el gran capullo del ettercap)   K huevos (los sacos, criaturas inmóviles)   D despensa (capullo con la comida y,
// a su lado, los capturados)   Q capullo (los restos de una víctima)   B bestia (arañas)   o telaraña oculta (punto `tela_oculta`)
import { hash2 } from './noise.js';
import { blob, validate } from './shapes.js';

export const NEST_W = 28, NEST_H = 20;
const WALK = new Set(['.', 'w', 'o', 'J', 'B']); // lo que se pisa (K: el saco ocupa su casilla)
const MARKS = ['c', 'J', 'X', 'K', 'D', 'Q', 'B'];
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function nestPlan(l) {
  const W = NEST_W, H = NEST_H, seed = Math.floor(hash2(l.x, l.y, 7900) * 1e6);
  const { mask, dist, entry } = blob(W, H, seed);
  const g = mask.map((row) => row.map((on) => (on ? '.' : ' ')));
  const starts = entry, ex = entry[0][0];
  const bad = () => validate(g.map((r) => r.join('')), (ch) => WALK.has(ch), MARKS, starts).length > 0;
  const put = (p, ch) => { const was = g[p.y][p.x]; g[p.y][p.x] = ch; if (bad()) { g[p.y][p.x] = was; return false; } return true; };
  const floor = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.') floor.push({ x, y, d: dist[y][x], h: hash2(l.x + x, l.y + y, 7910) });
  const maxD = Math.max(...floor.map((p) => p.d));
  const taken = [];
  const free = (p, r) => g[p.y][p.x] === '.' && !taken.some((t) => cheb(t, p) <= r);
  const pick = (list, ch, n, r) => {
    for (const p of list) {
      if (!n) return;
      if (free(p, r) && put(p, ch)) { taken.push(p); n--; }
    }
  };
  const byH = (a, b) => a.h - b.h;
  const between = (lo, hi) => floor.filter((p) => p.d >= lo * maxD && p.d <= hi * maxD).sort(byH);
  const edge = (p) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (g[p.y + dy]?.[p.x + dx] === ' ') return true; return false; };

  // El canal de entrada: sus paredes son robles (fuera de la mancha, en el rectángulo) y en los dos de más arriba, los vigías.
  let top = H - 1;
  for (let y = H - 1; y > 0 && !mask[y][ex - 1] && !mask[y][ex + 2]; y--) {
    g[y][ex - 1] = g[y][ex + 2] = 'T';
    top = y;
  }
  g[top][ex - 1] = g[top][ex + 2] = 'c';

  // Lo más hondo: el jefe, y el gran capullo a su lado.
  const deep = [...floor].sort((a, b) => b.d - a.d || a.h - b.h)[0];
  g[deep.y][deep.x] = 'J';
  taken.push(deep);
  pick(floor.filter((p) => cheb(p, deep) === 1).sort(byH), 'X', 1, 0);
  pick(between(0.6, 1), 'K', 3, 1);                                // los sacos de huevos, en lo hondo
  pick(between(0.45, 0.85).filter((p) => !edge(p)), 'D', 2, 2);     // la despensa
  pick(between(0.2, 0.75).filter(edge), 'Q', 4, 2);                 // capullos de víctimas, colgados del borde
  pick(between(0.35, 0.75), 'B', 2, 2);                             // las arañas
  // Telarañas ocultas en la entrada (cerca del canal, en filas distintas).
  const hid = floor.filter((p) => g[p.y][p.x] === '.' && p.d >= 2 && p.d <= 5).sort(byH);
  const o1 = hid[0], o2 = o1 && hid.find((p) => p.y !== o1.y);
  for (const p of [o1, o2]) if (p) g[p.y][p.x] = 'o';

  // Árboles: tupidos en el borde de la mancha, salteados adentro, algo más en lo hondo; nunca uno que deje un punto sin llegar.
  for (const p of [...floor].sort((a, b) => hash2(l.x + a.x, l.y + a.y, 7920) - hash2(l.x + b.x, l.y + b.y, 7920))) {
    if (g[p.y][p.x] !== '.' || p.d <= 2) continue;
    const chance = edge(p) ? 0.72 : p.d > maxD * 0.66 ? 0.22 : 0.1;
    if (hash2(l.x + p.x, l.y + p.y, 7930) < chance) put(p, 'T');
  }
  // Telarañas visibles entre dos árboles enfrentados (E–O o N–S), separadas, lejos de la boca.
  const tree = (x, y) => g[y]?.[x] === 'T' || g[y]?.[x] === 'c';
  let webs = 0;
  for (const p of [...floor].sort((a, b) => b.d - a.d || a.h - b.h)) {
    if (webs >= 10) break;
    if (g[p.y][p.x] !== '.' || p.d <= 2) continue;
    if (!((tree(p.x - 1, p.y) && tree(p.x + 1, p.y)) || (tree(p.x, p.y - 1) && tree(p.x, p.y + 1)))) continue;
    let near = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (g[p.y + dy]?.[p.x + dx] === 'w') near = true;
    if (near) continue;
    g[p.y][p.x] = 'w';
    webs++;
  }
  const rows = g.map((r) => r.join(''));
  const fail = validate(rows, (ch) => WALK.has(ch), MARKS, starts);
  if (fail.length) throw new Error(`madriguera en ${l.x},${l.y}: puntos sin llegar ${JSON.stringify(fail)}`);
  return rows;
}
