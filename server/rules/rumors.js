// Rumores del bardo (vida de los NPC, fase 6). Datos puros: game.js arma el texto (`bardLine`) con lo que pasó hace poco
// (`RUMOR`, sobre el evento), una pista del mundo (`hint`, con la ecología de un área cercana a la ciudad) o una canción
// fija (`SONGS`). Agregar canciones = sumarlas; un hecho nuevo = su fila en RUMOR y su caso en `rumorOf` (game.js).

export const SING_MS = 120_000; // canta solo cada 2 min si hay jugadores cerca (decisión del usuario)
export const SING_R = 8;        // "público": jugadores a esta distancia que él vea (la taberna)
export const SING_SHOW = 5000;  // cuánto se le ve cantando (♪)
export const RUMOR_MAX = 20;    // hechos que recuerda (los más nuevos)
export const RUMOR_DAYS = 1;    // y por cuántos días de juego

export const RUMOR = {
  death: (e) => `Cuentan que ${e.who} cayó muerto a manos de ${e.by}. ¡Que la tierra le sea leve!`,
  hunt: (e) => `${e.who} volvió de cazar con un ${e.what} a cuestas. ¡Brindemos por su brazo!`,
  wanted: (e) => `La guardia anda buscando a ${e.who} por ${e.crime}. Si lo ven, ya saben…`,
  arrest: (e) => `A ${e.who} lo arrastraron a la celda. Pan y agua, amigo, pan y agua.`,
  jailBreak: (e) => `¡${e.who} se escapó de la celda! El alguacil no duerme.`,
  level: (e) => `Dicen que ${e.who} ya pelea como un veterano. ¡Ojo con su acero!`,
};
// Pista del mundo: la especie que más abunda en un área cercana y hacia dónde queda.
export const hint = (dir, what) => `Dicen que hacia el ${dir} hay mucho ${what}. Buena caza para quien se anime.`;

export const SONGS = [
  'Canta del foso y la muralla, del herrero y su fragua: «quien no trabaja el hierro, que no se queje del hambre».',
  'Una balada triste: un pastor que perdió su rebaño por soñar despierto junto al río.',
  'Una copla alegre sobre la tabernera y su asado, que «resucita a los muertos y mata a los vivos de envidia».',
  'Canta de los osos del monte: «si ruge, no corras; si corre, reza».',
  'Una canción de cuna sobre el ciervo blanco que nadie ha cazado jamás.',
  'Un romance de un arquero que partía la flecha del rival en el blanco.',
];

export const pick = (list) => list[Math.floor(Math.random() * list.length)];
