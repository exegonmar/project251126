// Búsqueda de camino (ir y hacer): A* en 8 direcciones sobre la grilla, sin ECS ni mapa (recibe `passable`).
// Puro y sin estado: lo usa travelSystem y podrá usarlo la IA de las mascotas.
//
// findPath(from, to, reach, passable, maxNodes) → lista de pasos [[dx, dy], …] hasta quedar a una distancia (Chebyshev)
// entre reach[0] y reach[1] de `to`; [] si ya está; null si no hay camino dentro del tope de nodos.
// passable(x, y) decide si se puede pisar una casilla (la de llegada también tiene que serlo); ok(x, y), opcional, es una
// condición más para la llegada (p. ej. ver al objetivo desde ahí para disparar).
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]]; // rectas primero: caminos más naturales
const cheb = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

export function findPath(from, to, reach, passable, maxNodes = 4000, ok = () => true) {
  const [min, max] = reach;
  const goal = (x, y) => { const d = cheb(x, y, to.x, to.y); return d >= min && d <= max && ok(x, y); };
  if (goal(from.x, from.y)) return [];
  // Heurística admisible: lo que falta para entrar en el anillo [min, max].
  const h = (x, y) => { const d = cheb(x, y, to.x, to.y); return d > max ? d - max : d < min ? min - d : 0; };
  const k = (x, y) => `${x},${y}`;
  const start = k(from.x, from.y);
  const prev = new Map([[start, null]]), cost = new Map([[start, 0]]);
  const open = [{ x: from.x, y: from.y, g: 0, f: h(from.x, from.y) }];
  while (open.length && prev.size <= maxNodes) {
    // Lista abierta chica (tope de nodos): buscar el mínimo es suficiente y más simple que un montículo.
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open[bi];
    open[bi] = open[open.length - 1];
    open.pop();
    if (cur.g > cost.get(k(cur.x, cur.y))) continue; // entrada vieja
    if (goal(cur.x, cur.y)) return rebuild(prev, k(cur.x, cur.y));
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy, nk = k(nx, ny), g = cur.g + (dx && dy ? 1.001 : 1); // empate: mejor recto
      if (g >= (cost.get(nk) ?? Infinity) || !passable(nx, ny)) continue;
      cost.set(nk, g);
      prev.set(nk, [k(cur.x, cur.y), dx, dy]);
      open.push({ x: nx, y: ny, g, f: g + h(nx, ny) });
    }
  }
  return null;
}

function rebuild(prev, end) {
  const steps = [];
  for (let p = prev.get(end); p; p = prev.get(p[0])) steps.push([p[1], p[2]]);
  return steps.reverse();
}
