// Guaridas de monstruos, G3a (#73): trampas para personas (fosos). Reglas puras: qué CD tiene cada foso para verlo, los Reflejos
// para no caer, el daño y la CD de Trepar para salir (trampas de foso de la Guía del DM 3.5, adaptadas). Una fila nueva = un foso
// nuevo: su receta (Trampero, `pit: '<clave>'`) y nada más. El foso no es un tile (el cliente vería lo oculto): es la capa
// `pits` de server/game/pits.js.
import { ROUND_MS } from './dnd.js';

export const PITS = {
  foso:         { name: 'foso', spot: 20, ref: 20, dmg: '1d6', climb: 15, back: null },
  foso_estacas: { name: 'foso con estacas', spot: 20, ref: 20, dmg: '1d6', stakes: '1d4+2', climb: 15, back: { tronco: 1 } }, // la caída y las estacas
};
export const NOTICE_R = 2;            // casillas: al acercarse, una tirada automática (sin buscar) para ver el foso
export const NOTICE_EVERY = 60000;    // ms: una tirada automática por foso y personaje cada tanto (si no, cada paso sería una)
export const PIT_CLIMB_MS = ROUND_MS; // un intento de salir por asalto
export const DISARM_MS = 6000;        // lo que tarda un intento de desarmar (Juego de manos)
export const PIT_FALL_BY = 5;         // fallar el desarme por esto o más: la tierra cede y caes
// CD para ver el foso: la de su fila y +1 por cada 5 que la tirada de Trampero superó la de la receta (hasta +5).
export const pitDc = (kind, over) => PITS[kind].spot + Math.min(5, Math.max(0, Math.floor(over / 5)));
// Daño de caer en el foso: la caída y, si tiene, las estacas.
export const pitDmg = (kind, roll) => roll(PITS[kind].dmg) + (PITS[kind].stakes ? roll(PITS[kind].stakes) : 0);
