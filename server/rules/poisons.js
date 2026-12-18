// Venenos (G4d1, #101): una sola tabla para todos (la víbora, las armas untadas, las criaturas con arma envenenada `Venom`, los
// venenos del barril y la comida o bebida envenenada). Del Manual del Dungeon Master 3.5 (venenos de herida): Fortaleza contra
// `dc` al recibirlo o pierde `dmg` de `ab` (las criaturas, PG); a SECONDARY_MS, otra tirada igual o pierde `dmg2`.
// Las claves de los cuatro fabricados son también líquidos (LIQUIDS de items.js: odres y baldes) y recetas del barril (BREWS):
// el grado de Cervecería da la categoría. Regla pura: no conoce el mundo.
export const POISONS = {
  vibora: { name: 'veneno de víbora', dc: 11, ab: 'con', dmg: '1d6', dmg2: '1d6' },              // la víbora (Manual de Monstruos)
  veneno: { name: 'veneno', dc: 11, ab: 'fue', dmg: '1d3', dmg2: '1d3' },                        // como el de araña pequeña
  veneno_fuerte: { name: 'veneno fuerte', dc: 13, ab: 'con', dmg: '1d6', dmg2: '1d6' },          // como el de víbora negra
  veneno_muy_fuerte: { name: 'veneno muy fuerte', dc: 18, ab: 'fue', dmg: '1d6', dmg2: '2d6' },  // como el de escorpión grande
  veneno_mortal: { name: 'veneno mortal', dc: 20, ab: 'con', dmg: '1d6', dmg2: '2d6' },          // como la hoja mortal
  // #120 (G4c): los de las arañas quitan Fuerza (romper la tela) y el del ettercap Destreza (zafarse): cierran las dos salidas.
  arana: { name: 'veneno de araña', dc: 12, ab: 'fue', dmg: '1d4', dmg2: '1d4' },                // araña monstruosa Mediana
  arana_grande: { name: 'veneno de araña grande', dc: 13, ab: 'fue', dmg: '1d6', dmg2: '1d6' },  // araña monstruosa Grande
  ettercap: { name: 'veneno de ettercap', dc: 15, ab: 'des', dmg: '1d6', dmg2: '2d6' },          // ettercap
};
import { HOUR_MS } from './time.js';
// Antídoto (como la antitoxina del Manual del Jugador 3.5): beber un trago da +5 a la Fortaleza contra venenos durante una hora
// de juego (también para la segunda tirada de un veneno que ya tienes). Se prepara en el barril (BREWS: hierbas y miel).
export const ANTIDOTE_BONUS = 5;
export const ANTIDOTE_MS = HOUR_MS;
// Comida o bebida que el personaje sabe envenenada (stats.knownCoats: ids de objetos; se guarda con el personaje): las últimas.
export const KNOWN_MAX = 50;
export const SECONDARY_MS = 60_000; // la segunda tirada (3.5: un minuto después)
// El veneno de cada anillo de guaridas (tanda 1…4): la aldea de lagartos (G4d2) usa el de su tanda.
export const POISON_TIER = ['veneno', 'veneno_fuerte', 'veneno_muy_fuerte', 'veneno_mortal'];
export const poisonOfTier = (tier) => POISON_TIER[Math.max(0, Math.min(POISON_TIER.length - 1, (tier ?? 1) - 1))];
// Lo que se puede untar con una dosis (se gasta en el primer golpe que acierta, o en el primer bocado o trago): un arma cuerpo a
// cuerpo o arrojadiza (no un arco: se unta su munición), una pila de munición, o comida y bebida (`cat: 'comida'`).
export const coatable = (c) => !!c && ((c.cat === 'arma' && !c.fireTiles && !c.entangle && !c.lasso) || c.cat === 'municion' || c.cat === 'comida');
// Al untar, con un 1 natural uno se envenena a sí mismo (3.5: un 5 %).
export const COAT_SLIP = 1;
// Notar comida o bebida envenenada al ir a comerla: la mejor de estas habilidades contra la CD del veneno (decisión del usuario).
export const TASTE_SKILLS = ['cerveceria', 'percepcion', 'supervivencia'];
