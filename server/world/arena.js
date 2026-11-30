// Arena de pruebas (`npm run arena`): círculo de piedra de un solo chunk con obstáculos para probar
// combate, FOV, persecución, oficios (árboles, rocas, montaña) y pesca: un río que la cruza con dos vados, mar con playa
// al sur, estanque, hierba, barro y un charco de lava junto a la montaña. Función pura (mismo resultado siempre), como chunk.js.
import { CHUNK } from './generate.js';

export const ARENA_SIZE = CHUNK; // 64×64 m: un chunk (debe ser múltiplo de CHUNK)
const C = ARENA_SIZE / 2;        // centro (spawn)
const R = 28;                    // radio del círculo de piedra

function tileAt(x, y) {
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
  if (y >= 55) return 'w';
  if (y >= 53) return 's';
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
