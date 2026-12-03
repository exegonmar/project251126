// Tiempo de juego (decisión del usuario): la unidad oficial es el DÍA DE JUEGO = 2 horas reales (antes 5 min). Todo lo que
// dure "días" se expresa en múltiplos de DAY_MS: venenos y enfermedades, curación de características, rebrote de tiles,
// cárcel, lealtad de mascotas, granja, la ciudad y el ritmo de los NPC. El balance de cada mecánica con este día lo hace el
// usuario con jugadores reales. Todavía no hay reloj, hora ni día/noche (cuando exista, partirá de aquí).
export const DAY_MS = 2 * 60 * 60_000;
export const WEEK_MS = 7 * DAY_MS;
