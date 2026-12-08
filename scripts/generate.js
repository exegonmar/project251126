// Uso: npm run generate [-- <seed>] [--seed N] [--size 4096 | --size 4096x2048 | --area 16000000]
//      [--ocean 35] [--mountains 8] [--lakes 0.5] [--rivers 0.2]                          (% del total)
//      [--forest 33] [--grassland 27] [--desert 20] [--cold 13] [--swamp 7] [--volcanoes 2] (% de la tierra)
//      npm run generate -- visual   página para probar los valores y guardar el mundo elegido (generate-visual.js)
// Detener el servidor antes de regenerar. Conserva las cuentas y resetea las posiciones.
if (process.argv[2] === 'visual') {
  await import('./generate-visual.js');
} else {
  const { generateWorld } = await import('../server/world/generate.js');
  const { saveWorld } = await import('../server/db.js');
  const { parseWorldArgs } = await import('./args.js');
  const { report } = await import('./report.js');

  const { seed, opts } = parseWorldArgs();
  console.time('generación');
  const world = generateWorld(seed, opts);
  console.timeEnd('generación');
  saveWorld(world);

  const { summary, rows } = report(world);
  console.log(`Mundo generado: seed=${seed} tamaño=${world.width}x${world.height} m ` +
    `(${(world.width * world.height).toLocaleString('es')} m²) spawn=(${world.spawn.x},${world.spawn.y})`);
  console.log(summary);
  console.log('  rasgo                           objetivo  obtenido  (% de)');
  for (const [name, want, got, of] of rows) {
    console.log(`  ${name.padEnd(30)} ${want.toFixed(2).padStart(8)}  ${got.toFixed(2).padStart(8)}  ${of}`);
  }
}
