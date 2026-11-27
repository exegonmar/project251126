// Título del personaje: sale de su característica más alta y cambia cada 5 niveles.
// Empate: la más usada (stats.used); si persiste, el orden de la tabla.
// Para cambiar o agregar títulos basta editar TITLES (5 por característica: niveles 1–4, 5–9, 10–14, 15–19, 20).

export const TITLES = {
  fue: ['Camorrista', 'Combatiente', 'Azote del campo', 'Coloso', 'Leyenda de acero'],
  des: ['Trotamundos', 'Acróbata', 'Sombra veloz', 'Danzante de hojas', 'Viento encarnado'],
  con: ['Superviviente', 'Corazón de roble', 'Muro viviente', 'Inquebrantable', 'Montaña inamovible'],
  int: ['Aprendiz', 'Mente aguda', 'Estratega', 'Mente maestra', 'Luminaria'],
  sab: ['Caminante', 'Guía', 'Vidente', 'Oráculo', 'Voz del mundo'],
  car: ['Cara amable', 'Portavoz', 'Estandarte', 'Voz de multitudes', 'Leyenda viva'],
};

export const titleTier = (lvl) => Math.min(4, Math.floor(lvl / 5));

// s = personaje (dnd.js), lvl = su nivel total.
export function titleOf(s, lvl) {
  const best = Object.keys(TITLES).reduce((b, a) =>
    (s.ab[a] > s.ab[b] || (s.ab[a] === s.ab[b] && s.used[a] > s.used[b]) ? a : b));
  return TITLES[best][titleTier(lvl)];
}
