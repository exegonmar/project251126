// Progresión del personaje: una sola clase genérica para todos + competencias que se ganan practicando.
// La clase da lo que sube con el nivel (PG, ataque base, salvaciones, dotes, puntos de habilidad); lo que
// diferencia a los personajes es lo que entrenan (características, competencias y, en el futuro, habilidades).
// Datos puros: sin ECS ni red.

export const SAVES = { fort: 'Fortaleza', ref: 'Reflejos', vol: 'Voluntad' };

// Clase genérica (progresión media entre las clases genéricas de Unearthed Arcana).
export const CLASS = {
  hd: 8,                                        // d8 por nivel (el nivel 1 da el máximo)
  bab: (n) => Math.floor((n * 3) / 4),          // ataque base ¾
  save: (n) => Math.floor(1 + (5 * n) / 12),    // las tres iguales: media entre buena (2 + n/2) y pobre (n/3)
  skills: 4,                                    // + Int por nivel (×4 en el nivel 1); +1 por ser humano
  feat: (n) => n === 1 || n % 3 === 0,          // dote general en 1 y cada 3 niveles (+1 humana en el 1)
};

// Competencias. Se ganan usando el equipo sin tenerla: cada uso suma 1 punto; con `need` puntos se obtiene
// gastando una dote (en 3.5 son dotes). Sin dote libre, la barra espera llena. Las iniciales son gratis.
// `requires`: hace falta la competencia previa para empezar a practicar esta (como las dotes de 3.5).
// Las claves coinciden con los campos de ITEMS: arma.prof (sencilla/marcial), armadura.weight
// (ligera/media/pesada) y 'escudo'. Se guardan en el personaje (stats.prof): son ids estables.
// Para las habilidades futuras se puede seguir el mismo patrón (tabla + práctica por uso).
export const COMPETENCES = {
  sencilla: { name: 'Armas sencillas', need: 50 },
  marcial:  { name: 'Armas marciales', need: 100, requires: 'sencilla' },
  ligera:   { name: 'Armadura ligera', need: 50 },
  media:    { name: 'Armadura media', need: 150, requires: 'ligera' },
  pesada:   { name: 'Armadura pesada', need: 200, requires: 'media' },
  escudo:   { name: 'Escudos', need: 100 },
};

// Habilidades de D&D 3.5 (las que ya se usan; se agregan más según haga falta). Claves = las de los
// bloques de CREATURES. ab: característica clave; armor: aplica el penalizador de armadura y escudo.
// Suben por práctica + puntos: usar la habilidad llena su barra (skillNeed); al llenarse gasta 1 punto de
// habilidad y sube 1 rango, con un tope de nivel + 3 (maxRanks). Sin punto o en el tope, la barra espera llena.
export const SKILLS = {
  esconderse:            { name: 'Esconderse', ab: 'des', armor: true },
  moverse_sigilosamente: { name: 'Moverse sigilosamente', ab: 'des', armor: true },
  avistar:               { name: 'Avistar', ab: 'sab' },
  escuchar:              { name: 'Escuchar', ab: 'sab' },
  juego_de_manos:        { name: 'Juego de manos', ab: 'des', armor: true },
};
export const skillNeed = (ranks) => 10 * (ranks + 1);
export const maxRanks = (level) => level + 3;

// Talentos: capacidades especiales que se ganan entrenando (el "pícaro" o el "asesino" sin clase).
// feat: true = cuesta una dote al aprenderse (en 3.5 son dotes). El ataque furtivo no: su tope por nivel
// ya hace de límite (en 3.5 es un rasgo de clase).
// - Ataque furtivo (pícaro): +1d6 de daño por tramo contra un objetivo desprevenido (no te detectó) o
//   flanqueado (otro enemigo suyo al lado opuesto). A distancia, solo hasta SNEAK_RANGE casillas. Cada impacto
//   así suma práctica, también con tramo 0: el tramo n+1 pide need(n) impactos. Tope: max(nivel).
// - Golpe mortal (asesino): sin práctica; se desbloquea con `requires`. Tras estudiar a un objetivo
//   STUDY_ROUNDS asaltos oculto y sin que te detecte, un impacto cuerpo a cuerpo le exige Fortaleza contra
//   CD 10 + tramo de furtivo + mod. Int: si falla, una criatura muere y un jugador cae moribundo a −1.
export const TALENTS = {
  ataque_furtivo: { name: 'Ataque furtivo', dice: true, need: (tier) => 20 * (tier + 1), max: (level) => Math.ceil(level / 2) },
  // Correr (dote de 3.5): corres a ×5 (×4 con armadura pesada). Se aprende corriendo (asaltos).
  correr:         { name: 'Correr', feat: true, need: () => 100, max: () => 1 },
  // Aguante (dote de 3.5): +4 a las tiradas de Con por correr. Se aprende haciendo esas tiradas.
  aguante:        { name: 'Aguante', feat: true, need: () => 30, max: () => 1 },
  golpe_mortal:   { name: 'Golpe mortal', feat: true, requires: { talents: { ataque_furtivo: 3 }, skills: { esconderse: 8, moverse_sigilosamente: 8 } } },
};
export const SNEAK_RANGE = 6;   // casillas (30 pies)
export const STUDY_ROUNDS = 3;
export const WINDED_ROUNDS = 10; // sin aliento: asaltos de descanso (15 s; en 3.5 es 1 minuto)

// Con qué empieza un humano nuevo.
export const STARTING_COMPETENCES = ['sencilla', 'ligera'];
