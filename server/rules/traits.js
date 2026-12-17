// Rasgos especiales de criaturas (fauna, fase 4). Cada criatura los lista en `traits` (creatures.js); cada rasgo
// se implementa una sola vez en server/ecs/systems.js. Datos puros. Un rasgo nuevo = una fila + su efecto.
//   olfato       percibe a quien esté a `range` casillas aunque no lo vea o esté oculto
//   nadar        entra al agua sin tirar (los jugadores tiran Nadar)
//   trepar       sube a los árboles sin tirar (los jugadores tiran Trepar)
//   veneno       al impactar: Fortaleza CD `dc` o `dmg` de `ab`; otra salvación igual a los `secondaryMs`
//   fiebre       al impactar: Fortaleza CD `dc` o se contagia; incuba `incubation` días; cada día salvación o
//                `dmg` de cada característica de `abs`; `cure` salvaciones seguidas la curan
//   derribo      al impactar: Fuerza enfrentada (con el tamaño); si gana, el objetivo queda derribado 1 asalto
//   agarron      al impactar: presa enfrentada; si gana, retiene al objetivo y repite su daño cada asalto
//   abalanzarse  si llega corriendo, ataca con todos sus ataques ese asalto
//   estampida    si uno de la manada huye, huyen todos y arrollan (`dmg`, Reflejos CD `dc` para la mitad)
//   emboscada    con hambre acecha oculto (sigilo) a su presa hasta tenerla cerca
//   acecho       sin presa espera quieto y oculto
//   acuatico     pez (pesca, fase 2): solo entra a los tiles de su `waters`, nunca a tierra; en agua profunda (DEEP)
//                se esconde (Esconderse sin el −10 por falta de cobertura): se ve o no
export const TRAITS = {
  olfato: { name: 'olfato', range: 6 },
  nadar: { name: 'nadar' },
  trepar: { name: 'trepar' },
  veneno: { name: 'veneno', dc: 11, ab: 'con', dmg: '1d6', secondaryMs: 60_000 },
  fiebre: { name: 'fiebre de la mugre', dc: 12, incubation: '1d3', abs: ['des', 'con'], dmg: '1d3', cure: 2 },
  derribo: { name: 'derribo' },
  agarron: { name: 'agarrón mejorado' },
  abalanzarse: { name: 'abalanzarse' },
  estampida: { name: 'estampida', dmg: '1d12', dc: 18 },
  emboscada: { name: 'emboscada', range: 3 },
  acecho: { name: 'acecho' },
  acuatico: { name: 'acuático' },
};
export const hasTrait = (creature, key) => !!creature.traits?.includes(key);

export { DAY_MS } from './time.js'; // tiempo de juego: rules/time.js
// Supervivencia, fase 2: lo que cobra el sacerdote del templo por curar una enfermedad (decisión del usuario: el precio de D&D 3.5,
// «quitar enfermedad»: conjuro de nivel 3 × nivel de lanzador 5 × 10 po = 150 po, servicios de lanzamiento del Manual del Jugador).
export const CURE_PC = 15000;
// Fantasmas: sentir el altar más cercano (E, leer la zona). d20 + Percepción contra SENSE_DC + 1 cada SENSE_PER m de distancia;
// ganar por SENSE_FAR o más dice además cuán lejos queda. Con poca Percepción hacen falta más intentos.
export const SENSE_DC = 10;
export const SENSE_PER = 250;
export const SENSE_FAR = 5;
export const ABILITY_HEAL_FIRE = 5; // junto a la fogata se recuperan las características 5 veces más rápido

// Agua que se puede nadar (CD de Nadar por tile; la lava no) y árboles que se pueden trepar (CD de Trepar).
export const WATER = { l: 10, z: 10, r: 15, w: 20, '~': 10 }; // '~' = foso de la ciudad (agua quieta)
export const DEEP = new Set(['w', 'l', 'r']); // agua profunda: los peces (acuatico) se esconden en ella
export const TREES = new Set(['t', 'A', 'q']);
export const CLIMB_DC = 15;
// Ciudad, fase 4 (pedido del usuario): todo muro de piedra se trepa, muy difícil. Los jugadores solo lo intentan a propósito
// (acción trepar desde mirar: chocar contra una pared no trepa); las criaturas que trepan (aves) pasan por encima.
export const WALLS = new Set(['M', '\u00b4']); // + el muro de roca (inicio rápido #118); copia en ui/actions.js (trepar)
export const WALL_DC = 28;
// Granja silvestre (pedido del usuario: se trepaban los muros pero no las cercas): la cerca y la tranquera cerrada se trepan
// como el muro (a propósito, acción trepar), pero fácil: CD 10 (superficie con salientes donde agarrarse, Manual del Jugador
// 3.5). Arriba no se anda por encima: se baja del otro lado. Las criaturas no las trepan (los corrales siguen sirviendo).
export const FENCES = new Set(['#', '9']);
export const FENCE_DC = 10;
// Ciudad, fase 4: el arresto. Los grilletes del guardia son un lazo sin objeto: soltarse = d20 + lo mejor entre Des y Fue contra
// CUFFS_DC + la presa del guardia (casi imposible). Fugarse de la celda = d20 + lo mejor entre Des y Fue contra JAIL_DC, un
// intento por asalto al empujar la puerta o la reja.
export const CUFFS_DC = 4;
export const JAIL_DC = 25;
export const SINK_BY = 5;          // fallar Nadar por esto o más hunde; Trepar, te caes
export const SWIM_SLOW = 4;        // nadando o trepando se va a ¼ de la velocidad (3.5)
// Tamaño → modificador para derribar y agarrar (3.5).
export const SIZE_MOD = { diminuto: -8, pequeño: -4, mediano: 0, grande: 4, enorme: 8 };
