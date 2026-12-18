// Fauna por bioma (fase 2): qué animales aparecen alrededor de los jugadores en el mundo real (faunaSystem en
// server/ecs/systems.js). Datos puros. Editar el balance = editar esta tabla.
// FAUNA[código de bioma] = [{ kind (clave de CREATURES), weight (peso relativo), group: [mín, máx] juntos, near? }].
// near: ids de tile que tiene que haber a ≤ NEAR_R casillas del punto de aparición (cangrejos junto al mar…).
// Sin fila = sin fauna (océano, lagos, montaña cerrada: la acuática llegará con la pesca, fase 2).
import { B } from '../world/generate.js';

const f = (kind, weight, group = [1, 1], near) => ({ kind, weight, group, ...(near ? { near } : {}) });
const FRESH_W = 'lravz'; // agua dulce (el pato vive cerca; mismo valor que FRESH de los critters)

// Aves (armas a distancia): halcón, búho, cuervo y águila con peso bajo; dan plumas para las flechas. Aves comunes (mascotas):
// gorrión, paloma, perdiz y gallina en bandadas; el pato solo junto al agua dulce (FRESH).
// #14: los cocodrilos (anfibios) solo aparecen junto al agua dulce.
// G4c (#122): la araña tejedora, rara y solitaria, en el bosque templado, la taiga y el pantano (la grande, solo en su madriguera).
export const FAUNA = {
  [B.FOREST]: [f('ciervo', 4, [2, 4]), f('conejo', 4, [1, 3]), f('jabali', 2), f('lobo', 1, [2, 4]), f('oso', 1), f('serpiente', 1), f('rata', 1, [2, 4]), f('buho', 1), f('cuervo', 1, [1, 3]), f('halcon', 1),
    f('gorrion', 2, [2, 5]), f('paloma', 1, [2, 4]), f('perdiz', 1, [2, 4]), f('gallina', 1, [2, 4]), f('pato', 1, [2, 4], FRESH_W), f('arana', 1)],
  [B.TAIGA]: [f('ciervo', 3, [2, 4]), f('conejo', 3), f('lobo', 2, [3, 5]), f('oso', 1), f('buho', 1), f('cuervo', 1, [1, 3]), f('gorrion', 1, [2, 4]), f('pato', 1, [2, 4], FRESH_W), f('arana', 1)],
  [B.TUNDRA]: [f('conejo', 3), f('lobo', 2, [2, 4]), f('oso_polar', 1), f('ciervo', 2, [2, 5]), f('cuervo', 1, [1, 3]), f('perdiz', 1, [2, 4])],
  [B.GLACIER]: [f('oso_polar', 1)],
  [B.GRASS]: [f('conejo', 4, [1, 3]), f('caballo', 3, [3, 6]), f('bisonte', 2, [3, 6]), f('ciervo', 2), f('perro', 1, [3, 6]), f('serpiente', 1), f('halcon', 1), f('aguila', 1), f('nandu', 2, [3, 6]),
    f('gorrion', 2, [2, 5]), f('paloma', 2, [2, 5]), f('perdiz', 2, [2, 5]), f('gallina', 1, [2, 4]), f('pato', 1, [2, 4], FRESH_W)],
  [B.SAVANNA]: [f('caballo', 3, [3, 6]), f('bisonte', 2, [3, 5]), f('leon', 1, [2, 4]), f('hiena', 2, [3, 5]), f('serpiente', 1), f('aguila', 1), f('halcon', 1), f('gorrion', 1, [2, 4]), f('paloma', 1, [2, 4])],
  [B.DESERT]: [f('camello', 2, [1, 3]), f('serpiente', 3), f('hiena', 1, [2, 3]), f('rata', 1), f('halcon', 1)],
  [B.SWAMP]: [f('cocodrilo', 2, [1, 1], FRESH_W), f('cocodrilo_gigante', 1, [1, 1], FRESH_W), f('serpiente', 3), f('rata', 2, [2, 5]), f('jabali', 1), f('pato', 3, [2, 5]), f('arana', 1)],
  [B.PASS]: [f('lobo', 1, [2, 3]), f('oso', 1), f('conejo', 2), f('aguila', 1), f('paloma', 1, [2, 4]), f('perdiz', 1, [2, 4])],
};

// Critters (pesca, fase 1): bichos diminutos que se atrapan para carnada. Tabla aparte con su propio cupo, en la
// ecología (ZONE_CRITTERS) y cerca de cada jugador (CRITTER_MAX): no le quitan sitio a la fauna de FAUNA.
const SEA = 'w', FRESH = 'lravz';
export const CRITTERS = {
  [B.FOREST]: [f('mariposa', 2, [1, 3]), f('mosca', 1, [2, 4]), f('abeja', 2, [2, 4], '*+'), f('rana', 2, [1, 3], FRESH), f('cangrejo', 2, [1, 3], SEA)],
  [B.TAIGA]: [f('mosca', 2, [2, 4]), f('rana', 1, [1, 2], FRESH), f('cangrejo', 1, [1, 2], SEA)],
  [B.TUNDRA]: [f('mosca', 1, [2, 4]), f('cangrejo', 1, [1, 2], SEA)],
  [B.GRASS]: [f('mariposa', 4, [2, 4]), f('mosca', 1, [2, 3]), f('abeja', 2, [2, 4], '*+'), f('rana', 1, [1, 2], FRESH), f('cangrejo', 2, [1, 3], SEA)],
  [B.SAVANNA]: [f('mosca', 3, [2, 5]), f('mariposa', 1, [1, 2]), f('cangrejo', 2, [1, 3], SEA)],
  [B.DESERT]: [f('mosca', 1, [1, 3]), f('cangrejo', 2, [1, 3], SEA)],
  [B.SWAMP]: [f('rana', 4, [2, 4]), f('mosca', 4, [3, 6]), f('cangrejo', 1, [1, 2], SEA)],
};
// Peces (pesca, fase 2): tabla aparte con su propio cupo (ZONE_FISH en la ecología, FISH_MAX cerca del jugador). Solo
// aparecen en agua de su `waters` (creatures.js): los de río en los biomas de tierra que cruza, los de lago en LAKE,
// los de mar en OCEAN. El clima elige la especie (salmón en el frío, bagre en lo cálido).
export const FISH = {
  [B.OCEAN]: [f('caballa', 4, [2, 4]), f('lubina', 3, [1, 2]), f('bacalao', 2, [1, 3]), f('atun', 1)], // grados, 5.2b: atún (maestro)
  [B.LAKE]: [f('carpa', 3, [1, 3]), f('perca', 3, [2, 4]), f('lucio', 2), f('bagre', 2), f('anguila', 1), f('esturion', 1)], // esturión (experto)
  [B.FOREST]: [f('trucha', 3, [1, 3]), f('perca', 2, [1, 3]), f('carpa', 1), f('anguila', 1)],
  [B.TAIGA]: [f('salmon', 3, [1, 3]), f('trucha', 3, [1, 3]), f('lucio', 2), f('esturion', 1)],
  [B.TUNDRA]: [f('salmon', 3, [1, 3]), f('trucha', 1), f('esturion', 1)],
  [B.GLACIER]: [f('salmon', 1)],
  [B.GRASS]: [f('carpa', 3, [1, 3]), f('trucha', 2), f('perca', 2, [1, 3]), f('bagre', 1)],
  [B.SAVANNA]: [f('bagre', 3), f('carpa', 2)],
  [B.DESERT]: [f('bagre', 2)],
  [B.SWAMP]: [f('bagre', 3), f('anguila', 3), f('carpa', 2), f('lucio', 1)],
  [B.PASS]: [f('trucha', 2), f('salmon', 1)],
};
export const FISH_MAX = 6;       // peces como mucho por área (chunk), aparte
export const CRITTER_MAX = 6;    // critters como mucho por área (aparte de FAUNA_MAX)
export const NEAR_R = 2;         // casillas en las que se busca el tile de `near`

// Zonas activas (vida de los NPC, fase 4): la fauna vive en las áreas (chunks de 64 m) a ≤ ACTIVE_R chunks de un jugador o
// de la ciudad, aparezca donde aparezca (también a la vista; sin zona segura). Lejos de todo no se simula.
export const FAUNA_MAX = 10;     // animales como mucho por área
export const ACTIVE_R = 1;       // chunks alrededor de cada jugador y de la ciudad (3 × 3 áreas)
export const SPAWN_MS = 5000;    // un intento por área activa y grupo cada tanto
export const DESPAWN_MS = 60_000; // en un área no activa durante este tiempo, desaparece (no se guarda)
