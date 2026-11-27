// Campo de visión: symmetric shadowcasting (Albert Ford, https://www.albertford.com/shadowcasting/).
// Lo usan el servidor (visibilidad de jugadores) y el cliente (dibujo del terreno): ESM puro, sin dependencias.
// Es simétrico: si A ve la casilla de B, B ve la de A.
//
// computeFov(ox, oy, radius, isOpaque(x, y), visit(x, y)): llama a visit por cada casilla visible
// (incluidos el origen y las paredes que se ven; puede repetir casillas).
export function computeFov(ox, oy, radius, isOpaque, visit) {
  visit(ox, oy);
  const r2 = radius * radius + radius; // círculo redondeado
  // Cuadrantes: norte, este, sur, oeste. (depth, col) -> (x, y).
  const quadrants = [
    (d, c) => [ox + c, oy - d],
    (d, c) => [ox + d, oy + c],
    (d, c) => [ox + c, oy + d],
    (d, c) => [ox - d, oy + c],
  ];
  for (const tr of quadrants) {
    const scan = (depth, start, end) => {
      if (depth > radius) return;
      let prev = null; // null = primera casilla, true = pared, false = suelo
      const min = Math.floor(depth * start + 0.5), max = Math.ceil(depth * end - 0.5);
      for (let col = min; col <= max; col++) {
        const [x, y] = tr(depth, col);
        const wall = isOpaque(x, y);
        const symmetric = col >= depth * start && col <= depth * end;
        if ((wall || symmetric) && depth * depth + col * col <= r2) visit(x, y);
        if (prev === true && !wall) start = (2 * col - 1) / (2 * depth);
        if (prev === false && wall) scan(depth + 1, start, (2 * col - 1) / (2 * depth));
        prev = wall;
      }
      if (prev === false) scan(depth + 1, start, end);
    };
    scan(1, -1, 1);
  }
}

// Línea de Bresenham de (x0, y0) a (x1, y1), ambos incluidos: [[x, y], …]. La usan los proyectiles
// (servidor) y la línea de apuntado (cliente), así ambos ven el mismo recorrido.
export function line(x0, y0, x1, y1) {
  const out = [], dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    out.push([x, y]);
    if (x === x1 && y === y1) return out;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
