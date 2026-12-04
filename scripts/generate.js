// Uso: npm run generate [-- <seed>] [--seed N] [--size 4096 | --size 4096x2048 | --area 16000000]
//      [--ocean 35] [--mountains 8] [--lakes 0.5] [--rivers 0.2]                          (% del total)
//      [--forest 33] [--grassland 27] [--desert 20] [--cold 13] [--swamp 7] [--volcanoes 2] (% de la tierra)
// Detener el servidor antes de regenerar. Conserva las cuentas y resetea las posiciones.
import { generateWorld, ZONE } from '../server/world/generate.js';
import { saveWorld } from '../server/db.js';
import { parseWorldArgs } from './args.js';

const { seed, opts } = parseWorldArgs();

console.time('generación');
const world = generateWorld(seed, opts);
console.timeEnd('generación');
saveWorld(world);

// Resumen sobre el mapa macro: objetivo vs. obtenido.
const p = world.params;
const count = {};
for (const b of world.macro) { const c = String.fromCharCode(b); count[c] = (count[c] ?? 0) + 1; }
const total = world.macro.length;
const sum = (ids) => [...ids].reduce((a, c) => a + (count[c] ?? 0), 0);
const land = total - sum('OLMNX');
const shareSum = p.cold + p.swamp + p.desert + p.forest + p.grassland || 1;

let riverArea = 0;
for (const pts of world.features.rivers) {
  for (let k = 0; k + 3 < pts.length; k += 3) {
    riverArea += Math.hypot(pts[k + 3] - pts[k], pts[k + 4] - pts[k + 1]) * (pts[k + 2] + pts[k + 5]) / 2;
  }
}

const rows = [
  ['océano', p.ocean, 100 * sum('O') / total, 'total'],
  ['lagos', p.lakes, 100 * sum('L') / total, 'total'],
  ['montañas (+ pasos)', p.mountains, 100 * sum('MNX') / total, 'total'],
  ['ríos (aprox.)', p.rivers, 100 * riverArea / (world.width * world.height), 'total'],
  ['frío (glaciar G + tundra U)', 100 * p.cold / shareSum, 100 * sum('GU') / land, 'tierra'],
  ['pantano', 100 * p.swamp / shareSum, 100 * sum('W') / land, 'tierra'],
  ['desierto', 100 * p.desert / shareSum, 100 * sum('D') / land, 'tierra'],
  ['bosque (taiga T + templado F)', 100 * p.forest / shareSum, 100 * sum('TF') / land, 'tierra'],
  ['pradera (sabana S + pasto P)', 100 * p.grassland / shareSum, 100 * sum('SP') / land, 'tierra'],
];

console.log(`Mundo generado: seed=${seed} tamaño=${world.width}x${world.height} m ` +
  `(${(world.width * world.height).toLocaleString('es')} m²) spawn=(${world.spawn.x},${world.spawn.y})`);
console.log(`Mapa macro ${world.width / ZONE}x${world.height / ZONE} (celdas de ${ZONE} m), ` +
  `${world.features.rivers.length} ríos, ${world.features.fords.length / 3} vados, ${world.features.volcanoes.length / 3} volcanes, ` +
  `ciudad ${world.features.town ? `en (${world.features.town.x},${world.features.town.y})` : 'NO CABE (sin tierra llana libre)'}, ` +
  `${world.features.hermits.length} ermitas (${world.features.hermits.map((h) => `${h.x},${h.y}`).join(' · ')})`);
console.log('  rasgo                           objetivo  obtenido  (% de)');
for (const [name, want, got, of] of rows) {
  console.log(`  ${name.padEnd(30)} ${want.toFixed(2).padStart(8)}  ${got.toFixed(2).padStart(8)}  ${of}`);
}
