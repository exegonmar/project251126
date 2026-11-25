import { hash2, fbm } from './noise.js';
import { TILES } from './tiles.js';
import { shortestPath, neighbors } from './path.js';

export const WORLD_W = 272; // 17 celdas de mundo x 16 tiles (mundo "pocket" de Dwarf Fortress)
export const WORLD_H = 272;

const SCALE = 1 / 48;  // tamaño de los rasgos del terreno
const SEA = 0.20;      // percentil de elevación bajo el cual hay agua
const PEAK = 0.88;     // percentil de elevación sobre el cual hay montaña
const MAX_LAKES = 5;

const xy = (i, width) => [i % width, Math.floor(i / width)];

// Convierte un campo en percentiles (0..1) para que las proporciones sean predecibles.
function toPercentiles(field) {
  const order = Array.from(field.keys()).sort((a, b) => field[a] - field[b]);
  const ranks = new Float32Array(field.length);
  order.forEach((idx, rank) => { ranks[idx] = rank / field.length; });
  return ranks;
}

// Bioma de una casilla de tierra (t = temperatura, m = humedad, h = azar de decoración).
function biomeTile(t, m, h) {
  if (t < 0.25) return h < 0.03 ? 'o' : 'n';             // tundra
  if (t > 0.70 && m < 0.5) return h < 0.03 ? 'c' : 's';  // desierto
  if (m >= 0.55) return h < 0.22 ? 't' : 'g';            // bosque templado
  return h < 0.03 ? 'f' : 'p';                            // pradera
}

export function generateWorld(seed, width = WORLD_W, height = WORLD_H) {
  const n = width * height;
  const elev = new Float32Array(n), temp = new Float32Array(n), moist = new Float32Array(n);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      // Caída hacia los bordes: el océano rodea el continente.
      const d = Math.max(Math.abs(x / (width - 1) * 2 - 1), Math.abs(y / (height - 1) * 2 - 1));
      elev[i] = fbm(x * SCALE, y * SCALE, seed) * (1 - 0.7 * d ** 3);
      moist[i] = fbm(x * SCALE, y * SCALE, seed + 1000);
      temp[i] = 0.7 * (y / height) + 0.3 * fbm(x * SCALE, y * SCALE, seed + 2000); // norte frío, sur cálido
    }
  }
  const E = toPercentiles(elev), T = toPercentiles(temp), M = toPercentiles(moist);

  const grid = new Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y] = xy(i, width);
    const border = x === 0 || y === 0 || x === width - 1 || y === height - 1;
    if (border || E[i] < SEA) grid[i] = 'w';
    else if (E[i] > PEAK) grid[i] = 'm';
    else grid[i] = biomeTile(T[i], M[i], hash2(x, y, seed + 3000));
  }

  splitOceanAndLakes(grid, width, height);
  const lakes = mountainLakes(grid, E, seed, width, height);
  carveRivers(grid, E, lakes, seed, width, height);
  carvePasses(grid, width, height);
  const spawn = keepLargestRegion(grid, width, height);

  const rows = [];
  for (let y = 0; y < height; y++) rows.push(grid.slice(y * width, (y + 1) * width).join(''));
  return { seed, width, height, rows, spawn };
}

// Agua conectada al borde = océano ('w'); el agua interior aislada = lago ('l').
function splitOceanAndLakes(grid, width, height) {
  const ocean = new Uint8Array(grid.length);
  const stack = [];
  for (let i = 0; i < grid.length; i++) {
    const [x, y] = xy(i, width);
    if ((x === 0 || y === 0 || x === width - 1 || y === height - 1) && grid[i] === 'w') {
      ocean[i] = 1;
      stack.push(i);
    }
  }
  while (stack.length) {
    for (const j of neighbors(stack.pop(), width, height)) {
      if (!ocean[j] && grid[j] === 'w') { ocean[j] = 1; stack.push(j); }
    }
  }
  for (let i = 0; i < grid.length; i++) if (grid[i] === 'w' && !ocean[i]) grid[i] = 'l';
}

const isLand = (t) => t !== 'w' && t !== 'l' && t !== 'r' && t !== 'm';

// Lagos en las alturas junto a las montañas. Devuelve la lista de lagos (arreglos de índices).
function mountainLakes(grid, E, seed, width, height) {
  const cands = [];
  for (let i = 0; i < grid.length; i++) {
    if (!isLand(grid[i]) || E[i] <= 0.70) continue;
    const [x, y] = xy(i, width);
    let nearMountain = false;
    for (let dy = -3; dy <= 3 && !nearMountain; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < width && ny < height && grid[ny * width + nx] === 'm') { nearMountain = true; break; }
      }
    }
    if (nearMountain) cands.push({ i, x, y, h: hash2(x, y, seed + 4000) });
  }
  cands.sort((a, b) => a.h - b.h);

  const seeds = [];
  for (const c of cands) {
    if (seeds.length >= MAX_LAKES) break;
    if (seeds.every((s) => (s.x - c.x) ** 2 + (s.y - c.y) ** 2 >= 45 * 45)) seeds.push(c);
  }

  return seeds.map((s) => {
    const target = 30 + Math.floor(hash2(s.x, s.y, seed + 5000) * 40);
    const lake = new Set([s.i]);
    const frontier = new Set(neighbors(s.i, width, height).filter((j) => isLand(grid[j])));
    while (lake.size < target && frontier.size) {
      let best = -1;
      for (const j of frontier) if (best === -1 || E[j] < E[best]) best = j; // vecino más bajo
      frontier.delete(best);
      lake.add(best);
      for (const j of neighbors(best, width, height)) {
        if (!lake.has(j) && isLand(grid[j])) frontier.add(j);
      }
    }
    for (const i of lake) grid[i] = 'l';
    return [...lake];
  });
}

// Cada lago de montaña desagua hasta el océano (o hasta un río ya trazado: afluente).
function carveRivers(grid, E, lakes, seed, width, height) {
  const cost = (i) => {
    const t = grid[i];
    if (t === 'l') return 1;
    if (t === 'm') return 40;
    const [x, y] = xy(i, width);
    return 1 + 25 * E[i] + 2 * hash2(x, y, seed + 6000); // sigue los valles y serpentea
  };

  for (const lake of lakes) {
    // 4 vecinos: así el río no se puede cruzar en diagonal.
    const path = shortestPath({
      width, height, starts: lake, diagonal: false, cost,
      isGoal: (i) => grid[i] === 'w' || grid[i] === 'r',
    });
    if (!path) continue;

    const gorge = [];
    for (const i of path) {
      if (grid[i] === 'w' || grid[i] === 'l' || grid[i] === 'r') continue;
      if (grid[i] === 'm') gorge.push(i);
      grid[i] = 'r';
    }
    // Río encajonado en la montaña: orillas caminables (cañada).
    for (const i of gorge) {
      for (const j of neighbors(i, width, height)) if (grid[j] === 'm') grid[j] = 'x';
    }
  }

  // Vados: puntos donde se puede cruzar el río.
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] !== 'r') continue;
    const [x, y] = xy(i, width);
    if (hash2(x, y, seed + 7000) < 0.04) grid[i] = 'v';
  }
}

// Etiqueta las regiones caminables (8 vecinos, igual que el movimiento).
function labelRegions(grid, width, height) {
  const region = new Int32Array(grid.length).fill(-1);
  const sizes = [];
  for (let start = 0; start < grid.length; start++) {
    if (region[start] !== -1 || !TILES[grid[start]].walkable) continue;
    const id = sizes.length;
    let size = 0;
    const stack = [start];
    region[start] = id;
    while (stack.length) {
      const i = stack.pop();
      size++;
      for (const j of neighbors(i, width, height, true)) {
        if (region[j] === -1 && TILES[grid[j]].walkable) { region[j] = id; stack.push(j); }
      }
    }
    sizes.push(size);
  }
  return { region, sizes, main: sizes.indexOf(Math.max(...sizes)) };
}

// Cañadas: pasos secos que conectan los valles encerrados entre montañas con la región principal.
function carvePasses(grid, width, height) {
  const { region, sizes, main } = labelRegions(grid, width, height);
  const cells = sizes.map(() => []);
  region.forEach((r, i) => { if (r >= 0) cells[r].push(i); });

  const cost = (i) => (grid[i] === 'm' ? 6 : TILES[grid[i]].walkable ? 1 : Infinity);
  for (let r = 0; r < sizes.length; r++) {
    if (r === main || sizes[r] < 30) continue;
    const path = shortestPath({
      width, height, starts: cells[r], diagonal: true, cost,
      isGoal: (i) => region[i] === main,
    });
    if (path) for (const i of path) if (grid[i] === 'm') grid[i] = 'x';
  }
}

// Conserva la región caminable más grande, sella el resto como montaña y
// devuelve la casilla de esa región más cercana al centro (spawn).
function keepLargestRegion(grid, width, height) {
  const { region, main } = labelRegions(grid, width, height);
  const cx = width >> 1, cy = height >> 1;
  let spawn = null, best = Infinity;
  for (let i = 0; i < grid.length; i++) {
    if (!TILES[grid[i]].walkable) continue;
    if (region[i] !== main) { grid[i] = 'm'; continue; }
    const [x, y] = xy(i, width);
    const d = (x - cx) ** 2 + (y - cy) ** 2;
    if (d < best) { best = d; spawn = { x, y }; }
  }
  return spawn;
}
