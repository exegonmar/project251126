// Cerros (mini biomas y cerros): elevaciones de roca (montaña 'm', con las vetas de VEINS de chunk.js) en cualquier tierra. Dos
// capas: cerros grandes y raros y peñascos chicos, estos solo donde la máscara (ruido de baja frecuencia) los deja, para que
// salgan dispersos. Vive aparte para que lo usen chunk.js (dibujar) y generate.js (G2: ubicar las cuevas en los cerros) sin
// un ciclo entre ellos. Función pura de (x, y, seed).
import { hash2, fbm } from './noise.js';

// [seed, escala (m), umbral, seed de la máscara, escala de la máscara, umbral de la máscara (null = sin máscara)].
const HILLS = [
  [9250, 60, 0.74, null, 0, 0],      // cerros grandes (40–80 m)
  [9260, 8, 0.74, 9270, 90, 0.60],   // peñascos chicos (5–15 m)
];
const HILL_RIM = 0.02, RIM_P = 0.10; // al pie del cerro grande (umbral − HILL_RIM), piedras sueltas
const STONES = 'ù';             // 249 ∙ piedras sueltas (tiles.js)

// 'm' (roca), piedras sueltas al pie o null.
export function hill(x, y, seed) {
  for (const [s, scale, th, ms, mscale, mth] of HILLS) {
    if (ms !== null && fbm(x / mscale, y / mscale, seed + ms, 2) <= mth) continue;
    const v = fbm(x / scale, y / scale, seed + s, 2);
    if (v > th) return 'm';
    if (ms === null && v > th - HILL_RIM && hash2(x, y, seed + 9280) < RIM_P) return STONES;
  }
  return null;
}
