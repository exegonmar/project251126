// Título del personaje: por su estilo (STYLES, lo que más hace) y su maestría en él; mientras no tenga
// estilo, por su característica más alta (empate: la más usada) y el tramo de 5 niveles.
// Para cambiar o agregar títulos basta editar STYLES/MASTERY o TITLES (5 por característica: niveles 1–4,
// 5–9, 10–14, 15–19, 20).

export const TITLES = {
  fue: ['Camorrista', 'Combatiente', 'Azote del campo', 'Coloso', 'Leyenda de acero'],
  des: ['Trotamundos', 'Acróbata', 'Sombra veloz', 'Danzante de hojas', 'Viento encarnado'],
  con: ['Superviviente', 'Corazón de roble', 'Muro viviente', 'Inquebrantable', 'Montaña inamovible'],
  int: ['Aprendiz', 'Mente aguda', 'Estratega', 'Mente maestra', 'Luminaria'],
  sab: ['Caminante', 'Guía', 'Vidente', 'Oráculo', 'Voz del mundo'],
  car: ['Cara amable', 'Portavoz', 'Estandarte', 'Voz de multitudes', 'Leyenda viva'],
};

export const titleTier = (lvl) => Math.min(4, Math.floor(lvl / 5));

// Estilos: lo que más haces define quién eres. Cada hazaña (s.deeds) suma puntos al estilo con su peso;
// el estilo con más puntos da el título si llega al primer umbral de MASTERY. El título dentro del estilo
// sube con la maestría en ese estilo (sus puntos), no con el nivel general.
// Hazañas (las cuenta systems.js): melee = impacto cuerpo a cuerpo, ranged = impacto a distancia,
// sneak = impacto con ataque furtivo, steal = robo logrado, deathblow = golpe mortal logrado,
// run = asalto corriendo.
export const STYLES = {
  combatiente: { name: 'combatiente', deeds: { melee: 1 },
    titles: ['Pendenciero', 'Soldado', 'Veterano', 'Campeón', 'Señor de la guerra'] },
  arquero: { name: 'arquero', deeds: { ranged: 1 },
    titles: ['Tirador', 'Arquero', 'Ojo de halcón', 'Flecha certera', 'Maestro arquero'] },
  picaro: { name: 'pícaro', deeds: { sneak: 2, steal: 5 },
    titles: ['Ratero', 'Pícaro', 'Sombra', 'Maestro ladrón', 'Príncipe de los ladrones'] },
  asesino: { name: 'asesino', deeds: { deathblow: 25 },
    titles: ['Matón a sueldo', 'Asesino', 'Daga silenciosa', 'Segador', 'La muerte misma'] },
  corredor: { name: 'corredor', deeds: { run: 1 },
    titles: ['Andariego', 'Corredor', 'Mensajero veloz', 'Pies alados', 'Viento del camino'] },
};
// Puntos de estilo para cada título (el primero es el mínimo para tener estilo).
export const MASTERY = [20, 150, 500, 1500, 4000];

export const styleScore = (s, key) =>
  Object.entries(STYLES[key].deeds).reduce((t, [d, w]) => t + (s.deeds?.[d] ?? 0) * w, 0);

// Estilo dominante {key, score, tier} o null si todavía no hay ninguno.
export function styleOf(s) {
  let best = null;
  for (const key of Object.keys(STYLES)) {
    const score = styleScore(s, key);
    if (score >= MASTERY[0] && (!best || score > best.score)) best = { key, score };
  }
  if (best) best.tier = MASTERY.filter((m) => best.score >= m).length - 1;
  return best;
}

// s = personaje (dnd.js), lvl = su nivel total. Con estilo: título según la maestría en él. Sin estilo
// todavía: según la característica más alta y el tramo de 5 niveles.
export function titleOf(s, lvl) {
  const st = styleOf(s);
  if (st) return STYLES[st.key].titles[st.tier];
  const best = Object.keys(TITLES).reduce((b, a) =>
    (s.ab[a] > s.ab[b] || (s.ab[a] === s.ab[b] && s.used[a] > s.used[b]) ? a : b));
  return TITLES[best][titleTier(lvl)];
}
