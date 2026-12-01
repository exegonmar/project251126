// Tiempo de juego (decisión del usuario): la unidad oficial es el DÍA DE JUEGO = 5 minutos reales. Todo lo que dure
// "días" se expresa en múltiplos de DAY_MS: venenos y enfermedades, curación de características, rebrote de tiles
// (`regrow` en world/tiles.js). Todavía no hay reloj, hora ni día/noche (cuando exista, partirá de esta constante).
export const DAY_MS = 5 * 60_000;
