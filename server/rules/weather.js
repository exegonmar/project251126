// Clima (supervivencia y agricultura, fase 4): datos y reglas puras. El clima es el mismo en toda una región de REGION ×
// REGION m y cambia cada PERIOD (¼ de día de juego). Sale de la seed del mundo, la región y el período (hash): no se guarda.
// Depende del bioma del centro de la región (CHANCE). La arena (sin biomas) está despejada salvo /clima.
//
// Efectos (los aplica game.js / systems.js):
// - lluvia: riega los cultivos de la región (rules/farming.js) y apaga las fogatas al descubierto, salvo que alguien a su
//   lado supere Supervivencia contra FIRE_DC (proteger el fuego).
// - nieve: hiela (con FREEZE_CHANCE) los cultivos no maduros que no aguantan la helada (`hardy`); el frío cansa.
// - Jugadores (como el frío y el calor de la Guía del Dungeon Master 3.5, simplificado): bajo la nieve o en el hielo
//   (`COLD_BIOMES`) sin fuego cerca, o en el desierto (`HOT_BIOMES`), cada EXPOSE_MS una salvación de Fortaleza contra
//   EXPOSE_DC + 1 por cada tirada anterior seguida (+2 con SURVIVAL_RANKS rangos de Supervivencia: saber resguardarse).
//   Si falla: el frío cansa (COLD_FATIGUE) y el calor da sed (HEAT_THIRST, el doble de sed).
import { DAY_MS } from './time.js';

export const REGION = 768;          // m de lado de una región de clima
export const PERIOD = DAY_MS / 4;   // cuánto dura un clima
export const KINDS = ['despejado', 'lluvia', 'nieve'];
export const NAMES = { despejado: 'despejado', lluvia: 'llueve', nieve: 'nieva' };
// Probabilidad de lluvia y de nieve por bioma (letra de B en world/generate.js).
export const CHANCE = {
  W: { rain: 0.5, snow: 0 },     // pantano
  F: { rain: 0.35, snow: 0 },    // bosque templado
  P: { rain: 0.25, snow: 0 },    // pradera
  S: { rain: 0.15, snow: 0 },    // sabana
  D: { rain: 0.03, snow: 0 },    // desierto
  T: { rain: 0.15, snow: 0.2 },  // taiga
  U: { rain: 0.05, snow: 0.4 },  // tundra
  G: { rain: 0, snow: 0.6 },     // glaciar
  N: { rain: 0, snow: 0.5 },     // montaña nevada
  M: { rain: 0.2, snow: 0.15 },  // montaña
  X: { rain: 0.2, snow: 0.1 },   // paso
  L: { rain: 0.25, snow: 0 },    // lago
  O: { rain: 0.25, snow: 0 },    // océano
};
export const COLD_BIOMES = 'GN';    // hace frío aunque no nieve
export const HOT_BIOMES = 'D';      // el calor del desierto
export const EXPOSE_MS = DAY_MS / 8; // cada cuánto se tira contra el clima
export const EXPOSE_DC = 15;
export const SURVIVAL_RANKS = 5;
export const COLD_FATIGUE = 10;
export const HEAT_THIRST = 12;      // la sed que suma normalmente en EXPOSE_MS (sed: 50 por ¼ de día): fallar la duplica
export const FIRE_DC = 15;
export const FREEZE_CHANCE = 0.5;

export const periodOf = (now) => Math.floor(now / PERIOD);
// Hash entero de (seed, rx, ry, p) → [0, 1).
function rand(seed, rx, ry, p) {
  let h = (seed ^ Math.imul(rx, 374761393) ^ Math.imul(ry, 668265263) ^ Math.imul(p, 2246822519)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}
// Clima de la región de (x, y) en el período p; biome = letra del bioma del centro de la región (o null: despejado).
export function weatherOf(seed, x, y, p, biome) {
  const c = biome && CHANCE[biome];
  if (!c) return 'despejado';
  const r = rand(seed, Math.floor(x / REGION), Math.floor(y / REGION), p);
  return r < c.snow ? 'nieve' : r < c.snow + c.rain ? 'lluvia' : 'despejado';
}
// Centro de la región de (x, y) (para leer su bioma).
export const regionCenter = (x, y) => ({ x: Math.floor(x / REGION) * REGION + REGION / 2, y: Math.floor(y / REGION) * REGION + REGION / 2 });
