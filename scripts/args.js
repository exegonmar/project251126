// Flags de mundo compartidos por `npm run generate` y `npm run viewer`.
import { parseArgs } from 'node:util';
import { DEFAULTS } from '../server/world/generate.js';

const KEYS = ['ocean', 'mountains', 'lakes', 'rivers', 'forest', 'grassland', 'desert', 'cold', 'swamp', 'volcanoes', 'hermits', 'lairs'];

// Devuelve { seed, opts, given }: given = se pasó algún flag o seed (el visor genera una vista previa).
export function parseWorldArgs() {
  const options = Object.fromEntries(['seed', 'size', 'area', ...KEYS].map((k) => [k, { type: 'string' }]));
  const { values, positionals } = parseArgs({ options, allowPositionals: true });

  const fail = (msg) => { console.error(msg); process.exit(1); };
  const num = (k, v) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) fail(`Valor inválido para --${k}: ${v}`);
    return n;
  };

  const seedArg = values.seed ?? positionals[0];
  const seed = seedArg !== undefined ? Number(seedArg) | 0 : (Math.random() * 2 ** 31) | 0;

  const opts = {};
  for (const k of KEYS) if (values[k] !== undefined) opts[k] = num(k, values[k]);
  if (values.area !== undefined) {
    opts.width = opts.height = Math.sqrt(num('area', values.area));
  } else {
    const [w, h = w] = String(values.size ?? DEFAULTS.size).split('x').map((v) => num('size', v));
    opts.width = w;
    opts.height = h;
  }
  if ((opts.ocean ?? DEFAULTS.ocean) + (opts.mountains ?? DEFAULTS.mountains) + (opts.lakes ?? DEFAULTS.lakes) >= 100) {
    fail('océano + montañas + lagos debe ser menor a 100 %');
  }
  const given = seedArg !== undefined || Object.keys(values).length > 0;
  return { seed, opts, given };
}
