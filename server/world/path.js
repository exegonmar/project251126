// Camino mínimo (Dijkstra con montículo binario) sobre la grilla del mundo.

export function neighbors(i, width, height, diagonal = false) {
  const x = i % width, y = (i - x) / width, out = [];
  if (x > 0) out.push(i - 1);
  if (x < width - 1) out.push(i + 1);
  if (y > 0) out.push(i - width);
  if (y < height - 1) out.push(i + width);
  if (diagonal) {
    if (x > 0 && y > 0) out.push(i - width - 1);
    if (x < width - 1 && y > 0) out.push(i - width + 1);
    if (x > 0 && y < height - 1) out.push(i + width - 1);
    if (x < width - 1 && y < height - 1) out.push(i + width + 1);
  }
  return out;
}

// starts: índices de partida. isGoal(i): ¿es destino? cost(i): costo de entrar a i (Infinity = bloqueado).
// Devuelve los índices desde el destino hasta el origen, o null si no hay camino.
export function shortestPath({ width, height, starts, isGoal, cost, diagonal = false }) {
  const n = width * height;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const hd = [], hi = []; // montículo: distancias e índices

  const push = (d, i) => {
    let k = hd.length;
    hd.push(d); hi.push(i);
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (hd[p] <= d) break;
      hd[k] = hd[p]; hi[k] = hi[p]; k = p;
    }
    hd[k] = d; hi[k] = i;
  };
  const pop = () => {
    const d = hd[0], i = hi[0];
    const ld = hd.pop(), li = hi.pop();
    const size = hd.length;
    if (size > 0) {
      let k = 0;
      for (;;) {
        let c = 2 * k + 1;
        if (c >= size) break;
        if (c + 1 < size && hd[c + 1] < hd[c]) c++;
        if (hd[c] >= ld) break;
        hd[k] = hd[c]; hi[k] = hi[c]; k = c;
      }
      hd[k] = ld; hi[k] = li;
    }
    return [d, i];
  };

  for (const s of starts) { dist[s] = 0; push(0, s); }

  while (hd.length) {
    const [d, i] = pop();
    if (d > dist[i]) continue; // entrada vieja
    if (isGoal(i)) {
      const path = [];
      for (let k = i; k !== -1; k = prev[k]) path.push(k);
      return path;
    }
    for (const j of neighbors(i, width, height, diagonal)) {
      const c = cost(j);
      if (c === Infinity) continue;
      const nd = d + c;
      if (nd < dist[j]) { dist[j] = nd; prev[j] = i; push(nd, j); }
    }
  }
  return null;
}
