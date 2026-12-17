// Día y noche, fase 2: la noche en las reglas (puro: datos y funciones, sin ECS). La hora sale de public/clock.js
// (time.js la reexporta); qué casilla está iluminada lo decide `litAt` de systems.js con estos radios.
//
// De noche (y en el amanecer y el atardecer) se ve el terreno, pero a alguien solo se lo ve si su casilla está iluminada
// o si está cerca: a `nightRadius` casillas, que crece con Percepción (jugadores) o Avistar (criaturas). Visión del Manual
// de Monstruos 3.5 (`sight` de la especie, tabla SIGHT de creatures.js):
//   'penumbra'  visión en la penumbra: ve el doble de lejos con poca luz (las luces le alumbran el doble y su radio a
//               oscuras es el doble).
//   número      visión en la oscuridad hasta esas casillas (60 pies = 12), sin luz.
// El olfato (`nose`) no depende de la luz.

export const MAX_LIGHT = 8;        // radio máximo de una fuente de luz (lo que mira litAt alrededor de una casilla)
export const NIGHT_BASE = 2;       // casillas a las que se nota a alguien a oscuras sin ninguna habilidad
export const NIGHT_PER = 4;        // +1 casilla cada 4 de Percepción (jugador) o Avistar (criatura)
export const TWILIGHT_MULT = 2;    // en el amanecer y el atardecer se ve el doble a oscuras
// Sigilo y robo (decisión del usuario: la noche ayuda a esconderse y robar).
export const DARK_SPOT = -5;       // Avistar contra alguien a oscuras (de noche)
export const DIM_SPOT = -2;        // Avistar contra alguien a oscuras en el amanecer o el atardecer
export const GUARD_LIGHT = 4;      // los guardias patrullan de noche con antorcha (su radio)

// Radio a oscuras de quien mira. bonus = Percepción (jugador) o Avistar (criatura); sight = la de la especie.
export function nightRadius(bonus, sight, twilight) {
  const r = NIGHT_BASE + Math.max(0, Math.floor(bonus / NIGHT_PER));
  return r * (sight === 'penumbra' ? 2 : 1) * (twilight ? TWILIGHT_MULT : 1);
}

// Fase 4: luces colocadas. Se cuelgan de un muro (HANG_WALLS: piedra, madera, columna) o se ponen en el suelo transitable
// que no es agua; dentro de la ciudad no (sus faroles son tiles con `light` y no gastan combustible).
export const HANG_WALLS = new Set(['M', 'V', 'C', '\u00b0', '\u00b4']); // + muros de troncos y de roca (inicio rápido #118); copia en ui/actions.js
export const canHold = (id, t) => HANG_WALLS.has(id) || (!!t?.walkable && !t.drink && !t.fish);
