// Reloj del juego: ESM puro, compartido por cliente y servidor (como fov.js). Un día de juego = 2 horas reales
// (decisión del usuario; server/rules/time.js lo reexporta como la unidad oficial de tiempo).
export const DAY_MS = 2 * 60 * 60_000;

// Reloj (día y noche, fase 1): el día de juego tiene 24 horas de juego (1 hora = DAY_MS / 24 = 5 min reales). La hora sale
// solo del reloj (Date.now() + el desplazamiento de la arena, `world.clockShift`, comando /hora): no se guarda nada.
// Noche de 21 a 5 h, amanecer de 5 a 6 y atardecer de 20 a 21 (decisión del usuario). El cliente usa las mismas funciones
// (server/rules/time.js las reexporta).
export const HOUR_MS = DAY_MS / 24;
export const DAWN = 5, DAY = 6, DUSK = 20, NIGHT = 21;
export const MOON = 0.25; // luz ambiente de noche (luna): el terreno se ve tenue
// Hora del día (0 a 24, con decimales).
export const hourOf = (now, shift = 0) => ((((now + shift) % DAY_MS) + DAY_MS) % DAY_MS) / HOUR_MS;
export const phaseOf = (h) => (h >= DAY && h < DUSK ? 'dia' : h >= DAWN && h < DAY ? 'amanecer' : h >= DUSK && h < NIGHT ? 'atardecer' : 'noche');
// Luz ambiente de 0 a 1: el día 1, la noche MOON y lineal en el amanecer y el atardecer.
export function ambient(h) {
  if (h >= DAY && h < DUSK) return 1;
  if (h >= DAWN && h < DAY) return MOON + (1 - MOON) * (h - DAWN);
  if (h >= DUSK && h < NIGHT) return 1 - (1 - MOON) * (h - DUSK);
  return MOON;
}
// Desplazamiento del reloj para que ahora sean `hour` horas.
export const shiftTo = (now, hour) => {
  const want = hour * HOUR_MS, cur = ((now % DAY_MS) + DAY_MS) % DAY_MS;
  return want - cur;
};
// "21:30"
export const clockText = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
