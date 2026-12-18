// Rasgos especiales de criaturas (fauna, fase 4). Cada criatura los lista en `traits` (creatures.js); cada rasgo
// se implementa una sola vez en server/ecs/systems.js. Datos puros. Un rasgo nuevo = una fila + su efecto.
//   olfato       percibe a quien esté a `range` casillas aunque no lo vea o esté oculto
//   nadar        entra al agua sin tirar (los jugadores tiran Nadar)
//   trepar       sube a los árboles sin tirar (los jugadores tiran Trepar)
//   veneno       al impactar envenena con el veneno `poison` de su ficha (G4d1: tabla POISONS de rules/poisons.js; la víbora, 'vibora')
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
  veneno: { name: 'veneno' },
  fiebre: { name: 'fiebre de la mugre', dc: 12, incubation: '1d3', abs: ['des', 'con'], dmg: '1d3', cure: 2 },
  derribo: { name: 'derribo' },
  agarron: { name: 'agarrón mejorado' },
  abalanzarse: { name: 'abalanzarse' },
  estampida: { name: 'estampida', dmg: '1d12', dc: 18 },
  emboscada: { name: 'emboscada', range: 3 },
  acecho: { name: 'acecho' },
  acuatico: { name: 'acuático' },
  // G4a2 (#94): roles de combate de la tanda 2 (pedido del usuario: cada especie pelea distinto). Un efecto cada uno en systems.js.
  // Ataque furtivo de criatura (el osgo pícaro: Pícaro 3 de 3.5, +2d6): misma condición que el de los jugadores (desprevenido o
  // flanqueado; a distancia, solo de cerca).
  furtivo: { name: 'ataque furtivo', dice: 2 },
  // Furia (el orco; regla de la casa, el bárbaro 1 de 3.5): al recibir el primer golpe, una vez por día de juego, +4 Fue y Con
  // (+2 al ataque, +3 al daño con su arma a dos manos, +2 PG por DG, temporales), −2 CA; dura 3 + mod. Con (con la furia) asaltos
  // y después queda fatigado (`fatigue` de cansancio con tire).
  furia: { name: 'furia', atk: 2, dmg: 3, hpPerHd: 2, ac: -2, rounds: 3, con: 4, fatigue: 50 },
  // Embestida (el ogro; 3.5: Fuerza enfrentada, +4 por categoría de tamaño): al golpear, empuja 1 casilla (+1 cada `per` de
  // diferencia, hasta `max`) hacia atrás; puede tirar a un foso o al agua.
  embestida: { name: 'embestida', per: 5, max: 2 },
  // Rodear (gnolls e hienas): con un compañero ya al lado de la presa, va a la casilla opuesta (flanqueo: +2 al ataque).
  rodear: { name: 'rodear', range: 6 },
  // Tirador (arqueros, honderos, jabalineros): no se deja trabar; con el enemigo al lado se aleja un paso y sigue tirando.
  tirador: { name: 'tirador' },
  // Rematar (gnolls): va primero por el caído (derribado o moribundo) que tiene a ≤ `range`.
  rematador: { name: 'rematador', range: 4 },
  // Ladrón (el osgo): de noche, en sigilo, le roba al que duerme (descansa con z) cerca de su guarida lo más valioso que no lleva
  // puesto y lo lleva al cofre; cada `every` ms como mucho. Dormido: −ASLEEP_SPOT a la Percepción (3.5: −10 a Escuchar dormido).
  ladron: { name: 'ladrón', every: 600_000 },
  // G4b1 (#87): muerto viviente (esqueletos, zombis, necrófagos). 3.5: inmune a veneno, enfermedad, cansancio, críticos y ataque
  // furtivo; nunca duerme ni come (sin hambre: no caza ni se distrae con comida) ni bebe; sin moral (no huye al caer el jefe).
  // En una guarida, su correa es la `leash` del tipo de guarida (la cripta, corta). Un efecto en cada lugar de systems.js y
  // ecs/lairs.js, preguntando siempre por el rasgo (hasTrait), nunca por la especie.
  no_muerto: { name: 'muerto viviente' },
  // G4b2 (#87): cómo pelean los no muertos. Lento (el zombi; 3.5: solo acciones parciales): en el asalto en que se movió no ataca
  // y en el que atacó no se mueve. Parálisis (el necrófago, al impactar): Fortaleza CD `dc` o paralizado `rounds` asaltos; los no
  // muertos son inmunes. Come muertos (el necrófago): sin alarma ni intrusos a la vista, va al cadáver más cercano de su guarida
  // (también el de una persona) y se lo come, aunque no tenga hambre; mientras come solo nota a quien está muy cerca.
  lento: { name: 'lento' },
  paralisis: { name: 'parálisis', dc: 12, rounds: '1d4+1' },
  // G4d2 (#102): los hombres lagarto (valen sueltos y con /spawn: máxima). Sumergirse: en el agua (WATER) se mete en sigilo y se
  // esconde como un pez en lo profundo (sin el −10 por falta de cobertura); sin contar aire (decisión del usuario). Al agua: al
  // golpear cuerpo a cuerpo, si detrás del objetivo hay agua, lo embiste (Fuerza enfrentada, como `embestida`) para tirarlo.
  sumergirse: { name: 'sumergirse' },
  al_agua: { name: 'tirar al agua' },
  arrastrar: { name: 'arrastrar bajo el agua' },
  // #14: anfibio (el cocodrilo): acecha en el agua (si está lejos, va a la más cercana) y al deambular no se aleja más de
  // `range` casillas de ella. Cazar, huir y defenderse no cambian: sale a tierra y vuelve.
  anfibio: { name: 'anfibio', range: 3 },
  orilla: { name: 'cazador de orilla' }, // G4d3: con hambre, caza a la persona sana que está en el agua o al lado (isPrey) // G4d3 (#103): el cocodrilo hunde lo que agarra (dragUnder de systems.js)
  come_muertos: { name: 'devora cadáveres' },
  // G4c (#108): tejedor (las arañas): cruza las telarañas, visibles u ocultas, sin enredarse (3.5: se mueve por su tela). Solo
  // dice que cruza la tela: tejer telarañas es `colgarse` (la tejedora); la araña grande lo tiene y no teje (#109).
  tejedor: { name: 'tejedor' },
  // G4c (#109): inmóvil (los sacos de huevos; reutilizable para cualquier cosa viva que no se mueve): no se mueve ni actúa, está
  // siempre hostil (el ataque automático lo elige), no es amenaza para los guardianes ni deja huellas (la regla `maniqui` de
  // BEHAVIOR, que también usan los maniquíes). Si es de una guarida, quien lo ataca hace temblar la tela: alarma a todos (webAlarm).
  inmovil: { name: 'inmóvil' },
  // G4c (#121): el ettercap. Lanzar red: `uses` redes por día de juego (3.5: 8), su ataque `entangle` de la ficha, solo contra
  // blancos de tamaño ≤ `maxSize`; la red es un objeto (red_de_ettercap) que envuelve o cae. Cauto (trampero cobarde): no se
  // acerca a quien puede moverse; muerde al indefenso (enredado, paralizado, en un foso, derribado, agarrado, atrapado o
  // moribundo); sin redes y con el blanco a ≤ `flee`, huye por las copas (árbol a ≤ `tree`) y se esconde; si no, espera lejos.
  lanzared: { name: 'lanzar red', uses: 8, maxSize: 'mediano' },
  cauto: { name: 'cauto', flee: 3, tree: 8 },
  // G4c (#122): la araña tejedora. Colgarse (emboscadora de los árboles): sin presa va al árbol más cercano, se esconde y teje
  // hasta `webs` telarañas ocultas a ≤ `webR` de su árbol (`weaveRounds` asaltos cada una; la corta cualquier presa). Desde el
  // árbol arroja red a quien pasa a tiro y cae sobre quien pasa al lado (o el enredado); al libre y lejos lo espera arriba. En el
  // suelo pelea; con PG ≤ `hp` de su máximo vuelve a subir. Temblor (3.5, sentido del temblor 60 pies): percibe a quien se movió
  // en el último asalto a ≤ `r` (≤ `sneakR` si va en sigilo), aunque no lo vea; no al que no pisa (a bordo, nadando, el jinete,
  // fantasmas; volando tampoco, cuando exista el vuelo). Sin mente (sabandijas; los no muertos lo incluyen): sin moral, no se
  // distrae con comida tirada ni con alcohol, no la espanta el fuego ni el espantapájaros. Sí come, duerme y se envenena.
  colgarse: { name: 'se descuelga de los árboles', hp: 0.5, webs: 2, webR: 1, weaveRounds: 3 },
  temblor: { name: 'sentido del temblor', r: 12, sneakR: 6 },
  sin_mente: { name: 'sin mente' },
  // G4c (#123): la araña cazadora grande. Salto (3.5: +10 a Saltar de las cazadoras): yendo hacia su presa, con ella a `min`–`max`
  // casillas y línea libre, salta a su lado y se abalanza (ataque completo); una vez cada `every` asaltos.
  salto: { name: 'salto', min: 2, max: 3, every: 3 },
  // G4c (#110), la captura (decisión del usuario): al indefenso (`wrappable` de systems.js) lo envuelve en un capullo en `rounds`
  // asaltos, lo arrastra a su casa y se lo come en su próxima hora de comida (`mealTime` de rules/lairs.js). Salir: la red de quien
  // envuelve (su ataque `ranged`) + `plus`; sin red, `dc` (zafarse/romper). Lo tienen las que tejen (ettercap, tejedora).
  envolver: { name: 'envuelve a sus presas', rounds: 3, plus: 5, dc: { escapeDc: 15, burstDc: 20 }, ownerR: 10 }, // ownerR: al volver al juego (recocoon)
  // G4c (#110): no ataca a un envuelto en un capullo (está guardado para comer). Las arañas y el ettercap.
  nido: { name: 'respeta los capullos' },
};
// G4c (#122): sin mente = el rasgo o muerto viviente (los no muertos tampoco piensan).
export const mindless = (creature) => hasTrait(creature, 'sin_mente') || hasTrait(creature, 'no_muerto');
// G4a2 (3.5): flanquear da +2 al ataque cuerpo a cuerpo (a todos); el dormido (descansando con z) tiene −10 a notar un robo.
export const FLANK_ATK = 2;
export const ASLEEP_SPOT = 10;
export const hasTrait = (creature, key) => !!creature.traits?.includes(key);

export { DAY_MS } from './time.js'; // tiempo de juego: rules/time.js
// Supervivencia, fase 2: lo que cobra el sacerdote del templo por curar una enfermedad (decisión del usuario: el precio de D&D 3.5,
// «quitar enfermedad»: conjuro de nivel 3 × nivel de lanzador 5 × 10 po = 150 po, servicios de lanzamiento del Manual del Jugador).
export const CURE_PC = 15000;
// G4d1 (pedido del usuario): y por neutralizar un veneno, el precio de D&D 3.5 de *neutralizar veneno* (conjuro de clérigo de
// nivel 4 × nivel de lanzador 7 × 10 po = 280 po). Como en 3.5, quita el veneno (no hay segunda tirada) pero no devuelve lo perdido.
export const NEUTRALIZE_PC = 28000;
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
