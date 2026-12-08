// Vehículos (hoja de ruta de vehículos). Datos y funciones puras: los mueve server/ecs/systems.js (tryStep).
// Fase 1: la carretilla, que se agarra (tecla G, como en CDDA) y se mueve con el mismo desplazamiento que quien la empuja (o, si
// está tapado, se acomoda detrás). Fase 2: el carro, que además se engancha a un animal Grande (Trato con animales contra
// HITCH_DC) y lo sigue detrás (remolque: ocupa la casilla que deja el animal). Solución simple para todos (decisión del usuario):
// cada pieza ocupa una casilla y sigue a la de adelante; nada de cuerpo rígido. Fase 3: la carreta (dos piezas, `uWW`), que se
// conduce desde el pescante (`u@W`, Montar contra DRIVE_DC): las direcciones del conductor mueven al animal.
//
// D&D 3.5 (Manual del Jugador, "Levantar y arrastrar"): se puede empujar o arrastrar hasta 5 × la carga máxima; las condiciones
// favorables lo duplican (las ruedas). Así, lo que pesa un vehículo con su carga cuenta como su peso ÷ PULL en la carga de quien
// lo empuja (misma tabla LOADS: velocidad, penalizadores y cansancio por paso), y no se mueve si eso supera la carga máxima.
// (Los "30 × Fue" son de la 5.ª edición.)
import { limits } from './load.js';

export const PULL = 10;
// Fase 4: arrastrar sin ruedas (una mascota, un cadáver, un montón, un mueble): 5 × la carga máxima → peso ÷ DRAG.
export const DRAG = 5;
// Peso de un cuerpo por tamaño (lb, aproximado de la tabla de tamaños del Manual de Monstruos 3.5) para arrastrarlo.
export const BODY_LB = { diminuto: 2, menudo: 8, 'pequeño': 60, mediano: 200, grande: 1000, enorme: 8000 };
export const PERSON_LB = 180; // un jugador, más lo que lleva

// Una fila por vehículo. La clave se guarda en la tabla `vehicles` (no renombrar).
//   name/glyph/color  cómo se ve    lb  peso propio (lb)    maxLb  carga máxima (lb, a balancear)
//   art/indef  artículos (la/una, el/un) para los mensajes    cost  precio (`cost` del Manual del Jugador o el más parecido)
//   draft  se le engancha un animal Grande (fase 2)    drive  se conduce desde el pescante (fase 3)
//   noPush  no se empuja a mano (G)    segments  piezas (2: pescante + caja; la segunda sigue a la primera)
//   boat  embarcación (se rema desde la proa con un remo empuñado; una persona por pieza)    speed  pies por asalto remando
export const VEHICLES = {
  carretilla: { name: 'carretilla', art: 'la', indef: 'una', glyph: 'w', color: '#c8955a', lb: 40, maxLb: 250, cost: '5 po' }, // no está en el Manual: como un carro pequeño
  carro: { name: 'carro', art: 'el', indef: 'un', glyph: 'W', color: '#b07a45', lb: 200, maxLb: 800, cost: '15 po', draft: true }, // Manual del Jugador: carro (cart)
  // Embarcaciones, fase 1 (boat: va por el agua; en tierra solo se empuja con G para botarla o vararla). speed = pies por asalto
  // remando (como la velocidad de una criatura); seats = una persona por pieza. Adaptado: el bote de remos del Manual del Jugador
  // (50 po, 100 lb, 1,5 mph) llevado a una canoa de dos.
  canoa: { name: 'canoa', art: 'la', indef: 'una', glyph: '=', color: '#b07a45', lb: 100, maxLb: 300, cost: '25 po', boat: true, segments: 2, speed: 20 },
  // Fase 2: el bote de remos del Manual del Jugador (50 po, 1,5 mph ≈ 15 pies por asalto), cuatro casillas y cuatro a bordo.
  bote: { name: 'bote', art: 'el', indef: 'un', glyph: '=', color: '#9a6a3a', lb: 250, maxLb: 1000, cost: '50 po', boat: true, segments: 4, speed: 15 },
  carreta: { name: 'carreta', art: 'la', indef: 'una', glyph: 'W', color: '#9a6a3a', lb: 400, maxLb: 1600, cost: '35 po', draft: true, drive: true, noPush: true, segments: 2 }, // Manual del Jugador: carreta (wagon)
};

export const DRIVE_DC = 10; // subir al pescante: Montar (como montar; mantenerse al recibir daño, STAY_DC de pets.js)

export const HITCH_R = 3; // enganchar: el animal a ≤ esto del vehículo se arrima solo (ir y hacer: llega siguiéndote)
export const HITCH_DC = 10; // enganchar un animal: Trato con animales, "manejar un animal" de 3.5 (falla = pierdes el asalto; fuera de peligro, toma 10)

// Qué tan cargado va quien tira, con carga máxima `cap` (lb), de algo que pesa `eff` lb efectivas (el peso ÷ PULL sobre ruedas,
// ÷ DRAG arrastrado): 0 ligero, 1 medio, 2 pesado, 3 no se mueve (como LOADS de load.js).
export const pullTier = (cap, eff) => (eff <= cap / 3 ? 0 : eff <= (2 * cap) / 3 ? 1 : eff <= cap ? 2 : 3);
export const canPull = (cap, eff) => pullTier(cap, eff) < 3;
// Carga máxima de un jugador con Fuerza base `fue` (la de un animal: carryMax de pets.js).
export const playerCap = (fue) => limits(fue).heavy;

// Embarcaciones, fase 1 (decisión del usuario): remar es una prueba de **Fuerza** (característica de 3.5: d20 + mod. de Fue, sin
// XP) contra la corriente o el oleaje del agua (ROW_DC; agua quieta, sin tirada): si falla, ese paso no avanza. Manejar la
// embarcación es la habilidad **Marinero** (Profesión (marinero) de 3.5): subir a bordo en el agua (BOARD_DC) y mantenerla derecha
// en cada paso (HELM_DC del agua, +BAD_WEATHER con lluvia o nieve); con tomar 10 fuera de peligro sale sola si alcanza. Fallarla
// no avanza; fallarla por CAPSIZE_BY o más la vuelca (todos al agua; la carga queda en la embarcación). Valores a balancear.
export const ROW_DC = { r: 12 };                          // río: la corriente
export const HELM_DC = { w: 12, r: 10, l: 5, z: 5, '~': 5 }; // mar, río, lago, pantano, foso
export const BAD_WEATHER = 5;
export const BOARD_DC = 5;
export const CAPSIZE_BY = 10;
export const HELM_SPEED = 10; // Marinero: +1 pie de velocidad por rango, hasta esto
// Pedido del usuario: los pasajeros con un remo empuñado ayudan a remar (como «Ayudar a otro» de 3.5, pero sin tirada y según
// quién ayuda): cada uno suma aidOf(mod. de Fue, rangos de Marinero) a la prueba de Fuerza contra la corriente y AID_SPEED pies
// por punto a la velocidad (hasta AID_SPEED_MAX en total). Remar ayudando cansa como remar.
export const AID_BASE = 1;
export const AID_RANKS = 4;       // +1 por cada tantos rangos de Marinero
export const AID_SPEED = 2;       // pies por punto de ayuda
export const AID_SPEED_MAX = 15;
export const aidOf = (fueMod, ranks) => AID_BASE + Math.max(0, fueMod) + Math.floor(ranks / AID_RANKS);
// Todos los de a bordo aprenden Marinero mirando cuando hay oleaje de verdad (una tirada de Marinero del remero): PASSIVE_XP de
// la XP que les daría a ellos esa misma tirada (antigrind: en agua quieta o si no podían fallar, nada).
export const PASSIVE_XP = 0.5;
