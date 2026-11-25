// Uso: npm run generate [-- <seed>]
// Detener el servidor antes de regenerar. Conserva las cuentas y resetea las posiciones.
import { generateWorld } from '../server/world/generate.js';
import { TILES } from '../server/world/tiles.js';
import { saveWorld } from '../server/db.js';

const arg = process.argv[2];
const seed = arg !== undefined ? Number(arg) | 0 : (Math.random() * 2 ** 31) | 0;

const world = generateWorld(seed);
saveWorld(world);

const counts = {};
for (const row of world.rows) for (const id of row) counts[id] = (counts[id] ?? 0) + 1;

console.log(`Mundo generado: seed=${seed} tamaño=${world.width}x${world.height} spawn=(${world.spawn.x},${world.spawn.y})`);
for (const [id, n] of Object.entries(counts)) console.log(`  ${TILES[id].name.padEnd(8)} ${n}`);
