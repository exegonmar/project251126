// Fauna por bioma (fase 2): qué animales aparecen alrededor de los jugadores en el mundo real (faunaSystem en
// server/ecs/systems.js). Datos puros. Editar el balance = editar esta tabla.
// FAUNA[código de bioma] = [{ kind (clave de CREATURES), weight (peso relativo), group: [mín, máx] juntos }].
// Sin fila = sin fauna (océano, lagos, montaña cerrada: la acuática llegará con nadar).
import { B } from '../world/generate.js';

const f = (kind, weight, group = [1, 1]) => ({ kind, weight, group });

export const FAUNA = {
  [B.FOREST]: [f('ciervo', 4, [2, 4]), f('conejo', 4, [1, 3]), f('jabali', 2), f('lobo', 1, [2, 4]), f('oso', 1), f('serpiente', 1), f('rata', 1, [2, 4])],
  [B.TAIGA]: [f('ciervo', 3, [2, 4]), f('conejo', 3), f('lobo', 2, [3, 5]), f('oso', 1)],
  [B.TUNDRA]: [f('conejo', 3), f('lobo', 2, [2, 4]), f('oso_polar', 1), f('ciervo', 2, [2, 5])],
  [B.GLACIER]: [f('oso_polar', 1)],
  [B.GRASS]: [f('conejo', 4, [1, 3]), f('caballo', 3, [3, 6]), f('bisonte', 2, [3, 6]), f('ciervo', 2), f('perro', 1, [3, 6]), f('serpiente', 1)],
  [B.SAVANNA]: [f('caballo', 3, [3, 6]), f('bisonte', 2, [3, 5]), f('leon', 1, [2, 4]), f('hiena', 2, [3, 5]), f('serpiente', 1)],
  [B.DESERT]: [f('camello', 2, [1, 3]), f('serpiente', 3), f('hiena', 1, [2, 3]), f('rata', 1)],
  [B.SWAMP]: [f('cocodrilo', 2), f('serpiente', 3), f('rata', 2, [2, 5]), f('jabali', 1)],
  [B.PASS]: [f('lobo', 1, [2, 3]), f('oso', 1), f('conejo', 2)],
};

export const FAUNA_MAX = 10;     // animales como mucho a FAUNA_R de un jugador
export const FAUNA_R = 50;       // m
export const SPAWN_MIN = 25;     // aparecen en el anillo SPAWN_MIN–SPAWN_MAX m, fuera de la vista de todos
export const SPAWN_MAX = 45;
export const SPAWN_MS = 5000;    // un intento por jugador cada tanto
export const DESPAWN_R = 80;     // sin jugadores a esta distancia…
export const DESPAWN_MS = 60_000; // …durante este tiempo, desaparece (no se guarda: la fase 3 llevará la cuenta)
export const SAFE_R = 100;       // alrededor del punto de aparición del mundo solo aparece fauna no peligrosa
