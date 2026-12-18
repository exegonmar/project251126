// Formas orgánicas reutilizables para los planos de las guaridas (épica #105; empezado en #109 con la madriguera del ettercap).
// Puro y determinista: todo sale de `seed` (hash2/fbm), sin Math.random. Las grillas son arreglos de filas (g[y][x]).
// Cada estructura es una receta sobre estas piezas (camps.js, webs.js, la cueva de lairs.js; luego aldeas, madereros, cripta y
// aldea lagarto): la forma sale del lugar y la variante (`fort`) cambia los parámetros, no el dibujo.
//   reach     BFS de distancias (4 vecinos)          smooth   pasadas de autómata celular (la regla de las cuevas)
//   blob      mancha orgánica con canal de entrada    tunnel   túnel en L de 2 m entre dos puntos
//   ring      el cerco que sigue una mancha           planner  poner puntos sin dejar ninguno sin llegar
//   hut       casa orgánica (piso y muros)            door     la puerta de una casa, hacia un punto
//   validate  ¿se llega a todos los puntos?
import { hash2, fbm } from './noise.js';

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

// BFS de 4 vecinos desde `starts` ([[x, y]]) por las casillas donde open(x, y) es verdadero: matriz de distancias (-1 = no se llega).
export function reach(w, h, open, starts) {
  const dist = Array.from({ length: h }, () => new Array(w).fill(-1)), q = [];
  for (const [x, y] of starts) if (x >= 0 && y >= 0 && x < w && y < h && open(x, y) && dist[y][x] < 0) { dist[y][x] = 0; q.push([x, y]); }
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of N4) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || dist[ny][nx] >= 0 || !open(nx, ny)) continue;
      dist[ny][nx] = dist[y][x] + 1;
      q.push([nx, ny]);
    }
  }
  return dist;
}

// `passes` pasadas de autómata celular sobre la grilla de booleanos g (true = abierto): lo cerrado con ≥ 5 vecinos abiertos se
// abre, lo abierto con ≤ 2 se cierra salvo keep(x, y). El borde del rectángulo no se toca. Devuelve una grilla nueva.
export function smooth(g, passes = 1, keep = () => false) {
  const h = g.length, w = g[0].length;
  for (let p = 0; p < passes; p++) {
    const next = g.map((row) => [...row]);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        let f = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && g[y + dy][x + dx]) f++;
        if (!g[y][x] && f >= 5) next[y][x] = true;
        else if (g[y][x] && f <= 2 && !keep(x, y)) next[y][x] = false;
      }
    }
    g = next;
  }
  return g;
}

// Túnel en L de 2 m de a hasta b ({x, y}): horizontal en a.y (y a.y + 1), vertical en b.x (y b.x + 1). dig(x, y) abre.
export function tunnel(dig, a, b) {
  for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) { dig(x, a.y); dig(x, a.y + 1); }
  for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) { dig(b.x, y); dig(b.x + 1, y); }
}

// Una mancha orgánica de w × h: elipse deformada con ruido (fbm) + `passes` pasadas de `smooth`, el borde del rectángulo siempre
// afuera, un canal de entrada de 2 casillas desde el borde sur (centrado) y solo lo conectado a la entrada. `foot` = filas de
// abajo que se dejan para el canal (la mancha queda más arriba y el canal más largo: el embudo del campamento). Devuelve {mask
// (true = adentro), body (la mancha sin el canal), dist (BFS desde la entrada), entry ([[x, y]] en el borde sur), chan ([[x, y]]
// del canal, de abajo hacia arriba)}. Si queda chica (< 40 % de la elipse), reintenta con la semilla siguiente (determinista).
export function blob(w, h, seed, { fill = 0.92, rough = 0.28, passes = 2, foot = 0, entry: hasEntry = true } = {}) {
  const hb = h - foot, cx = (w - 1) / 2, cy = (hb - 1) / 2, rx = w / 2 - 1, ry = hb / 2 - 1, ex = Math.floor(w / 2) - 1;
  let entry = [[ex, h - 1], [ex + 1, h - 1]], best = null;
  for (let t = 0; t < 5; t++) {
    const s = seed + t * 131, ox = hash2(s, 1, 7901) * 100, oy = hash2(s, 2, 7902) * 100;
    let g = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) return false;
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry), n = fbm(x / 6 + ox, y / 6 + oy, s, 3);
      return d < fill + (n - 0.5) * rough * 2 + (hash2(x + s, y, 7903) - 0.5) * 0.12;
    }));
    g = smooth(g, passes);
    // El canal de entrada: desde el borde sur hacia arriba hasta entrar en la mancha (y un poco más). Sin `entry` (una casa), no
    // hay canal: se queda lo conectado a la casilla abierta más cercana al centro.
    let inside = 0;
    const chan = [];
    if (!hasEntry) {
      let c = null;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x] && (!c || Math.hypot(x - cx, y - cy) < Math.hypot(c[0] - cx, c[1] - cy))) c = [x, y];
      entry = c ? [c] : [[Math.round(cx), Math.round(cy)]];
    }
    for (let y = h - 1; hasEntry && y > 0 && inside < 2; y--) {
      if (g[y][ex] && g[y][ex + 1] && y < h - 2) inside++;
      for (const x of [ex, ex + 1]) if (!g[y][x]) { g[y][x] = true; chan.push([x, y]); }
    }
    const dist = reach(w, h, (x, y) => g[y][x], entry);
    const mask = g.map((row, y) => row.map((_, x) => dist[y][x] >= 0));
    const area = mask.flat().filter(Boolean).length;
    if (!best || area > best.area) best = { mask, dist, entry, chan, area };
    if (area >= 0.4 * Math.PI * rx * ry) break;
  }
  const inChan = new Set(best.chan.map(([x, y]) => `${x},${y}`));
  const body = best.mask.map((row, y) => row.map((on, x) => on && !inChan.has(`${x},${y}`)));
  return { mask: best.mask, body, dist: best.dist, entry: best.entry, chan: best.chan };
}

// Una casa orgánica de w × h (caja con borde): {inside (el piso), wall (sus muros: el borde del piso)}, sin puerta (la pone la
// receta, con `door`). Mancha casi llena con poco ruido: esquinas redondeadas y paredes con algún quiebre, nunca una caja.
export function hut(w, h, seed) {
  const { body } = blob(w, h, seed, { fill: 1.1, rough: 0.22, passes: 1, entry: false });
  return { inside: body, wall: ring(body) };
}

// La puerta de una casa: una casilla de muro (`isWall`) con piso de la casa (`isIn`) de un lado y afuera transitable (`isOut`)
// del opuesto (4 vecinos), la más cercana a `toward` ({x, y}). Devuelve {x, y} o null.
export function door(cells, isWall, isIn, isOut, toward) {
  let best = null, bd = Infinity;
  for (const p of cells) {
    if (!isWall(p.x, p.y)) continue;
    if (!N4.some(([dx, dy]) => isIn(p.x + dx, p.y + dy) && isOut(p.x - dx, p.y - dy))) continue;
    const d = Math.hypot(p.x - toward.x, p.y - toward.y);
    if (d < bd) [best, bd] = [p, d];
  }
  return best;
}

// El cerco que sigue la mancha `mask`: las casillas de afuera que la tocan (8 vecinos), así no queda un paso en diagonal. Grilla
// de booleanos del mismo tamaño. `within(x, y)` (opcional) limita dónde puede ir (un cerco interior: solo dentro de otra mancha).
export function ring(mask, within = () => true) {
  const h = mask.length, w = mask[0].length;
  return mask.map((row, y) => row.map((on, x) => {
    if (on || !within(x, y)) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (mask[y + dy]?.[x + dx]) return true;
    return false;
  }));
}

// ¿Se llega a todo? plan = filas de caracteres; walk(ch) = la casilla se pisa; marks = caracteres de punto. Los puntos que se
// pisan tienen que alcanzarse desde `starts`; los que no (capullos, árboles con punto, criaturas que ocupan su casilla), tener un
// vecino alcanzable. Devuelve la lista de puntos que fallan ([[ch, x, y]]); vacía = bien.
export function validate(plan, walk, marks, starts) {
  const h = plan.length, w = plan[0].length;
  const dist = reach(w, h, (x, y) => walk(plan[y][x]), starts), bad = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = plan[y][x];
      if (!marks.includes(ch)) continue;
      const ok = walk(ch) ? dist[y][x] >= 0 : N4.some(([dx, dy]) => dist[y + dy]?.[x + dx] >= 0);
      if (!ok) bad.push([ch, x, y]);
    }
  }
  return bad;
}

// Poner cosas en la grilla de caracteres g sin dejar ningún punto sin llegar (el patrón de la madriguera, para todas las
// recetas). walk(ch) y marks como en `validate`; starts = la entrada.
//   put(p, ch)          pone ch en p ({x, y}); si deja un punto sin llegar, lo deshace y da false
//   free(p, r, on)      p tiene `on` (por defecto '.') y no hay nada tomado a ≤ r (Chebyshev)
//   pick(list, ch, n, r, on) pone ch en los primeros n de list que estén libres a r (sobre `on`); los toma; devuelve cuántos
//   taken               lo tomado ({x, y}); take(p) lo agrega a mano
//   check(what)         valida todo y lanza si algo quedó sin llegar; devuelve las filas
export function planner(g, walk, marks, starts) {
  const rows = () => g.map((r) => r.join(''));
  const bad = () => validate(rows(), walk, marks, starts).length > 0;
  const taken = [];
  const put = (p, ch) => { const was = g[p.y][p.x]; g[p.y][p.x] = ch; if (bad()) { g[p.y][p.x] = was; return false; } return true; };
  const free = (p, r, on = '.') => g[p.y][p.x] === on && !taken.some((t) => cheb(t, p) <= r);
  const take = (p) => taken.push(p);
  const pick = (list, ch, n, r, on = '.') => {
    let k = 0;
    for (const p of list) {
      if (k >= n) break;
      if (free(p, r, on) && put(p, ch)) { taken.push(p); k++; }
    }
    return k;
  };
  const check = (what) => {
    const out = rows(), fail = validate(out, walk, marks, starts);
    if (fail.length) throw new Error(`${what}: puntos sin llegar ${JSON.stringify(fail)}`);
    return out;
  };
  return { put, free, take, pick, taken, check, rows };
}
