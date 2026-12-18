// Componentes bitECS 0.4 (Structure of Arrays). Los arrays pueden guardar objetos (stats, items).
export const Position = { x: [], y: [] };
// userId = cuenta (rol, silencio, dueño de construcciones); charId = personaje (ficha, inventario, posición en la DB).
export const Player = { userId: [], charId: [], name: [], role: [] }; // role: jugador | mod | admin (commands.js)
export const MoveIntent = { queue: [] }; // pasos pendientes [[dx, dy], …] (1, o 2 corriendo)
export const Collider = {}; // tag: bloquea el paso (y ocupa world.occupancy)

// Id de red único y creciente: el cliente identifica entidades por él (los eid se reciclan).
export const Net = { id: [] };
// Cómo se ve: glifo, color y nombre (jugadores, criaturas, montones).
export const Look = { glyph: [], color: [], name: [] };
// Combatiente (jugador o criatura). stats: objeto de server/rules/dnd.js.
// nextMove/nextAttack: ms (Date.now()) desde los que puede volver a moverse/atacar.
// lastFight: último ataque hecho o recibido (para la curación fuera de combate). lastMove: último paso.
// breath: asaltos corridos que todavía cansan; nextBreath: próximo asalto de runSystem; windedUntil: sin aliento hasta.
export const Actor = {
  stats: [], nextMove: [], nextAttack: [], lastFight: [], lastRegen: [], lastMove: [],
  breath: [], nextBreath: [], windedUntil: [],
  comfort: [], // jugadores: {n, why} de donde están (descanso: comfort, lo actualiza fatigueSystem cada segundo)
};
export const Inventory = { items: [] }; // jugadores: [{id, base, equipped, qty}]
export const CombatMode = {};           // tag: el jugador ataca al chocar (tecla !)
// Criaturas (IA en aiSystem): target = eid o -1; state = regla de BEHAVIOR que decidió (huir, cazar…); mood = lo que
// ve el cliente (''/alerta/hostil/huye); hunger 0–100; home = su sitio (territorio y deambular); lastHit/lastHitBy =
// último ataque recibido; warnedAt = cuándo avisó (gruñido) al intruso target; nextThink = próxima decisión (ms).
export const Creature = {
  kind: [], target: [], nextWander: [], state: [], mood: [], hunger: [], homeX: [], homeY: [],
  lastHit: [], lastHitBy: [], warnedAt: [], nextThink: [], lastThink: [],
  awayFrom: [], // desde cuándo está en un área no activa (faunaSystem: lejos de jugadores y de la ciudad); 0 = en una activa
  areaX: [], areaY: [], // chunk de la ecología del que salió (faunaSystem); −1 = sin área (/spawn)
  chargedAt: [], // último paso dado corriendo (abalanzarse)
  // Mascotas (rules/pets.js): owner = id de PERSONAJE dueño (0 = salvaje) y ownerName su nombre; tame = domesticación
  // (0–100; con dueño, la lealtad); order = orden vigente (seguir/quedarse/atacar); aim = eid objetivo de `atacar`;
  // petId = fila de la tabla `pets` (0 = sin guardar).
  owner: [], ownerName: [], tame: [], order: [], aim: [], petId: [],
  // Dotes, D4: keep = × a la lealtad que pierde con hambre (Lealtad del dueño, 0,5; la copia petNeeds cuando el dueño está
  // conectado, para seguir valiendo si se desconecta; 1 hasta entonces).
  keep: [],
  // Fase 4: sex 'm'/'h'; born = ms en que nació (cría; 0 = adulta); bred = último parto; prod = {producto: ms del último};
  // gear = {silla, alforjas} puestas; bag = [{id, base, qty}] lo que lleva en las alforjas; rider = eid del jinete o −1.
  sex: [], born: [], bred: [], prod: [], gear: [], bag: [], rider: [],
  tricks: [], carry: [], // fase 3: trucos aprendidos ({truco: sesiones}) y lo que lleva en la boca (traer: {id, base, qty} o null)
  nick: [], // vida de los NPC, fase 2: nombre propio (NPC: de rules/names.js; mascota: el que le puso su dueño); '' = sin nombre
  bond: [], // grados, fase 5.2b: días de juego de vínculo de una mascota (rules/pets.js: BOND_DAYS → domesticada; 0 = salvaje)
  mealAt: [], // vida de los NPC, fase 1: cuándo termina de comer en la taberna (o vuelve a pedir); 0 = no está comiendo
  stealAt: [], // G4b2 (rasgo `ladron`): desde cuándo puede volver a robar (TRAITS.ladron.every); 0 = ya
  weaveAt: [], // G4c (#122, rasgo `colgarse`): cuándo termina la telaraña que está tejiendo; 0 = no teje
  wrapAt: [], // G4c (#110, rasgo `envolver`): cuándo termina de envolver a su presa (Creature.target); 0 = no envuelve
  leapAt: [], // G4c (#123, rasgo `salto`): cuándo saltó por última vez (TRAITS.salto.every); 0 = nunca
};
export const AttackIntent = { target: [] };
export const Dying = { nextBleed: [], stable: [] }; // PG ≤ 0: no se mueve ni ataca
export const Ghost = {};                            // muerto: sin Collider, no interactúa
export const Pile = { items: [] };                  // objetos en el suelo: [{id, base, qty}]
export const Sneaking = { nextCheck: [] };          // modo sigilo (tecla s): mitad de velocidad, intenta ocultarse
export const Running = {};                          // corriendo (tecla R): ×4 velocidad, sin atacar, desprevenido
export const Sprinting = { until: [] };             // sprint (dote Sprint, tecla V; dotes D3): ×10 corriendo hasta `until` (ms)
export const Hidden = {};                           // oculto: solo lo ven quienes lo detectaron (world.spotted)
// Trabajando el tile (x, y) (tecla c) hasta `until` (ms); search: inspeccionándolo (tecla e); recipe: fabricando esa receta
// (tecla C; x, y = la estación, la casilla donde se coloca o la propia).
// train: entrenando a una mascota ({pet, trick}, mascotas fase 3; x, y = donde estaba la mascota).
export const Working = { x: [], y: [], until: [], search: [], recipe: [], train: [], repair: [], pick: [], disarm: [] }; // disarm: desarmar un foso (guaridas, G3a) // repair: reparar (estructuras, fase 2); pick: forzar una cerradura (cerrajería, fase 2)
// Fauna, fase 4 (rasgos): derribado hasta `until`; agarrado por `by` (próximo daño y escape, ms); bajo el agua
// con `air` asaltos de aire, `extra` asaltos ahogándose y el próximo asalto en `next`.
export const Prone = { until: [] };
export const Grappled = { by: [], nextCrush: [], nextEscape: [], under: [] }; // under: lo hundió quien lo agarra (G4d3, `arrastrar`)
export const Underwater = { air: [], extra: [], next: [] };
export const Resting = {};                          // descansando (tecla z): recupera y cura más rápido (×comodidad)
// Pesca (fase 2, tecla p): anzuelo en (x, y) con la carnada `bait` (clave de objeto) desde `since` (ms); `fish` = eid del
// pez que viene al anzuelo o −1 (world.hooks: pez → pescador); `next` = próxima búsqueda de pez; `lured` = desde cuándo viene.
// Enredado por una red (pesca, fase 3): no se mueve; al intentarlo, una vez por asalto (nextEscape), prueba soltarse.
// item = la red que lo envuelve ({id, base, qty} o null): viaja con él (si lo arrastran) y cae a sus pies al soltarse (freeNet, issue #29).
export const Entangled = { nextEscape: [], item: [], web: [], fails: [] }; // web: "x,y" de la telaraña que lo enreda (G4c #108) o null
// fails (G4c #110): intentos fallidos de soltarse; con 2, queda indefenso para quien envuelve (`wrappable`).
// Envuelto en un capullo (G4c #110, rasgo `envolver`): by = la criatura que lo envolvió (se lo come en su hora de comida) o −1
// (sin dueño: no hay plazo; otra con `envolver` lo toma); next = próximo intento de salir (uno por asalto); escapeDc/burstDc = las
// CD de zafarse y de romperlo; warned = ya se le avisó que se acerca la comida. No actúa (canAct falso) salvo intentar salir y
// hablar. Lo pone solo `cocoon` (systems.js), lo quitan `uncocoon`, makeGhost y teleport.
export const Cocooned = { by: [], next: [], escapeDc: [], burstDc: [], warned: [] };
// Atrapada en una trampa (grados, fase 5.2b): la criatura que pisó la trampa de (x, y) y falló Reflejos; no se mueve. next =
// próximo intento de soltarse (SNARE_ESCAPE_MS). Revisar la trampa con c la mata y da su cadáver (checkTrap). Cualquier
// criatura puede tenerlo (lo pone `trapStep`).
export const Snared = { x: [], y: [], next: [] };
// Guaridas, G3a (#73): cayó en el foso de (x, y) (capa `pits` de game.js) y no sale de esa casilla hasta ganar Trepar contra
// la CD de salir del foso (`PITS`); next = próximo intento. Cualquier entidad que se mueve puede tenerlo (lo pone `fallInPit`).
export const Pitted = { x: [], y: [], next: [] };
// Huellas (grados, fase 5.2c): las últimas pisadas de una entidad, steps[eid] = [[x, y, hora]…] (TRAIL_KEEP); las lee
// leer la zona (E). Lo agrega `footprint` en tryStep (con un arreglo nuevo). Cualquier entidad que camine lo tiene.
export const Trail = { steps: [] };
// Arreando (mascotas, fase 2): tus mascotas cercanas se alejan de ti. ok = la última tirada salió (el rebaño obedece);
// next = próxima tirada (una por asalto).
export const Herding = { ok: [], next: [] };
// Montado (mascotas, fase 4): el jugador va sobre la mascota `mount` (sin Collider mientras tanto, en su misma casilla).
export const Mounted = { mount: [], parry: [] }; // parry: desde cuándo puede volver a usar Combate montado (ms; dotes, D3)
// Enlazado (lazo): `by` lo tiene atado a su mano con el lazo `item` (id de su inventario); `dc` = para soltarse; `next` = próximo
// intento de soltarse (uno por asalto). world.lassos: dueño del lazo → enlazado.
// Ciudad, fase 4: preso en una celda de la casa de la guardia hasta `until` (ms); canEnter no lo deja salir de las celdas.
// Se guarda también en stats.jailUntil (vuelve a la celda al reconectar). Lo quitan freeJail (game.js), makeGhost y teleport.
// releasedAt: cuándo cumplió (0 = todavía no; jailSystem lo pone y los guardias van a soltarlo).
export const Jailed = { until: [], next: [], releasedAt: [] }; // next: próximo intento de fuga (uno por asalto)
export const Lassoed = { by: [], dc: [], grip: [], next: [], item: [] }; // grip: bono del lazo al arrastrar
// Vehículos (rules/vehicles.js): kind = clave de VEHICLES; id = fila de la tabla `vehicles`; owner = id de PERSONAJE que lo hizo
// (0 = nadie; cualquiera lo usa, decisión del usuario); items = la carga [{id, base, qty}]; by = eid de quien lo empuja o −1.
// Fase 3 (carreta, dos piezas): la pieza principal (el pescante: carga, fila y enganche) tiene tail = eid de la caja de atrás; la
// caja tiene head = eid de la principal (−1 en la principal); driver = eid de quien la conduce o −1.
// Embarcaciones: una fila de `segments` piezas (cada una con tail = la de atrás; todas con head = la principal) y driver = quien va
// sentado en esa pieza (Aboard).
export const Vehicle = { kind: [], id: [], owner: [], items: [], by: [], tail: [], head: [], driver: [] };
// Agarrando un vehículo (tecla G, como en CDDA): `vehicle` = su eid, en una casilla vecina; se mueve con el mismo desplazamiento.
// Fase 4: `vehicle` = cualquier cosa agarrada (vehículo, mascota, indefenso, montón o mueble); lo que no es vehículo lleva Dragged.
export const Grabbing = { vehicle: [] };
// Arrastrado por `by` (vehículos, fase 4): una criatura, un jugador, un montón o un mueble (los vehículos usan Vehicle.by).
export const Dragged = { by: [] };
// Mueble o estación levantada para arrastrarla (fase 4): tile = id del tile que vuelve a ser al soltarla; owner = id de cuenta
// (tabla builds) o null; hp = integridad o null; items = contenido del cofre o comedero [{id, base, qty}].
export const Furniture = { tile: [], owner: [], hp: [], items: [], lock: [] }; // lock: su cerradura {lvl, code} o null (cerrajería)
// Conduciendo una carreta (vehículos, fase 3): va sentado en el pescante (vehicle = su pieza principal, que deja de ocupar casilla);
// sus direcciones mueven al animal enganchado y la carreta lo sigue.
export const Driving = { vehicle: [] };
// A bordo de una embarcación (embarcaciones, fase 1): sentado en la pieza `piece` (que deja de ocupar casilla, como el pescante:
// Vehicle.driver de la pieza = quien va sentado). Quien va en la proa (la pieza principal) rema; los demás van de pasajeros.
export const Aboard = { piece: [] };
export const Fishing = { x: [], y: [], bait: [], since: [], fish: [], next: [], lured: [] };
// Ir y hacer (mirar → Enter): camina hasta quedar a [min, max] casillas de (x, y) y entonces pasa `then` (el mensaje de la
// acción, sin dx/dy) a su handler. net = Net.id del objetivo que se sigue (−1 = una casilla fija; los eid se reciclan, el
// Net.id no); path = pasos que faltan; at = casilla en la que debería estar tras el último paso; fails = recálculos sin
// avanzar; since = cuándo salió (lo atacan después → se detiene); chase = atacar persiguiendo (fase 2; cuerpo a cuerpo o
// disparando): al llegar no se detiene, vuelve a atacar cada vez que puede y lo sigue hasta que cae o lo pierde de vista;
// sight = además de la distancia, ver al objetivo desde donde se para (disparar, arrojar). explore = autoexplorar (issue #7):
// {left: pasos que quedan, start: estado al empezar} o null; al llegar busca la próxima frontera en vez de terminar.
export const Travel = { x: [], y: [], net: [], target: [], min: [], max: [], then: [], path: [], at: [], fails: [], since: [], chase: [], sight: [], explore: [] };

// Arquitectura, fase 2 (#37): estado de entidades que antes vivía en Maps de world por eid. Como todo componente, se va solo con
// la entidad (los eid se reciclan): quien lo agrega inicializa todos sus campos.
// NPC hablando o comerciando con un jugador hasta `until` (ms; isBusy de systems.js): casi no nota robos (cerrajería, fase 3).
export const Busy = { until: [] };
// NPC al que hoy le robaron llaves: keys = Set de "x,y" de esas cerraduras (npcCarry no se las ofrece); townLocks lo quita cada día.
export const Robbed = { keys: [] };
// Bolsa en memoria del bardo y del sacerdote: pc = monedas de cobre (propinas, sueldo, curas). No se guarda.
export const Purse = { pc: [] };
// Cazador (vida de los NPC, fase 4; no se guarda): dog = eid de su perro o −1 (world.dogs: perro → cazador); bag = lo que lleva en
// las alforjas del perro [{base, qty}]; purse = su bolsa (pc); corpse = cadáver que va a despiezar {id, x, y, kind} o null; until =
// cuándo termina de despiezar (0 = no despieza); plan = 'hunt', {sell, x, y} o null; sold = Set de vendedores a los que ya les
// vendió en esta vuelta; spot/spotAt = lugar de batida y desde cuándo; force = /cazar (caza hasta llenar las alforjas).
export const Hunter = { dog: [], bag: [], purse: [], corpse: [], until: [], plan: [], sold: [], spot: [], spotAt: [], force: [] };
// Bardo (vida de los NPC, fase 6): next = cuándo vuelve a cantar; until = hasta cuándo se lo ve cantando; force = canta ya (propina, /cantar).
export const Bard = { next: [], until: [], force: [] };
// Trabajo de un vendedor (vida de los NPC, fase 3; lo asigna npcEconomySystem de town.js): la receta `recipe` en la estación (x, y), a ≤ near casillas,
// durante ms; until = cuándo termina (0 = todavía no empezó: está yendo, o lo dejó a medias).
export const NpcJob = { recipe: [], x: [], y: [], near: [], ms: [], until: [] };
// Camino A* de la gente de la ciudad (npcStep): hasta quedar a `near` de (tx, ty); path = pasos que faltan [[dx, dy], …];
// (x, y) = dónde debería estar al dar el próximo paso (si no está ahí, recalcula).
export const NpcPath = { tx: [], ty: [], near: [], path: [], x: [], y: [] };
// Un jugador pidió trepar el muro o la cerca de (x, y) (handler `climb`): vale para un intento (moveCheck lo quita).
export const ClimbIntent = { x: [], y: [] };
// Arena (/ocultar): sigue en sigilo aunque la IA decida otra cosa, hasta /revelar.
export const ForcedSneak = {};
// Espantos que ya probó una criatura (granja silvestre, fase 3): mem = Map "x,y" → {until, brave} (miedo o inmunidad hasta until).
export const Scared = { mem: [] };
// Testigo que da la voz (arquitectura, fase 3; pedido del usuario): si nota un crimen (lo ve, o gana Avistar en robar y forzar),
// grita y llama a la guardia (judge de town.js). Lo pone spawnCreature a las criaturas con `witness` en CREATURES (hoy la gente de la
// ciudad menos los guardias, que actúan ellos mismos); sirve para cualquier criatura (un perro guardián, una aldea, una facción).
export const Witness = {};
// Acumula lo que encuentra tirado (guaridas de monstruos, épica #70; pedido del usuario: si matan a los jugadores se quedan con sus
// cosas): `load` = lo que lleva rumbo al cofre ([{id, base, qty}], fuera del mundo: al soltarlo vuelve al suelo y a la DB con
// dropLoad de game/lairs.js, también en despawn). Lo pone spawnCreature a las criaturas con `hoard` en CREATURES; la conducta,
// la regla `guarida` (systems.js).
export const Hoarder = { load: [] };
// Minero (rol reutilizable, guaridas G2): trabaja los recursos del plano de su guarida (regla `guarida`, mineStep de
// ecs/lairs.js): pica las vetas y, desde G4a1, el leñador tala los árboles; deja el mineral o los troncos a sus pies.
// (x, y) = el recurso que trabaja (-1: ninguno); until = cuándo termina el golpe (0: no está trabajando).
export const Miner = { x: [], y: [], until: [] };
// Furia (G4a2, rasgo `furia`): until = cuándo termina (0: no está en furia); day = el día de juego en que la usó (una por día);
// hp = los PG temporales que le dio (se le quitan al terminar). Lo agrega attack() la primera vez (con todos sus campos).
export const Rage = { until: [], day: [], hp: [] };
// Redes del día (G4c #121, rasgo `lanzared`: el ettercap): left = las que le quedan; day = el día de juego de la cuenta (al
// cambiar, vuelve a TRAITS.lanzared.uses). Lo agrega netsLeft (systems.js) la primera vez, con todos sus campos.
export const WebShots = { left: [], day: [] };
// Paralizado (G4b2, rasgo `paralisis`: el necrófago): until = cuándo se le pasa. No se mueve ni actúa (canAct falso, tryStep) y le
// pegan desprevenido. Lo pone solo paralyzeFor (systems.js), lo quita conditionSystem al vencer, makeGhost y teleport.
export const Paralyzed = { until: [] };
// G4d1 (#101), venenos (tabla POISONS de rules/poisons.js). Envenenado (criaturas): la segunda tirada del veneno `kind` a los
// `at` ms (toxinSystem); los jugadores la llevan en stats.poison (sobrevive a salir del juego). Arma envenenada (cualquier
// criatura: los cazadores y el chamán lagarto, G4d2): cada golpe que acierta, cuerpo a cuerpo o a distancia, envenena con `kind`.
export const Poisoned = { kind: [], at: [] };
export const Venom = { kind: [] };
// Guardián (pedido del usuario): protege una zona (rectángulo x0..x1, y0..y1) de las amenazas (`threat` de systems.js: criaturas
// hostiles o que atacan a una persona, un NPC o una mascota) con la regla `proteger` (y el truco `guardar` de las mascotas). Rol
// reutilizable: lo pone spawnCreature con `guardian` en CREATURES (los guardias: 'town') o, a una mascota, la orden «guardar»
// (`pet` = 1: la sincroniza `petGuardian` y la quita al cambiar de orden).
export const Guardian = { x0: [], y0: [], x1: [], y1: [], pet: [] };
// Guaridas de monstruos (épica #70, G1; world/lairs.js): de qué guarida es (`id`, el de world.lairs) y qué puesto ocupa (`slot`,
// clave estable del rol: la tabla `lairs` guarda los muertos por ella). `alarm` = hasta cuándo (ms) dura la alarma que le llegó y
// `foe` = el intruso (eid; se valida con targetable: los eid se reciclan); `morale` = 0 sin tirar, 1 aguantó, 2 huye (al caer su
// jefe); `doze` = 1 si el centinela se durmió en el puesto, `dozeAt` = cuándo vuelve a tirar Voluntad para no dormirse. Lo
// pone lairSystem (ecs/lairs.js: spawnLairMember) con todos sus campos.
// G3b2: hunt = hasta cuándo está de caza (0: no; uno a la vez por guarida), (hx, hy) = el punto de la batida.
// G4a2: thief = desde cuándo puede volver a robarle a un dormido (rasgo `ladron`; 0 = ya).
export const Lair = { id: [], slot: [], alarm: [], foe: [], morale: [], doze: [], dozeAt: [], hunt: [], hx: [], hy: [] };
// Borracho (rol reutilizable, G3b2: alcohol en las guaridas; cualquier criatura): level 1 ebrio (solo nota lo muy cercano),
// 2 mareado (se duerme la borrachera); until = cuándo se le pasa. Los jugadores usan stats.drunk.
export const Drunk = { level: [], until: [] };
// Centinela (rol reutilizable): al percibir a un intruso da la alarma a todos los de su grupo (hoy, los de su guarida).
export const Sentry = {};
// Jefe (rol reutilizable): si cae, los de su grupo tiran Voluntad o huyen; en una guarida lleva la llave del cofre.
export const Leader = {};
