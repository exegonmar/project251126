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
export const VEHICLES = {
  carretilla: { name: 'carretilla', art: 'la', indef: 'una', glyph: 'w', color: '#c8955a', lb: 40, maxLb: 250, cost: '5 po' }, // no está en el Manual: como un carro pequeño
  carro: { name: 'carro', art: 'el', indef: 'un', glyph: 'W', color: '#b07a45', lb: 200, maxLb: 800, cost: '15 po', draft: true }, // Manual del Jugador: carro (cart)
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
