// Agricultura (supervivencia y agricultura, fase 3): datos y reglas puras de los cultivos. Sin ECS, red ni DB: game.js guarda
// los cultivos (Map `crops` + tabla `crops`) y llama a estas funciones.
//
// Ciclo: arar (receta `arar` de Agricultura con azada: tile surco `;`) → sembrar (semillas del cultivo, handler `sow`) →
// regar (odre de agua, 3×3; o agua dulce a ≤ IRRIGATE_R: riego) → crecer `days` días de juego **regados** → cosechar
// (Agricultura contra `dc`: producto + semillas). Sin agua no crece; pasados DRY_MS sin agua, se seca y muere (el maduro no).
// Cultivo en memoria: {kind, grown (ms regados acumulados), t (hasta cuándo está contado `grown`), wet (regado hasta),
// irrigated (agua dulce cerca: se calcula al cargar y al sembrar, no se guarda)}.
import { DAY_MS } from './time.js';

// biomes: códigos de bioma (B de world/generate.js, como letras) donde crece; en la arena (sin bioma) crece todo.
// item/qty: lo que da al cosechar (la mitad, mínimo 1, si sale mal la tirada); seeds: semillas que devuelve (1 si sale mal).
// hardy: aguanta la helada (clima, fase 4). regrow: al cosecharlo vuelve a brotar (no hay que resembrar). extra: lo que da
// además al cosecharlo (fase 6: la paja del trigo y la cebada, para los animales).
export const CROPS = {
  trigo:   { name: 'trigo', seed: 'semillas_de_trigo', item: 'trigo', qty: 3, seeds: 2, days: 3, dc: 10, biomes: 'PSF', glyph: '"', color: '#ec5', extra: { paja: 2 } },
  cebada:  { name: 'cebada', seed: 'semillas_de_cebada', item: 'cebada', qty: 3, seeds: 2, days: 3, dc: 10, biomes: 'PT', glyph: '"', color: '#cb7', extra: { paja: 2 } },
  nabo:    { name: 'nabo', seed: 'semillas_de_nabo', item: 'nabo', qty: 3, seeds: 2, days: 2, dc: 8, biomes: 'FTU', glyph: '%', color: '#dbd', hardy: true },
  arroz:   { name: 'arroz', seed: 'semillas_de_arroz', item: 'arroz', qty: 3, seeds: 2, days: 4, dc: 12, biomes: 'W', glyph: '"', color: '#efe' },
  alfalfa: { name: 'alfalfa', seed: 'semillas_de_alfalfa', item: 'forraje', qty: 3, seeds: 1, days: 2, dc: 8, biomes: 'PS', glyph: '"', color: '#8c5', regrow: true },
  hierbas: { name: 'hierbas medicinales', seed: 'hierbas', item: 'hierbas', qty: 3, seeds: 0, days: 2, dc: 14, biomes: 'PSFTW', glyph: '*', color: '#6c8' },
};
// Semilla → cultivo.
export const SEEDS = Object.fromEntries(Object.entries(CROPS).map(([k, c]) => [c.seed, k]));

export const FIELD = ';';            // id del tile surco (arado)
export const PLOUGH_ON = ['g', 'p', 'f', 'y', 'j', 'b', 'e']; // hierba, pasto, flores, pasto seco, musgo, barro, ceniza
export const WET_MS = DAY_MS;        // un riego dura un día de juego
export const DRY_MS = 2 * DAY_MS;    // sin agua tanto tiempo (después de secarse el riego), el cultivo muere
export const IRRIGATE_R = 2;         // agua dulce a esta distancia o menos: se riega solo (vivir junto al río)
export const WATER_R = 1;            // regar moja la casilla y sus vecinas (3×3)
export const WATER_TRAGOS = 2;       // y gasta 2 tragos de agua (un odre; fase 7: de los odres o baldes que lleves)
export const CROP_TICK = 10_000;     // cada cuánto game.js revisa etapas y muertes

export const growMs = (kind) => CROPS[kind].days * DAY_MS;
// ¿Crece en el bioma `b` (código numérico de biomeAt, o null en la arena)?
export const growsIn = (kind, b) => b === null || b === undefined || CROPS[kind].biomes.includes(String.fromCharCode(b));
export const biomesText = (kind, names) => [...CROPS[kind].biomes].map((ch) => names[ch.charCodeAt(0)]).join(', ');

// Suma a `grown` el tiempo regado desde `t` hasta `now` (lo único que hace crecer).
export function advance(c, now) {
  const until = c.irrigated ? now : Math.min(now, c.wet);
  if (until > c.t) c.grown += until - c.t;
  c.t = now;
}
export const stageOf = (c) => (c.grown >= growMs(c.kind) ? 2 : c.grown >= growMs(c.kind) / 3 ? 1 : 0);
export const STAGES = ['brote', 'creciendo', 'maduro'];
export const thirsty = (c, now) => !c.irrigated && now >= c.wet;
export const withered = (c, now) => thirsty(c, now) && stageOf(c) < 2 && now - c.wet >= DRY_MS;

// Lo que ve el cliente: [x, y, glifo, color, texto, maduro, con sed, con riego]. Con sed el cliente lo hace parpadear en ocre.
export function cropView(x, y, c, now) {
  const st = stageOf(c), info = CROPS[c.kind], dry = thirsty(c, now);
  const pct = Math.min(100, Math.floor((c.grown / growMs(c.kind)) * 100));
  const glyph = st === 2 ? info.glyph : st === 1 ? '"' : ',';
  const color = st === 2 ? info.color : st === 1 ? '#5b3' : '#8d6';
  const text = `${info.name} (${STAGES[st]}${st < 2 ? ` ${pct} %` : ''}${c.irrigated ? ', con riego' : dry ? ', con sed: riégalo' : ', regado'})`;
  return [x, y, glyph, color, text, st === 2, dry, !!c.irrigated];
}
