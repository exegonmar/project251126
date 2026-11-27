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

// Competencias. Se ganan usando el equipo sin tenerla: cada uso suma 1 punto y con `need` puntos se obtiene.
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

// Con qué empieza un humano nuevo.
export const STARTING_COMPETENCES = ['sencilla', 'ligera'];
