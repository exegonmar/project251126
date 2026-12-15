// Agricultura (supervivencia y agricultura, fase 3): datos y reglas puras de los cultivos. Sin ECS, red ni DB: game.js guarda
// los cultivos (Map `crops` + tabla `crops`) y llama a estas funciones.
//
// Ciclo: arar (receta `arar` de Agricultura con azada: tile surco `;`) → sembrar (semillas del cultivo, handler `sow`) →
// regar (odre de agua, 3×3; o agua dulce a ≤ IRRIGATE_R: riego) → crecer `days` días de juego **regados** → cosechar
// (Agricultura contra `dc`: producto + semillas). Sin agua no crece; pasados DRY_MS sin agua, se seca y muere (el maduro no).
// Cultivo en memoria: {kind, grown (ms regados acumulados), t (hasta cuándo está contado `grown`), wet (regado hasta),
// care (cuidados: siembra y riegos bien hechos, 0..CARE_MAX), irrigated (agua dulce cerca) y off (fuera de su bioma natural):
// estos dos se calculan al cargar y al sembrar, no se guardan}.
// Granja silvestre, fase 1 (decisiones del usuario): todo cultivo crece en cualquier bioma; fuera del suyo (`biomes`) crece a
// la mitad y sus pruebas (sembrar, regar, cosechar) suben OFF_BIOME_DC. Sembrar (CD del cultivo) y regar con sed (WATER_DC)
// piden Agricultura: si salen, suman un cuidado, que es +1 a la tirada de cosecha (el riego natural cuenta IRRIGATED_CARE).
import { DAY_MS } from './time.js';

// biomes: códigos de bioma (B de world/generate.js, como letras) naturales del cultivo (fuera, crece lento y cuesta más);
// en la arena (sin bioma) todos son naturales.
// grade: grado del cultivo (da `dc`, la CD de sembrar y cosechar; sin grade, `dc` a mano: los de novato).
// item/qty: lo que da al cosechar (la mitad, mínimo 1, si sale mal la tirada); seeds: semillas que devuelve (1 si sale mal).
// hardy: aguanta la helada (clima, fase 4). regrow: al cosecharlo vuelve a brotar (no hay que resembrar). extra: lo que da
// además al cosecharlo (fase 6: la paja del trigo y la cebada, para los animales).
export const CROPS = {
  trigo:   { name: 'trigo', grain: true, seed: 'semillas_de_trigo', item: 'trigo', qty: 3, seeds: 2, days: 3, dc: 10, biomes: 'PSF', glyph: '"', color: '#ec5', extra: { paja: 2 } },
  cebada:  { name: 'cebada', grain: true, seed: 'semillas_de_cebada', item: 'cebada', qty: 3, seeds: 2, days: 3, dc: 10, biomes: 'PT', glyph: '"', color: '#cb7', extra: { paja: 2 } },
  nabo:    { name: 'nabo', seed: 'semillas_de_nabo', item: 'nabo', qty: 3, seeds: 2, days: 2, dc: 8, biomes: 'FTU', glyph: '%', color: '#dbd', hardy: true },
  arroz:   { name: 'arroz', grain: true, seed: 'semillas_de_arroz', item: 'arroz', qty: 3, seeds: 2, days: 4, dc: 12, biomes: 'W', glyph: '"', color: '#efe' },
  alfalfa: { name: 'alfalfa', grain: true, seed: 'semillas_de_alfalfa', item: 'alfalfa', qty: 3, seeds: 1, days: 2, dc: 8, biomes: 'PS', glyph: '"', color: '#8c5', regrow: true, extra: { forraje: 2 } },
  hierbas: { name: 'hierbas medicinales', seed: 'hierbas', item: 'hierbas', qty: 3, seeds: 0, days: 2, dc: 14, biomes: 'PSFTW', glyph: '*', color: '#6c8' },
  // Grados, fase 5.1: lino (aprendiz) y cáñamo (experto) dan fibras mejores; el azafrán (maestro), la especia del banquete.
  lino:    { name: 'lino', seed: 'semillas_de_lino', item: 'lino', qty: 3, seeds: 2, days: 3, grade: 'aprendiz', biomes: 'PF', glyph: '"', color: '#cce' },
  canamo:  { name: 'cáñamo', seed: 'semillas_de_canamo', item: 'canamo', qty: 3, seeds: 2, days: 4, grade: 'experto', biomes: 'PFT', glyph: '"', color: '#ac6' },
  azafran: { name: 'azafrán', seed: 'semillas_de_azafran', item: 'azafran', qty: 2, seeds: 1, days: 5, grade: 'maestro', biomes: 'SD', glyph: '*', color: '#c6f' },
};
// Grados, fase 5.1: la CD de sembrar y cosechar sale del grado del cultivo (los de siempre son de novato: su `dc` queda). Los
// valores son los de GRADE_DC de dnd.js, copiados: dnd.js importa (por items.js) este módulo y no se puede importar al revés.
const GRADE_DC = { novato: 10, aprendiz: 17, experto: 22, maestro: 27 };
for (const c of Object.values(CROPS)) c.dc ??= GRADE_DC[c.grade];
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
export const OFF_BIOME_DC = 5;       // fuera de su bioma natural: +5 a la CD de sembrar, regar y cosechar
export const OFF_BIOME_GROWTH = 0.5; // y crece a la mitad
export const WATER_DC = 5;           // regar un cultivo con sed (Agricultura)
export const CARE_MAX = 3;           // tope de cuidados (bonificador a la cosecha)
export const IRRIGATED_CARE = 2;     // el riego natural cuenta como dos riegos bien hechos
// Granja silvestre, fase 3 (issue #27): las aves (`seeds` en su ficha) solo buscan semillas y granos: estos objetos y los
// cultivos de grano (`grain` en CROPS).
export const GRAINS = new Set(['semillas', 'semillas_de_trigo', 'semillas_de_cebada', 'semillas_de_nabo', 'semillas_de_arroz', 'semillas_de_alfalfa', 'trigo', 'cebada', 'arroz', 'alfalfa']);
// Espantar (fase 3): un tile con `scare` (espantapájaros 5, fogata y hogar encendidos 8: el fuego asusta más) a ≤ SCARE_R de
// la comida que busca un animal salvaje se enfrenta a él: d20 + scare contra d20 + Voluntad + SCARE_SIZE (no es lo mismo un
// gorrión que un bisonte). Si gana el espanto, el animal huye y no vuelve a intentarlo con ese espanto por SCARE_MS; si gana
// el animal, le pierde el miedo a ese espanto por SCARE_IMMUNE_MS (un día, como el miedo de D&D 3.5).
export const SCARE_R = 3;
export const SCARE_MS = 60_000;
export const SCARE_IMMUNE_MS = DAY_MS;
export const SCARE_FLEE_R = SCARE_R + 4; // huye hasta quedar así de lejos del espanto; más lejos, solo deja esa comida
export const SCARE_SIZE = { minusculo: -6, diminuto: -4, menudo: -2, pequeño: 0, mediano: 2, grande: 4, enorme: 6, gargantuesco: 8 };

export const growMs = (kind) => CROPS[kind].days * DAY_MS;
// ¿`b` (código numérico de biomeAt, o null en la arena) es un bioma natural del cultivo?
export const growsIn = (kind, b) => b === null || b === undefined || CROPS[kind].biomes.includes(String.fromCharCode(b));
// Bonificador de cuidados a la cosecha (tope CARE_MAX).
export const careBonus = (c) => Math.min(CARE_MAX, (c.care ?? 0) + (c.irrigated ? IRRIGATED_CARE : 0));
export const biomesText = (kind, names) => [...CROPS[kind].biomes].map((ch) => names[ch.charCodeAt(0)]).join(', ');

// Suma a `grown` el tiempo regado desde `t` hasta `now` (lo único que hace crecer).
export function advance(c, now) {
  const until = c.irrigated ? now : Math.min(now, c.wet);
  if (until > c.t) c.grown += (until - c.t) * (c.off ? OFF_BIOME_GROWTH : 1);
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
  const care = careBonus(c);
  const text = `${info.name} (${STAGES[st]}${st < 2 ? ` ${pct} %` : ''}${c.irrigated ? ', con riego' : dry ? ', con sed: riégalo' : ', regado'}${c.off ? ', fuera de su bioma' : ''}${care ? `, cuidado +${care}` : ''})`;
  return [x, y, glyph, color, text, st === 2, dry, !!c.irrigated];
}
