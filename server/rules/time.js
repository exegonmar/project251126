// Tiempo de juego (decisión del usuario): la unidad oficial es el DÍA DE JUEGO = 2 horas reales (antes 5 min). Todo lo que
// dure "días" se expresa en múltiplos de DAY_MS: venenos y enfermedades, curación de características, rebrote de tiles,
// cárcel, lealtad de mascotas, granja, la ciudad y el ritmo de los NPC. El balance de cada mecánica con este día lo hace el
// usuario con jugadores reales.
export { DAY_MS } from '../../public/clock.js';
import { DAY_MS } from '../../public/clock.js';
export const WEEK_MS = 7 * DAY_MS;

// Reloj del día y la noche: vive en public/clock.js (lo comparten cliente y servidor, como fov.js).
export { HOUR_MS, DAWN, DAY, DUSK, NIGHT, MOON, hourOf, phaseOf, ambient, shiftTo, clockText } from '../../public/clock.js';
