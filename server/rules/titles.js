// Título del personaje: la "clase" emergente. Sale de sus habilidades (STYLES): el estilo con más puntos
// (rangos × peso) da el título, y el tramo depende del rango de su habilidad principal (la primera de
// `skills`). Sin rangos en ninguna habilidad principal, el título sale de la característica más alta y del
// tramo de 5 niveles (TITLES).
// Para cambiar o agregar títulos basta editar STYLES o TITLES (5 tramos: 1–4, 5–9, 10–14, 15–19, 20).
// Grados, fase 5.4 (decisión del usuario: se quedan los 5 tramos): los cuatro primeros son los grados (novato, aprendiz,
// experto, maestro) y el quinto, el rango 20. Ningún título dice un grado que no es el suyo (nada de «Aprendiz de…» en el
// tramo de novato ni «Maestro…» antes del tramo de maestro); la hoja y el aviso de título muestran el grado.

export const TITLES = {
  fue: ['Camorrista', 'Combatiente', 'Azote del campo', 'Coloso', 'Leyenda de acero'],
  des: ['Trotamundos', 'Acróbata', 'Sombra veloz', 'Danzante de hojas', 'Viento encarnado'],
  con: ['Superviviente', 'Corazón de roble', 'Muro viviente', 'Inquebrantable', 'Montaña inamovible'],
  int: ['Estudiante', 'Mente aguda', 'Estratega', 'Mente maestra', 'Luminaria'],
  sab: ['Caminante', 'Guía', 'Vidente', 'Oráculo', 'Voz del mundo'],
  car: ['Cara amable', 'Portavoz', 'Estandarte', 'Voz de multitudes', 'Leyenda viva'],
};

// Tramo de 5 (niveles o rangos): 1–4 → 0, 5–9 → 1, … 20 → 4.
export const titleTier = (n) => Math.min(4, Math.floor(n / 5));
export const TIER_AT = [1, 5, 10, 15, 20]; // rango de la habilidad principal para cada título

// Estilos: pesos por habilidad. La primera es la principal (pone el tramo del título).
export const STYLES = {
  combatiente: { name: 'combatiente', skills: { cuerpo_a_cuerpo: 2, correr: 0.5 },
    titles: ['Pendenciero', 'Soldado', 'Veterano', 'Campeón', 'Señor de la guerra'] },
  arquero: { name: 'arquero', skills: { tiro_con_arco: 2, esconderse: 0.5, correr: 0.5, flechero: 0.5 },
    titles: ['Tirador', 'Arquero', 'Ojo de halcón', 'Flecha certera', 'Maestro arquero'] },
  hostigador: { name: 'hostigador', skills: { lanzar: 2, correr: 0.5 },
    titles: ['Lanzapiedras', 'Jabalinero', 'Hostigador', 'Mano certera', 'Maestro lanzador'] },
  picaro: { name: 'pícaro', skills: { robar: 2, esconderse: 1 },
    titles: ['Ratero', 'Pícaro', 'Sombra', 'Maestro ladrón', 'Príncipe de los ladrones'] },
  asesino: { name: 'asesino', skills: { apunalar: 2, esconderse: 1 },
    titles: ['Matón a sueldo', 'Asesino', 'Daga silenciosa', 'Segador', 'La muerte misma'] },
  corredor: { name: 'corredor', skills: { correr: 2, nadar: 0.5, trepar: 0.5 },
    titles: ['Andariego', 'Corredor', 'Mensajero veloz', 'Pies alados', 'Viento del camino'] },
  lenador: { name: 'leñador', skills: { lenador: 2 },
    titles: ['Hachero', 'Leñador', 'Talador', 'Señor del bosque', 'Gigante de los bosques'] },
  // Cerrajería, fase 1.
  cerrajero: { name: 'cerrajero', skills: { cerrajeria: 2, herrero: 0.5 },
    titles: ['Ayudante de cerrajero', 'Cerrajero', 'Llavero', 'Guardián de secretos', 'Señor de las cerraduras'] },
  minero: { name: 'minero', skills: { minero: 2 },
    titles: ['Picapedrero', 'Minero', 'Cantero', 'Maestro minero', 'Corazón de la montaña'] },
  superviviente: { name: 'superviviente', skills: { supervivencia: 2, lenador: 0.5 },
    titles: ['Acampante', 'Superviviente', 'Guardián del fuego', 'Hijo de la intemperie', 'Señor de lo salvaje'] },
  // Mascotas (fase 1): domesticar y manejar animales (Trato con animales).
  jinete: { name: 'jinete', skills: { montar: 2, trato_con_animales: 0.5 },
    titles: ['Jinete novato', 'Jinete', 'Caballista', 'Señor de los caballos', 'Centauro'] },
  granjero: { name: 'granjero', skills: { agricultura: 2, supervivencia: 0.5, trato_con_animales: 0.5 },
    titles: ['Labriego', 'Granjero', 'Hortelano', 'Maestro granjero', 'Señor de las cosechas'] },
  // Supervivencia y agricultura, fase 7: cocinar y fermentar.
  cocinero: { name: 'cocinero', skills: { cocina: 2, supervivencia: 0.5 },
    titles: ['Pinche', 'Cocinero', 'Cocinero de fogón', 'Maestro cocinero', 'Señor de los banquetes'] },
  cervecero: { name: 'cervecero', skills: { cerveceria: 2, agricultura: 0.5 },
    titles: ['Ayudante de cervecero', 'Cervecero', 'Tonelero', 'Maestro cervecero', 'Señor del hidromiel'] },
  pastor: { name: 'pastor', skills: { trato_con_animales: 2, supervivencia: 0.5 },
    titles: ['Pastorcillo', 'Pastor', 'Domador', 'Señor de las bestias', 'Voz de la manada'] },
  carpintero: { name: 'carpintero', skills: { carpintero: 2, lenador: 0.5 },
    titles: ['Ayudante de carpintero', 'Carpintero', 'Ebanista', 'Maestro carpintero', 'Señor de la madera'] },
  mampostero: { name: 'mampostero', skills: { mampostero: 2, minero: 0.5 },
    titles: ['Peón', 'Mampostero', 'Albañil', 'Maestro de obras', 'Señor de la piedra'] },
  demoledor: { name: 'demoledor', skills: { demolicion: 2, minero: 0.5, lenador: 0.5 },
    titles: ['Picador', 'Demoledor', 'Derribador', 'Maestro de asedio', 'Azote de murallas'] },
  herrero: { name: 'herrero', skills: { herrero: 2, minero: 0.5 },
    titles: ['Fuellero', 'Herrero', 'Forjador', 'Maestro herrero', 'Señor del yunque'] },
  flechero: { name: 'flechero', skills: { flechero: 2, tiro_con_arco: 0.5 },
    titles: ['Tallador de astiles', 'Flechero', 'Arquero artesano', 'Maestro flechero', 'Señor del arco'] },
  curtidor: { name: 'curtidor', skills: { curtidor: 2, supervivencia: 0.5 },
    titles: ['Desollador', 'Curtidor', 'Talabartero', 'Maestro curtidor', 'Señor del cuero'] },
  // Grados, fase 5.2a: Cazador y Pesca son Supervivencia; el estilo lo decide la secundaria (arco y lanzar, nadar y marinero, leñador).
  cazador: { name: 'cazador', skills: { supervivencia: 2, tiro_con_arco: 0.5, lanzar: 0.5 },
    titles: ['Trampero', 'Cazador', 'Rastreador', 'Montero', 'Señor de la caza'] },
  pescador: { name: 'pescador', skills: { supervivencia: 2, nadar: 0.5, marinero: 0.5 },
    titles: ['Pescador de caña', 'Pescador', 'Pescador de altura', 'Maestro pescador', 'Señor de las aguas'] },
  nadador: { name: 'nadador', skills: { nadar: 2, correr: 0.5 },
    titles: ['Chapoteador', 'Nadador', 'Bracista', 'Hijo del río', 'Señor de las mareas'] },
  explorador: { name: 'explorador', skills: { trepar: 2, nadar: 0.5, correr: 0.5 },
    titles: ['Caminante', 'Explorador', 'Batidor', 'Pionero', 'Señor de los caminos'] },
};

const mainSkill = (key) => Object.keys(STYLES[key].skills)[0];

// Estilo dominante {key, skill, rank, tier} o null. rankOf(key) = rango de la habilidad `key` del personaje.
export function styleOf(rankOf) {
  let best = null;
  for (const [key, st] of Object.entries(STYLES)) {
    const skill = mainSkill(key), rank = rankOf(skill);
    if (!rank) continue;
    const score = Object.entries(st.skills).reduce((t, [k, w]) => t + rankOf(k) * w, 0);
    if (!best || score > best.score) best = { key, skill, rank, score };
  }
  if (best) best.tier = titleTier(best.rank);
  return best;
}

// s = personaje (dnd.js), lvl = su nivel, rankOf como en styleOf.
export function titleOf(s, lvl, rankOf) {
  const st = styleOf(rankOf);
  if (st) return STYLES[st.key].titles[st.tier];
  const best = Object.keys(TITLES).reduce((b, a) => (s.ab[a] > s.ab[b] ? a : b));
  return TITLES[best][titleTier(lvl)];
}
