// Arena de pruebas (`npm run arena`): círculo de piedra (chunk 0,0) con obstáculos para probar
// combate, FOV, persecución, oficios (árboles, rocas, montaña) y pesca: un río que la cruza con dos vados, mar con playa
// al sur, estanque, hierba, barro y un charco de lava junto a la montaña. Al este, la ciudad de arranque (world/town.js),
// unida al círculo por un pasillo que llega a su portón, con su puerto (camino y embarcadero) sobre un mar al sureste, y una ermita (world/hermitage.js) dentro del círculo. Al sur, por un pasillo, el claro de una guarida de monstruos (world/lairs.js); al sureste, el de la tanda 2 (aldea y maderero). Función pura (mismo resultado siempre), como chunk.js.
import { CHUNK } from './generate.js';
import { townTile } from './town.js';
import { hermitTile } from './hermitage.js';
import { lairTile } from './lairs.js';
import { hash2 } from './noise.js';

export const ARENA_SIZE = 3 * CHUNK;         // 192×192 m (múltiplo de CHUNK; G4c #109: antes 128); lo que no es círculo, pasillo, ciudad ni bosque es muro
const C = CHUNK / 2;                         // centro del círculo
const R = 28;                                // radio del círculo de piedra
export const ARENA_SPAWN = { x: C, y: C };
// Ciudad 56×47 (x 70–125, y 4–50) rotada media vuelta (ciudad costera: el mar al sur): la puerta del mar en el sur (puente
// en x 96–99, y 49–50) y el portón principal en el norte (y 4–5, da al muro del borde). Puerto: camino en x 96–99, y 51–53,
// malecón en x 78–117, y 54–59 (guardia del puerto en 94, 57) y embarcadero en y 60–69 sobre el mar del sureste (barquero
// en 98, 68; llegada en 97, 68).
export const ARENA_TOWN = { x: 70, y: 4, rot: 2, road: 3 };
export const ARENA_HERMIT = { x: 36, y: 34 }; // ermita 7×5 (world/hermitage.js) al sureste del centro: x 36–42, y 34–38
// Guaridas de monstruos (épica #70, G1): campamento kobold de 24×14 (#105; x 12–35, y 90–103; su forma orgánica sale del lugar,
// world/camps.js) en un claro de hierba (x 1–40,
// y 78–118) al sur del círculo, unido a él por un pasillo pegado al borde oeste (x 1–3, y 30–77). Tanda 1, bosque.
export const ARENA_LAIR = { id: 1, x: 12, y: 90, kind: 'kobold_campamento', tier: 1, b: 'F' };
// G2: mina kobold (cueva procedural de 24×24, x 41–64, y 88–111) metida en un macizo de roca (x 41–64, y 84–118) pegado al
// claro, con la boca al oeste (door 3) hacia el claro. Guarida #2.
export const ARENA_CAVE = { id: 2, x: 41, y: 88, kind: 'kobold_mina', tier: 1, b: 'M', door: 3 };
// G4a1 (#86): tanda 2 en un claro de hierba al sureste (x 66–126, y 82–126), unido al de la guarida por un pasillo al sur de la
// mina (x 1–65, y 119–122). Aldea orca de 32×20 (x 68–99, y 84–103) con muralla de piedra (fort 2) y campamento maderero orco de
// 24×16 (#105; x 102–125, y 84–99) con empalizada (fort 2), en taiga (coníferas). Guaridas #3 y #4; sus formas orgánicas salen
// del lugar (world/villages.js).
export const ARENA_VILLAGE = { id: 3, x: 68, y: 84, kind: 'orco_aldea', tier: 2, b: 'T', fort: 2 };
export const ARENA_LUMBER = { id: 4, x: 102, y: 84, kind: 'orco_maderero', tier: 2, b: 'T', fort: 2 };
// G4b1 (#87): cripta de no muertos de 24×16 (x 100–123, y 106–121; #105: bajó 4 para dejar lugar a los fosos del maderero, y
// 101–105) en el mismo claro, bajo el maderero, con la entrada al sur (sus fosos caen en y 123–127). Variante 0, el mausoleo (/fort 1 nichos, /fort 2 cementerio). Pradera. Guarida #5.
export const ARENA_CRYPT = { id: 5, x: 100, y: 106, kind: 'cripta', tier: 2, b: 'P', fort: 0 };
// G4d2 (#102): aldea palafítica de hombres lagarto de 24×14 (x 68–91, y 110–123) en el mismo claro, bajo la aldea orca (sus
// fosos caen en y 105–109), con su laguna de charco turbio y la entrada al sur. Variante 0, la laguna (/fort 1 isla, /fort 2
// orilla). Pantano. Guarida #6.
export const ARENA_STILTS = { id: 6, x: 68, y: 110, kind: 'lagarto_aldea', tier: 2, b: 'W', fort: 0 };
// G4c (#109): la arena pasó a 192×192 para un bosque de robles (x 30–126, y 132–188, ~25 % de árboles por hash2) al sur del
// claro de la tanda 2, unido a él por un pasillo de hierba (x 94–97, y 127–131). En el bosque, la madriguera del ettercap de
// 28×20 (x 60–87, y 140–159; su forma orgánica sale del lugar, world/webs.js), con la entrada al sur. Guarida #7.
export const ARENA_NEST = { id: 7, x: 60, y: 140, kind: 'ettercap_nido', tier: 2, b: 'F' };
// #90: aldea y maderero de la tanda 1 en un claro de hierba al este del de la tanda 2 (x 127–190, y 82–126; se pasa por x 126).
// Aldea kobold de 32×20 de troncos y madera (x 130–161, y 84–103; muro de madera, fort 2; sus fosos caen en y 104–109) y
// campamento maderero goblin de 24×16 (x 164–187, y 84–99; empalizada, fort 2) en bosque (robles). Guaridas #8 y #9.
export const ARENA_RUSTIC = { id: 8, x: 130, y: 84, kind: 'kobold_aldea', tier: 1, b: 'F', fort: 2 };
export const ARENA_LUMBER1 = { id: 9, x: 164, y: 84, kind: 'goblin_maderero', tier: 1, b: 'F', fort: 2 };

function tileAt(x, y) {
  if (x >= 127 && x <= 190 && y >= 82 && y <= 126) { // #90: el claro de la tanda 1 (aldea y maderero)
    for (const l of [ARENA_RUSTIC, ARENA_LUMBER1]) { const t = lairTile(l, x, y); if (t !== null) return t || 'g'; }
    return 'g';
  }
  if (x >= 128 || y >= 127) { // G4c (#109): la franja nueva (lo demás de 128 en adelante es muro)
    const nest = lairTile(ARENA_NEST, x, y);
    if (nest !== null) return nest || 'g';
    if (x >= 94 && x <= 97 && y >= 127 && y <= 131) return 'g';      // pasillo desde el claro de la tanda 2
    if (x >= 30 && x <= 126 && y >= 132 && y <= 188) return hash2(x, y, 9990) < 0.25 ? 't' : 'g'; // el bosque (25 %: se cruza)
    return 'M';
  }
  const town = townTile(ARENA_TOWN, x, y);
  if (town) return town;
  const hermit = hermitTile(ARENA_HERMIT, x, y);
  if (hermit) return hermit;
  const lair = lairTile(ARENA_LAIR, x, y);
  if (lair !== null) return lair || 'g';
  const cave = lairTile(ARENA_CAVE, x, y);
  if (cave !== null) return cave || 'g';
  for (const l of [ARENA_VILLAGE, ARENA_LUMBER, ARENA_CRYPT, ARENA_STILTS]) { const t = lairTile(l, x, y); if (t !== null) return t || 'g'; }
  if (x >= 66 && x <= 126 && y >= 82 && y <= 126) return 'g';         // claro de la tanda 2 (aldea y maderero)
  if (x >= 1 && x <= 65 && y >= 119 && y <= 122) return 'g';          // pasillo del claro de la guarida al de la tanda 2
  if (x >= 41 && x <= 64 && y >= 84 && y <= 118) return 'm';          // macizo de la mina kobold (las paredes de la cueva)
  if (x >= 1 && x <= 3 && y >= 30 && y <= 77) return 'S';            // pasillo del círculo al claro de la guarida
  if (x >= 1 && x <= 40 && y >= 78 && y <= 118) return 'g';           // claro de la guarida
  if (x >= 50 && x <= 99 && y >= 51 && y <= 53) return 'S';         // pasillo del círculo al puente de la ciudad
  if (x >= 66 && y >= 51 && y <= 57) return 's';                     // ciudad costera: playa junto al camino y el malecón
  if (x >= 66 && y >= 58 && y <= 80) return 'w';                      // y el mar donde entran el embarcadero y las escolleras
  const dx = x - C, dy = y - C, d = Math.hypot(dx, dy);
  if (d > R) return 'M';                                              // muro exterior
  // Columnas 2×2 en anillo (radio 13): tapan vista y paso.
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, px = Math.round(C + 13 * Math.cos(a)), py = Math.round(C + 13 * Math.sin(a));
    if (x >= px && x <= px + 1 && y >= py && y <= py + 1) return 'C';
  }
  if (Math.hypot(x - 44, y - 20) <= 3.5) return 'l';                  // estanque: bloquea el paso, no la vista
  if (x >= 14 && x <= 20 && y >= 38 && y <= 44) return 'u';           // juncos: caminables, tapan la vista
  // Río de 3 m que cruza la arena de oeste a este (no se camina: se nada o se pasa por los vados).
  if (y >= 9 && y <= 11) return (x >= 20 && x <= 22) || (x >= 40 && x <= 42) ? 'v' : 'r';
  // Mar al sur con su playa (mejillones y cangrejos en la orilla, peces de mar).
  if (x === 40 && y === 54) return 'c';                               // cactus en la playa (recursos por bioma: fibra, queda arena)
  if (y >= 55) return 'w';
  if (y >= 53) return 's';
  // Recursos por bioma: parche de hierba con un arbusto, piedras, ramas, madera a la deriva y huesos (ids CP437 de tiles.js;
  // al recogerlos queda hierba: groundAt de la arena).
  if (x >= 26 && x <= 30 && y >= 25 && y <= 28) return ({ '26,25': '\u00e7', '28,25': '\u00e7', '30,25': '\u00f9', '26,27': '\u00f4', '28,27': '\u00f0', '30,27': '\u00c5' })[`${x},${y}`] ?? 'g';
  if ((x === 30 && y === 12) || (x === 36 && y === 16)) return '*';  // panales (supervivencia, fase 7: miel; /spawn abeja)
  // Pesca: hierba y barro para inspeccionar (e).
  if (x >= 30 && x <= 36 && y >= 12 && y <= 16) return 'g';
  if (x >= 14 && x <= 20 && y >= 35 && y <= 37) return 'b';
  if (Math.hypot(x - 52, y - 40) <= 2.5) return 'L';                  // lava: no se pisa ni se nada
  if ((x === 20 && y === 17) || (x === 23 && y === 15) || (x === 18 && y === 21)) return 't'; // árboles
  // Oficios (tecla c): bosquecillo, rocas sueltas y un macizo de montaña para picar.
  if (x >= 8 && x <= 12 && y >= 26 && y <= 30 && (x + y) % 2 === 0) return 't';
  if ((x === 26 && y === 50) || (x === 28 && y === 52) || (x === 30 && y === 50)) return 'o';
  if (x >= 49 && x <= 54 && y >= 28 && y <= 33) return 'm';
  // Pasillo estrecho: dos muros paralelos con una fila libre (y = 47) entre ellos.
  if ((y === 46 || y === 48) && x >= 34 && x <= 48) return 'M';
  return 'S';
}

export function arenaChunk(cx, cy) {
  const bytes = new Uint8Array(CHUNK * CHUNK);
  for (let y = 0; y < CHUNK; y++) {
    for (let x = 0; x < CHUNK; x++) bytes[y * CHUNK + x] = tileAt(cx * CHUNK + x, cy * CHUNK + y).charCodeAt(0);
  }
  return bytes;
}
