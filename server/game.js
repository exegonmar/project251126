// Orquestación: conexiones, mensajes del cliente, bucle de tick y envío por FOV.
// La lógica de juego vive en ecs/systems.js; los textos del log en messages.js.
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { createWorld, addComponent, removeComponent, hasComponent, query, entityExists } from 'bitecs';
import {
  Position, Player, MoveIntent, Net, Look, Actor, AttackIntent, Inventory, CombatMode, Creature, Dying, Ghost, Pile, Sneaking, Hidden, Running, Working,
  Resting, Collider, Prone, Grappled, Underwater, Fishing, Entangled, Herding, Mounted, Lassoed, Travel, Jailed, Vehicle, Grabbing, Driving, Dragged, Furniture, Aboard,
} from './ecs/components.js';
import {
  movementSystem, combatSystem, aiSystem, dyingSystem, regenSystem, stealthSystem, runSystem, breathMax, enqueueMove, stepQueued,
  isOccupied, updateVision, raiseAbility, toggleLock,
  perceives, darkness, lightOf, heldLight, resetLight, reveal, steal, FOV_RADIUS, spawnPlayer, destroyEntity, addToPile, takeFromPile, pileAt, rangedAttack,
  startWork, startRepair, startPick, isBusy, workSystem, craft, toggleRest, gear, fatigueSystem, faunaSystem, freeTileNear, vacate, occupy,
  conditionSystem, toxinSystem, needsSystem, weatherSystem, weatherAt, weatherKey, guardFire, drinkBeer, brewCheck, fillOf, tragosIn, setNeed, treatDisease, inTree, craftSources, updatePileLook, workVerb, catchDisease, survey, startFishing, fishingSystem, trapHaul,
  spawnCreature, spawnSpot, feedAnimal, orderPet, petsOf, toggleHerd, herdSystem, setTame, startTraining, setTricks,
  mountPet, dismount, petGear, petProduce, farmSystem, freeLasso, lassoSystem, travelSystem, startTravel, stopTravel, startMelee, startExplore,
  spawnVehicle, grab, ungrab, grabbed, vehicleLb, hitchPet, drive, undrive, mainOf, vehicleIn, rawLb, spawnFurniture, isDragged, board, unboard, piecesOf, sit, freeSeatAt, seatDriver, seatRider, heldOar,
  tire, reapCrop, farmCheck, isMine, opensLock, inTownArea, cellEntrance, label, setNick, greetSystem, revive, REVIVE_WEAK, kill as slay, freeNet,
} from './ecs/systems.js';
import { personFor, cleanName, dogFor } from './rules/names.js';
import { tipFor, TALK_R } from './rules/dialogue.js';
import { RUMOR, RUMOR_MAX, RUMOR_DAYS, SONGS, hint, pick } from './rules/rumors.js';
import { world as gameMap, isWalkable, inBounds, findSpawn, getChunk, setTile, tileAt, biomeAt, inTown, zoneAt, CHUNK, ARENA } from './world/map.js';
import { BIOME_NAMES } from './world/generate.js';
import { TILES } from './world/tiles.js';
import { townTile, townSpots, townSize } from './world/town.js';
import { hermitTile, HERMIT_W, HERMIT_H } from './world/hermitage.js';
import { SHOPS, dailyOf, salePrice, buyPrice, tragoSale, tragoBuy, buys, PURSE_PC, salary, MAKER, PRODUCER, TARGETS, STARTING, NEEDS, HUNT_WANT, HUNT_SELL } from './rules/shops.js';
import { maxHp, stage } from './rules/structures.js';
import { LOCKS, lockName, newCode } from './rules/locks.js';
import { ITEMS, equipped, toggleEquip, itemName, slotOf, quiverable, weightOf, bestTool, matches, coinsFor, money, priceOf, COINS, PERSON_CORPSE, LIQUIDS, BARREL_CAP, TRAGO_LB, filled, FUELS } from './rules/items.js';
import { newCharacter, needsCharacter as needsNew, migrateCharacter, sheet, title, ROUND_MS, ABILITIES, canRun, ranks, hasFeat } from './rules/dnd.js';
import { petLimit, hdOf, STAYS, TRICKS, knows, mountable, packLb, PRODUCTS, productDays } from './rules/pets.js';
import { DAY_MS, WEEK_MS, HOUR_MS } from './rules/time.js';
import { MAX_LIGHT, HANG_WALLS, canHold } from './rules/light.js';
import { limits, fatigueState, FATIGUE } from './rules/load.js';
import { ARCHETYPES, SKILLS, START_PURSE, COMMON_KIT } from './rules/progression.js';
import { VEHICLES } from './rules/vehicles.js';
import { RECIPES, FIRE_MS, REST_R, recipeTab, TABS } from './rules/recipes.js';
import { TRAPS } from './rules/fishing.js';
import { CREATURES } from './rules/creatures.js';
import * as ecology from './ecology.js';
import { WATER, WALLS, FENCES, TRAITS, CURE_PC } from './rules/traits.js';
import { MEALS, DRINKS, butcherYields } from './rules/hunting.js';
import { needState, needy, SATED, BREW_MS, BREWS, BREW_PER } from './rules/needs.js';
import { FREEZE_CHANCE } from './rules/weather.js';
import { CROPS, SEEDS, FIELD, WET_MS, IRRIGATE_R, WATER_R, WATER_TRAGOS, CROP_TICK, OFF_BIOME_DC, WATER_DC, CARE_MAX, advance, growsIn, biomesText, stageOf, withered, cropView } from './rules/farming.js';
import * as db from './db.js';
import { describe } from './messages.js';
import { runCommand, ROLES, BAN_MOD_DAYS } from './commands.js';

const TICK_MS = 100;
const CHAT_MAX = 200;
const VIEW_R = 2;          // chunks enviados alrededor del jugador (radio Chebyshev: 5×5)
const KEEP_R = 3;          // más lejos que esto, el cliente los descarta (misma regla en ambos lados)
const INVENTORY_MAX = 52;  // letras a–z y A–Z
const HINT_MS = 2000;      // el aviso "modo combate desactivado" se repite como mucho cada HINT_MS
// Ir y hacer (handler goto): acciones que se pueden pedir a distancia (el personaje va y al llegar se pasan a su handler)
// y hasta dónde. Una acción nueva sobre una casilla o entidad = su `t` aquí y su fila en TILE_ACTIONS (public/ui/actions.js).
const GOTO_THEN = new Set(['hang', 'lamp', 'grab', 'hitch', 'drive', 'board', 'pour', 'draw', 'brew', 'tavern', 'sow', 'water', 'reap', 'treat', 'cure', 'drink', 'fill', 'tip', 'talk', 'barter', 'trade', 'climb', 'work', 'repair', 'craft', 'chest', 'door', 'search', 'feed', 'pickup', 'drop', 'steal', 'move', 'mount', 'petGear', 'produce', 'order', 'train', 'attack', 'fire', 'throw', 'pray', 'fitLock', 'pick', 'relock']);
const GOTO_MAX = FOV_RADIUS * 2;
const CHASE = new Set(['attack', 'fire', 'throw']); // acciones que se repiten persiguiendo (goto con chase; throw: autodisparo de jabalinas, issue #8)
// Lo que corta el viaje si el jugador lo hace a mano mientras va (dar órdenes a una mascota no).
const STOPS_TRAVEL = new Set(['move', ...[...GOTO_THEN].filter((t) => t !== 'order')]);
// Tareas en un área (mirar + Shift + dirección → Enter): lo que se encadena casilla por casilla y cuántas casillas como mucho
// (15×15, AREA_SIDE de public/ui/look.js). Una acción encadenable nueva = su `t` aquí y `area` en su fila de TILE_ACTIONS.
const AREA_THEN = new Set(['work', 'repair', 'search', 'craft', 'sow', 'water', 'reap', 'pickup']);
const AREA_MAX = 225;
// Lo que corta la tarea si lo pide el jugador a mano (además de STOPS_TRAVEL); y los eventos que la cortan.
const AREA_STOPS = new Set(['goto', 'explore', 'rest', 'area']);
const AREA_STOP_EVENTS = new Set(['workStop', 'travelStop', 'travelHit', 'travelLost', 'travelFail']);

const world = createWorld({
  occupancy: new Map(), vision: new Map(), explored: new Map(), lassos: new Map(), piles: new Map(), builds: new Map(), integrity: new Map(), chests: new Map(), spotted: new Map(), study: new Map(), heard: new Map(), sneaky: new Set(), clockShift: 0, nextNetId: 1, dirty: new Set(), dirtySelf: new Set(),
});
const sockets = new Map(); // eid -> ws
const byUser = new Map();  // id de cuenta -> eid (una conexión por cuenta)
// eid -> {cx, cy, sent: Set<"cx,cy">, ents: Set<eid>}: chunks y entidades que tiene dibujados ese cliente.
const views = new Map();
const hintAt = new Map();  // eid -> último aviso de modo combate
const since = new Map();   // eid -> cuándo entró (lobby: conectado)
const lastSeen = new Map(); // eid -> último mensaje recibido (lobby: inactivo)
const newChars = new Map(); // id de personaje -> {archetype, rolls}: tirada recién hecha, joinPlayer la cuenta en el log
const muted = new Map();   // id de cuenta -> hasta cuándo no puede chatear (ms; /silenciar)
const rotting = new Map(); // id de objeto perecedero (suelo o inventario) -> cuándo se creó (items.born, ms)
const fires = new Map();   // "x,y" -> hasta cuándo arde la fogata (copia en memoria de la tabla `fires`)
const traps = new Map();   // "x,y" -> {kind, under, since}: trampas tendidas (copia en memoria de la tabla `traps`, pesca fase 3)
// Cofres (industria, fase 2): "x,y" -> [{id, base, qty}]. En la DB son objetos del suelo (owner NULL) en la casilla del cofre:
// al arrancar, los que caen sobre un tile con `chest` vienen aquí en vez de a un montón.
const chests = world.chests; // también lo leen los sistemas (fabricar con lo cercano)
const CHEST_MAX = 30;      // filas (objetos o pilas) por cofre

// Rendimiento (issue #19): lo que mide /perf. `ticks`/`dbTicks`: ms de los últimos PERF_N ticks (en total y en SQLite);
// `bytes`, el lag del event loop y los ms de DB se cuentan desde el último /perf. Por socket (WeakMap: nada que limpiar):
// `lagged` = demora artificial de lo que le llega (/lag) y `pings` = último ping que informó su cliente.
const PERF_N = 600; // 1 min de ticks
// El histograma del event loop mide cada `LOOP_RES` ms y cada medida incluye esa espera: el lag real es lo que sobra.
const LOOP_RES = 10;
const perf = { ticks: [], dbTicks: [], bytes: 0, since: Date.now(), db0: 0, loop: monitorEventLoopDelay({ resolution: LOOP_RES }) };
perf.loop.enable();
const lagged = new WeakMap(), pings = new WeakMap();
let inTick = false; // issue #21: dentro del tick el handler `move` no da el paso inmediato (ir y hacer llega por handleEvents)
function sendRaw(ws, data) {
  perf.bytes += data.length;
  const ms = lagged.get(ws);
  if (ms) setTimeout(() => ws.readyState === ws.OPEN && ws.send(data), ms); // mismo retraso para todo: no se desordena
  else ws.send(data);
}
function send(ws, msg) {
  if (ws?.readyState === ws.OPEN) sendRaw(ws, JSON.stringify(msg));
}
function broadcast(msg) {
  const data = JSON.stringify(msg);
  for (const ws of sockets.values()) if (ws.readyState === ws.OPEN) sendRaw(ws, data);
}
// Tareas en un área: un aviso del handler que hace una de sus casillas (areaEid) la corta (decisión del usuario: cualquier
// fallo para toda la tarea). Los textos de los eventos van por `send`, no por aquí (no la cortan).
let areaEid = -1;
const log = (eid, kind, text) => {
  if (kind === 'warn' && eid === areaEid && areas.has(eid)) areas.get(eid).warned = true;
  send(sockets.get(eid), { t: 'log', kind, text });
};
const here = (eid) => [Position.x[eid], Position.y[eid]];

// Lo que el cliente sabe de una entidad visible.
function entView(eid) {
  const v = {
    id: Net.id[eid], name: Look.name[eid], glyph: Look.glyph[eid], color: Look.color[eid],
    x: Position.x[eid], y: Position.y[eid],
    kind: hasComponent(world, eid, Player) ? 'player' : hasComponent(world, eid, Creature) ? 'creature' : hasComponent(world, eid, Vehicle) || hasComponent(world, eid, Furniture) ? 'vehicle' : 'pile',
  };
  if (hasComponent(world, eid, Furniture)) return { ...v, furniture: true, pushed: true }; // fase 4: un mueble levantado (lo arrastran)
  if (hasComponent(world, eid, Dragged) && isDragged(world, eid)) v.dragged = true; // fase 4: lo arrastran (el cliente lo tiñe)
  if (hasComponent(world, eid, Vehicle)) { // vehículos: su carga (mirar) y si alguien lo empuja (el cliente lo tiñe)
    const m = mainOf(eid), k = VEHICLES[Vehicle.kind[m]]; // la caja de una carreta muestra lo de su pescante
    v.cargo = Math.round(weightOf(Vehicle.items[m]));
    v.maxLb = k.maxLb;
    v.art = k.art;
    if (k.draft) v.draft = true; // se le engancha un animal (fase 2)
    if (k.drive) v.drive = true; // se conduce desde el pescante (fase 3)
    if (k.noPush) v.noPush = true;
    if (m !== eid) v.rear = true; // la caja de atrás
    if (Vehicle.by[m] >= 0) v.pushed = true;
    if (Vehicle.by[m] >= 0 && hasComponent(world, Vehicle.by[m], Creature)) v.towed = true; // lo tira un animal
    if (Vehicle.driver[m] >= 0) v.driven = true; // alguien la conduce
    if (k.boat) { // embarcaciones: se sube a cualquier pieza libre; quien va en la proa rema
      v.boat = true;
      if (Vehicle.driver[eid] >= 0) v.seated = true; // esa pieza ya lleva a alguien
    }
    return v;
  }
  if (hasComponent(world, eid, Ghost)) v.ghost = true;
  if (hasComponent(world, eid, Dying)) v.down = true;
  if (hasComponent(world, eid, Hidden)) v.hidden = true; // solo lo reciben quienes lo perciben
  if (hasComponent(world, eid, Running)) v.running = true;
  if (hasComponent(world, eid, Resting)) v.resting = true;
  if (hasComponent(world, eid, Actor) && lightOf(world, eid)) v.light = lightOf(world, eid); // día y noche: lleva luz (radio)
  if (hasComponent(world, eid, Actor) && fatigueState(Actor.stats[eid])) v.tired = fatigueState(Actor.stats[eid]); // 1 fatigado, 2 exhausto
  if (hasComponent(world, eid, Working)) v.work = [Working.x[eid], Working.y[eid]]; // el cliente hace parpadear ese tile
  if (world.npcJobs?.get(eid)?.until) v.work = world.npcJobs.get(eid).at;
  const hw = world.hunters?.get(eid); // fase 4: el cazador despiezando
  if (hw?.until && hw.corpse) v.work = [hw.corpse.x, hw.corpse.y]; // vida de los NPC, fase 3: el NPC trabajando (estación)
  if (hasComponent(world, eid, Fishing)) v.hook = [Fishing.x[eid], Fishing.y[eid]]; // pesca: el anzuelo parpadea
  if (hasComponent(world, eid, Creature) && Creature.mood[eid]) v.mood = Creature.mood[eid]; // alerta / hostil / huye
  if (hasComponent(world, eid, Creature) && Creature.owner[eid]) v.owner = Creature.ownerName[eid]; // mascota de ese personaje
  if (hasComponent(world, eid, Creature) && Creature.order[eid] === 'atar') v.tied = true; // atada con una correa (fase 2)
  if (hasComponent(world, eid, Creature) && Creature.carry[eid]) v.carry = Creature.carry[eid].base; // lo que trae en la boca (fase 3)
  if (hasComponent(world, eid, Creature) && Creature.owner[eid] && Creature.hunger[eid] >= 50) v.hungry = true; // mascota con hambre (HUNGRY): deja las órdenes
  if (hasComponent(world, eid, Creature) && Creature.owner[eid]) { // fase 4: sexo, cría y equipo (mirar)
    v.sex = Creature.sex[eid];
    if (Creature.born[eid]) v.young = true;
    if (Creature.gear[eid].silla) v.saddle = true;
    if (Creature.gear[eid].alforjas) v.bags = true;
    if (Creature.rider[eid] >= 0) v.ridden = true; // va bajo su jinete (el cliente dibuja al jinete encima)
    if (grabbed(world, eid) >= 0) v.hitched = Look.name[grabbed(world, eid)]; // vehículos, fase 2: enganchada (mirar)
  }
  if (hasComponent(world, eid, Creature) && CREATURES[Creature.kind[eid]].vendor) v.vendor = Creature.kind[eid]; // vendedor de la ciudad (comerciar; su oficio: la taberna sirve tragos)
  if (hasComponent(world, eid, Creature) && CREATURES[Creature.kind[eid]].npc) v.npc = true;
  if (hasComponent(world, eid, Creature) && CREATURES[Creature.kind[eid]].priest) v.priest = true;
  if (hasComponent(world, eid, Player) && Actor.stats[eid].drunk) v.drunk = Actor.stats[eid].drunk.level; // cerveza (fase 5) // supervivencia, fase 2: cura enfermedades
  if (hasComponent(world, eid, Creature) && CREATURES[Creature.kind[eid]].bard) v.bard = true; // fase 6: se le puede dar propina // vida de los NPC, fase 5: se puede hablar con él
  if (hasComponent(world, eid, Creature) && CREATURES[Creature.kind[eid]].guard) v.guard = true; // guardia (fase 4)
  if (hasComponent(world, eid, Player) && world.wanted.has(Player.charId[eid])) v.wanted = world.wanted.get(Player.charId[eid]).death ? 'muerte' : 'arresto';
  if (hasComponent(world, eid, Jailed)) v.jailed = true; // preso (fase 4)
  if (hasComponent(world, eid, Lassoed)) v.lassoed = true; // enlazado (alterna con &)
  if (hasComponent(world, eid, Mounted)) { const m = Mounted.mount[eid]; v.mount = { glyph: Look.glyph[m], color: Look.color[m], name: Look.name[m] }; } // jinete: alterna con su montura
  // Rasgos y condiciones (fase 4 de fauna): el cliente los anima (STATUS).
  if (hasComponent(world, eid, Actor)) {
    if (WATER[tileAt(v.x, v.y)] !== undefined && !hasComponent(world, eid, Aboard) && !(hasComponent(world, eid, Creature) && CREATURES[Creature.kind[eid]].waters)) v.swim = true; // los peces viven ahí: no nadan
    if (hasComponent(world, eid, Aboard)) v.aboard = true; // embarcaciones: va sentado en una
    if (inTree(world, eid)) v.tree = true;
    if (hasComponent(world, eid, Underwater)) v.under = true;
    if (hasComponent(world, eid, Prone)) v.prone = true;
    if (hasComponent(world, eid, Grappled)) v.grappled = true;
    if (hasComponent(world, eid, Entangled)) v.net = true; // enredado en una red (pesca, fase 3)
    if (Actor.stats[eid].poison || Actor.stats[eid].disease) v.sick = true;
  }
  // Supervivencia, fase 1: famélico o deshidratado (rules/needs.js): los demás lo ven (STATUS del cliente).
  if (hasComponent(world, eid, Player) && !hasComponent(world, eid, Ghost)) {
    const s = Actor.stats[eid];
    if (needState(s.hunger) === 2 || needState(s.thirst) === 2) v.starving = true;
  }
  if (hasComponent(world, eid, Pile)) v.items = Pile.items[eid];
  return v;
}

// Hoja de personaje e inventario: solo al dueño.
function sendSelf(eid) {
  const s = Actor.stats[eid], items = Inventory.items[eid];
  send(sockets.get(eid), {
    t: 'self', sheet: sheet(s, gear(world, eid)), items: items.map(withFill),
    combat: hasComponent(world, eid, CombatMode), down: hasComponent(world, eid, Dying),
    sneak: hasComponent(world, eid, Sneaking), hidden: hasComponent(world, eid, Hidden),
    seenBy: world.spotted.get(eid)?.size ?? 0, // cuántos lo detectaron estando oculto
    running: hasComponent(world, eid, Running),
    resting: hasComponent(world, eid, Resting),
    comfort: Actor.comfort[eid] ?? null, // descanso: {n, why} de donde está (fatigueSystem)
    wanted: world.wanted.get(Player.charId[eid]) ?? null, // ciudad, fase 4: {crime, death}
    jailed: hasComponent(world, eid, Jailed) ? Math.max(0, Jailed.until[eid] - Date.now()) : 0, // ms de cárcel que quedan
    swim: !hasComponent(world, eid, Aboard) && WATER[tileAt(Position.x[eid], Position.y[eid])] !== undefined, tree: inTree(world, eid),
    moves: { swim: !!s.swim, climb: !!s.climb }, // nadar y trepar árboles activados (tecla ")
    quiver: s.quiver ?? null, // issue #8: la clave de lo que va en el carcaj (autodisparo p)
    weather: s.sky ?? 'despejado', // clima, fase 4: lo que hace donde está (barra y lluvia o nieve en el mapa)
    place: zoneSet(eid), // panel del personaje: ciudad, ermita o bioma
    air: hasComponent(world, eid, Underwater) ? Underwater.air[eid] : null, // asaltos de aire bajo el agua
    prone: hasComponent(world, eid, Prone), grappled: hasComponent(world, eid, Grappled), net: hasComponent(world, eid, Entangled),
    breath: { used: Actor.breath[eid], max: breathMax(world, eid) },
    winded: Math.max(0, Actor.windedUntil[eid] - Date.now()), // ms que faltan para poder volver a correr
    work: hasComponent(world, eid, Working) // trabajo en curso (oficios, inspeccionar): verbo y ms que faltan
      ? { verb: workVerb(world, eid), ms: Math.max(0, Working.until[eid] - Date.now()) } : null,
    fishing: hasComponent(world, eid, Fishing) // pesca: carnada y si viene un pez al anzuelo
      ? { bait: Fishing.bait[eid], lured: Fishing.fish[eid] >= 0 } : null,
    pets: petsOf(world, Player.charId[eid]).map((c) => ({ // mascotas en el mundo (menú m)
      id: Net.id[c], kind: Creature.kind[c], name: Look.name[c], nick: Creature.nick[c], glyph: Look.glyph[c], color: Look.color[c], x: Position.x[c], y: Position.y[c],
      hp: Actor.stats[c].hp, hpMax: Actor.stats[c].hpMax, hd: hdOf(CREATURES[Creature.kind[c]]),
      tame: Math.ceil(Creature.tame[c]), hunger: Math.round(Creature.hunger[c]), order: Creature.order[c],
      carry: Creature.carry[c]?.base ?? null,
      // Fase 4: sexo, cría, equipo, alforjas (lo que lleva y su carga máxima), si se monta y qué productos da.
      sex: Creature.sex[c], young: !!Creature.born[c], gear: Creature.gear[c], ridden: Creature.rider[c] >= 0,
      hitched: grabbed(world, c) >= 0 ? Look.name[grabbed(world, c)] : null, // vehículos, fase 2: a qué está enganchada
      mountable: mountable(CREATURES[Creature.kind[c]]), packLb: packLb(CREATURES[Creature.kind[c]]),
      bag: Creature.bag[c].length, bagLb: weightOf(Creature.bag[c]),
      products: Object.entries(PRODUCTS).filter(([, p]) => !p.auto && p.who(CREATURES[Creature.kind[c]], Creature.kind[c]) && (!p.female || Creature.sex[c] === 'h'))
        .map(([key, p]) => ({ key, verb: p.verb, name: p.name, wait: Math.max(0, (Creature.prod[c][key] ?? 0) + productDays(key, Creature.kind[c]) * DAY_MS - Date.now()) })),
      tricks: Object.entries(TRICKS).map(([key, t]) => ({ // fase 3: qué sabe, qué puede aprender y cuánto le falta
        key, name: t.name, text: t.text, dc: t.dc, n: Creature.tricks[c][key] ?? 0, of: t.sessions,
        known: knows(Creature.tricks[c], key), can: t.who(CREATURES[Creature.kind[c]]),
      })),
    })),
    petLimit: petLimit(ranks(s, 'trato_con_animales')),
    herding: hasComponent(world, eid, Herding), // arreando (mascotas, fase 2)
    mounted: hasComponent(world, eid, Mounted) ? Look.name[Mounted.mount[eid]] : null, // montado en (fase 4)
    driving: hasComponent(world, eid, Driving) ? { id: Net.id[Driving.vehicle[eid]], name: Look.name[Driving.vehicle[eid]] } : null, // vehículos, fase 3: en el pescante
    aboard: hasComponent(world, eid, Aboard) ? { id: Net.id[mainOf(Aboard.piece[eid])], name: Look.name[mainOf(Aboard.piece[eid])], art: VEHICLES[Vehicle.kind[mainOf(Aboard.piece[eid])]]?.art ?? 'la', rower: Aboard.piece[eid] === mainOf(Aboard.piece[eid]), oar: heldOar(world, eid) } : null, // embarcaciones (oar: un pasajero con remo ayuda)
    grabbing: grabbed(world, eid) >= 0 ? { id: Net.id[grabbed(world, eid)], name: Look.name[grabbed(world, eid)], lb: Math.round(rawLb(world, grabbed(world, eid))), wheels: hasComponent(world, grabbed(world, eid), Vehicle), led: !!Creature.owner[grabbed(world, eid)] && !hasComponent(world, grabbed(world, eid), Dying) && !hasComponent(world, grabbed(world, eid), Entangled) } : null, // vehículos: lo que empuja
    lassoing: world.lassos.has(eid) ? Look.name[world.lassos.get(eid)] : null, // a quién tiene enlazado
    lassoed: hasComponent(world, eid, Lassoed), // te enlazaron
    goal: hasComponent(world, eid, Travel) ? [Travel.x[eid], Travel.y[eid]] : null, // ir y hacer: el destino parpadea
    chase: hasComponent(world, eid, Travel) && Travel.chase[eid] ? Look.name[Travel.target[eid]] : null, // a quién persigue (fase 2)
    exploring: hasComponent(world, eid, Travel) && !!Travel.explore[eid], // autoexplorar (tecla O)
    area: areas.has(eid) ? { name: areas.get(eid).name, tiles: areas.get(eid).tiles } : null, // tarea en un área: las casillas que faltan
  });
}

// ---------- Mascotas (rules/pets.js) ----------
// Fila de la tabla `pets` de la mascota c. La orden atacar no se guarda (vuelve siguiendo); quedarse o atada (STAYS) = queda en el mundo.
function petData(c) {
  const s = Actor.stats[c], order = Creature.order[c] === 'atacar' ? 'seguir' : Creature.order[c];
  return {
    owner: Creature.owner[c], kind: Creature.kind[c], tame: Creature.tame[c], hp: s.hp, hpMax: s.hpMax, hunger: Creature.hunger[c],
    order, x: Position.x[c], y: Position.y[c], loose: STAYS.includes(order), tricks: Creature.tricks[c],
    extra: { sex: Creature.sex[c], born: Creature.born[c], bred: Creature.bred[c], prod: Creature.prod[c], gear: Creature.gear[c], // fase 4
      name: Creature.nick[c] }, // vida de los NPC, fase 2: el nombre que le puso su dueño (va en `extra`: sin migración)
  };
}
const storePet = (c) => Creature.petId[c] && db.savePet(Creature.petId[c], petData(c));
// Recrea en (x, y) la mascota guardada `row` (fila de db.loadPets/loosePets, con owner_name).
function spawnPet(row, x, y) {
  const c = spawnCreature(world, row.kind, x, y), s = Actor.stats[c];
  s.hp = row.hp;
  s.hpMax = row.hp_max;
  Creature.owner[c] = row.owner;
  Creature.ownerName[c] = row.owner_name;
  Creature.tame[c] = row.tame;
  Creature.hunger[c] = row.hunger;
  Creature.order[c] = row.ord;
  Creature.petId[c] = row.id;
  Creature.tricks[c] = JSON.parse(row.tricks ?? '{}');
  const ex = JSON.parse(row.extra ?? '{}'); // fase 4 (las viejas, sin datos: sexo al azar de spawnCreature, adultas, sin equipo)
  if (ex.sex) Creature.sex[c] = ex.sex;
  Creature.born[c] = ex.born ?? 0;
  Creature.bred[c] = ex.bred ?? 0;
  Creature.prod[c] = ex.prod ?? {};
  Creature.gear[c] = ex.gear ?? {};
  if (ex.name) setNick(world, c, ex.name);
  Creature.bag[c] = db.loadBag(row.id).filter((i) => ITEMS[i.base]).map((r) => (noteFill(r), { id: r.id, base: r.base, qty: r.qty }));
  return c;
}
// Lo que una mascota lleva puesto y en las alforjas queda en el suelo donde está (muere, se asilvestra o se libera).
function dropPetGear(c) {
  const x = Position.x[c], y = Position.y[c], out = Creature.bag[c].splice(0);
  if (out.length) db.groundItems(out.map((i) => i.id), x, y);
  for (const [what, base] of [['silla', 'silla_de_montar'], ['alforjas', 'alforjas']]) {
    if (Creature.gear[c][what]) out.push({ id: db.createItem(null, base, { x, y }), base, qty: 1 });
  }
  Creature.gear[c] = {};
  addToPile(world, x, y, out);
}
// Lo que una mascota llevaba en la boca (traer) queda en el suelo donde está (muere o se va con su dueño).
function dropCarry(c) {
  const it = Creature.carry[c];
  if (!it) return;
  Creature.carry[c] = null;
  addToPile(world, Position.x[c], Position.y[c], [it]);
  db.groundItems([it.id], Position.x[c], Position.y[c]);
}
// eid del jugador conectado con ese personaje, o undefined.
const charEid = (charId) => query(world, [Player]).find((p) => Player.charId[p] === charId);
// Entidad por su Net.id (lo que manda el cliente), o undefined.
const byNet = (id) => (Number.isInteger(id) ? query(world, [Net]).find((e) => Net.id[e] === id) : undefined);
// Borra las mascotas de un personaje (borrado o recreado): de la DB y las que estén en el mundo.
function dropPets(charId) {
  for (const c of petsOf(world, charId)) despawn(c);
  db.deletePetsOf(charId);
}

// Eventos de mascotas (feedAnimal, orderPet, aiSystem): adoptar crea su fila (y es una menos en la ecología de su área);
// asilvestrarse o liberarla la borra; la comida aceptada se gasta.
function petEvent(ev, now) {
  const c = ev.b;
  if (ev.type === 'tame' && ev.a >= 0 && entityExists(world, ev.a) && hasComponent(world, ev.a, Player)
    && Inventory.items[ev.a].some((i) => i.id === ev.itemId)) consume(ev.a, { [ev.item]: 1 });
  if ((ev.type === 'tame' || ev.type === 'tameSet') && ev.adopted && entityExists(world, c)) {
    if (Creature.areaX[c] >= 0) ecology.kill(Creature.areaX[c], Creature.areaY[c], Creature.kind[c], now);
    Creature.areaX[c] = Creature.areaY[c] = -1;
    Creature.petId[c] = db.createPet(petData(c));
  } else if (ev.type === 'tame' && ev.mine && entityExists(world, c)) storePet(c);
  else if (ev.type === 'obey' || ev.type === 'tameSet' || ev.type === 'train') storePet(c);
  else if (ev.type === 'fetchTake' && ev.empty) despawn(ev.pile); // traer (fase 3): se llevó lo último del montón
  else if (ev.type === 'fetchDrop') db.groundItems([ev.itemId], ev.x, ev.y); // lo dejó en el suelo
  else if ((ev.type === 'wild' || ev.type === 'release') && ev.petId) {
    if (entityExists(world, c) && hasComponent(world, c, Creature)) dropPetGear(c); // antes de borrar la fila (las alforjas van en cascada)
    db.deletePet(ev.petId);
  }
  else if (ev.type === 'birth' && entityExists(world, c) && Creature.owner[c]) Creature.petId[c] = db.createPet(petData(c)); // fase 4: nace una cría (la de ganado sin dueño no se guarda)
  else if (ev.type === 'grown' || ev.type === 'produce') storePet(c);
  else if (ev.type === 'lay') addToPile(world, ev.x, ev.y, [{ id: db.createItem(null, ev.item, { x: ev.x, y: ev.y }), base: ev.item, qty: 1 }]);
  // Correa (fase 2): atar la gasta; desatar (otra orden o liberarla) la devuelve.
  const owner = ev.a >= 0 && entityExists(world, ev.a) && hasComponent(world, ev.a, Player) ? ev.a : -1;
  if (owner >= 0 && ev.tie && Inventory.items[owner].some((i) => i.base === 'correa')) consume(owner, { correa: 1 });
  if (owner >= 0 && ev.untied) giveOrDrop(owner, 'correa', 1);
  // Fase 4: poner la silla o las alforjas gasta el objeto y quitarlas lo devuelve; ordeñar gasta el odre vacío; lo sacado, al dueño.
  if (owner >= 0 && ev.type === 'petGear') {
    if (ev.on && Inventory.items[owner].some((i) => i.base === ev.item)) consume(owner, { [ev.item]: 1 });
    else if (!ev.on) giveOrDrop(owner, ev.item, 1);
    storePet(c);
  }
  if (owner >= 0 && ev.type === 'produce') {
    if (ev.needs && Inventory.items[owner].some((i) => i.base === ev.needs)) consume(owner, { [ev.needs]: 1 });
    giveOrDrop(owner, ev.item, ev.qty);
  }
}

// Las entidades se envían filtradas por FOV, nunca con broadcast: a cada cliente solo le llegan las que
// percibe (perceives: las ve y no están ocultas para él).
// changed: Set de eids que se movieron, entraron o cambiaron. Envía `ents` (nuevas en la vista o cambiadas)
// y `gone` (ya no se ven).
// full (issue #21, paso inmediato): si viene, solo esos jugadores recorren todas las entidades; los demás solo las de
// `changed` (lo que aparezca por otra causa lo recoge la pasada completa del tick).
function syncVisibility(changed, full = null) {
  const all = query(world, [Net, Position]);
  const some = full && [...changed].filter((e) => entityExists(world, e) && hasComponent(world, e, Net) && hasComponent(world, e, Position));
  for (const r of query(world, [Player])) {
    const v = views.get(r);
    if (!v) continue;
    const show = changed.has(r) ? [r] : [], hide = [];
    for (const p of !full || full.has(r) ? all : some) {
      if (p === r) continue;
      if (perceives(world, r, p)) {
        if (!v.ents.has(p) || changed.has(p)) show.push(p);
        v.ents.add(p);
      } else if (v.ents.delete(p)) {
        hide.push(Net.id[p]);
      }
    }
    const ws = sockets.get(r);
    if (show.length) send(ws, { t: 'ents', list: show.map(entView) });
    if (hide.length) send(ws, { t: 'gone', ids: hide });
  }
}

// Borra una entidad avisando a quienes la tenían dibujada.
function despawn(eid) {
  const net = []; // la red que lo envolvía (issue #29) cae donde estaba
  freeNet(world, eid, net);
  for (const e of net) db.groundItems([e.itemId], e.x, e.y);
  for (const [r, v] of views) if (v.ents.delete(eid)) send(sockets.get(r), { t: 'gone', ids: [Net.id[eid]] });
  destroyEntity(world, eid);
}

// Lista de conectados (para el panel lateral; no depende del FOV).
function broadcastOnline() {
  broadcast({ t: 'online', names: query(world, [Player]).map((eid) => Player.name[eid]) });
}
// Envía los chunks que faltan alrededor del jugador cuando cambia de chunk (o si force).
function syncChunks(eid, force = false) {
  const v = views.get(eid);
  const cx = Math.floor(Position.x[eid] / CHUNK), cy = Math.floor(Position.y[eid] / CHUNK);
  if (!force && cx === v.cx && cy === v.cy) return;
  v.cx = cx;
  v.cy = cy;
  for (const k of v.sent) {
    const [kx, ky] = k.split(',').map(Number);
    if (Math.max(Math.abs(kx - cx), Math.abs(ky - cy)) > KEEP_R) v.sent.delete(k);
  }
  const list = [];
  const maxX = gameMap.width / CHUNK, maxY = gameMap.height / CHUNK;
  for (let y = Math.max(0, cy - VIEW_R); y <= Math.min(maxY - 1, cy + VIEW_R); y++) {
    for (let x = Math.max(0, cx - VIEW_R); x <= Math.min(maxX - 1, cx + VIEW_R); x++) {
      const k = `${x},${y}`;
      if (v.sent.has(k)) continue;
      v.sent.add(k);
      list.push({ cx: x, cy: y, data: Buffer.from(getChunk(x, y)).toString('latin1'), dmg: damageIn(x, y), crops: cropsIn(x, y, Date.now()), barrels: barrelsIn(x, y), lights: lightsIn(x, y), locks: locksIn(x, y) });
    }
  }
  if (list.length) send(sockets.get(eid), { t: 'chunks', list });
}

// Etapas de daño de lo construido en el chunk (cx, cy) (estructuras, fase 2): [[x, y, etapa 1-3], …] para el cliente.
function damageIn(cx, cy) {
  const out = [];
  for (const [k, hp] of world.integrity) {
    const [x, y] = k.split(',').map(Number);
    if (Math.floor(x / CHUNK) === cx && Math.floor(y / CHUNK) === cy) out.push([x, y, stage(hp, maxHp(TILES[tileAt(x, y)]))]);
  }
  return out;
}

// Cambia un tile en caliente: lo guarda, lo manda a quien tiene su chunk y recalcula la visión de los
// jugadores cercanos (pudo dejar de tapar, o de bloquear el paso).
function changeTile(x, y, id) {
  setTile(x, y, id);
  if (id !== FIELD && crops.has(`${x},${y}`)) saveCrop(x, y, null, Date.now()); // agricultura: sin surco no hay cultivo
  if (id !== BARREL && id !== BREWING && barrels.has(`${x},${y}`)) saveBarrel(x, y, null); // fase 7: el barril desmontado se derrama
  if (lights.has(`${x},${y}`) && !canHold(id, TILES[id])) dropLight(x, y); // día y noche, fase 4: sin muro o sin suelo, la luz cae
  const k = `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`;
  for (const [eid, v] of views) {
    if (v.sent.has(k)) send(sockets.get(eid), { t: 'tile', x, y, id });
    if (Math.max(Math.abs(Position.x[eid] - x), Math.abs(Position.y[eid] - y)) <= FOV_RADIUS) {
      updateVision(world, eid);
      world.dirty.add(eid); // syncVisibility vuelve a mirar qué ve
    }
  }
}

// Un animal muerto deja carne (`meat` de su especie) donde cayó: comida de carnívoros y carroñeros.
// Un animal muerto deja su cadáver (`cadaver_<especie>`, si tiene carne): se despieza con un cuchillo (Cazador) y
// lo comen carnívoros y carroñeros. La gente de la ciudad (npc) deja el de una persona (muerte y resurrección, fase 1).
function dropCorpse(eid) {
  const kind = Actor.stats[eid].kind, base = ITEMS[`cadaver_${kind}`] ? `cadaver_${kind}` : CREATURES[kind]?.npc ? PERSON_CORPSE : null;
  if (!base) return;
  // Muerto en el agua (un pez): flota hasta la orilla más cercana, si la hay (en el agua no se puede recoger).
  const land = isWalkable(Position.x[eid], Position.y[eid]) ? null : freeTileNear(world, Position.x[eid], Position.y[eid], 4);
  const x = land?.x ?? Position.x[eid], y = land?.y ?? Position.y[eid];
  const id = db.createItem(null, base, { x, y });
  addToPile(world, x, y, [{ id, base, qty: 1 }]);
  return { x, y, id }; // vida de los NPC, fase 4: el cazador va a despiezarlo
}

// Despiece terminado (workSystem): el cadáver desaparece y lo obtenido cae a los pies del cazador.
function butcher(ev) {
  if (ev.pile !== undefined && entityExists(world, ev.pile) && hasComponent(world, ev.pile, Pile)) {
    takeFromPile(world, ev.pile, [ev.corpseId]);
    if (!Pile.items[ev.pile].length) despawn(ev.pile);
  }
  db.deleteItem(ev.corpseId);
  const { px: x, py: y } = ev;
  const got = Object.entries(ev.yields).filter(([, n]) => n > 0)
    .map(([base, qty]) => ({ id: db.createItem(null, base, { x, y, qty }), base, qty }));
  if (got.length) addToPile(world, x, y, got);
}

// Un trabajo terminado (workSystem): el tile cambia y lo obtenido cae a los pies del jugador.
function harvest(ev) {
  if (ev.into) {
    spillChest(ev.x, ev.y, ev.px, ev.py); // desmontar un cofre vuelca lo que tenía a los pies
    const lock = locks.get(`${ev.x},${ev.y}`);
    if (lock) { // cerrajería: la cerradura vuelve (sin código: sus llaves ya no abren nada)
      setLock(ev.x, ev.y, null);
      addToPile(world, ev.px, ev.py, [{ id: db.createItem(null, LOCKS[lock.lvl].item, { x: ev.px, y: ev.py }), base: LOCKS[lock.lvl].item, qty: 1 }]);
    }
    if (!TILES[tileAt(ev.x, ev.y)]?.field) setOwner(ev.x, ev.y, null); // lo desmontado ya no es de nadie (el barril vaciado sigue siendo suyo)
    setIntegrity(ev.x, ev.y, null);
    changeTile(ev.x, ev.y, ev.into);
  }
  if (ev.regrow) { // rebrote: vuelve a ser `from` dentro de `ms` (regrowth)
    const at = Date.now() + ev.regrow.ms;
    regrow.set(`${ev.x},${ev.y}`, { tile: ev.regrow.from, into: ev.into, at });
    db.setRegrow(ev.x, ev.y, ev.regrow.from, ev.into, at);
  }
  if (!ev.item) return;
  const { px: x, py: y, item: base, qty } = ev;
  if (ev.free && entityExists(world, ev.a) && hasComponent(world, ev.a, Player)) return void giveOrDrop(ev.a, base, qty); // lo suelto (CD 0): a la mochila
  addToPile(world, x, y, [{ id: db.createItem(null, base, { x, y, qty }), base, qty }]);
}

// Un ciclo de demolición (demolishHit en systems.js): guarda la integridad que queda o, a cero, la casilla cae a `into`
// (escombros o paso) sin devolver nada; un cofre demolido vuelca su contenido a los pies de quien lo demolió.
function demolished(ev) {
  if (!ev.into) return setIntegrity(ev.x, ev.y, ev.hp);
  spillChest(ev.x, ev.y, ev.px, ev.py);
  setOwner(ev.x, ev.y, null);
  setIntegrity(ev.x, ev.y, null);
  setLock(ev.x, ev.y, null); // cerrajería: demoler la rompe
  changeTile(ev.x, ev.y, ev.into);
}

// Un ciclo de reparación (repairHit en systems.js): gasta el material (de lo cercano, como fabricar) y guarda la integridad.
function repaired(ev) {
  if (!ev.ok) return;
  if (entityExists(world, ev.a) && hasComponent(world, ev.a, Player)) consumeNear(ev.a, ev.spend);
  setIntegrity(ev.x, ev.y, ev.hp >= ev.max ? null : ev.hp);
}

// Pesca, fase 1: critter atrapado (chocando contra él, catchCritter en systems.js). Uno menos en la ecología de su área; su carnada, al jugador.
function caught(ev, now) {
  if (!entityExists(world, ev.b) || !hasComponent(world, ev.b, Creature)) return;
  if (Creature.areaX[ev.b] >= 0) ecology.kill(Creature.areaX[ev.b], Creature.areaY[ev.b], Creature.kind[ev.b], now);
  despawn(ev.b);
  if (entityExists(world, ev.a) && hasComponent(world, ev.a, Player)) giveOrDrop(ev.a, ev.item, 1);
}

// Pesca, fase 2: picó (fishingSystem). Salga o no, se gasta la carnada; si sale, el pez sale del agua (uno menos en
// la ecología de su área) y su cadáver (el pez entero) va al jugador.
function fished(ev, now) {
  if (entityExists(world, ev.a) && hasComponent(world, ev.a, Player) && Inventory.items[ev.a].some((i) => i.base === ev.bait)) consume(ev.a, { [ev.bait]: 1 });
  if (ev.type !== 'fishCatch' || !entityExists(world, ev.b) || !hasComponent(world, ev.b, Creature)) return;
  if (Creature.areaX[ev.b] >= 0) ecology.kill(Creature.areaX[ev.b], Creature.areaY[ev.b], Creature.kind[ev.b], now);
  despawn(ev.b);
  if (entityExists(world, ev.a) && hasComponent(world, ev.a, Player)) giveOrDrop(ev.a, ev.item, 1);
}

function systemChat(text) {
  broadcast({ t: 'chat', from: null, text, ts: Date.now() });
}

// ---------- Eventos de los sistemas ----------
// Quién recibe el mensaje de un evento: los implicados y, si no es privado, quien ve a alguno.
function witnesses(ev) {
  const out = new Set();
  const live = (e) => e >= 0 && entityExists(world, e);
  for (const e of [ev.a, ev.b]) if (live(e) && sockets.has(e)) out.add(e);
  for (const e of ev.seen ?? []) if (live(e) && sockets.has(e)) out.add(e); // los que lo notaron (forzar: tiraron Avistar)
  if (ev.private) return out;
  for (const r of query(world, [Player])) {
    if ([ev.a, ev.b].some((e) => live(e) && e !== r && perceives(world, r, e))) out.add(r);
    else if (ev.noise && Math.max(Math.abs(Position.x[r] - ev.at[0]), Math.abs(Position.y[r] - ev.at[1])) <= ev.noise) out.add(r); // lo oye
  }
  return out;
}

// Destello en la casilla de `b` (animación del cliente: golpe, fallo, caída, muerte). null = sin destello.
const FLASH = {
  locked: () => 'miss', // cerrajería: cerrado con llave (ev.at: la puerta o el cofre)
  pick: () => 'found', // fase 2: forzaste la cerradura
  relock: () => 'found', // fase 2: la trancaste con su llave
  pickFail: () => 'miss', // fase 2: no cedió
  lockSet: () => 'found', // cerrajería: le pusiste una cerradura
  lockGot: () => 'found', // cerrajería: te pusieron una cerradura (al dueño)
  lightOn: () => 'found', // día y noche, fase 3: enciendes la luz
  lightOut: () => 'miss', // día y noche, fase 3: se te apagó la luz
  cartGrab: () => 'found', // vehículos: el que agarras (ev.at)
  haulFail: () => 'miss', // fase 4: la mascota no se deja llevar
  hitch: () => 'found', // fase 2: el animal enganchado
  hitchFail: () => 'miss',
  drive: () => 'found', // fase 3: sube al pescante
  board: () => 'found', // embarcaciones: sube a bordo
  capsize: () => 'splash', // embarcaciones: se vuelca
  driveFail: () => 'miss',
  buy: () => 'found', // ciudad, fase 3: destello ámbar en el vendedor al comprarle
  npcCraft: (ev) => (ev.failed ? null : 'found'),
  hunterButcher: (ev) => (ev.failed ? null : 'found'), // fase 4: el cazador terminó de despiezar (en el cadáver, ev.at) // vida de los NPC, fase 3: terminó una pieza (en la estación, ev.at)
  sell: () => 'found', // fase 5: y al venderle
  arrestTry: (ev) => (ev.ok ? 'down' : 'miss'), // ciudad, fase 4: el guardia intenta agarrar al buscado
  jailBreak: (ev) => (ev.ok ? 'hit' : null),
  arrest: () => 'down', // ciudad, fase 4: el apresado
  wanted: () => 'hit',  // y el que pasa a buscado
  attack: (ev) => (ev.hit ? 'hit' : 'miss'),
  bleed: () => 'hit',
  down: () => 'down',
  death: () => 'death',
  // Rasgos (fase 4 de fauna). Si el evento no tiene `b`, el destello va en `a` (quien se ahoga, cae…).
  poison: (ev) => (ev.saved ? null : 'poison'),
  starve: (ev) => (ev.ok ? null : 'poison'), // supervivencia, fase 1: pierde Con de hambre o de sed
  drink: () => 'splash', // y bebe o llena los odres (en el agua, `at`)
  treat: (ev) => (ev.ok ? 'found' : 'miss'), // supervivencia, fase 2: remedio de hierbas (en quien lo recibe)
  cure: () => 'found', // y el sacerdote cura
  sow: () => 'found', // agricultura (fase 3): sembrar, regar y cosechar, en el surco (`at`)
  water: () => 'splash',
  reap: (ev) => (ev.ok ? 'found' : 'miss'),
  rainFire: (ev) => (ev.ok ? 'found' : 'splash'),
  scare: (ev) => (ev.ok ? 'found' : 'miss'), // granja silvestre, fase 3: el espanto (en el espantapájaros o el fuego, `at`)
  cropEat: () => 'miss', // fase 6: un animal se come lo sembrado // clima, fase 4: la lluvia sobre la fogata
  fill: () => 'splash',
  pour: () => 'splash', // fase 7: echar al barril, sacar de él y prepararlo (en el barril, `at`)
  draw: () => 'splash',
  brew: (ev) => (ev.ok ? 'found' : 'miss'),
  trip: () => 'down',
  grab: () => 'hit',
  crush: () => 'hit',
  trample: () => 'hit',
  drown: () => 'hit',
  fall: () => 'hit',
  sink: () => 'miss',
  // Pesca, fase 1: inspeccionar (destello en la casilla inspeccionada, `at`) y atrapar critters.
  forage: (ev) => (ev.item ? 'found' : 'miss'),
  catch: () => 'found',
  catchFail: () => 'miss',
  // Pesca, fase 3: revisar una trampa (destello en la casilla de la trampa) y soltarse de la red.
  trapCheck: () => 'found',
  netFree: () => 'found',
  // Pesca, fase 2: el anzuelo cae al agua (`at`) y el pez pica (en el pez).
  cast: () => 'splash',
  fishCatch: () => 'found',
  fishLost: () => 'miss',
  // Estructuras: demoler lo de otro (destello en la casilla al empezar y en cada golpe).
  workStart: (ev) => (ev.siege ? 'hit' : null),
  demolish: (ev) => (ev.ok ? 'hit' : 'miss'),
  repair: (ev) => (ev.ok ? 'found' : 'miss'),
  // Industria: fabricar terminado (destello en la estación o la casilla donde se colocó, `at`).
  craft: () => 'found',
  craftFail: () => 'miss',
  // Mascotas: el animal acepta (o no) la comida que le das.
  tame: () => 'found',
  tameFail: () => 'miss',
  train: () => 'found',
  trainFail: () => 'miss',
  fetchDrop: (ev) => (ev.delivered ? 'found' : null),
  // Fase 4: montar, caerse, ordeñar/esquilar/desplumar, huevos y crías.
  mount: () => 'found',
  mountFail: () => 'miss',
  dismount: (ev) => (ev.fall ? 'down' : null),
  produce: () => 'found',
  produceFail: () => 'miss',
  lay: () => 'found',
  lassoFree: (ev) => (ev.why === 'escaped' ? 'miss' : null), // el animal se suelta del lazo
  birth: () => 'found',
  trust: () => 'found',
  trustFail: () => 'miss',
};

function handleEvents(events) {
  const now = Date.now();
  for (const ev of events) {
    crimesOf(ev); // ciudad, fase 4: ¿lo vio la guardia?
    const heard = rumorOf(ev); // vida de los NPC, fase 6: lo que el bardo contará
    if (heard) {
      rumors.push({ text: heard, at: now });
      if (rumors.length > RUMOR_MAX) rumors.shift();
    }
    if (ev.type === 'sing') Object.assign(ev, { type: 'say', sung: true, text: bardLine(now) }); // fase 6: qué canta el bardo
    if (ev.type === 'npcEat') npcEat(ev); // vida de los NPC: antes de describirlo (el texto dice qué comió o por qué no)
    if (ev.type === 'npcCraft') npcCraft(ev); // fase 3: gasta y guarda (también antes: el texto dice qué hizo)
    if (ev.type === 'hunterButcher') hunterButcher(ev); // fase 4: el cazador despieza y vende (antes de describirlo)
    if (ev.type === 'hunterSell') hunterSell(ev);
    if (ev.type === 'peaceful') {
      if (now - (hintAt.get(ev.a) ?? 0) < HINT_MS) continue;
      hintAt.set(ev.a, now);
    }
    // El destello va en ev.at = [x, y] (una casilla) si lo trae; si no, en `b` (o en `a` si no hay `b`).
    const b = ev.b ?? ev.a ?? -1, kind = FLASH[ev.type]?.(ev);
    const flash = !kind ? null : ev.at ? { x: ev.at[0], y: ev.at[1], kind }
      : b >= 0 && entityExists(world, b) ? { x: Position.x[b], y: Position.y[b], kind } : null;
    for (const r of witnesses(ev)) {
      // Quien solo lo oye (ev.noise, sin ver a quien lo hace) recibe el ruido y la dirección, sin destello.
      const heard = ev.noise && r !== ev.a && !(ev.a >= 0 && entityExists(world, ev.a) && perceives(world, r, ev.a));
      const m = heard ? describe({ type: 'noise', what: ev.type, dx: ev.at[0] - Position.x[r], dy: ev.at[1] - Position.y[r] }, r) : describe(ev, r);
      if (m) send(sockets.get(r), { t: 'log', kind: m.kind, text: m.text });
      if (ev.path?.length) send(sockets.get(r), { t: 'fx', path: ev.path, glyph: ev.glyph, color: ev.color });
      if (flash && !heard) send(sockets.get(r), { t: 'fx', flash });
      // Vida de los NPC, fase 5: lo que dice alguien se ve como globo sobre su cabeza (el texto entero, en el log).
      if (ev.type === 'say' && !heard && entityExists(world, ev.a)) send(sockets.get(r), { t: 'say', id: Net.id[ev.a], text: ev.text });
    }
    // Ir y hacer: llegó; la acción pedida va a su handler de siempre (valida como si la hubiera mandado estando al lado).
    if (ev.type === 'arrive' && ev.msg && GOTO_THEN.has(ev.msg.t) && sockets.has(ev.a)) {
      areaEid = ev.a; // si es una casilla de una tarea en un área, un aviso del handler la corta
      try { HANDLERS[ev.msg.t](ev.a, ev.msg); } finally { areaEid = -1; }
      // Persiguiendo: si no quedó un ataque en curso, no se pudo (sin munición, corriendo, nadando…; el handler ya dijo por
      // qué): se deja de perseguir en vez de repetir el aviso en cada tick.
      if (ev.chase && entityExists(world, ev.a) && !hasComponent(world, ev.a, AttackIntent) && Actor.nextAttack[ev.a] <= Date.now()) stopTravel(world, ev.a, []);
    }
    if (areas.has(ev.a) && AREA_STOP_EVENTS.has(ev.type)) stopArea(ev.a); // tarea en un área: lo que corta ir y hacer la corta
    if (ev.type === 'workFail' && areas.get(ev.a)?.cur) areas.get(ev.a).tiles.push(areas.get(ev.a).cur); // falló la tirada: se vuelve a intentar
    if (ev.type === 'death' && ev.creature) {
      // Un animal del mundo que muere (lo mate quien lo mate) es uno menos en la ecología de su área.
      if (Creature.areaX[ev.b] >= 0) ecology.kill(Creature.areaX[ev.b], Creature.areaY[ev.b], Creature.kind[ev.b], now);
      dropCarry(ev.b); // lo que traía queda en el suelo
      if (Creature.petId[ev.b]) dropPetGear(ev.b); // y su silla, sus alforjas y lo que llevaban
      if (Creature.petId[ev.b]) { // una mascota: se borra su fila y se avisa al dueño aunque no lo haya visto
        db.deletePet(Creature.petId[ev.b]);
        const o = charEid(Creature.owner[ev.b]), m = o !== undefined && describe({ ...ev, type: 'petDied' }, o);
        if (m) log(o, m.kind, m.text);
        if (o !== undefined) world.dirtySelf.add(o);
      }
      hunterDeath(ev); // vida de los NPC, fase 4: lo que llevaban el cazador o su perro cae al suelo
      if (world.purses?.get(ev.b)) { // fase 6: la bolsa del bardo
        const x = Position.x[ev.b], y = Position.y[ev.b];
        addToPile(world, x, y, coinsFor(world.purses.get(ev.b)).map(([base, qty]) => ({ id: db.createItem(null, base, { x, y, qty }), base, qty })));
      }
      const corpse = dropCorpse(ev.b);
      // Lo mató el cazador o su perro: va a despiezarlo.
      const hk = world.hunters?.get(world.hunters.has(ev.a) ? ev.a : world.dogs?.get(ev.a));
      if (hk && corpse && !hk.corpse) hk.corpse = { ...corpse, kind: Creature.kind[ev.b] };
      despawn(ev.b);
    }
    else if (ev.type === 'cropEat') { // animales y cultivos (fase 6): un animal se comió lo sembrado; se avisa al dueño conectado
      const owner = byUser.get(world.builds.get(`${ev.x},${ev.y}`));
      saveCrop(ev.x, ev.y, null, Date.now());
      if (owner !== undefined) handleEvents([{ type: 'cropLost', a: owner, bName: ev.aName, name: CROPS[ev.kind].name, x: ev.x, y: ev.y, private: true }]);
    }
    else if (ev.type === 'eat') { // una criatura comió carne del montón (aiSystem ya lo quitó del mundo)
      if (ev.left > 0) db.setQty(ev.itemId, ev.left);
      else db.deleteItem(ev.itemId);
      if (ev.empty) despawn(ev.pile);
    }
    else if (ev.type === 'death') {
      const w = world.wanted.get(Player.charId[ev.b]); // ciudad, fase 4: muerto, deja de ser buscado; ejecutado, se confisca
      world.wanted.delete(Player.charId[ev.b]);
      if (w?.death && isGuard(ev.a)) confiscate(ev);
      else db.groundItems(ev.dropped, ev.x, ev.y);
      // Muerte y resurrección, fase 1: su cadáver queda con lo que llevaba (se registra como un montón; se pudre a los
      // CORPSE_DAYS días y lo demás sigue en el suelo).
      addToPile(world, ev.x, ev.y, [{ id: db.createItem(null, PERSON_CORPSE, { x: ev.x, y: ev.y }), base: PERSON_CORPSE, qty: 1 }]);
    } else if (ev.type === 'arrest') arrest(ev);
    else if (ev.type === 'release' && isGuard(ev.a) && releaseJail(ev.b)) handleEvents([{ type: 'freed', a: ev.b, aName: Look.name[ev.b], by: ev.aName }]);
    else if (ev.type === 'jailBreak' && ev.ok && entityExists(world, ev.a)) {
      db.saveStats(Player.charId[ev.a], Actor.stats[ev.a]);
      wantFor(ev.a, 'fuga');
    }
    else if (ev.type === 'harvest') harvest(ev);
    else if (ev.type === 'netDrop') db.groundItems([ev.itemId], ev.x, ev.y); // issue #29: la red cae a los pies del que se soltó
    else if (ev.type === 'demolish') demolished(ev);
    else if (ev.type === 'repair') repaired(ev);
    else if (ev.type === 'butcher') butcher(ev);
    else if (ev.type === 'haulPile' && entityExists(world, ev.pile) && hasComponent(world, ev.pile, Pile)) db.groundItems(Pile.items[ev.pile].map((i) => i.id), ev.x, ev.y); // fase 4: el montón arrastrado
    else if (ev.type === 'forage' && ev.item) giveOrDrop(ev.a, ev.item, 1);
    else if (ev.type === 'catch') caught(ev, now);
    else if (ev.type === 'fishCatch' || ev.type === 'fishLost') fished(ev, now);
    else if (ev.type === 'trapCheck') checkTrap(ev, now);
    else if (ev.type === 'craft' || ev.type === 'craftFail') crafted(ev);
    else if (ev.type === 'door' && TILES[tileAt(ev.x, ev.y)]?.door) changeTile(ev.x, ev.y, ev.into); // chocar abre la puerta
    else if (ev.type === 'pick') picked(ev);
    else if (ev.type === 'pickFail') pickWorn(ev);
    else if (['tame', 'tameSet', 'obey', 'wild', 'release', 'train', 'fetchTake', 'fetchDrop', 'petGear', 'produce', 'lay', 'birth', 'grown'].includes(ev.type)) petEvent(ev, now);
    if (['tame', 'tameFail', 'trust', 'trustFail', 'obey', 'disobey', 'forage', 'catch', 'catchFail', 'survey', 'fishCatch', 'fishLost', 'reelIn', 'noBite', 'trapCheck', 'death', 'level', 'skill', 'skillDown', 'competence', 'feat', 'steal', 'raise', 'revive', 'harvest', 'demolish', 'repair', 'butcher', 'meal', 'need', 'starve', 'drink', 'treat', 'cure', 'sow', 'water', 'reap', 'beer', 'sober', 'tavern', 'expose', 'brew', 'pour', 'draw', 'fill', 'craft', 'craftFail', 'fatigue', 'poison', 'poison2', 'infect', 'disease', 'abilityHeal'].includes(ev.type)) {
      for (const e of [ev.a, ev.b]) {
        if (e >= 0 && entityExists(world, e) && hasComponent(world, e, Player)) db.saveStats(Player.charId[e], Actor.stats[e]);
      }
    }
  }
}

// ---------- Conexión ----------
// Personajes (varios por cuenta, hasta CHAR_MAX): se listan, crean y borran por HTTP (index.js, página de
// personajes) y se entra al mundo con uno por WebSocket. Una cuenta = una conexión: entrar con otro personaje
// (o desde otro lugar) expulsa la anterior.
export const CHAR_MAX = 5;
const NAME_RE = /^[a-zA-Z0-9_]{3,16}$/;
export const needsCharacter = (char) => needsNew(char.stats);
export const archetypeList = () => Object.entries(ARCHETYPES).map(([key, a]) => ({ key, name: a.name, text: a.text }));
const placeName = (x, y) => (x == null ? null : BIOME_NAMES[biomeAt(x, y)] ?? null);
// Panel del personaje: la zona (ciudad, ermita) o, fuera de ellas, el bioma. `zones` guarda la última enviada (eid → nombre)
// para reenviar `self` solo al cambiar de zona (moverse no lo reenvía).
const zoneName = (x, y) => zoneAt(x, y) ?? placeName(x, y);
const zones = new Map();
const zoneSet = (eid) => { const z = zoneName(Position.x[eid], Position.y[eid]); zones.set(eid, z); return z; };
// ¿Está jugando ese personaje ahora?
const onlineEid = (char) => {
  const eid = byUser.get(char.user_id);
  return eid !== undefined && Player.charId[eid] === char.id ? eid : undefined;
};

// Personajes de la cuenta para la página de personajes (los conectados, con su estado en memoria).
export function listCharacters(user) {
  return db.charactersOf(user.id).map((c) => {
    if (needsNew(c.stats)) return { id: c.id, name: c.name, recreate: true };
    const eid = onlineEid(c);
    const s = eid !== undefined ? Actor.stats[eid] : migrateCharacter(JSON.parse(c.stats));
    const [x, y] = eid !== undefined ? [Position.x[eid], Position.y[eid]] : [c.x, c.y];
    return {
      id: c.id, name: c.name, level: s.level, title: title(s), ghost: !!s.ghost, ab: s.ab, place: placeName(x, y),
      online: eid !== undefined,
    };
  });
}

// Tira los atributos y reemplaza el inventario por el kit del arquetipo (armas, armaduras y escudos equipados).
function rollCharacter(charId, archetype) {
  const { s, rolls } = newCharacter(archetype);
  db.deleteInventory(charId);
  dropPets(charId);
  const slots = new Set(); // se equipa el primero de cada ranura (el arquero empuña el arco, no la daga)
  const kit = ARCHETYPES[archetype].kit, hasKnife = kit.some((e) => !Array.isArray(e) && ITEMS[e].tool === 'cuchillo');
  const common = COMMON_KIT.filter((b) => !(hasKnife && ITEMS[b].tool === 'cuchillo')); // un solo cuchillo
  for (const entry of [...kit, ...common, ...START_PURSE]) { // 'objeto' o ['objeto', cantidad] (apilables); más el kit común y la bolsa
    const [base, qty] = Array.isArray(entry) ? entry : [entry, ITEMS[entry].stack ?? 1];
    const slot = slotOf(base), equip = !!slot && !slots.has(slot);
    if (equip) slots.add(slot);
    db.createItem(charId, base, { equipped: equip, qty });
  }
  db.saveStats(charId, s);
  newChars.set(charId, { archetype, rolls }); // joinPlayer lo cuenta en el log
}

// POST /api/characters {name, archetype} crea uno; con {id, archetype} recrea uno propio del formato anterior
// (pierde el inventario). Devuelve {id} o {error}.
export function createCharacter(user, body) {
  const { name, archetype, id } = body ?? {};
  if (typeof archetype !== 'string' || !Object.hasOwn(ARCHETYPES, archetype)) return { error: 'Elige un arquetipo' };
  if (id !== undefined) {
    const c = Number.isInteger(id) && db.getCharacter(id);
    if (!c || c.user_id !== user.id || !needsNew(c.stats)) return { error: 'Ese personaje no se puede recrear' };
    rollCharacter(c.id, archetype);
    return { id: c.id };
  }
  if (typeof name !== 'string' || !NAME_RE.test(name)) return { error: 'Nombre inválido (3-16 caracteres: letras, números, _)' };
  if (db.charactersOf(user.id).length >= CHAR_MAX) return { error: `Una cuenta tiene como mucho ${CHAR_MAX} personajes` };
  if (db.getCharacterByName(name)) return { error: 'Ese nombre ya existe' };
  const charId = db.createChar(user.id, name, null);
  rollCharacter(charId, archetype);
  return { id: charId };
}

// DELETE /api/characters/<id>: solo uno propio y que no esté jugando. Sus objetos se borran en cascada.
export function deleteCharacter(user, id) {
  const c = db.getCharacter(id);
  if (!c || c.user_id !== user.id) return { error: 'No existe ese personaje' };
  if (onlineEid(c) !== undefined) return { error: 'Está jugando: sal del mundo primero' };
  dropPets(c.id); // las sueltas en el mundo también (la fila se borraría en cascada)
  db.deleteCharacter(c.id);
  newChars.delete(c.id);
  return { ok: true };
}

// Personaje con el que se puede entrar (de la cuenta y ya creado), o null.
export function playable(user, charId) {
  const c = Number.isInteger(charId) && db.getCharacter(charId);
  return c && c.user_id === user.id && !needsNew(c.stats) ? c : null;
}

// Login nuevo de la cuenta: expulsa la conexión que tenga en el mundo.
export function kickUser(userId) {
  const prev = byUser.get(userId);
  if (prev === undefined) return;
  const oldWs = sockets.get(prev);
  leavePlayer(prev, oldWs, true);
  oldWs.close(4000, 'Sesión iniciada en otro lugar');
}

export function joinPlayer(ws, user, char) {
  kickUser(user.id); // una cuenta = una conexión activa (aunque sea con otro personaje)

  const stats = migrateCharacter(JSON.parse(char.stats));
  const items = db.loadInventory(char.id).filter((i) => ITEMS[i.base]).map(({ fill, ...i }) => (noteFill({ id: i.id, fill }), i));

  let pos = { x: char.x, y: char.y };
  // Embarcaciones: salió sentado en una; si ese asiento sigue ahí y libre, vuelve a bordo. Si quedó en el agua sin embarcación
  // (se la llevaron o salió nadando), aparece en la orilla más cercana en vez del punto de llegada.
  const seat = pos.x == null || stats.ghost ? -1 : freeSeatAt(world, pos.x, pos.y);
  if (seat < 0 && (pos.x == null || !isWalkable(pos.x, pos.y) || (!stats.ghost && isOccupied(world, pos.x, pos.y)))) {
    const shore = pos.x != null && WATER[tileAt(pos.x, pos.y)] !== undefined ? freeTileNear(world, pos.x, pos.y, 12) : null;
    pos = shore ?? findSpawn((x, y) => isOccupied(world, x, y));
  }

  const eid = spawnPlayer(world, user, char, pos.x, pos.y, stats, items);
  if (seat >= 0) (VEHICLES[Vehicle.kind[seat]].boat ? sit : seatDriver)(world, eid, seat); // de vuelta en su asiento o en el pescante
  for (const row of db.loadPets(char.id)) { // sus mascotas aparecen a su lado (las que quedaron sueltas ya están en el mundo)
    const at = CREATURES[row.kind] && spawnSpot(world, row.kind, pos.x, pos.y, 6);
    const c = at ? spawnPet(row, at.x, at.y) : -1;
    // Salió montado: vuelve a montarla (si apareció, sigue ensillada y él no está sentado en otra cosa).
    if (c >= 0 && row.id === stats.riding && Creature.gear[c].silla && seat < 0 && !stats.ghost) seatRider(world, eid, c);
  }
  delete stats.riding;
  Player.role[eid] = ARENA ? 'admin' : Object.hasOwn(ROLES, user.role) ? user.role : 'jugador'; // en la arena todos son admin
  sockets.set(eid, ws);
  byUser.set(user.id, eid);
  views.set(eid, { cx: 0, cy: 0, sent: new Set(), ents: new Set() });
  since.set(eid, Date.now());
  lastSeen.set(eid, Date.now());

  send(ws, {
    t: 'init', selfId: Net.id[eid], width: gameMap.width, height: gameMap.height,
    chunk: CHUNK, keep: KEEP_R, fov: FOV_RADIUS, tileset: TILES, items: ITEMS, arena: ARENA,
    recipes: Object.entries(RECIPES).map(([key, r]) => ({
      key, name: r.name, needs: r.needs, liquid: r.liquid ?? null, place: !!r.place, fire: !!r.fire, skill: SKILLS[r.skill].name, skillKey: r.skill, on: r.on ?? null,
      rank: r.rank ?? 0, tool: r.tool ?? null, station: r.station ?? null, stationName: r.station?.map((id) => TILES[id].name).join(' o ') ?? null,
      tab: recipeTab(r), dc: r.dc, item: r.item ?? null, vehicle: r.vehicle ? VEHICLES[r.vehicle].name : null, verb: r.verb ?? 'fabricar', // menús de construir/fabricar (fase 4)
    })),
    tabs: TABS,
    clock: { now: Date.now(), shift: world.clockShift }, // día y noche, fase 1: el cliente calcula la hora con public/clock.js
    ents: [entView(eid)],
  });
  sendSelf(eid);
  syncChunks(eid, true);
  updateVision(world, eid);
  syncVisibility(new Set([eid])); // el nuevo recibe lo que ve y quienes lo ven, a él
  if (stats.jailUntil > Date.now() && !stats.ghost) jail(eid, stats.jailUntil - Date.now()); // ciudad, fase 4: sigue preso
  else {
    delete stats.jailUntil;
    if (stats.held) giveBackHeld(eid); // cumplió estando desconectado: lo del depósito vuelve
  }
  broadcastOnline();
  systemChat(`${char.name} ha entrado al mundo.`);
  if (ARENA) log(eid, 'sys', 'Arena de pruebas: escribe /ayuda en el chat para ver los comandos.');
  if (stats.ghost) log(eid, 'death', 'Eres un fantasma.');
  const fresh = newChars.get(char.id);
  if (fresh) {
    const { archetype, rolls } = fresh;
    log(eid, 'level', `Empiezas como ${ARCHETYPES[archetype].name.toLowerCase()}. Tirada (4d6, sin el menor): ${rolls.join(', ')} → `
      + ABILITIES.map((a) => `${a.toUpperCase()} ${stats.ab[a]}`).join(' ') + '.');
    log(eid, 'sys', 'Mejoras lo que practicas: tus habilidades suben con el uso y te dan el nivel. Pulsa @ para ver tu hoja.');
    newChars.delete(char.id);
  }
  return eid;
}

// Se compara el ws para ignorar conexiones ya expulsadas (los eid se reciclan).
export function leavePlayer(eid, ws, silent = false) {
  if (sockets.get(eid) !== ws) return;
  const charId = Player.charId[eid];
  const name = Player.name[eid];
  // Vehículos y embarcaciones: se guarda en su asiento (el pescante, la pieza de la embarcación) y, montado, qué montura llevaba;
  // al volver, joinPlayer lo sienta o lo monta de nuevo.
  undrive(world, eid, [], false, true);
  unboard(world, eid, [], false, true);
  noteRiding(eid);
  db.savePosition(charId, Position.x[eid], Position.y[eid]);
  db.saveStats(charId, Actor.stats[eid]);
  if (hasComponent(world, eid, Mounted)) dismount(world, eid, []); // la montura baja a su lado (y se va con él si lo seguía)
  endBarter(eid, 'se fue'); // ciudad, fase 6: el trueque en curso se cancela
  areas.delete(eid); // la tarea en un área se pierde
  copyFrom.delete(eid); // cerrajería: la llave que iba a copiar
  for (const c of petsOf(world, charId)) { // se guardan; las que lo seguían se van con él, las que se quedaron siguen
    // La enganchada a un vehículo se queda con él (si no, al volver la carreta no tendría animal): pasa a «quedarse».
    if (grabbed(world, c) >= 0 && hasComponent(world, grabbed(world, c), Vehicle)) Creature.order[c] = 'quedarse';
    dropCarry(c);
    storePet(c);
    if (!STAYS.includes(Creature.order[c])) despawn(c);
  }
  despawn(eid);
  sockets.delete(eid);
  views.delete(eid);
  zones.delete(eid);
  byUser.delete(Player.userId[eid]);
  hintAt.delete(eid);
  since.delete(eid);
  lastSeen.delete(eid);
  broadcastOnline();
  if (!silent) systemChat(`${name} ha salido del mundo.`);
}

// ---------- Lobby (GET /api/lobby, público) ----------
// Conectados y ranking (la portada ya no muestra servidor ni mundo). Sin coordenadas ni cuentas: solo nombres de personaje y el bioma.
const LOBBY_MS = 10_000;
let lobby = null, lobbyAt = 0;
export function lobbyInfo() {
  const now = Date.now();
  if (lobby && now - lobbyAt < LOBBY_MS) return lobby;
  const online = query(world, [Player]).map((eid) => {
    const s = Actor.stats[eid];
    return {
      name: Player.name[eid], level: s.level, title: title(s), ghost: !!s.ghost,
      place: placeName(Position.x[eid], Position.y[eid]), since: since.get(eid) ?? now, idle: now - (lastSeen.get(eid) ?? now),
    };
  }).sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
  const ranking = db.allCharacterStats().flatMap((c) => {
    if (needsNew(c.stats)) return [];
    const s = migrateCharacter(JSON.parse(c.stats));
    return [{ name: c.name, level: s.level, xp: s.xp, title: title(s), ghost: !!s.ghost }];
  }).sort((a, b) => b.level - a.level || b.xp - a.xp).slice(0, 10).map(({ xp, ...r }) => r);
  lobby = { online, ranking, now };
  lobbyAt = now;
  return lobby;
}

// ---------- Mensajes del cliente ----------
// Ids de objetos pedidos: enteros, sin repetir, como mucho INVENTORY_MAX.
const itemIds = (v) => (Array.isArray(v) ? [...new Set(v.filter(Number.isInteger))].slice(0, INVENTORY_MAX) : []);
const names = (items) => items.map((i) => itemName(i.base, i.qty)).join(', ');
// ¿Puede cargar `extra` lb más sin pasar de su carga pesada máxima (D&D 3.5, por Fuerza)?
const fits = (eid, extra) => weightOf(Inventory.items[eid]) + extra <= limits(Actor.stats[eid].ab.fue).heavy;

// Suma objetos al inventario: los apilables (munición) se juntan con la pila del mismo tipo que ya tenga
// (la fila recogida se borra); el resto se agrega tal cual. items = [{id, base, qty}] que ya son suyos o del suelo.
function addToInventory(eid, items) {
  const inv = Inventory.items[eid], fresh = [];
  for (const it of items) {
    const same = ITEMS[it.base].stack && !ITEMS[it.base].rotMin && plain(it) && inv.find((i) => i.base === it.base && plain(i)); // lo perecedero no se junta (cada pila tiene su edad); lo gastado tampoco (plain)
    if (same) {
      same.qty += it.qty;
      db.setQty(same.id, same.qty);
      db.deleteItem(it.id);
    } else {
      inv.push({ id: it.id, base: it.base, equipped: false, qty: it.qty });
      fresh.push(it.id);
    }
  }
  db.giveItems(fresh, Player.charId[eid]);
  autoQuiver(eid, items);
  world.dirtySelf.add(eid);
}

// Issue #8: el carcaj (`stats.quiver`, la clave del objeto: sobrevive a que las pilas se junten o se gasten) se llena solo con
// lo primero que entra y va en él (`quiverable`) si está vacío o ya no llevas lo que tenía. Se elige con Q (handler `quiver`).
function autoQuiver(eid, items) {
  const s = Actor.stats[eid];
  if (s.quiver && Inventory.items[eid].some((i) => i.base === s.quiver)) return;
  const it = items.find((i) => quiverable(i.base));
  if (!it) return;
  s.quiver = it.base;
  db.saveStats(Player.charId[eid], s);
  log(eid, 'info', `Carcaj: ${itemName(it.base, 2)} (p dispara o arroja lo del carcaj; Q lo cambia).`);
}

// Saca 1 unidad de un objeto del inventario (disparar/arrojar) y la deja en (x, y), o la destruye si broke.
// Una pila conserva el resto; el objeto suelto sale del inventario (y se desequipa).
// on = a quién envuelve (la red que enreda, issue #29: queda en Entangled.item y viaja con él; en la DB, en la casilla de caída
// hasta que freeNet la suelte) o −1.
function launchOne(eid, it, { x, y }, broke, on = -1) {
  const inv = Inventory.items[eid];
  const put = (id) => (on >= 0 ? (Entangled.item[on] = { id, base: it.base, qty: 1 }) : addToPile(world, x, y, [{ id, base: it.base, qty: 1 }]));
  if (it.qty > 1) {
    it.qty--;
    db.setQty(it.id, it.qty);
    if (!broke) put(db.createItem(null, it.base, { x, y }));
  } else {
    inv.splice(inv.indexOf(it), 1);
    if (broke) db.deleteItem(it.id);
    else {
      db.groundItems([it.id], x, y);
      put(it.id);
    }
  }
  world.dirtySelf.add(eid);
}

// Gasta materiales del inventario: needs = {objeto: cantidad} (ya se comprobó que alcanzan). Baja la cantidad
// de las pilas o borra la fila cuando se acaba. Un grupo (`tronco`) gasta primero el objeto exacto y luego los de su grupo.
function consume(eid, needs) {
  const inv = Inventory.items[eid];
  for (const [base, n] of Object.entries(needs)) {
    let left = n;
    const mine = inv.filter((i) => matches(i.base, base)).sort((a, b) => (b.base === base) - (a.base === base));
    for (const it of mine) {
      const take = Math.min(left, it.qty);
      it.qty -= take;
      left -= take;
      if (it.qty > 0) db.setQty(it.id, it.qty);
      else {
        inv.splice(inv.indexOf(it), 1);
        db.deleteItem(it.id);
      }
      if (!left) break;
    }
  }
  world.dirtySelf.add(eid);
}

// Da `qty` de un objeto nuevo `base` al jugador: al inventario si cabe (letras y peso), si no a sus pies.
function giveOrDrop(eid, base, qty) {
  if ((ITEMS[base].holds || ITEMS[base].cat === 'luz') && qty > 1) { // supervivencia, fase 7: los odres y baldes llenos no se apilan (cada uno lleva sus tragos); día y noche: las luces (su combustible)
    for (let k = 0; k < qty; k++) giveOrDrop(eid, base, 1);
    return;
  }
  const mine = ITEMS[base].stack && !ITEMS[base].rotMin && Inventory.items[eid].some((i) => i.base === base && plain(i));
  if ((mine || Inventory.items[eid].length < INVENTORY_MAX) && fits(eid, ITEMS[base].lb * qty)) {
    const id = db.createItem(Player.charId[eid], base, { qty });
    addToInventory(eid, [{ id, base, qty }]);
    return id;
  }
  const [x, y] = here(eid), id = db.createItem(null, base, { x, y, qty });
  addToPile(world, x, y, [{ id, base, qty }]);
  log(eid, 'warn', `No te cabe: ${itemName(base, qty)} queda a tus pies.`);
  return id; // el id del objeto (si qty es 1 o se apila; día y noche, fase 4: le pone el combustible a la luz descolgada)
}

// Gasta materiales para fabricar (industria, fase 4): del inventario y, si no alcanza, de los montones y cofres cercanos
// (craftSources: a la vista a ≤ CRAFT_R). En cada fuente, primero el objeto exacto y luego los de su grupo.
function consumeNear(eid, needs) {
  const left = { ...needs };
  for (const src of craftSources(world, eid)) {
    for (const [need, n] of Object.entries(left)) {
      if (!n) continue;
      // primero lo exacto y lo que no está equipado (fundir una espada: la de repuesto antes que la empuñada)
      const mine = src.items.filter((i) => i.qty > 0 && matches(i.base, need)).sort((a, b) => (b.base === need) - (a.base === need) || !!a.equipped - !!b.equipped);
      for (const it of mine) {
        const take = Math.min(left[need], it.qty);
        it.qty -= take;
        left[need] -= take;
        if (it.qty > 0) db.setQty(it.id, it.qty);
        else {
          db.deleteItem(it.id);
          if (src.pile !== undefined) takeFromPile(world, src.pile, [it.id]);
          else src.items.splice(src.items.indexOf(it), 1); // inventario o cofre
        }
        if (!left[need]) break;
      }
    }
    if (src.pile !== undefined) {
      if (!Pile.items[src.pile].length) despawn(src.pile);
      else updatePileLook(world, src.pile);
    }
  }
  world.dirtySelf.add(eid);
}

// Fabricación terminada (finishCraft en systems.js): gasta lo que toca y da el objeto o coloca el tile.
function crafted(ev) {
  if (!entityExists(world, ev.a) || !hasComponent(world, ev.a, Player)) return;
  const copy = ev.type === 'craft' && RECIPES[ev.key]?.copyKey && keyToCopy(ev.a); // cerrajería: el código, antes de gastar
  consumeNear(ev.a, ev.spend);
  if (ev.type !== 'craft') return;
  for (const [l, n] of Object.entries(ev.liquid ?? {})) spendLiquid(ev.a, l, n); // fase 7: el agua del pan (de los odres y baldes)
  if (RECIPES[ev.key]?.copyKey) { if (copy) giveKey(ev.a, copy); } // la copia lleva el código de la original
  else if (ev.item) giveOrDrop(ev.a, ev.item, ev.qty);
  if (ev.vehicle && !newVehicle(ev.vehicle, ...here(ev.a), Player.charId[ev.a])) log(ev.a, 'warn', 'No hay sitio libre a tu lado para dejarlo: no se hizo.');
  if (ev.place) place(ev.place.x, ev.place.y, ev.place.id, Player.userId[ev.a]);
}
// Cerrajería: el código de la llave que eid va a copiar (la que eligió en su ficha, si aún la lleva; si no, la primera).
const copyFrom = new Map(); // eid → id del objeto llave (se borra al terminar y en leavePlayer)
function keyToCopy(eid) {
  const want = copyFrom.get(eid), keys = Inventory.items[eid].filter((i) => ITEMS[i.base].key);
  copyFrom.delete(eid);
  const k = keys.find((i) => i.id === want) ?? keys[0];
  return k ? fills.get(k.id) : null;
}

// Coloca el tile `id` en (x, y) por la vía que le toca: la fogata se enciende (tabla fires), una trampa se tiende (tabla
// traps, recuerda el agua de debajo) y el resto cambia sin más. La usan fabricar (place) y el comando /colocar.
// owner = id de usuario de quien lo construye (fabricar, y /colocar: quien lo usa).
function place(x, y, id, owner = null) {
  if (!TILES[id].chest) spillChest(x, y, x, y); // /colocar encima de un cofre: lo que tenía queda en el suelo
  else chestAt(x, y);
  setOwner(x, y, TILES[id].work?.built || TILES[id].field ? owner : null); // el surco (agricultura) también es de quien lo ara
  setIntegrity(x, y, null); // lo recién colocado está entero
  setLock(x, y, null); // y sin cerradura (fabricar la pone después: crafted)
  if (id === 'F') lightFire(x, y);
  else if (TILES[id].trap) setTrap(x, y, id);
  else changeTile(x, y, id);
}

// Dueño de lo construido en (x, y) (world.builds + tabla `builds`); null = de nadie.
function setOwner(x, y, owner) {
  const k = `${x},${y}`;
  if (owner === null) {
    if (world.builds.delete(k)) db.deleteBuild(x, y);
    return;
  }
  world.builds.set(k, owner);
  db.setBuild(x, y, owner);
}

// Integridad de lo construido en (x, y) (world.integrity + tabla `integrity`); null = intacto (sin entrada).
function setIntegrity(x, y, hp) {
  const k = `${x},${y}`;
  if (hp === null) {
    if (world.integrity.delete(k)) db.deleteIntegrity(x, y);
  } else {
    world.integrity.set(k, hp);
    db.setIntegrity(x, y, hp);
  }
  // Etapa de daño a quien tiene el chunk (el cliente la dibuja en el mapa y la muestra al mirar). 0 = intacto.
  const ck = `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`, st = hp === null ? 0 : stage(hp, maxHp(TILES[tileAt(x, y)]));
  for (const [eid, v] of views) if (v.sent.has(ck)) send(sockets.get(eid), { t: 'dmg', x, y, stage: st });
}

// Cerrajería: la cerradura de cada casilla (world.locks: "x,y" → {lvl, code}; tabla `locks`); v null = sin cerradura. Solo la
// cambia setLock (lo borran desmontar, demoler y colocar encima; arrastrar la lleva con el mueble). El cliente la ve (mirar):
// mensaje `lockAt` a quien tiene el chunk y `locks` en cada chunk. El código no es secreto: abrir exige el objeto llave.
const locks = (world.locks = new Map());
function setLock(x, y, v) {
  const k = `${x},${y}`;
  if (!v) {
    if (!locks.delete(k)) return;
    db.deleteLock(x, y);
  } else {
    locks.set(k, v);
    db.setLock(x, y, v.lvl, v.code, v.loose ? 1 : 0);
  }
  const ck = `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`;
  for (const [eid, v2] of views) if (v2.sent.has(ck)) send(sockets.get(eid), { t: 'lockAt', x, y, v: v ?? null });
}
function locksIn(cx, cy) {
  const out = [];
  for (const [k, l] of locks) {
    const [x, y] = k.split(',').map(Number);
    if (Math.floor(x / CHUNK) === cx && Math.floor(y / CHUNK) === cy) out.push([x, y, l.lvl, l.code, l.loose ? 1 : 0]);
  }
  return out;
}
// ¿eid lleva la llave de la cerradura l? (Trancar y cambiarla piden la llave aunque esté destrancada.)
const hasKeyFor = (eid, l) => Inventory.items[eid].some((i) => ITEMS[i.base].key && fills.get(i.id) === l.code);
// Pone una cerradura de nivel lvl en (x, y) con un código nuevo y le da a eid su llave (las llaves viejas dejan de servir).
function lockUp(eid, x, y, lvl) {
  const code = newCode();
  setLock(x, y, { lvl, code });
  giveKey(eid, code);
}
// Cerrajería: el jugador conectado dueño de lo construido en (x, y) (su cuenta) a ≤ OWNER_R casillas, o −1.
const OWNER_R = 5;
function ownerNear(x, y) {
  const owner = world.builds.get(`${x},${y}`);
  if (owner === undefined) return -1;
  for (const p of query(world, [Player])) {
    if (Player.userId[p] === owner && !hasComponent(world, p, Ghost) && Math.max(Math.abs(Position.x[p] - x), Math.abs(Position.y[p] - y)) <= OWNER_R) return p;
  }
  return -1;
}
// Da a eid una llave con el código `code` (o la deja a sus pies).
function giveKey(eid, code) {
  const id = giveOrDrop(eid, 'llave', 1);
  setFill({ id }, code);
  world.dirtySelf.add(eid);
}

// Contenido del cofre de (x, y) (lo crea vacío si no existía).
function chestAt(x, y) {
  const k = `${x},${y}`;
  if (!chests.has(k)) chests.set(k, []);
  return chests.get(k);
}

// Si había un cofre en (x, y), su contenido pasa a un montón en (tx, ty) y el cofre deja de existir.
function spillChest(x, y, tx, ty) {
  const list = chests.get(`${x},${y}`);
  if (!list) return;
  chests.delete(`${x},${y}`);
  if (!list.length) return;
  db.groundItems(list.map((i) => i.id), tx, ty);
  addToPile(world, tx, ty, list);
}

// Cerrajería, fase 2: forzó la cerradura de (x, y). Queda **destrancada** (decisión del usuario: cualquiera abre hasta que quien
// tiene la llave la tranque, handler relock); la puerta (cerrada) se abre y el cofre abre su ventana. La cerradura no se rompe.
function picked(ev) {
  const l = locks.get(`${ev.x},${ev.y}`);
  if (l) setLock(ev.x, ev.y, { ...l, loose: true });
  if (!entityExists(world, ev.a) || !sockets.has(ev.a)) return;
  const t = TILES[tileAt(ev.x, ev.y)];
  if (t?.door && !t.walkable) changeTile(ev.x, ev.y, t.door);
  else if (t?.chest) {
    const d = chestDir(ev.a, { dx: ev.x - Position.x[ev.a], dy: ev.y - Position.y[ev.a] });
    if (d) sendChest(ev.a, d);
  }
}
// Un intento fallido gasta un uso de la ganzúa; sin usos se rompe (el texto de pickFail ya lo dice).
const pickWorn = (ev) => wearItem(ev.a, ev.id, ev.left);
// Objeto con usos (`uses` + `cap` en ITEMS; genérico: ganzúas, y la durabilidad de herramientas cuando llegue): deja al objeto
// `id` de eid con `left` usos (world.fills) o, en 0, lo rompe. Los enteros se apilan (`plain`): si era de una pila, sale de ella
// uno suelto con sus usos (o se rompe uno de la pila). Para elegir cuál gastar: `wornest` (systems.js), el más gastado.
function wearItem(eid, id, left) {
  const inv = Inventory.items[eid], it = inv?.find((i) => i.id === id);
  if (!it) return;
  if (it.qty > 1) {
    it.qty--;
    db.setQty(it.id, it.qty);
    if (left > 0) {
      const nid = db.createItem(Player.charId[eid], it.base);
      inv.push({ id: nid, base: it.base, equipped: false, qty: 1 });
      setFill({ id: nid }, left);
    }
  } else if (left > 0) setFill(it, left);
  else {
    inv.splice(inv.indexOf(it), 1);
    db.deleteItem(it.id);
    fills.delete(it.id);
  }
  world.dirtySelf.add(eid);
}

// Manda el contenido del cofre de la casilla vecina (dx, dy) (ventana del cofre del cliente).
function sendChest(eid, box) {
  send(sockets.get(eid), { t: 'chest', dx: box.dx, dy: box.dy, name: box.name, items: box.list.map(({ id, base, qty }) => withFill({ id, base, qty })), max: CHEST_MAX, maxLb: box.maxLb ?? null });
}

// Contenedor de la casilla vecina {dx, dy} de un mensaje (o la propia): las alforjas de una mascota tuya que esté ahí (fase 4,
// también la que montas) o un cofre/comedero. {dx, dy, name, list, maxLb?, store(ids)} o null (con aviso).
function chestDir(eid, msg) {
  const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0), x = Position.x[eid] + dx, y = Position.y[eid] + dy;
  const pet = petsOf(world, Player.charId[eid]).find((c) => Position.x[c] === x && Position.y[c] === y && Creature.gear[c].alforjas);
  if (pet !== undefined) {
    return { dx, dy, name: `alforjas de ${Look.name[pet]}`, art: 'las', list: Creature.bag[pet], maxLb: packLb(CREATURES[Creature.kind[pet]]),
      store: (ids) => db.bagItems(ids, Creature.petId[pet]), pet };
  }
  const v = vehicleIn(world, x, y); // vehículos: su carga, de cualquiera (cualquiera los usa); la propia casilla, si conduces
  if (v >= 0) {
    const k = VEHICLES[Vehicle.kind[v]];
    return { dx, dy, name: k.name, art: k.art, list: Vehicle.items[v], maxLb: k.maxLb, store: (ids) => db.cartItems(ids, Vehicle.id[v]), vehicle: v };
  }
  if (!TILES[tileAt(x, y)]?.chest) return log(eid, 'warn', 'Ahí no hay ningún cofre ni bolsa (ni una mascota tuya con alforjas, ni un vehículo).'), null;
  if (!opensLock(world, eid, x, y)) return handleEvents([{ type: 'locked', a: eid, x, y, what: TILES[tileAt(x, y)].name, at: [x, y], private: true }]), null; // cerrajería
  return { dx, dy, x, y, name: TILES[tileAt(x, y)].name, list: chestAt(x, y), store: (ids) => db.groundItems(ids, x, y) };
}

// Vehículos: cambió la carga de v (mirar la muestra; quien lo empuja ve su peso en la barra y en su carga).
function cargoChanged(v) {
  world.dirty.add(v);
  if (Vehicle.by[v] >= 0) world.dirtySelf.add(Vehicle.by[v]);
}

// Crea un vehículo nuevo (fabricado o /vehiculo) en una casilla transitable y libre cerca de (x, y): su fila en la tabla
// `vehicles` y su entidad. owner = id de personaje (0 = nadie). Devuelve el eid o null si no hay sitio.
// Uno de varias piezas (carreta, embarcaciones) necesita además casillas libres en fila detrás (rowSpots).
function newVehicle(kind, x, y, owner = 0) {
  const free = (tx, ty) => afloat(kind, tx, ty) && !isOccupied(world, tx, ty) && pileAt(world, tx, ty) === undefined;
  const n = VEHICLES[kind].segments ?? 1;
  const at = freeTileNear(world, x, y, 4, (tx, ty) => free(tx, ty) && !!rowSpots(tx, ty, n, free));
  if (!at) return null;
  const rest = rowSpots(at.x, at.y, n, free);
  return spawnVehicle(world, kind, at.x, at.y, db.createVehicle(kind, owner, at.x, at.y, rest), owner, [], rest);
}
// Las casillas de las piezas 2..n detrás de (x, y), cada una vecina (en cruz) de la anterior y libre (ok), sin repetir: primero
// en línea recta y, si no hay, como se pueda. [] para una pieza; null si no caben.
function rowSpots(x, y, n, ok) {
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [dx, dy] of steps) {
    const line = Array.from({ length: n - 1 }, (_, i) => [x + dx * (i + 1), y + dy * (i + 1)]);
    if (line.every(([px, py]) => ok(px, py))) return line;
  }
  const out = [], used = new Set([`${x},${y}`]);
  for (let [px, py] = [x, y]; out.length < n - 1;) {
    const next = steps.map(([dx, dy]) => [px + dx, py + dy]).find(([qx, qy]) => !used.has(`${qx},${qy}`) && ok(qx, qy));
    if (!next) return null;
    out.push(next);
    used.add(`${next[0]},${next[1]}`);
    [px, py] = next;
  }
  return out;
}
// Dónde puede estar un vehículo: tierra transitable; una embarcación, también el agua (se arma en la orilla).
const afloat = (kind, x, y) => isWalkable(x, y) || (!!VEHICLES[kind].boat && WATER[tileAt(x, y)] !== undefined);
// Vehículos, fase 4: levanta el mueble o estación de (x, y) como entidad (Furniture) con su dueño, su integridad y lo que tenía
// (cofre o comedero); la casilla queda en lo que deja al desmontarlo (work.into). Sus objetos siguen en la DB en (x, y) hasta que
// se asienta (si el servidor se cae mientras se arrastra, quedan ahí en el suelo).
function liftFurniture(x, y) {
  const k = `${x},${y}`, tile = tileAt(x, y), items = chests.get(k) ?? [];
  chests.delete(k);
  const owner = world.builds.get(k) ?? null, hp = world.integrity.get(k) ?? null, lock = locks.get(k) ?? null;
  setOwner(x, y, null);
  setIntegrity(x, y, null);
  setLock(x, y, null);
  changeTile(x, y, TILES[tile].work.into);
  const f = spawnFurniture(world, x, y, tile, owner, hp, items);
  Furniture.lock[f] = lock; // cerrajería: el cofre arrastrado sigue cerrado con llave
  return f;
}
// Cada tick: el mueble que nadie arrastra vuelve a ser tile donde quedó, con su dueño, su integridad y su contenido.
function settleFurniture() {
  for (const f of [...query(world, [Furniture])]) {
    if (isDragged(world, f)) continue;
    const x = Position.x[f], y = Position.y[f], tile = Furniture.tile[f], items = Furniture.items[f], owner = Furniture.owner[f], hp = Furniture.hp[f], lock = Furniture.lock[f];
    despawn(f);
    place(x, y, tile, owner);
    if (lock) setLock(x, y, lock);
    if (TILES[tile].chest && items.length) {
      chestAt(x, y).push(...items);
      db.groundItems(items.map((i) => i.id), x, y);
    }
    if (hp !== null) setIntegrity(x, y, hp);
  }
}

// Guarda la posición del vehículo v (todas sus piezas: la carreta, las embarcaciones).
function saveVehicle(v) {
  const m = mainOf(v);
  if (Vehicle.id[m]) db.moveVehicle(Vehicle.id[m], Position.x[m], Position.y[m], piecesOf(world, m).slice(1).map((p) => [Position.x[p], Position.y[p]]));
}

// Tiende la trampa `kind` (tile N/H) en (x, y): guarda el agua que tapa para devolverla al revisarla.
function setTrap(x, y, kind) {
  const under = TILES[tileAt(x, y)].trap ? traps.get(`${x},${y}`)?.under ?? 'l' : tileAt(x, y), since = Date.now();
  traps.set(`${x},${y}`, { kind, under, since });
  db.setTrap(x, y, kind, under, since);
  changeTile(x, y, kind);
}

// Revisar una trampa (evento trapCheck de workSystem): lo atrapado (trapHaul) y la trampa van al jugador, los peces se
// descuentan de la ecología y el agua de debajo vuelve.
function checkTrap(ev, now) {
  const k = `${ev.x},${ev.y}`, t = traps.get(k);
  if (!t) return;
  traps.delete(k);
  db.deleteTrap(ev.x, ev.y);
  changeTile(ev.x, ev.y, t.under);
  const haul = trapHaul(t.kind, t.under, ev.x, ev.y, (now - t.since) / 60_000, (cx, cy) => ecology.area(cx, cy, now));
  for (const kind of haul.kills) ecology.kill(haul.cx, haul.cy, kind, now);
  if (!entityExists(world, ev.a) || !hasComponent(world, ev.a, Player)) return;
  for (const [base, qty] of Object.entries(haul.got)) giveOrDrop(ev.a, base, qty);
  giveOrDrop(ev.a, TRAPS[t.kind].item, 1);
  handleEvents([{ type: 'trapHaul', a: ev.a, trap: TRAPS[t.kind].item, got: haul.got, mins: Math.round((now - t.since) / 60_000), private: true }]);
}

// Enciende (o aviva) la fogata de (x, y): tile F que arde FIRE_MS.
function lightFire(x, y) {
  const until = Date.now() + FIRE_MS;
  if (tileAt(x, y) !== 'F') changeTile(x, y, 'F');
  fires.set(`${x},${y}`, until);
  db.setFire(x, y, until);
}

// Lo perecedero (`rotMin` en ITEMS: carne, cadáveres) se pudre a los rotMin minutos de creado (`items.born`), en el
// suelo y en el inventario: cada 10 s se revisan montones e inventarios. `rotting` cachea la edad (id → born).
let rotAt = 0;
function bornOf(id, now) {
  if (!rotting.has(id)) {
    let born = db.getBorn(id);
    if (born === null) db.setBorn(id, (born = now)); // objeto viejo sin fecha: cuenta desde ahora
    rotting.set(id, born);
  }
  return rotting.get(id);
}
const rotten = (it, now) => ITEMS[it.base]?.rotMin && now - bornOf(it.id, now) >= ITEMS[it.base].rotMin * 60_000;
function rot(now) {
  if (now < rotAt) return;
  rotAt = now + 10_000;
  const seen = new Set();
  for (const pile of query(world, [Pile])) {
    for (const it of Pile.items[pile]) if (ITEMS[it.base]?.rotMin) seen.add(it.id);
    const gone = Pile.items[pile].filter((it) => rotten(it, now)).map((it) => it.id);
    if (!gone.length) continue;
    const empties = Pile.items[pile].filter((it) => gone.includes(it.id) && ITEMS[it.base].empty).map((it) => ITEMS[it.base].empty);
    takeFromPile(world, pile, gone);
    for (const id of gone) db.deleteItem(id);
    const x = Position.x[pile], y = Position.y[pile];
    if (empties.length) addToPile(world, x, y, empties.map((base) => ({ id: db.createItem(null, base, { x, y }), base, qty: 1 }))); // fase 7: la leche agria deja el odre
    else if (!Pile.items[pile].length) despawn(pile);
  }
  for (const eid of query(world, [Player, Inventory])) {
    for (const it of Inventory.items[eid]) if (ITEMS[it.base]?.rotMin) seen.add(it.id);
    const gone = Inventory.items[eid].filter((it) => rotten(it, now));
    if (!gone.length) continue;
    Inventory.items[eid] = Inventory.items[eid].filter((it) => !gone.includes(it));
    for (const it of gone) db.deleteItem(it.id);
    for (const it of gone) if (ITEMS[it.base].empty) giveOrDrop(eid, ITEMS[it.base].empty, 1); // fase 7: se agria la leche, queda el odre
    log(eid, 'warn', `Se te pudre: ${names(gone)}.`);
    world.dirtySelf.add(eid);
  }
  for (const [k, list] of chests) { // lo guardado en un cofre también se pudre
    for (const it of list) if (ITEMS[it.base]?.rotMin) seen.add(it.id);
    const gone = list.filter((it) => rotten(it, now));
    if (!gone.length) continue;
    chests.set(k, list.filter((it) => !gone.includes(it)));
    for (const it of gone) db.deleteItem(it.id);
  }
  for (const v of query(world, [Vehicle])) { // y lo que va en un vehículo
    for (const it of Vehicle.items[v]) if (ITEMS[it.base]?.rotMin) seen.add(it.id);
    const gone = Vehicle.items[v].filter((it) => rotten(it, now));
    if (!gone.length) continue;
    Vehicle.items[v] = Vehicle.items[v].filter((it) => !gone.includes(it));
    for (const it of gone) db.deleteItem(it.id);
    cargoChanged(v);
  }
  for (const c of query(world, [Creature])) { // lo que va en las alforjas de una mascota (fase 4) también
    const bag = Creature.bag[c];
    if (!bag?.length) continue;
    for (const it of bag) if (ITEMS[it.base]?.rotMin) seen.add(it.id);
    const gone = bag.filter((it) => rotten(it, now));
    if (!gone.length) continue;
    Creature.bag[c] = bag.filter((it) => !gone.includes(it));
    for (const it of gone) db.deleteItem(it.id);
  }
  for (const id of rotting.keys()) if (!seen.has(id)) rotting.delete(id); // comido, gastado o borrado
}

// Campamento (fauna, fase 5; supervivencia, fase 1): descansando junto a una fogata, una cama o un saco de dormir, con hambre o con sed el
// personaje come y bebe solo lo que lleva (MEALS y DRINKS de hunting.js, en ese orden: lo asado antes que lo crudo, que
// puede contagiar la fiebre). Sin hambre ni sed el descanso cura más rápido (regenSystem: REST_MULT × comodidad); con hambre o sed
// no cura. stats.campWarned: ya se le avisó que no lleva qué comer o beber (hasta que se le pase).
let campAt = 0;
function camp(now) {
  if (now < campAt) return;
  campAt = now + 1000;
  const events = [];
  for (const eid of query(world, [Player, Resting])) {
    const s = Actor.stats[eid], first = (list) => list.map((b) => vessels(eid, (i) => i.base === b)[0]).find(Boolean);
    const food = needState(s.hunger) >= 1 && first(MEALS), drink = needState(s.thirst) >= 1 && first(DRINKS);
    if (food || drink) eatMeal(eid, food || drink, now, events);
    else if (needy(s) && !s.campWarned) {
      s.campWarned = true;
      log(eid, 'warn', needState(s.hunger) >= 1
        ? 'Tienes hambre y no llevas comida: así el descanso no cura. Asa carne o pescado en la fogata (C) y llévalo.'
        : 'Tienes sed y no llevas agua: así el descanso no cura. Bebe en un río, un lago o una fuente y llena tu odre.');
    }
    if (!needy(s)) s.campWarned = false;
  }
  handleEvents(events);
}

// Come o bebe una ración del objeto `item` de su inventario (`food`/`water` de items.js): baja el hambre y la sed (setNeed); de
// un odre o balde bebe un trago (sip) y lo crudo puede contagiar la fiebre. La usan el campamento (come solo) y la acción
// comer/beber de la ficha.
function eatMeal(eid, item, now, events) {
  const s = Actor.stats[eid], base = item.base, it = ITEMS[base], left = it.holds && !item.bar ? fillOf(world, item) - 1 : null;
  if (item.bar) {} // fase 7: un trago servido en la taberna (no sale de un recipiente tuyo)
  else if (it.holds) sip(eid, item);
  else consume(eid, { [base]: 1 });
  if (it.food) setNeed(world, eid, 'hunger', s.hunger - it.food, events);
  if (it.water) setNeed(world, eid, 'thirst', s.thirst - it.water, events);
  const ev = { type: 'meal', a: eid, base, sip: it.holds ? LIQUIDS[it.holds].name : null, left, bar: !!item.bar, drink: !!it.drink, hunger: Math.floor(s.hunger), thirst: Math.floor(s.thirst), raw: !!it.raw, resting: hasComponent(world, eid, Resting), private: true };
  events.push(ev);
  if (it.raw) ev.sick = catchDisease(world, eid, 'fiebre', now, events);
  if (it.beer) drinkBeer(world, eid, now, events); // cocina y cerveza (fase 5): Fortaleza o ebrio
  world.dirtySelf.add(eid);
}

// Líquidos (supervivencia y agricultura, fase 7; LIQUIDS y VESSELS de rules/items.js): cada odre o balde lleno lleva los tragos
// que le quedan en world.fills (id → n; columna items.fill; sin entrada = lleno: fillOf de systems.js). No se apilan; al
// vaciarse vuelven a ser el recipiente vacío (que sí se apila).
const fills = (world.fills = new Map());
function noteFill(r) {
  if (r.fill !== null && r.fill !== undefined) fills.set(r.id, r.fill);
}
const withFill = (i) => (ITEMS[i.base]?.holds || ITEMS[i.base]?.uses ? { ...i, fill: fillOf(world, i) } : ITEMS[i.base]?.key ? { ...i, fill: fills.get(i.id) ?? null } : ITEMS[i.base]?.cat === 'luz' ? { ...i, fill: fillOf(world, i), lit: litItems.has(i.id) } : i); // para el cliente (luces: minutos de combustible y si está encendida)
// Cerrajería, fase 2: ¿el objeto está entero (sin entrada en world.fills)? Solo los enteros se apilan: una ganzúa gastada va
// suelta (pickWorn la separa de su pila) y no se junta con las nuevas.
const plain = (i) => !fills.has(i.id);
function setFill(it, n) {
  fills.set(it.id, n);
  db.setFill(it.id, n);
}
// Los objetos de eid que cumplen `test`; los odres y baldes, los menos llenos primero (se beben y se gastan antes).
const vessels = (eid, test) => Inventory.items[eid].filter(test).sort((a, b) => (ITEMS[a.base].holds ? fillOf(world, a) : 0) - (ITEMS[b.base].holds ? fillOf(world, b) : 0));
// Saca n tragos (los que tenga, como mucho) del odre o balde `it` de eid; si se vacía, queda el recipiente vacío.
function sip(eid, it, n = 1) {
  const left = fillOf(world, it) - n;
  if (left > 0) setFill(it, left);
  else {
    const inv = Inventory.items[eid];
    inv.splice(inv.indexOf(it), 1);
    db.deleteItem(it.id);
    fills.delete(it.id);
    giveOrDrop(eid, ITEMS[it.base].empty, 1);
  }
  world.dirtySelf.add(eid);
}
// Día y noche, fase 3: la luz que empuña cada jugador gasta combustible (world.fills: minutos de juego) cada LIGHT_MS
// (10 s = 2 minutos de juego), de día también. Agotada: la antorcha se consume y la lámpara queda vacía (se carga: `fuel`).
const LIGHT_MS = HOUR_MS / 30, LIGHT_MIN = 2;
const litItems = (world.litItems = new Set()); // ids de las luces encendidas (empuñar no enciende: handler `light`)
let lightAt = 0;
function lightTick(now) {
  if (now < lightAt) return;
  lightAt = now + LIGHT_MS;
  const events = [];
  for (const eid of query(world, [Player])) {
    const it = heldLight(world, eid);
    if (!it || !litItems.has(it.id) || fillOf(world, it) <= 0) continue;
    const left = Math.max(0, fillOf(world, it) - LIGHT_MIN);
    world.dirtySelf.add(eid);
    if (left > 0) { setFill(it, left); continue; }
    const torch = !ITEMS[it.base].refuel;
    litItems.delete(it.id);
    if (torch) {
      const inv = Inventory.items[eid];
      inv.splice(inv.indexOf(it), 1);
      db.deleteItem(it.id);
      fills.delete(it.id);
    } else setFill(it, 0);
    world.dirty.add(eid); // deja de alumbrar (entView.light)
    events.push({ type: 'lightOut', a: eid, name: ITEMS[it.base].name, torch, private: true });
  }
  for (const [k, l] of lights) { // fase 4: las colocadas que se quedaron sin combustible (la antorcha se consume)
    if (!l.until || l.until > now) continue;
    const [x, y] = k.split(',').map(Number), torch = !ITEMS[l.kind].refuel, o = charEid(l.owner);
    saveLight(x, y, torch ? null : { ...l, until: null, left: 0 });
    if (o !== undefined) events.push({ type: 'lampOut', a: o, name: ITEMS[l.kind].name, torch, at: [x, y], private: true });
  }
  handleEvents(events);
}

// Día y noche, fase 4: luces colocadas (capa como los barriles: no gasta ids de tile). "x,y" → {kind, left, until, owner}:
// kind = id del objeto (antorcha, lámpara); encendida, until = cuándo se apaga (ms; el combustible se cuenta desde ahí, sin
// escribir en la DB cada tick); apagada, left = minutos de juego que le quedan. owner = personaje que la colocó (avisos).
// world.lights es el mismo Map: litAt (systems.js) la cuenta como fuente de luz. Todo se enciende con pedernal y se apaga.
const lights = (world.lights = new Map());
const GAME_MIN = HOUR_MS / 60; // un minuto de juego en ms
const lampLeft = (l, now = Date.now()) => (l.until ? Math.max(0, Math.ceil((l.until - now) / GAME_MIN)) : l.left);
const lampView = (x, y, l) => [x, y, l.kind, l.until ? 1 : 0, lampLeft(l)];
function saveLight(x, y, l) {
  const k = `${x},${y}`;
  if (l) {
    lights.set(k, l);
    db.setLight(x, y, l);
  } else {
    lights.delete(k);
    db.deleteLight(x, y);
  }
  const ck = `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`, v = l ? lampView(x, y, l) : null;
  for (const [eid, vw] of views) if (vw.sent.has(ck)) send(sockets.get(eid), { t: 'lamp', x, y, v });
  for (const e of query(world, [Net, Position])) { // cambió la luz: a quién se ve cerca de ella (syncVisibility)
    if (Math.max(Math.abs(Position.x[e] - x), Math.abs(Position.y[e] - y)) <= MAX_LIGHT * 2) world.dirty.add(e);
  }
}
function lightsIn(cx, cy) {
  const out = [];
  for (const [k, l] of lights) {
    const [x, y] = k.split(',').map(Number);
    if (Math.floor(x / CHUNK) === cx && Math.floor(y / CHUNK) === cy) out.push(lampView(x, y, l));
  }
  return out;
}
// Se quedó sin muro o sin suelo: cae como objeto, con el combustible que le quedaba (apagada).
function dropLight(x, y) {
  const l = lights.get(`${x},${y}`), at = isWalkable(x, y) ? { x, y } : freeTileNear(world, x, y, 4) ?? { x, y };
  saveLight(x, y, null);
  const id = db.createItem(null, l.kind, at);
  setFill({ id }, lampLeft(l));
  addToPile(world, at.x, at.y, [{ id, base: l.kind, qty: 1 }]);
}
// La luz colocada en la casilla vecina {dx, dy} (o la propia).
function lightNear(eid, msg) {
  const x = Position.x[eid] + Math.sign(Number(msg.dx) || 0), y = Position.y[eid] + Math.sign(Number(msg.dy) || 0);
  const l = lights.get(`${x},${y}`);
  return l ? { x, y, l } : (log(eid, 'warn', 'Ahí no hay ninguna luz colocada.'), null);
}

// Gasta n tragos de `liquid` de los odres y baldes de eid (ya se comprobó que alcanzan: tragosIn).
function spendLiquid(eid, liquid, n) {
  for (const it of vessels(eid, (i) => ITEMS[i.base].holds === liquid)) {
    if (n <= 0) break;
    const take = Math.min(n, fillOf(world, it));
    sip(eid, it, take);
    n -= take;
  }
}

// Rebrote (genérico, campo `regrow` del `work` de un tile): "x,y" → {tile, into, at}, en la tabla `regrow`. Cada 10 s
// vuelve lo vencido si la casilla sigue siendo `into` (si no, se olvida: se construyó o cambió encima); si el tile que
// vuelve no se pisa (un árbol), espera a que no haya nadie ni montón encima.
const regrow = new Map();
let regrowAt = 0;
function regrowth(now) {
  if (now < regrowAt) return;
  regrowAt = now + 10_000;
  for (const [k, r] of regrow) {
    if (now < r.at) continue;
    const [x, y] = k.split(',').map(Number);
    if (tileAt(x, y) === r.into) {
      if (!TILES[r.tile].walkable && (world.occupancy.has(k) || world.piles.has(k))) continue; // ocupada: más tarde
      changeTile(x, y, r.tile);
    }
    regrow.delete(k);
    db.deleteRegrow(x, y);
  }
}

// Cultivos (supervivencia y agricultura, fase 3; rules/farming.js): "x,y" → {kind, grown, t, wet, irrigated, view} sobre un
// surco (tile FIELD), en la tabla `crops`. Crecen solo regados (`advance`); `cropTick` revisa cada CROP_TICK etapas (manda
// `crop` a quien tiene el chunk si cambió lo que se ve) y los que se secaron (sin agua DRY_MS: mueren). Cambiar el tile de
// debajo (changeTile) los borra. Lo que se ve: `cropView` → `chunks.crops` y el mensaje `crop`.
const crops = (world.crops = new Map()); // también lo lee la IA (animales que comen lo sembrado, fase 6)
let cropAt = 0;
// ¿Hay agua dulce (tile con `drink`) a ≤ IRRIGATE_R? Riego natural: el cultivo nunca pasa sed.
function irrigated(x, y) {
  for (let dy = -IRRIGATE_R; dy <= IRRIGATE_R; dy++) {
    for (let dx = -IRRIGATE_R; dx <= IRRIGATE_R; dx++) if (inBounds(x + dx, y + dy) && TILES[tileAt(x + dx, y + dy)]?.drink) return true;
  }
  return false;
}
// Manda lo que se ve del cultivo de (x, y) (null = ya no hay) a quien tiene su chunk, si cambió.
function sendCrop(x, y, now) {
  const k = `${x},${y}`, c = crops.get(k), v = c ? cropView(x, y, c, now) : null, j = JSON.stringify(v);
  if (c) {
    if (c.view === j) return;
    c.view = j;
  }
  const ck = `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`;
  for (const [eid, vw] of views) if (vw.sent.has(ck)) send(sockets.get(eid), { t: 'crop', x, y, v });
}
function saveCrop(x, y, c, now) {
  if (c) {
    crops.set(`${x},${y}`, c);
    db.setCrop(x, y, c);
  } else if (crops.delete(`${x},${y}`)) db.deleteCrop(x, y);
  sendCrop(x, y, now);
}
// Cultivos del chunk (cx, cy) para `chunks`.
function cropsIn(cx, cy, now) {
  const out = [];
  for (const [k, c] of crops) {
    const [x, y] = k.split(',').map(Number);
    if (Math.floor(x / CHUNK) === cx && Math.floor(y / CHUNK) === cy) {
      advance(c, now);
      out.push(cropView(x, y, c, now));
    }
  }
  return out;
}
function cropTick(now) {
  if (now < cropAt) return;
  cropAt = now + CROP_TICK;
  const wk = weatherKey(world, now), events = [];
  for (const [k, c] of crops) {
    const [x, y] = k.split(',').map(Number);
    advance(c, now);
    if (c.wk !== wk) { // clima, fase 4: una vez por clima, la lluvia riega y la nieve puede helar lo que no la aguanta
      c.wk = wk;
      const w = weatherAt(world, x, y, now);
      if (w === 'lluvia' && !c.irrigated) c.wet = Math.max(c.wet, now + WET_MS);
      if (w === 'nieve' && !CROPS[c.kind].hardy && stageOf(c) < 2 && Math.random() < FREEZE_CHANCE) {
        const owner = byUser.get(world.builds.get(k));
        if (owner !== undefined) events.push({ type: 'frost', a: owner, name: CROPS[c.kind].name, x, y, private: true });
        saveCrop(x, y, null, now);
        continue;
      }
      if (w === 'lluvia') db.setCrop(x, y, c);
    }
    if (withered(c, now)) saveCrop(x, y, null, now); // se secó: el surco queda vacío
    else sendCrop(x, y, now);
  }
  rainOnFires(now, wk, events);
  if (events.length) handleEvents(events);
}
// Barriles (supervivencia y agricultura, fase 7): "x,y" → {liquid, n, brew, until} sobre un barril (tile BARREL, o BREWING
// mientras fermenta), en la tabla `barrels`. Lleva un solo líquido, hasta BARREL_CAP tragos: se le echa lo de los odres y
// baldes (pour) y se llenan de él (draw); su dueño hace fermentar el agua en cerveza o hidromiel (brew, BREWS). barrelTick
// termina lo fermentado; cambiar el tile (desmontarlo) lo derrama (changeTile). Lo que se ve: chunks.barrels y `barrel`.
const barrels = new Map();
const BARREL = '}', BREWING = '<';
const barrelView = (x, y, b) => [x, y, b.liquid, b.n, b.brew ?? null, tavernLiquid(x, y) ? 1 : 0];
// Los barriles de la taberna (punto `barril_taberna` del plano): son del tabernero (sacar de ellos es robo) y cada uno lleva
// siempre su líquido (TAVERN_LIQUIDS, en el orden del plano). Los llena con los odres que le venden (sell) y vende de ellos
// por trago (handler tavern). tavernLiquid: el líquido del barril de la taberna en (x, y) o null; tavernBarrel: {x, y, b} del de `l`.
const TAVERN_LIQUIDS = ['cerveza', 'hidromiel'];
const tavernLiquid = (x, y) => TAVERN_LIQUIDS[townSpots(gameMap.town, 'barril_taberna').findIndex((p) => p.x === x && p.y === y)] ?? null;
function tavernBarrel(l) {
  const at = townSpots(gameMap.town, 'barril_taberna')[TAVERN_LIQUIDS.indexOf(l)];
  return at && tileAt(at.x, at.y) === BARREL ? { x: at.x, y: at.y, b: barrels.get(`${at.x},${at.y}`) ?? null } : null;
}
// Le vendes al tabernero (s: vendorAt) el odre o balde `it` de cerveza o hidromiel: si cabe en su barril, lo vacía ahí, se
// queda el recipiente vacío (a su cofre) y te paga el recipiente más tragoBuy por trago. false = no va al barril (no es de
// esas bebidas, el barril no está o no le cabe): se vende entero, como cualquier objeto (al cofre).
function sellToBarrel(eid, s, it) {
  const l = ITEMS[it.base].holds, at = TAVERN_LIQUIDS.includes(l) && tavernBarrel(l), n = at && fillOf(world, it);
  if (!at || (at.b?.n ?? 0) + n > BARREL_CAP) return false;
  const vessel = ITEMS[it.base].empty, total = (buyPrice(vessel) ?? 0) + tragoBuy(l) * n;
  if (chestPurse(s.list) < total) return log(eid, 'warn', `Al tabernero no le alcanza: tiene ${money(chestPurse(s.list))} y eso vale ${money(total)}.`), true;
  if (!room(s, vessel)) return log(eid, 'warn', 'El tabernero no tiene dónde guardar el recipiente: su cofre está lleno.'), true;
  Inventory.items[eid] = Inventory.items[eid].filter((i) => i !== it);
  db.deleteItem(it.id);
  fills.delete(it.id);
  putIn(s, vessel, 1);
  saveBarrel(at.x, at.y, { liquid: l, n: (at.b?.n ?? 0) + n });
  takeCoins(s.list, s.x, s.y, total);
  for (const [base, k] of coinsFor(total)) giveOrDrop(eid, base, k);
  world.dirtySelf.add(eid);
  const events = [{ type: 'sell', a: eid, b: s.v, bName: label(world, s.v), item: it.base, qty: 1, price: total, private: true }];
  tire(world, eid, FATIGUE.trade, events);
  handleEvents(events);
  sendShop(eid, s);
  return true;
}
function saveBarrel(x, y, b) {
  const k = `${x},${y}`;
  if (b?.n > 0) {
    barrels.set(k, b);
    db.setBarrel(x, y, b);
  } else {
    barrels.delete(k);
    db.deleteBarrel(x, y);
  }
  const ck = `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`, v = barrels.has(k) ? barrelView(x, y, b) : null;
  for (const [eid, vw] of views) if (vw.sent.has(ck)) send(sockets.get(eid), { t: 'barrel', x, y, v });
}
function barrelsIn(cx, cy) {
  const out = [];
  for (const [k, b] of barrels) {
    const [x, y] = k.split(',').map(Number);
    if (Math.floor(x / CHUNK) === cx && Math.floor(y / CHUNK) === cy) out.push(barrelView(x, y, b));
  }
  return out;
}
let barrelAt = 0;
function barrelTick(now) {
  if (now < barrelAt) return;
  barrelAt = now + CROP_TICK;
  for (const [k, b] of barrels) {
    if (!b.brew || now < b.until) continue;
    const [x, y] = k.split(',').map(Number);
    saveBarrel(x, y, { liquid: b.brew, n: b.n });
    changeTile(x, y, BARREL);
  }
}
// El barril de la casilla {dx, dy} de eid (vecina), o null (avisa). fermenting: también uno que fermenta.
function barrelNear(eid, msg, fermenting = false) {
  const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0), x = Position.x[eid] + dx, y = Position.y[eid] + dy, t = tileAt(x, y);
  if (t === BREWING && !fermenting) return log(eid, 'warn', 'Ese barril está fermentando: espera a que termine.'), null;
  if (t !== BARREL && t !== BREWING) return log(eid, 'warn', 'Ahí no hay un barril.'), null;
  return { x, y, b: barrels.get(`${x},${y}`) ?? null };
}
// Llena de `liquid` los odres y baldes de eid: primero los que ya tienen ese líquido a medias, después los vacíos; como mucho
// `max` tragos y lo que pueda cargar (TRAGO_LB lb por trago). Devuelve {n: tragos, k: recipientes, of: los que había}.
function fillVessels(eid, liquid, max) {
  const inv = Inventory.items[eid];
  let room = limits(Actor.stats[eid].ab.fue).heavy - weightOf(inv), n = 0, k = 0, of = 0;
  const take = (want) => Math.max(0, Math.min(want, max - n, Math.floor(room / TRAGO_LB)));
  for (const it of vessels(eid, (i) => ITEMS[i.base].holds === liquid && fillOf(world, i) < ITEMS[i.base].cap)) {
    of++;
    const t = take(ITEMS[it.base].cap - fillOf(world, it));
    if (!t) continue;
    setFill(it, fillOf(world, it) + t);
    n += t; k++; room -= t * TRAGO_LB;
  }
  for (const it of inv.filter((i) => ITEMS[i.base].vessel)) {
    for (let q = it.qty; q > 0; q--) {
      of++;
      const cap = ITEMS[it.base].vessel, t = take(cap);
      if (!t || (it.qty > 1 && inv.length >= INVENTORY_MAX)) continue; // el lleno va suelto: necesita una letra libre
      consume(eid, { [it.base]: 1 });
      const id = db.createItem(Player.charId[eid], filled(it.base, liquid));
      addToInventory(eid, [{ id, base: filled(it.base, liquid), qty: 1 }]);
      if (t < cap) setFill({ id }, t);
      n += t; k++; room -= t * TRAGO_LB;
    }
  }
  world.dirtySelf.add(eid);
  return { n, k, of };
}

// Clima, fase 4: al empezar a llover donde hay una fogata, se apaga, salvo que el jugador más cercano a REST_R la proteja
// (Supervivencia contra FIRE_DC; entrena). Una vez por clima (`fireWk`).
const fireWk = new Map();
function rainOnFires(now, wk, events) {
  for (const [k] of fires) {
    if (fireWk.get(k) === wk) continue;
    fireWk.set(k, wk);
    const [x, y] = k.split(',').map(Number);
    if (weatherAt(world, x, y, now) !== 'lluvia') continue;
    let near = -1, best = Infinity;
    for (const eid of byUser.values()) {
      const d = Math.max(Math.abs(Position.x[eid] - x), Math.abs(Position.y[eid] - y));
      if (d <= REST_R && d < best && !hasComponent(world, eid, Ghost)) [near, best] = [eid, d];
    }
    if (near < 0) {
      fires.set(k, now); // nadie la cuida: burnOut la apaga
      continue;
    }
    const ev = guardFire(world, near, x, y);
    events.push(...ev);
    if (!ev[0].ok) fires.set(k, now);
  }
  for (const k of fireWk.keys()) if (!fires.has(k)) fireWk.delete(k);
}
// Riega (x, y) hasta now + WET_MS si hay un cultivo (lo usan el odre y, en la fase 4, la lluvia). Devuelve si regó algo.
function waterCrop(x, y, now) {
  const c = crops.get(`${x},${y}`);
  if (!c || c.irrigated) return false;
  advance(c, now);
  c.wet = now + WET_MS;
  saveCrop(x, y, c, now);
  return true;
}

// Ciudad de arranque (hoja de ruta de la ciudad): una vez por día de juego (y al arrancar) se repara sola. Lo dañado
// vuelve a estar entero y lo demolido o cambiado vuelve a ser lo del plano (world/town.js) con place(), que maneja los
// cofres y la integridad; una puerta abierta o cerrada se respeta. Lo que no se pisa espera si hay alguien o un montón
// encima (al día siguiente). Las ermitas (world/hermitage.js, muerte y resurrección, fase 2) se reparan igual. Devuelve
// cuántas casillas arregló (comando /reparar_ciudad).
let townRepairAt = 0;
function repairTown(now, force = false) {
  if (!force && now < townRepairAt) return 0;
  townRepairAt = now + DAY_MS;
  const plans = gameMap.hermits.map((h) => [h, HERMIT_W, HERMIT_H, hermitTile]);
  if (gameMap.town) { const { w, h } = townSize(gameMap.town); plans.push([gameMap.town, w, h, townTile]); }
  let fixed = 0;
  for (const [o, w, h, tileOf] of plans) fixed += repairPlan(o, w, h, tileOf);
  townLocks(); // cerrajería, fase 3: `place` borra la cerradura de lo que repuso
  return fixed;
}
// Cerrajería, fase 3: las cerraduras de la ciudad (decisión del usuario: escalonadas por grado). Punto del plano → nivel; el
// dueño (quien lleva la llave y la tranca): el vendedor de su cofre; el alguacil, su cofre, el depósito y las celdas.
const TOWN_LOCKS = { cofre_tabernero: 3, cofre_herrero: 3, cofre_carpintero: 3, cofre_curtidor: 3, cofre_alguacil: 4, deposito: 4, puerta_celda: 4 };
const lockOwnerKind = (spot) => (spot.startsWith('cofre_') ? spot.slice(6) : 'alguacil');
// Las cerraduras de la ciudad: [{k: "x,y", x, y, lvl, kind}] (solo las casillas cuyo tile lleva cerradura).
const townLockSpots = () => (!gameMap.town ? [] : Object.entries(TOWN_LOCKS).flatMap(([spot, lvl]) => townSpots(gameMap.town, spot)
  .filter((p) => TILES[tileAt(p.x, p.y)]?.lock).map((p) => ({ k: `${p.x},${p.y}`, x: p.x, y: p.y, lvl, kind: lockOwnerKind(spot) }))));
// Pone las que faltan (mundos ya generados, o repuestas por repairTown); relock: además tranca las forzadas y cambia las que
// perdieron su llave (world.keysStolen: la robaron; la llave robada deja de servir). Una vez por día (townDay).
function townLocks(relock = false) {
  for (const p of townLockSpots()) {
    const l = locks.get(p.k), stolen = world.keysStolen.has(p.k);
    if (!l) setLock(p.x, p.y, { lvl: p.lvl, code: newCode() });
    else if (relock && (stolen || l.loose)) setLock(p.x, p.y, { lvl: l.lvl, code: stolen ? newCode() : l.code });
  }
  if (relock) {
    world.keysStolen.clear();
    world.keysTaken.clear(); // cada NPC vuelve a llevar sus llaves (las nuevas)
  }
}
// Lo que lleva encima el NPC e (lo que se le puede robar, decisión del usuario): objetos {id, base, qty}. Hoy, sus llaves (id = la
// casilla "x,y" de su cerradura): todas las de su tipo menos las que le robaron hoy. Punto de extensión: lo que lleve otro NPC
// (una bolsa, herramientas) se suma aquí, y `steal` (game.js) decide qué recibe el ladrón por su `base`.
const npcCarry = (e) => {
  const kind = Creature.kind[e], taken = world.keysTaken.get(e);
  return townLockSpots().filter((p) => p.kind === kind && !taken?.has(p.k)).map((p) => ({ id: p.k, base: 'llave', qty: 1 }));
};
// El dueño tranca su cerradura forzada si está vivo, a ≤ RELOCK_R de ella y no está ocupado (prisons, cada segundo).
const RELOCK_R = 3;
function ownersRelock() {
  for (const p of townLockSpots()) {
    const l = locks.get(p.k), e = vendors.get(p.kind);
    if (!l?.loose || e === undefined || !alive(e) || Creature.kind[e] !== p.kind || isBusy(world, e)) continue;
    if (Math.max(Math.abs(Position.x[e] - p.x), Math.abs(Position.y[e] - p.y)) > RELOCK_R) continue;
    setLock(p.x, p.y, { ...l, loose: false });
    handleEvents([{ type: 'relock', a: e, aName: label(world, e), npc: true, what: TILES[tileAt(p.x, p.y)].name, lock: lockName(l.lvl), at: [p.x, p.y] }]);
  }
}
function repairPlan(o, w, h, tileOf) {
  let fixed = 0;
  for (let y = o.y; y < o.y + h; y++) {
    for (let x = o.x; x < o.x + w; x++) {
      const k = `${x},${y}`, want = tileOf(o, x, y), t = tileAt(x, y);
      if (!want) continue; // lo transparente del puerto (ciudad costera): terreno, no ciudad
      if (t !== want && TILES[want].door !== t) {
        if (!TILES[want].walkable && (world.occupancy.has(k) || world.piles.has(k))) continue;
        place(x, y, want);
        fixed++;
      } else if (world.integrity.has(k)) {
        setIntegrity(x, y, null);
        fixed++;
      }
    }
  }
  return fixed;
}

// Vendedores de la ciudad (fase 3, rules/shops.js): uno por puesto del plano (su clave de CREATURES = el nombre del punto),
// no se guardan (como la fauna) y una vez por día de juego (y al arrancar) reaparece el que murió y la ciudad le repone el
// cofre hasta el cupo de cada artículo. `vendors` = clave → eid (se comprueba que siga vivo y sea el mismo: los eid se reciclan).
const vendors = new Map();
// Vida de los NPC, fase 2: cuántas veces murió cada puesto (en memoria). Su nombre sale del puesto y de esto (`personFor`): el
// mismo herrero tras reiniciar el servidor; si muere, el que aparece al día siguiente es otra persona.
const deaths = new Map();
let vendorDayAt = 0;
function townDay(now, force = false) {
  const town = gameMap.town;
  if (!town || (!force && now < vendorDayAt)) return 0;
  vendorDayAt = now + DAY_MS;
  let made = 0;
  // Vendedores (clave = su tipo) y guardias (fase 4: `guardia0`, `guardia1`…, uno por punto `guardia` del plano).
  const posts = [...Object.keys(SHOPS).map((kind) => [kind, kind, townSpots(town, kind)[0]]),
    ...townSpots(town, 'guardia').map((at, i) => [`guardia${i}`, 'guardia', at]), ['bardo', 'bardo', townSpots(town, 'bardo')[0]],
    ['sacerdote', 'sacerdote', townSpots(town, 'sacerdote')[0]]]; // supervivencia, fase 2: el sacerdote del templo
  for (const [id, kind, at] of posts) {
    const e = vendors.get(id);
    if (at && (e === undefined || !entityExists(world, e) || !hasComponent(world, e, Creature) || Creature.kind[e] !== kind)) {
      const pos = isOccupied(world, at.x, at.y) ? spawnSpot(world, kind, at.x, at.y, 4) : at;
      if (pos) {
        const c = spawnCreature(world, kind, pos.x, pos.y);
        if (e !== undefined) deaths.set(id, (deaths.get(id) ?? 0) + 1); // había uno y ya no está: murió
        const who = personFor(`${id}:${deaths.get(id) ?? 0}`);
        Creature.sex[c] = who.sex;
        setNick(world, c, who.name);
        Creature.homeX[c] = at.x; // su puesto, aunque aparezca al lado
        Creature.homeY[c] = at.y;
        vendors.set(id, c);
        if (CREATURES[kind].bard || CREATURES[kind].priest) (world.purses ??= new Map()).set(c, PURSE_PC / 5); // fase 6: la bolsa del bardo (en memoria); y la del sacerdote
        made++;
      }
    }
  }
  for (const kind of Object.keys(SHOPS)) restock(kind);
  townLocks(true); // cerrajería, fase 3: la ciudad tranca lo forzado y cambia las cerraduras de las llaves robadas
  return made + townHunter(town);
}
// Vida de los NPC, fase 6: rumores del bardo. `rumors` = los últimos RUMOR_MAX hechos notables {text, at} (en memoria: se pierden
// al reiniciar); `rumorOf(ev)` dice si un evento lo es (RUMOR de rules/rumors.js); `bardLine` elige qué canta: un hecho de los
// últimos RUMOR_DAYS días (la mitad de las veces), una pista del mundo (`worldHint`) o una canción fija.
const rumors = [];
function rumorOf(ev) {
  const pl = (e) => e >= 0 && entityExists(world, e) && hasComponent(world, e, Player), crime = (c) => (c === 'agresion' ? 'agresión' : c);
  const info = ev.creature && ev.b >= 0 && entityExists(world, ev.b) && hasComponent(world, ev.b, Creature) ? CREATURES[Creature.kind[ev.b]] : null;
  if (ev.type === 'death' && !ev.creature && pl(ev.b)) return RUMOR.death({ who: Player.name[ev.b], by: ev.aName ?? 'alguien' });
  if (ev.type === 'death' && info && !info.npc && pl(ev.a) && info.cr >= 2) return RUMOR.hunt({ who: Player.name[ev.a], what: info.name });
  if (ev.type === 'wanted' && pl(ev.a)) return RUMOR.wanted({ who: Player.name[ev.a], crime: crime(ev.crime) });
  if (ev.type === 'arrest' && pl(ev.b)) return RUMOR.arrest({ who: Player.name[ev.b] });
  if (ev.type === 'jailBreak' && ev.ok && pl(ev.a)) return RUMOR.jailBreak({ who: Player.name[ev.a] });
  if (ev.type === 'level' && pl(ev.a) && ev.level >= 3) return RUMOR.level({ who: Player.name[ev.a] });
  return null;
}
// La especie que más abunda en un área al azar a 1-2 chunks de la ciudad (ecología), con su dirección, o null.
const DIRS = ['este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste', 'norte', 'noreste'];
function worldHint(now) {
  const town = gameMap.town;
  if (!town) return null;
  const ts = townSize(town), tx = town.x + ts.w / 2, ty = town.y + ts.h / 2;
  const dx = Math.floor(Math.random() * 5) - 2, dy = Math.floor(Math.random() * 5) - 2;
  if (!dx && !dy) return null;
  const cx = Math.floor(tx / CHUNK) + dx, cy = Math.floor(ty / CHUNK) + dy;
  if (!inBounds(cx * CHUNK, cy * CHUNK)) return null;
  const [kind] = Object.entries(ecology.area(cx, cy, now).n)
    .filter(([k, n]) => n >= 2 && CREATURES[k] && !CREATURES[k].bait && !CREATURES[k].npc && !CREATURES[k].traits.includes('acuatico'))
    .sort((a, b) => b[1] - a[1])[0] ?? [];
  if (!kind) return null;
  return hint(DIRS[(Math.round(Math.atan2((cy + 0.5) * CHUNK - ty, (cx + 0.5) * CHUNK - tx) / (Math.PI / 4)) + 8) % 8], CREATURES[kind].name);
}
function bardLine(now) {
  const fresh = rumors.filter((r) => now - r.at < RUMOR_DAYS * DAY_MS), roll = Math.random();
  if (fresh.length && roll < 0.5) return pick(fresh).text;
  return (roll < 0.8 && worldHint(now)) || pick(SONGS);
}

// Vida de los NPC, fase 4: el cazador y su perro (con las alforjas) aparecen en la taberna si faltan. Sin puesto ni cofre: su
// estado vive en world.hunters (eid → {dog, bag: [{base, qty}] (en las alforjas, en memoria), purse (pc), corpse, until, plan,
// sold, spot, spotAt}); world.dogs: perro → cazador. No se guardan: al reiniciar vuelven con la bolsa inicial (PURSE_PC / 5).
function townHunter(town) {
  const [at] = townSpots(town, 'tabernero');
  if (!at) return 0;
  world.hunters ??= new Map();
  world.dogs ??= new Map();
  const alive = (id, kind, map) => {
    const e = vendors.get(id);
    return e !== undefined && entityExists(world, e) && hasComponent(world, e, Creature) && Creature.kind[e] === kind && map.has(e) ? e : -1;
  };
  const born = (id, kind) => {
    const pos = spawnSpot(world, kind, at.x, at.y, 4);
    if (!pos) return -1;
    if (vendors.has(id)) deaths.set(id, (deaths.get(id) ?? 0) + 1);
    const e = spawnCreature(world, kind, pos.x, pos.y);
    Creature.homeX[e] = at.x;
    Creature.homeY[e] = at.y;
    vendors.set(id, e);
    return e;
  };
  let made = 0, c = alive('cazador', 'cazador', world.hunters), d = alive('perro_cazador', 'perro', world.dogs);
  if (c < 0 && (c = born('cazador', 'cazador')) >= 0) {
    const who = personFor(`cazador:${deaths.get('cazador') ?? 0}`);
    Creature.sex[c] = who.sex;
    setNick(world, c, who.name);
    world.hunters.set(c, { dog: -1, bag: [], purse: PURSE_PC / 5, corpse: null, until: 0, plan: null, sold: new Set(), spot: null, spotAt: 0 });
    made++;
  }
  if (c < 0) return made;
  if (d < 0 && (d = born('perro_cazador', 'perro')) >= 0) {
    setNick(world, d, dogFor(`perro:${deaths.get('perro_cazador') ?? 0}`));
    made++;
  }
  if (d >= 0) {
    world.dogs.set(d, c);
    world.hunters.get(c).dog = d;
  }
  return made;
}
// Planificación del cazador (en npcPlans): sale a cazar si la taberna tiene menos de HUNT_WANT de comida (o con /cazar); vuelve
// a vender cuando las alforjas están casi llenas o lo que trae ya alcanza, parando en cada vendedor de HUNT_SELL que le compre
// algo y tenga monedas. Sin perro no caza (no tiene dónde llevar la carga).
function hunterPlan(c, h) {
  if (h.dog >= 0 && world.dogs?.get(h.dog) !== c) h.dog = -1;
  const inn = vendorChest('tabernero'), cap = h.dog >= 0 ? packLb(CREATURES.perro) * 0.8 : 0, lb = weightOf(h.bag);
  const food = inn ? inn.list.reduce((t, i) => t + (ITEMS[i.base].food && !ITEMS[i.base].holds ? i.qty : 0), 0) : HUNT_WANT; // los odres de bebida no son platos
  const meat = h.bag.reduce((t, i) => t + (buys('tabernero', i.base) ? i.qty : 0), 0);
  const enough = food + meat >= HUNT_WANT && !h.force;
  if (h.bag.length && (lb >= cap || enough)) {
    const to = HUNT_SELL.find((v) => {
      const ch = !h.sold.has(v) && vendorChest(v);
      return ch && chestPurse(ch.list) > 0 && h.bag.some((i) => buys(v, i.base));
    });
    const [post] = to ? townSpots(gameMap.town, to) : [];
    if (post) return (h.plan = { sell: to, x: post.x, y: post.y });
  }
  h.sold.clear();
  if (lb >= cap) h.force = false;
  h.plan = !enough && lb < cap ? 'hunt' : null;
}
// Terminó de despiezar: el cadáver se va y lo obtenido va a las alforjas mientras quepa (lo demás queda en el suelo).
function hunterButcher(ev) {
  const h = world.hunters?.get(ev.a), cp = h?.corpse;
  if (!cp) return (ev.failed = true);
  h.corpse = null;
  const pile = pileAt(world, cp.x, cp.y);
  if (pile === undefined || !Pile.items[pile]?.some((i) => i.id === cp.id)) return (ev.failed = true); // se lo llevaron
  takeFromPile(world, pile, [cp.id]);
  if (!Pile.items[pile].length) despawn(pile);
  db.deleteItem(cp.id);
  const cap = h.dog >= 0 ? packLb(CREATURES.perro) : 0, left = [];
  ev.got = [];
  for (const [base, qty] of Object.entries(butcherYields(CREATURES[cp.kind]))) {
    if (qty <= 0) continue;
    if (weightOf([...h.bag, { base, qty }]) > cap) left.push({ id: db.createItem(null, base, { x: cp.x, y: cp.y, qty }), base, qty });
    else {
      const same = h.bag.find((i) => i.base === base);
      if (same) same.qty += qty;
      else h.bag.push({ base, qty });
      ev.got.push([base, qty]);
    }
  }
  if (left.length) addToPile(world, cp.x, cp.y, left);
}
// En el puesto de `ev.to`: le vende todo lo que le compre, a buyPrice, mientras le alcancen las monedas (de su cofre a la bolsa).
function hunterSell(ev) {
  const h = world.hunters?.get(ev.a), ch = h && vendorChest(ev.to);
  if (!h) return;
  h.sold.add(ev.to);
  ev.sold = [];
  ev.pc = 0;
  if (!ch) return;
  for (const it of [...h.bag]) {
    const price = buyPrice(it.base);
    if (!buys(ev.to, it.base) || !price) continue;
    const n = Math.min(it.qty, Math.floor(chestPurse(ch.list) / price));
    if (n <= 0 || !room(ch, it.base, n)) continue;
    takeCoins(ch.list, ch.x, ch.y, n * price);
    putIn(ch, it.base, n);
    h.purse += n * price;
    ev.pc += n * price;
    ev.sold.push([it.base, n]);
    if (!(it.qty -= n)) h.bag.splice(h.bag.indexOf(it), 1);
  }
  const v = vendors.get(ev.to);
  ev.bName = v !== undefined && entityExists(world, v) && hasComponent(world, v, Creature) ? label(world, v) : `el ${ev.to}`;
}
// Murió el cazador (su bolsa y lo de las alforjas caen donde cayó) o su perro (las alforjas caen ahí).
function hunterDeath(ev) {
  const h = world.hunters?.get(ev.b), owner = world.dogs?.get(ev.b), hd = owner !== undefined && world.hunters?.get(owner);
  const load = h ? { bag: h.bag, pc: h.purse } : hd ? { bag: hd.bag, pc: 0 } : null;
  if (!load) return;
  const x = Position.x[ev.b], y = Position.y[ev.b];
  const got = [...load.bag.map(({ base, qty }) => [base, qty]), ...coinsFor(load.pc)]
    .map(([base, qty]) => ({ id: db.createItem(null, base, { x, y, qty }), base, qty }));
  if (got.length) addToPile(world, x, y, got);
  if (h) [h.bag, h.purse] = [[], 0];
  if (hd) [hd.bag, hd.dog] = [[], -1];
}
// Vida de los NPC: sueldo semanal del ayuntamiento (rules/shops.js: `salary`; crea las monedas, excepción del usuario). Una vez
// por WEEK_MS; la última paga queda en el record `sueldo_at` (sobrevive a los reinicios). Cobran los vendedores menos el
// tabernero y, por cada puesto de guardia, el cofre del garito. Devuelve el total pagado (comando /sueldo).
let payAt = null; // cuándo toca la próxima paga (se lee de la DB una sola vez)
function payroll(now, force = false) {
  const town = gameMap.town;
  payAt ??= db.getRecord('sueldo_at') + WEEK_MS;
  if (!town || (!force && now < payAt)) return 0;
  db.setRecord('sueldo_at', now);
  payAt = now + WEEK_MS;
  const pay = salary(), to = [...Object.keys(SHOPS).filter((k) => k !== 'tabernero'), ...townSpots(town, 'guardia').map(() => 'alguacil')];
  let total = 0;
  for (const kind of to) {
    const [at] = townSpots(town, `cofre_${kind}`);
    if (!at || !TILES[tileAt(at.x, at.y)]?.chest) continue; // el cofre cayó: esta semana no cobra
    addCoins(chestAt(at.x, at.y), at.x, at.y, pay);
    total += pay;
  }
  for (const c of world.purses?.keys() ?? []) { // vida de los NPC, fase 6: el bardo cobra en su bolsa
    world.purses.set(c, world.purses.get(c) + pay);
    total += pay;
  }
  return total;
}
// El cofre de un vendedor: {x, y, list} o null (el cofre cayó: la reparación diaria lo vuelve a poner).
function vendorChest(kind) {
  const [at] = townSpots(gameMap.town, `cofre_${kind}`);
  return at && TILES[tileAt(at.x, at.y)]?.chest ? { x: at.x, y: at.y, list: chestAt(at.x, at.y) } : null;
}
// Contenido de un cofre (vida de los NPC, fase 3): cuántos hay de `need` (grupos con `matches`), sacar n (borra o ajusta las
// filas) y poner n de `base` (se junta con su pila si se apila y no se pudre). `room`: ¿cabe `base` (pila existente o fila libre)?
const countIn = (list, need) => list.reduce((t, i) => t + (matches(i.base, need) ? i.qty : 0), 0);
function takeFrom(list, need, n) {
  for (const i of list.filter((it) => matches(it.base, need))) {
    if (n <= 0) break;
    const k = Math.min(n, i.qty);
    n -= k;
    if (k === i.qty) {
      list.splice(list.indexOf(i), 1);
      db.deleteItem(i.id);
    } else {
      i.qty -= k;
      db.setQty(i.id, i.qty);
    }
  }
}
function putIn(ch, base, n) {
  const it = ITEMS[base], same = it.stack && !it.rotMin && ch.list.find((i) => i.base === base && plain(i));
  if (same) {
    same.qty += n;
    db.setQty(same.id, same.qty);
  } else if (it.stack) ch.list.push({ id: db.createItem(null, base, { x: ch.x, y: ch.y, qty: n }), base, qty: n });
  else for (let k = 0; k < n; k++) ch.list.push({ id: db.createItem(null, base, { x: ch.x, y: ch.y }), base, qty: 1 });
}
const room = (ch, base, n = 1) => (ITEMS[base].stack && !ITEMS[base].rotMin && ch.list.some((i) => i.base === base && plain(i)))
  || ch.list.length + (ITEMS[base].stack ? 1 : n) <= CHEST_MAX;
// Una vez por mundo, el cofre de cada vendedor recibe su bolsa (fase 5, records `bolsa_<vendedor>`) y su material inicial
// (vida de los NPC, fase 3: STARTING, records `stock_<vendedor>`). Ya no se repone nada de la nada (decisión del usuario):
// lo fabrican ellos (`npcPlan`). Excepción temporal: la comida de la taberna se repone cada día hasta que el cazador (fase 4)
// la traiga.
function restock(kind) {
  const ch = vendorChest(kind);
  if (!ch) return;
  if (!db.getRecord(`bolsa_${kind}`)) { // el alguacil también (vida de los NPC): con esa bolsa la ciudad paga la comida de los guardias
    addCoins(ch.list, ch.x, ch.y, PURSE_PC);
    db.setRecord(`bolsa_${kind}`, 1);
  }
  if (STARTING[kind] && !db.getRecord(`stock_${kind}`)) {
    for (const [base, n] of Object.entries(STARTING[kind])) putIn(ch, base, n);
    db.setRecord(`stock_${kind}`, 1);
  }
}

// Vida de los NPC, fase 3: qué hace ahora el vendedor `kind` (eid c) para tener su stock (TARGETS de shops.js). Recorre lo que le
// falta; si lo fabrica él, baja por la receta hasta un paso que pueda hacer con lo que hay en su cofre (`stepFor`) y devuelve el
// trabajo {recipe, x, y, near, at, ms} para la regla `oficio`; si lo fabrica otro NPC, se lo compra ya (de cofre a cofre, a
// `buyPrice`). null = nada que hacer (o le falta materia prima: espera a que se la vendan).
const NPC_PLAN_MS = 5000;
let npcPlanAt = 0;
function npcPlans(now) {
  if (now < npcPlanAt || !gameMap.town) return;
  npcPlanAt = now + NPC_PLAN_MS;
  world.npcJobs ??= new Map();
  for (const [id, c] of vendors) {
    if (!TARGETS[id] || !entityExists(world, c) || !hasComponent(world, c, Creature) || Creature.kind[c] !== id) continue;
    if (world.npcJobs.has(c) || Creature.state[c] !== 'puesto' || hasComponent(world, c, Dying)) continue;
    const job = npcPlan(id, c);
    if (job) world.npcJobs.set(c, job);
  }
  for (const [c, h] of world.hunters ?? []) if (!h.corpse && !h.plan?.sell && !hasComponent(world, c, Dying)) hunterPlan(c, h);
}
function npcPlan(kind, c) {
  const ch = vendorChest(kind);
  if (!ch) return null;
  for (const [base, want] of TARGETS[kind]) {
    if (countIn(ch.list, base) >= want) continue;
    const job = stepFor(kind, c, ch, base, 1, 0);
    if (job) return job;
  }
  return null;
}
function stepFor(kind, c, ch, base, n, depth) {
  const key = MAKER[kind]?.[base];
  if (!key) return (npcBuy(kind, ch, base, n), null); // lo hace otro: se lo compra (si puede) y sigue con lo demás
  const r = RECIPES[key];
  if (!room(ch, base, r.qty ?? 1)) return null; // cofre lleno
  for (const [need, k] of Object.entries(r.needs)) {
    const have = countIn(ch.list, need);
    if (have >= k) continue;
    return depth < 4 ? stepFor(kind, c, ch, need, k - have, depth + 1) : null; // primero el material (lo hace él o lo compra)
  }
  const at = stationFor(r, Creature.homeX[c], Creature.homeY[c]);
  if (!at) return null; // sin la estación en la ciudad (no debería pasar)
  return { recipe: key, x: at.x, y: at.y, near: at.near, at: [at.x, at.y], ms: r.ms ?? ROUND_MS * 2, until: 0 };
}
// El vendedor `kind` le compra a quien lo fabrica n de `base` (lo que haya, si le alcanza la bolsa y le cabe).
function npcBuy(kind, ch, base, n) {
  const p = PRODUCER[base], from = p && vendorChest(p), price = buyPrice(base);
  if (!from || !price) return;
  n = Math.min(n, countIn(from.list, base), Math.floor(chestPurse(ch.list) / price));
  if (n <= 0 || !room(ch, base, n)) return;
  takeFrom(from.list, base, n);
  putIn(ch, base, n);
  takeCoins(ch.list, ch.x, ch.y, n * price);
  addCoins(from.list, from.x, from.y, n * price);
}
// Dónde se hace la receta `r` para quien tiene el puesto en (hx, hy): la estación de la ciudad más cercana (al lado: near 1; el
// hogar si pide fuego) o el propio puesto si no pide estación. Cacheado por receta y puesto.
const stations = new Map();
function stationFor(r, hx, hy) {
  if (!r.station && !r.fire) return { x: hx, y: hy, near: 0 };
  const k = `${r.item},${hx},${hy}`;
  if (stations.has(k)) return stations.get(k);
  const town = gameMap.town, ok = (t) => (r.station ? r.station.includes(t) : TILES[t]?.fire);
  let best = null, d = Infinity;
  const ts = townSize(town);
  for (let y = town.y; y < town.y + ts.h; y++) {
    for (let x = town.x; x < town.x + ts.w; x++) {
      const dd = Math.max(Math.abs(x - hx), Math.abs(y - hy));
      if (dd < d && ok(tileAt(x, y))) [best, d] = [{ x, y, near: 1 }, dd];
    }
  }
  stations.set(k, best);
  return best;
}
// Evento `npcCraft` (regla `oficio`): terminó la receta. Revalida (el cofre pudo cambiar mientras caminaba), gasta y guarda el
// producto en su cofre. Completa el evento con `item`/`qty` (o `failed`).
function npcCraft(ev) {
  const r = RECIPES[ev.recipe], ch = vendorChest(Creature.kind[ev.a]);
  if (!ch || Object.entries(r.needs).some(([need, k]) => countIn(ch.list, need) < k) || !room(ch, r.item, r.qty ?? 1)) return (ev.failed = true);
  for (const [need, k] of Object.entries(r.needs)) takeFrom(ch.list, need, k);
  putIn(ch, r.item, r.qty ?? 1);
  Object.assign(ev, { item: r.item, qty: r.qty ?? 1 });
}
// Vida de los NPC, fase 1 (evento `npcEat` de la regla `taberna`): el vendedor sentado en la taberna le compra al tabernero el
// plato más barato de su cofre, con las monedas de su propio cofre (el tabernero come de lo suyo, gratis; a los guardias se lo
// paga la ciudad, del cofre del garito: `cofre_alguacil`). Completa el evento:
// `item` si comió (hambre a 0), si no `why` ('comida' o 'bolsa') y queda esperando (estado `esperar_comida`).
function npcEat(ev) {
  const c = ev.a, kind = Creature.kind[c], chest = (k) => {
    const [at] = townSpots(gameMap.town, `cofre_${k}`);
    return at && TILES[tileAt(at.x, at.y)]?.chest ? { ...at, list: chestAt(at.x, at.y) } : null;
  };
  const inn = chest('tabernero');
  const it = inn?.list.filter((i) => ITEMS[i.base].food && !ITEMS[i.base].holds && salePrice(i.base)).sort((a, b) => salePrice(a.base) - salePrice(b.base))[0];
  const wait = (why) => { ev.why = why; Creature.state[c] = 'esperar_comida'; };
  if (!it) return wait('comida');
  const price = salePrice(it.base);
  const h = world.hunters?.get(c);
  if (h) { // vida de los NPC, fase 4: el cazador paga de su bolsa (no tiene cofre)
    if (h.purse < price) return wait('bolsa');
    h.purse -= price;
    addCoins(inn.list, inn.x, inn.y, price);
    ev.price = price;
  } else if (world.purses?.has(c)) { // fase 6: el bardo, de la suya (propinas y sueldo)
    if (world.purses.get(c) < price) return wait('bolsa');
    world.purses.set(c, world.purses.get(c) - price);
    addCoins(inn.list, inn.x, inn.y, price);
    ev.price = price;
  } else if (kind !== 'tabernero') {
    const own = chest(CREATURES[kind].guard ? 'alguacil' : kind);
    if (!own || chestPurse(own.list) < price) return wait('bolsa');
    takeCoins(own.list, own.x, own.y, price);
    addCoins(inn.list, inn.x, inn.y, price);
    ev.price = price;
  }
  if (it.qty > 1) {
    it.qty--;
    db.setQty(it.id, it.qty);
  } else {
    inn.list.splice(inn.list.indexOf(it), 1);
    db.deleteItem(it.id);
  }
  ev.item = it.base;
  Creature.hunger[c] = 0;
  Creature.state[c] = 'cenar';
}
// El vendedor vecino en {dx, dy} que está en su puesto y su cofre: {v, kind, x, y, list} o null (con aviso).
function vendorAt(eid, msg) {
  const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
  const v = world.occupancy.get(`${Position.x[eid] + dx},${Position.y[eid] + dy}`);
  const kind = v !== undefined && hasComponent(world, v, Creature) ? Creature.kind[v] : null;
  if ((!dx && !dy) || !SHOPS[kind] || !CREATURES[kind].npc) return log(eid, 'warn', 'No tienes a ningún vendedor al lado.'), null;
  if (!['puesto', 'oficio'].includes(Creature.state[v]) || Position.x[v] !== Creature.homeX[v] || Position.y[v] !== Creature.homeY[v]) return log(eid, 'warn', `El ${CREATURES[kind].name} no está atendiendo ahora.`), null;
  const [at] = townSpots(gameMap.town, `cofre_${kind}`);
  if (!at || !TILES[tileAt(at.x, at.y)]?.chest) return log(eid, 'warn', `El ${CREATURES[kind].name} no tiene dónde guardar su mercancía: hoy no vende.`), null;
  busyWith(v); // cerrajería, fase 3: comerciando (trade, buy, sell), casi no se da cuenta de nada
  return { v, kind, dx, dy, x: at.x, y: at.y, list: chestAt(at.x, at.y) };
}
// Cerrajería, fase 3 (decisión del usuario): el NPC que habla o comercia con un jugador está ocupado BUSY_MS (isBusy de systems.js:
// casi no nota un robo ni que fuercen una cerradura; tampoco tranca lo suyo).
const BUSY_MS = 10_000;
const busyWith = (e) => world.busy.set(e, Date.now() + BUSY_MS);
world.busy = new Map();
world.keysTaken = new Map(); // NPC → Set de "x,y" de las cerraduras cuya llave le robaron hoy
world.keysStolen = new Set(); // "x,y" de las cerraduras de la ciudad con una llave robada (townLocks las cambia al día siguiente)
// Vida de los NPC, fase 3: la materia prima con la que trabaja (NEEDS) no está a la venta, salvo que también la venda (SHOPS).
const forSale = (kind, base) => SHOPS[kind].includes(base) || ![...(NEEDS[kind] ?? [])].some((n) => matches(base, n));
// Lo que vende (su cofre, sin las monedas), lo que te compraría de tu inventario (fase 5) y su bolsa.
function sendShop(eid, s) {
  const items = s.list.filter((i) => forSale(s.kind, i.base)).map((i) => ({ id: i.id, base: i.base, qty: i.qty, price: salePrice(i.base) })).filter((i) => i.price);
  const wants = Inventory.items[eid].filter((i) => !i.equipped && buys(s.kind, i.base)).map((i) => ({ id: i.id, base: i.base, qty: i.qty, price: buyPrice(i.base) }));
  send(sockets.get(eid), { t: 'shop', dx: s.dx, dy: s.dy, name: Look.name[s.v], items, buys: wants, purse: chestPurse(s.list) });
}
// Monedas de un cofre (la bolsa de un vendedor, fase 5): cuánto suman, agregar (en las menos monedas, juntando pilas) y sacar
// (se juntan todas y vuelve el resto: como pay). Nunca crean ni destruyen valor salvo la bolsa inicial.
const chestPurse = (list) => list.reduce((t, i) => t + (ITEMS[i.base].coin ?? 0) * i.qty, 0);
function addCoins(list, x, y, pc) {
  for (const [base, n] of coinsFor(pc)) {
    const same = list.find((i) => i.base === base);
    if (same) {
      same.qty += n;
      db.setQty(same.id, same.qty);
    } else list.push({ id: db.createItem(null, base, { x, y, qty: n }), base, qty: n });
  }
}
function takeCoins(list, x, y, pc) {
  const have = chestPurse(list);
  for (const i of list.filter((it) => ITEMS[it.base].coin)) {
    db.deleteItem(i.id);
    list.splice(list.indexOf(i), 1);
  }
  addCoins(list, x, y, have - pc);
}
// Monedas que lleva (en pc) y pagar `pc`: se juntan todas y vuelve el cambio en las menos monedas posibles (coinsFor).
// Lo pagado va al cofre del vendedor (`to`). false si no alcanza.
const purse = (eid) => Inventory.items[eid].reduce((t, i) => t + (ITEMS[i.base].coin ?? 0) * i.qty, 0);
// to = {list, x, y}: el cofre del vendedor que cobra (fase 5: lo pagado va a su bolsa).
function pay(eid, pc, to = null) {
  const have = purse(eid);
  if (have < pc) return false;
  if (to) addCoins(to.list, to.x, to.y, pc);
  for (const i of Inventory.items[eid].filter((it) => ITEMS[it.base].coin)) db.deleteItem(i.id);
  Inventory.items[eid] = Inventory.items[eid].filter((it) => !ITEMS[it.base].coin);
  const change = coinsFor(have - pc).map(([base, qty]) => ({ id: db.createItem(Player.charId[eid], base, { qty }), base, qty }));
  addToInventory(eid, change);
  return true;
}

// ---------- Ciudad, fase 4: guardia y justicia ----------
// world.wanted: id de personaje → {crime, death} (buscados, en memoria; los guardias van por ellos con la regla `justicia`).
// Un crimen cuenta si lo ve un guardia (perceives, a su `perception`) o si la víctima es un NPC de la ciudad que lo ve (grita
// pidiendo auxilio solo); un jugador víctima puede pedir auxilio (tecla A) hasta AUXILIO_MS después. Robo y agresión: arresto
// (1 día de cárcel, JAIL_MS); asesinato y vandalismo (asedio de lo ajeno o de la ciudad): pena capital, y lo que llevaba va al
// cofre del garito (lo vende el alguacil). Atacar a un buscado o a quien te atacó hace poco (legítima defensa) no es crimen.
const CRIMES = { robo: false, agresion: false, fuga: false, asesinato: true, vandalismo: true }; // true = pena capital
const JAIL_MS = DAY_MS, AUXILIO_MS = 60_000, SELF_DEFENSE_MS = 60_000;
const lastCrime = new Map(); // id de personaje de la víctima → {culprit (id de personaje), crime, at}
const stolen = new Map();    // id de objeto robado → {char} (de un jugador) o {x, y} (de un cofre): vuelve al apresar al ladrón
const hits = new Map();      // `${a}>${b}` → ms del último ataque de a a b (legítima defensa; eids, se poda solo)
world.wanted = new Map();
const isGuard = (e) => e >= 0 && entityExists(world, e) && hasComponent(world, e, Creature) && !!CREATURES[Creature.kind[e]].guard;
const npcOf = (e) => hasComponent(world, e, Creature) && CREATURES[Creature.kind[e]].npc;
const alive = (e) => e >= 0 && entityExists(world, e) && hasComponent(world, e, Actor) && Actor.stats[e].hp > 0 && !hasComponent(world, e, Dying);
function seenByGuard(culprit) {
  return query(world, [Creature, Position]).some((g) => isGuard(g) && alive(g)
    && Math.max(Math.abs(Position.x[g] - Position.x[culprit]), Math.abs(Position.y[g] - Position.y[culprit])) <= CREATURES.guardia.perception
    && perceives(world, g, culprit));
}
// Lo buscan por `crime` (si no lo buscaban ya por lo mismo o algo peor). true si cambió.
function wantFor(culprit, crime) {
  const charId = Player.charId[culprit], w = world.wanted.get(charId), death = CRIMES[crime];
  if (w && (w.death || !death)) return false;
  world.wanted.set(charId, { crime, death });
  world.dirty.add(culprit);
  world.dirtySelf.add(culprit);
  handleEvents([{ type: 'wanted', a: culprit, aName: Look.name[culprit], crime, death }]);
  return true;
}
// culprit (jugador) cometió `kind` contra victim (o −1). Lo recuerda la víctima (auxilio) y, si lo vio la guardia o un NPC
// víctima que grita, pasa a buscado.
// seen = los que lo notaron (si el evento ya tiró Avistar: forzar); sin él, cualquier guardia que lo perciba.
function crime(culprit, kind, victim = -1, seen = null) {
  if (!hasComponent(world, culprit, Player) || hasComponent(world, culprit, Ghost)) return;
  if (victim >= 0 && hasComponent(world, victim, Player)) lastCrime.set(Player.charId[victim], { culprit: Player.charId[culprit], crime: kind, at: Date.now() });
  const cry = victim >= 0 && entityExists(world, victim) && npcOf(victim) && !isGuard(victim) && alive(victim) && perceives(world, victim, culprit);
  if (cry) handleEvents([{ type: 'cry', a: victim, aName: label(world, victim) }]);
  if (cry || (seen ? seen.some((g) => isGuard(g) && alive(g)) : seenByGuard(culprit))) wantFor(culprit, kind);
}
// ¿Está protegido b de a? Un jugador no buscado, un NPC de la ciudad o la mascota de otro (no buscado); no si b atacó a a hace
// poco (legítima defensa).
function protectedFrom(a, b) {
  if (a === b || b < 0 || !entityExists(world, b)) return false;
  if (Date.now() - (hits.get(`${b}>${a}`) ?? 0) < SELF_DEFENSE_MS) return false;
  if (hasComponent(world, b, Player)) return !world.wanted.has(Player.charId[b]);
  if (!hasComponent(world, b, Creature)) return false;
  if (npcOf(b)) return true;
  return Creature.owner[b] > 0 && Creature.owner[b] !== Player.charId[a] && !world.wanted.has(Creature.owner[b]);
}
// La víctima que puede pedir auxilio o gritar: el jugador, el dueño de la mascota (si está) o el NPC.
const victimOf = (b) => (hasComponent(world, b, Creature) && Creature.owner[b] ? charEid(Creature.owner[b]) ?? -1 : b);
// Los crímenes que hay en un evento (handleEvents, antes de aplicar su efecto).
function crimesOf(ev) {
  const player = (e) => e >= 0 && entityExists(world, e) && hasComponent(world, e, Player);
  if (ev.type === 'attack' && player(ev.a)) {
    if (hits.size > 2000) for (const [k, t] of hits) if (Date.now() - t > SELF_DEFENSE_MS) hits.delete(k);
    const guilty = protectedFrom(ev.a, ev.b); // antes de anotar el golpe
    hits.set(`${ev.a}>${ev.b}`, Date.now());
    if (guilty) crime(ev.a, 'agresion', victimOf(ev.b));
  } else if (ev.type === 'death' && player(ev.a) && protectedFrom(ev.a, ev.b)) {
    crime(ev.a, hasComponent(world, ev.b, Creature) && Creature.owner[ev.b] ? 'agresion' : 'asesinato', victimOf(ev.b));
  } else if (ev.type === 'demolish' && player(ev.a) && !isMine(world, ev.a, ev.x, ev.y)) crime(ev.a, 'vandalismo');
  else if ((ev.type === 'pick' || ev.type === 'pickFail') && player(ev.a) && inTownArea(ev.x, ev.y) && !isMine(world, ev.a, ev.x, ev.y)) crime(ev.a, 'robo', -1, ev.seen ?? []); // cerrajería, fase 2: forzar lo ajeno (solo si lo notó un guardia)
  else if (ev.type === 'steal' && player(ev.a)) crime(ev.a, 'robo', ev.noticed ? ev.b : -1); // la víctima solo grita o pide auxilio si lo notó
  else if (ev.type === 'cartGrab' && player(ev.a) && player(ev.b) && protectedFrom(ev.a, ev.b)) crime(ev.a, 'agresion', victimOf(ev.b)); // vehículos, fase 4: arrastrar a alguien
}
// Vendedor (eid vivo) cuyo cofre está en (x, y), o −1.
function vendorOfChest(x, y) {
  for (const kind of Object.keys(SHOPS)) {
    const [at] = townSpots(gameMap.town, `cofre_${kind}`), e = vendors.get(kind);
    if (at && at.x === x && at.y === y && e !== undefined && entityExists(world, e) && Creature.kind[e] === kind) return e;
  }
  return -1;
}
// Cárcel: a una celda libre por `ms` (se cierra su puerta); queda en stats.jailUntil (vuelve a la celda al reconectar). Las armas,
// la munición y las herramientas van al cofre de depósito de la casa de la guardia (stats.held: sus ids) para que no pueda pelear
// ni demoler la puerta; se devuelven al cumplir (releaseJail). false si no hay celda.
const CONFISCATED = new Set(['arma', 'municion', 'herramienta']);
// La puerta de la celda de (x, y): la `puerta_celda` más cercana a su entrada (ciudad costera: la ciudad rota).
const cellDoor = (x, y) => {
  const e = cellEntrance(x, y), d = (p) => Math.max(Math.abs(p.x - e.x), Math.abs(p.y - e.y));
  return e && townSpots(gameMap.town, 'puerta_celda').sort((p, q) => d(p) - d(q))[0];
};
function jail(eid, ms) {
  const cell = townSpots(gameMap.town, 'celda').find((c) => !isOccupied(world, c.x, c.y) || (Position.x[eid] === c.x && Position.y[eid] === c.y));
  if (!cell || !teleport(eid, cell.x, cell.y)) return false;
  for (const C of [CombatMode, AttackIntent, Sneaking, Hidden]) removeComponent(world, eid, C);
  const door = cellDoor(Position.x[eid], Position.y[eid]);
  if (door && TILES[tileAt(door.x, door.y)]?.door && TILES[tileAt(door.x, door.y)].walkable && !isOccupied(world, door.x, door.y)) {
    changeTile(door.x, door.y, TILES[tileAt(door.x, door.y)].door); // el guardia cierra la celda
  }
  const dl = door && locks.get(`${door.x},${door.y}`);
  if (dl?.loose) setLock(door.x, door.y, { ...dl, loose: false }); // cerrajería, fase 3: y la tranca (tiene la llave)
  const [box] = townSpots(gameMap.town, 'deposito'), held = Inventory.items[eid].filter((i) => CONFISCATED.has(ITEMS[i.base].cat));
  if (box && TILES[tileAt(box.x, box.y)]?.chest && held.length) {
    Inventory.items[eid] = Inventory.items[eid].filter((i) => !held.includes(i));
    db.groundItems(held.map((i) => i.id), box.x, box.y);
    chestAt(box.x, box.y).push(...held.map(({ id, base, qty }) => ({ id, base, qty })));
    Actor.stats[eid].held = [...(Actor.stats[eid].held ?? []), ...held.map((i) => i.id)];
    log(eid, 'warn', `La guardia te quita las armas y las herramientas (las guarda en el depósito hasta que salgas): ${names(held)}.`);
  }
  addComponent(world, eid, Jailed);
  Jailed.until[eid] = Actor.stats[eid].jailUntil = Date.now() + ms;
  Jailed.next[eid] = 0;
  db.saveStats(Player.charId[eid], Actor.stats[eid]);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  return true;
}
// Devuelve lo del depósito que sigue ahí (stats.held).
function giveBackHeld(eid) {
  const ids = new Set(Actor.stats[eid].held ?? []), [box] = townSpots(gameMap.town, 'deposito');
  delete Actor.stats[eid].held;
  if (!ids.size || !box) return;
  const list = chestAt(box.x, box.y), back = list.filter((i) => ids.has(i.id));
  if (!back.length) return;
  chests.set(`${box.x},${box.y}`, list.filter((i) => !ids.has(i.id)));
  addToInventory(eid, back);
  log(eid, 'info', `Te devuelven lo del depósito: ${names(back)}.`);
}
// Cumplió (un guardia vino a soltarlo, evento `release`) o /liberar (teleport = a la calle del portón). El guardia abre la puerta
// de la celda y la cierra cuando salió (openCells); mientras está abierta, otro preso de esa celda puede escaparse (fuga).
const openCells = new Map(); // "x,y" de la puerta → {p: eid que sale, at: ms}; se cierra cuando bajó de la puerta o en OPEN_MS
const OPEN_MS = 30_000;
function releaseJail(eid, toGate = false) {
  if (!hasComponent(world, eid, Jailed)) return false;
  removeComponent(world, eid, Jailed);
  delete Actor.stats[eid].jailUntil;
  world.releases?.delete(eid);
  giveBackHeld(eid);
  db.saveStats(Player.charId[eid], Actor.stats[eid]);
  const door = cellDoor(Position.x[eid], Position.y[eid]);
  if (toGate) {
    const [at] = townSpots(gameMap.town, 'aparicion');
    if (at) teleport(eid, at.x, at.y);
  } else if (door && TILES[tileAt(door.x, door.y)]?.door) {
    if (!TILES[tileAt(door.x, door.y)].walkable) changeTile(door.x, door.y, TILES[tileAt(door.x, door.y)].door);
    openCells.set(`${door.x},${door.y}`, { p: eid, at: Date.now() });
  }
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  return true;
}
// /liberar: también le quita los grilletes si un guardia lo lleva (si no, el guardia lo seguía llevando a la celda).
function freeJail(eid) {
  const cuffs = cuffed(eid);
  if (cuffs) freeLasso(world, eid, []);
  return releaseJail(eid, true) || cuffs;
}
// Cada segundo: el que cumplió pasa a la lista de los guardias (world.releases; si en RELEASE_WAIT nadie vino, o no hay guardias
// vivos, sale solo a la calle del portón), y las celdas abiertas se cierran cuando su preso ya salió.
const RELEASE_WAIT = 60_000;
world.releases = new Map();
let jailAt = 0;
function prisons(now) {
  if (now < jailAt) return;
  jailAt = now + 1000;
  ownersRelock(); // cerrajería, fase 3
  const guardsAlive = query(world, [Creature]).some((g) => isGuard(g) && alive(g));
  for (const p of query(world, [Player, Jailed])) {
    if (now < Jailed.until[p]) continue;
    if (!world.releases.has(p)) {
      world.releases.set(p, now);
      log(p, 'info', 'Cumpliste tu condena: un guardia viene a abrirte la celda.');
    }
    if (!guardsAlive || now - world.releases.get(p) > RELEASE_WAIT) {
      if (releaseJail(p, true)) handleEvents([{ type: 'freed', a: p, aName: Look.name[p] }]);
    }
  }
  for (const [k, { p, at }] of openCells) {
    const [x, y] = k.split(',').map(Number), out = now - at > OPEN_MS || !entityExists(world, p) || !hasComponent(world, p, Player) || Position.y[p] > y;
    if (!out || isOccupied(world, x, y) || !TILES[tileAt(x, y)]?.door) continue;
    if (TILES[tileAt(x, y)].walkable) changeTile(x, y, TILES[tileAt(x, y)].door);
    openCells.delete(k);
  }
}
// Un guardia apresó a eid: deja de ser buscado, devuelve lo robado que lleve encima y va a la cárcel.
function arrest(ev) {
  const eid = ev.b;
  if (!isGuard(ev.a) || !entityExists(world, eid) || !hasComponent(world, eid, Player) || hasComponent(world, eid, Ghost)) return;
  world.wanted.delete(Player.charId[eid]);
  returnStolen(eid);
  jail(eid, JAIL_MS);
}
function returnStolen(eid) {
  const back = Inventory.items[eid].filter((i) => stolen.has(i.id));
  if (!back.length) return;
  Inventory.items[eid] = Inventory.items[eid].filter((i) => !stolen.has(i.id));
  for (const it of back) {
    const s = stolen.get(it.id), v = s.char && charEid(s.char), item = { id: it.id, base: it.base, qty: it.qty };
    stolen.delete(it.id);
    if (s.char && v !== undefined) addToInventory(v, [item]);
    else if (s.char) db.giveItems([it.id], s.char);
    else if (TILES[tileAt(s.x, s.y)]?.chest) {
      db.groundItems([it.id], s.x, s.y);
      chestAt(s.x, s.y).push(item);
    } else {
      db.groundItems([it.id], s.x, s.y);
      addToPile(world, s.x, s.y, [item]);
    }
  }
  world.dirtySelf.add(eid);
  log(eid, 'warn', `La guardia te quita lo robado y lo devuelve: ${names(back)}.`);
}
// Ejecutado por la guardia: lo que soltó al morir (ev.dropped, en un montón a sus pies) va al cofre del garito.
function confiscate(ev) {
  const [at] = townSpots(gameMap.town, 'cofre_alguacil'), pile = pileAt(world, ev.x, ev.y);
  if (!at || !TILES[tileAt(at.x, at.y)]?.chest || pile === undefined) return db.groundItems(ev.dropped, ev.x, ev.y);
  const ids = new Set(ev.dropped), items = Pile.items[pile].filter((i) => ids.has(i.id));
  takeFromPile(world, pile, [...ids]);
  if (!Pile.items[pile].length) despawn(pile);
  else updatePileLook(world, pile);
  db.groundItems([...ids], at.x, at.y);
  chestAt(at.x, at.y).push(...items);
  if (items.length) handleEvents([{ type: 'confiscate', a: ev.b, n: items.length, private: true }]);
}

// ---------- Ciudad, fase 6: trueque entre jugadores (estilo Divinity: Original Sin) ----------
// Dos jugadores al lado abren una ventana compartida; cada uno pone en su oferta objetos de su inventario (las monedas también
// son objetos) con la cantidad que quiera. Se ve el valor de cada oferta (precio de D&D, priceOf; monedas, su valor). Igualar
// (`barterEven`) suma de tus monedas lo que falta para llegar al valor de la otra. Cada uno acepta (`barterOk`); cualquier cambio
// borra las dos aceptaciones; con las dos, se intercambia de una vez (validando que todo siga ahí, el peso y las letras). Se
// cancela con Esc, alejándose (> BARTER_R), muriendo o saliendo. `barters`: eid → sesión {a, b, offer: Map eid → Map id → qty,
// ok: Set}; las dos claves apuntan a la misma sesión (eids: se limpia al cancelar, también en leavePlayer).
const barters = new Map(), BARTER_R = 2;
const other = (s, eid) => (s.a === eid ? s.b : s.a);
const offerList = (s, eid) => [...s.offer.get(eid)].map(([id, qty]) => ({ ...Inventory.items[eid].find((i) => i.id === id), qty })).filter((i) => i.base);
const unitValue = (base) => ITEMS[base].coin ?? priceOf(base) ?? 0;
const offerValue = (s, eid) => offerList(s, eid).reduce((t, i) => t + unitValue(i.base) * i.qty, 0);
function sendBarter(s) {
  for (const me of [s.a, s.b]) {
    const them = other(s, me);
    send(sockets.get(me), {
      t: 'barter', with: Look.name[them],
      mine: offerList(s, me).map(({ id, base, qty }) => ({ id, base, qty })), theirs: offerList(s, them).map(({ base, qty }) => ({ base, qty })),
      value: { me: offerValue(s, me), them: offerValue(s, them) }, ok: { me: s.ok.has(me), them: s.ok.has(them) },
    });
  }
}
function endBarter(eid, why) {
  const s = barters.get(eid);
  if (!s) return;
  for (const p of [s.a, s.b]) {
    barters.delete(p);
    if (sockets.has(p)) send(sockets.get(p), { t: 'barter', closed: true });
    if (sockets.has(p) && why) log(p, 'warn', `Se cancela el trueque: ${why === 'cancelaste' ? (p === eid ? 'lo cancelaste' : `${Look.name[eid]} lo canceló`) : why}.`);
  }
}
const barterNear = (s) => [s.a, s.b].every((p) => entityExists(world, p) && sockets.has(p) && !hasComponent(world, p, Ghost) && !hasComponent(world, p, Dying))
  && Math.max(Math.abs(Position.x[s.a] - Position.x[s.b]), Math.abs(Position.y[s.a] - Position.y[s.b])) <= BARTER_R;
let barterAt = 0;
function barterCheck(now) { // cada segundo: los que se alejaron o cayeron cancelan
  if (now < barterAt) return;
  barterAt = now + 1000;
  for (const s of new Set(barters.values())) if (!barterNear(s)) endBarter(s.a, 'se separaron');
}
// Cambia la oferta de eid: se borran las dos aceptaciones y se avisa a los dos.
function setOffer(s, eid, id, qty) {
  if (qty > 0) s.offer.get(eid).set(id, qty);
  else s.offer.get(eid).delete(id);
  s.ok.clear();
  sendBarter(s);
}
// Hace el intercambio (los dos aceptaron). Valida que todo siga en el inventario, que no esté equipado, el peso y las letras.
function doBarter(s) {
  const give = { [s.a]: offerList(s, s.a), [s.b]: offerList(s, s.b) };
  for (const p of [s.a, s.b]) {
    for (const i of give[p]) {
      const it = Inventory.items[p].find((x) => x.id === i.id);
      if (!it || it.equipped || it.qty < i.qty) return s.ok.clear(), sendBarter(s), log(s.a, 'warn', 'El trueque cambió (algo ya no está): revisen las ofertas.'), log(s.b, 'warn', 'El trueque cambió (algo ya no está): revisen las ofertas.');
    }
  }
  for (const p of [s.a, s.b]) {
    const q = other(s, p), inLb = weightOf(give[q]), outLb = weightOf(give[p]);
    const rows = give[q].filter((i) => !(ITEMS[i.base].stack && !ITEMS[i.base].rotMin && plain(i) && Inventory.items[p].some((x) => x.base === i.base && plain(x)))).length;
    const freed = give[p].filter((i) => Inventory.items[p].find((x) => x.id === i.id).qty === i.qty).length;
    const why = Inventory.items[p].length - freed + rows > INVENTORY_MAX ? 'no le caben tantas cosas' : weightOf(Inventory.items[p]) - outLb + inLb > limits(Actor.stats[p].ab.fue).heavy ? 'no puede cargar tanto peso' : null;
    if (why) {
      s.ok.clear();
      sendBarter(s);
      for (const r of [s.a, s.b]) log(r, 'warn', `No se puede cerrar el trueque: ${Look.name[p]} ${why}.`);
      return;
    }
  }
  const moved = {};
  for (const p of [s.a, s.b]) { // primero se saca todo de los dos inventarios
    moved[p] = give[p].map((i) => {
      const it = Inventory.items[p].find((x) => x.id === i.id);
      if (it.qty === i.qty) {
        Inventory.items[p] = Inventory.items[p].filter((x) => x !== it);
        return { id: it.id, base: it.base, qty: it.qty };
      }
      it.qty -= i.qty;
      db.setQty(it.id, it.qty);
      return { id: db.createItem(null, it.base, { qty: i.qty }), base: it.base, qty: i.qty };
    });
  }
  const events = [];
  for (const p of [s.a, s.b]) {
    const q = other(s, p);
    if (moved[q].length) addToInventory(p, moved[q]);
    world.dirtySelf.add(p);
    tire(world, p, FATIGUE.trade, events);
    events.push({ type: 'barterDone', a: p, bName: Look.name[q], got: moved[q].map((i) => itemName(i.base, i.qty)).join(', '), gave: moved[p].map((i) => itemName(i.base, i.qty)).join(', '), private: true });
  }
  for (const p of [s.a, s.b]) barters.delete(p);
  for (const p of [s.a, s.b]) send(sockets.get(p), { t: 'barter', closed: true });
  handleEvents(events);
}

// Fogatas vencidas → ceniza (quien descansaba deja de hacerlo en regenSystem).
function burnOut(now) {
  for (const [k, until] of fires) {
    if (now < until) continue;
    const [x, y] = k.split(',').map(Number);
    fires.delete(k);
    db.deleteFire(x, y);
    if (tileAt(x, y) === 'F') changeTile(x, y, 'e');
  }
}

// Disparo o lanzamiento hacia (msg.x, msg.y): valida casilla visible, alcance y asalto; resuelve con
// rangedAttack y mueve el objeto que vuela (it: entrada del inventario; weapon: catálogo del arma usada).
function launch(eid, msg, mode, weapon, it) {
  const { x, y } = msg, now = Date.now();
  if (!Number.isInteger(x) || !Number.isInteger(y) || !inBounds(x, y)) return;
  const tiles = Math.max(Math.abs(x - Position.x[eid]), Math.abs(y - Position.y[eid]));
  if (!tiles) return;
  if (!world.vision.get(eid)?.has(y * gameMap.width + x)) return log(eid, 'warn', 'No ves ese lugar.');
  const max = mode === 'fire' ? weapon.fireTiles : ITEMS[it.base].throwTiles;
  if (tiles > max) return log(eid, 'warn', `Está fuera de alcance (máximo ${max} casillas).`);
  if (now < Actor.nextAttack[eid]) return log(eid, 'warn', 'Todavía te estás recuperando del último ataque.');
  // Disparo rápido (dote, vida de los NPC, fase 4): dos disparos seguidos en el mismo asalto, los dos a −2; el segundo solo si el
  // primero dio en alguien que sigue en pie y queda munición (o algo igual para arrojar). No con red ni lazo.
  const rapid = hasFeat(Actor.stats[eid], 'disparo_rapido') && !weapon.entangle && !weapon.lasso;
  const r = rangedAttack(world, eid, x, y, { mode, weapon, base: it.base, itemId: it.id, rapid }, now);
  const wrap = r.tangled && hasComponent(world, r.b, Entangled) && !Entangled.item[r.b] ? r.b : -1; // la red va con el enredado (una sola)
  if (!r.held) launchOne(eid, it, r.land, r.broke, wrap); // un lazo que enlaza sigue en la mano
  handleEvents(r.events);
  if ((r.held || r.tangled) && hasComponent(world, eid, Travel) && Travel.chase[eid]) stopTravel(world, eid, []); // red o lazo del carcaj: con atraparlo basta
  const again = rapid && r.b >= 0 && entityExists(world, r.b) && !hasComponent(world, r.b, Dying) && !hasComponent(world, r.b, Ghost)
    && Inventory.items[eid]?.find((i) => i.base === it.base);
  if (!again || !entityExists(world, eid) || hasComponent(world, eid, Dying)) return;
  const r2 = rangedAttack(world, eid, Position.x[r.b], Position.y[r.b], { mode, weapon, base: again.base, itemId: again.id, rapid }, now);
  launchOne(eid, again, r2.land, r2.broke);
  handleEvents(r2.events);
}

// Puede manipular objetos (ni fantasma ni moribundo).
const cuffed = (eid) => hasComponent(world, eid, Lassoed) && Lassoed.item[eid] === null; // grilletes de un guardia (ciudad, fase 4)
// Supervivencia, fase 1: el agua dulce de la casilla {dx, dy} (vecina o la propia) para beber o llenar odres, o null (avisa).
function freshWater(eid, msg) {
  const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0), x = Position.x[eid] + dx, y = Position.y[eid] + dy;
  const id = tileAt(x, y), t = TILES[id];
  if (t?.drink) return { x, y, t };
  log(eid, 'warn', id === 'w' ? 'El agua del mar no se bebe: busca un río, un lago, un arroyo o una fuente.' : 'Ahí no hay agua dulce.');
  return null;
}
// Gasta el asalto de una acción (como comer); false si todavía se está recuperando de la anterior (avisa).
function spendRound(eid) {
  const now = Date.now();
  if (now < Actor.nextAttack[eid]) return log(eid, 'warn', 'Todavía te estás recuperando de tu última acción.'), false;
  Actor.nextAttack[eid] = now + ROUND_MS;
  return true;
}

function canHandle(eid) {
  if (hasComponent(world, eid, Ghost)) return log(eid, 'warn', 'Eres un fantasma: no puedes tocar nada.'), false;
  if (cuffed(eid)) return log(eid, 'warn', 'Llevas grilletes: no puedes usar las manos.'), false;
  if (hasComponent(world, eid, Dying)) return log(eid, 'warn', 'Estás en el suelo: no puedes hacer eso.'), false;
  if (!hasComponent(world, eid, Aboard) && WATER[tileAt(Position.x[eid], Position.y[eid])] !== undefined) return log(eid, 'warn', 'Estás nadando: no puedes hacer eso.'), false;
  if (hasComponent(world, eid, Grappled)) return log(eid, 'warn', 'Te tienen agarrado: muévete para intentar soltarte.'), false;
  return true;
}

// Corriendo no se ataca, ni se dispara, ni se roba.
function notRunning(eid) {
  if (!hasComponent(world, eid, Running)) return true;
  log(eid, 'warn', 'Estás corriendo: pulsa R para parar.');
  return false;
}

// ---------- Comandos (server/commands.js) ----------
// Lleva a un jugador a (x, y), o a la casilla libre más cercana: corta lo que hacía, le manda los chunks y
// recalcula su visión. Devuelve la posición final o null.
function teleport(eid, x, y) {
  if (!inBounds(x, y)) return null;
  const ghost = hasComponent(world, eid, Ghost);
  const pos = isWalkable(x, y) && (ghost || !isOccupied(world, x, y)) ? { x, y } : freeTileNear(world, x, y, 24);
  if (!pos) return null;
  if (hasComponent(world, eid, Mounted)) dismount(world, eid, []); // la montura se queda donde estaba
  ungrab(world, eid); // y lo que empujaba
  undrive(world, eid); // y la carreta que conducía
  unboard(world, eid); // y la embarcación
  if (hasComponent(world, eid, Lassoed)) freeLasso(world, eid, []); // el lazo no viaja
  if (world.lassos.has(eid)) freeLasso(world, world.lassos.get(eid), []);
  const net = []; // la red no viaja: cae donde estaba (issue #29)
  freeNet(world, eid, net);
  for (const e of net) db.groundItems([e.itemId], e.x, e.y);
  for (const C of [MoveIntent, Working, Resting, Running, Fishing, Entangled, Travel]) removeComponent(world, eid, C);
  if (hasComponent(world, eid, Jailed)) { // sacarlo de la celda lo libera (jail() lo vuelve a poner después)
    removeComponent(world, eid, Jailed);
    delete Actor.stats[eid].jailUntil;
  }
  const solid = hasComponent(world, eid, Collider);
  if (solid) vacate(world, eid);
  Position.x[eid] = pos.x;
  Position.y[eid] = pos.y;
  if (solid) occupy(world, eid);
  updateVision(world, eid);
  syncChunks(eid);
  notePile(eid);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  db.savePosition(Player.charId[eid], pos.x, pos.y);
  return pos;
}

// Lo que un comando puede hacer (ver la cabecera de commands.js). eid = autor.
function commandCtx(eid) {
  return {
    world, eid, role: Player.role[eid], arena: ARENA,
    reply: (kind, t) => log(eid, kind, t),
    tell: (to, kind, t) => log(to, kind, t),
    // Rendimiento (issue #19): /perf y /lag (ms de demora artificial en lo que le llega a `who`; 0 la quita).
    perf: perfReport,
    // Cerrajería (/cerradura, /llave): pone (nivel 1-4, con llave para eid) o quita (0) la cerradura de (x, y); da una llave.
    setLock: (x, y, lvl) => (lvl ? lockUp(eid, x, y, lvl) : setLock(x, y, null)),
    giveKey: (code) => giveKey(eid, code),
    setLag: (who, ms) => { const ws = sockets.get(who); if (ws) ms ? lagged.set(ws, ms) : lagged.delete(ws); },
    // Día y noche, fase 3 (comando /combustible): fija los minutos de combustible de la luz que empuña eid. Devuelve su nombre o null.
    setLightFuel: (who, min) => {
      const it = heldLight(world, who);
      if (!it) return null;
      setFill(it, Math.min(ITEMS[it.base].cap, min));
      world.dirty.add(who);
      world.dirtySelf.add(who);
      return ITEMS[it.base].name;
    },
    // Día y noche, fase 1 (comando /hora): mueve el reloj de todo el mundo y avisa a todos los clientes.
    setClock: (shift) => {
      world.clockShift = shift;
      broadcast({ t: 'clock', now: Date.now(), shift });
    },
    // Agricultura (supervivencia y agricultura, fase 3; comando /crecer): los cultivos a ≤ r casillas de (x, y) crecen `days`
    // días de juego regados (0 = solo se riegan) y quedan regados por un día; `care` (granja silvestre) fija sus cuidados. Devuelve cuántos.
    // Cervecería (fases 5 y 7; comando /fermentar): los barriles que fermentan a ≤ r casillas terminan en unos segundos. Devuelve cuántos.
    brewNow: (x, y, r) => {
      let n = 0;
      for (const [k, b] of barrels) {
        const [bx, by] = k.split(',').map(Number);
        if (!b.brew || Math.max(Math.abs(bx - x), Math.abs(by - y)) > r) continue;
        b.until = 0;
        n++;
      }
      barrelAt = 0;
      return n;
    },
    growCrops: (x, y, r, days, care) => {
      const now = Date.now();
      let n = 0;
      for (const [k, c] of crops) {
        const [cx, cy] = k.split(',').map(Number);
        if (Math.max(Math.abs(cx - x), Math.abs(cy - y)) > r) continue;
        advance(c, now);
        c.grown += days * DAY_MS;
        c.wet = now + WET_MS;
        if (care !== undefined) c.care = care;
        saveCrop(cx, cy, c, now);
        n++;
      }
      return n;
    },
    // Muerte y resurrección, fase 1 (comandos /morir y /pudrir): muere en el acto (sin asesino) y pudre ya lo perecedero
    // de los montones a ≤ r casillas (los cadáveres incluidos; lo que no se pudre queda en el suelo).
    slay: (to) => { const events = []; slay(world, to, -1, events); handleEvents(events); },
    rotNear: (x, y, r) => {
      const now = Date.now();
      let n = 0;
      for (const pile of query(world, [Pile])) {
        if (Math.max(Math.abs(Position.x[pile] - x), Math.abs(Position.y[pile] - y)) > r) continue;
        for (const it of Pile.items[pile]) {
          if (!ITEMS[it.base]?.rotMin) continue;
          rotting.set(it.id, now - ITEMS[it.base].rotMin * 60_000);
          n++;
        }
      }
      rotAt = 0; // el próximo tick los pudre
      return n;
    },
    emit: handleEvents,
    despawn,
    teleport,
    giveItem: (base, to, qty = ITEMS[base].stack ?? 1) => {
      if (ITEMS[base].holds && qty > 1) { // supervivencia, fase 7: los odres y baldes llenos van sueltos
        let n = 0;
        while (n < qty && Inventory.items[to].length < INVENTORY_MAX) { addToInventory(to, [{ id: db.createItem(Player.charId[to], base), base, qty: 1 }]); n++; }
        return n > 0;
      }
      const stacks = ITEMS[base].stack && Inventory.items[to].some((i) => i.base === base && plain(i));
      if (!stacks && Inventory.items[to].length >= INVENTORY_MAX) return false;
      addToInventory(to, [{ id: db.createItem(Player.charId[to], base, { qty }), base, qty }]);
      return true;
    },
    findPlayer: (name) => query(world, [Player]).find((p) => Player.name[p].toLowerCase() === name.toLowerCase()),
    kick: (to, reason) => sockets.get(to)?.close(4002, reason),
    mute: (to, ms) => (ms ? muted.set(Player.userId[to], Date.now() + ms) : muted.delete(Player.userId[to])),
    deleteItems: (ids) => ids.forEach((id) => db.deleteItem(id)),
    // Cambia el tile de (x, y) (comando /colocar). La fogata se enciende (tabla fires) y una trampa se tiende (tabla
    // traps). Devuelve un error o null.
    placeTile: (x, y, id) => {
      if (!inBounds(x, y)) return 'Fuera del mundo.';
      if (isOccupied(world, x, y) && !TILES[id].walkable) return 'Hay alguien en esa casilla.';
      place(x, y, id, Player.userId[eid]); // lo construido es de quien lo coloca, como al fabricarlo (cerrajería: su llave es suya)
      return null;
    },
    // Integridad de lo construido en (x, y) (comando /integridad; null = intacto).
    setIntegrity,
    // Repara ya la ciudad de arranque (comando /reparar_ciudad): cuántas casillas arregló.
    repairTown: () => repairTown(Date.now(), true),
    // Hace aparecer a los vendedores (y al cazador y su perro) que faltan (comando /reponer): cuántos aparecieron.
    townDay: () => townDay(Date.now(), true),
    // Vida de los NPC, fase 6 (comando /rumor): un hecho más para el bardo.
    addRumor: (text) => {
      rumors.push({ text, at: Date.now() });
      if (rumors.length > RUMOR_MAX) rumors.shift();
    },
    // Vida de los NPC, fase 4 (comandos /cazar y /alforjas): mandar al cazador a cazar ya (hasta llenar las alforjas) y lo que
    // lleva. null = no hay cazador.
    forceHunt: () => {
      const [c, h] = [...(world.hunters ?? [])][0] ?? [];
      if (!h) return null;
      h.force = true;
      hunterPlan(c, h);
      return label(world, c);
    },
    hunterLoad: () => {
      const [c, h] = [...(world.hunters ?? [])][0] ?? [];
      return h ? { name: label(world, c), bag: h.bag, purse: h.purse, dog: h.dog >= 0 ? label(world, h.dog) : null, plan: h.plan?.sell ? `vender al ${h.plan.sell}` : h.plan === 'hunt' ? 'cazar' : 'descansar' } : null;
    },
    // Vida de los NPC: paga ya el sueldo semanal (comando /sueldo): el total pagado.
    payroll: () => payroll(Date.now(), true),
    // Fase 3 (comandos /stock y /materiales): lo que hay en el cofre de un vendedor ([{base, qty}] o null sin cofre) y volver a
    // ponerle su material inicial (false si no fabrica nada).
    vendorStock: (kind) => vendorChest(kind)?.list.map(({ base, qty }) => ({ base, qty })) ?? null,
    addStarting: (kind) => {
      const ch = vendorChest(kind);
      if (!ch || !STARTING[kind]) return false;
      for (const [base, n] of Object.entries(STARTING[kind])) putIn(ch, base, n);
      return true;
    },
    // Ciudad, fase 4: cárcel (/carcel, /liberar), buscados (/delito) y auxilio (/auxilio).
    jail: (to, ms) => jail(to, ms),
    freeJail: (to) => freeJail(to),
    wantFor: (to, crime) => (crime ? wantFor(to, crime) : world.wanted.delete(Player.charId[to]) && (world.dirty.add(to), world.dirtySelf.add(to), true)),
    auxilio: () => HANDLERS.auxilio(eid),
    // Crea un objeto en el suelo en (x, y) (comando /cadaver).
    newVehicle: (kind, x, y, owner) => newVehicle(kind, x, y, owner), // vehículos (/vehiculo)
    dropItem: (base, x, y, qty) => addToPile(world, x, y, [{ id: db.createItem(null, base, { x, y, qty }), base, qty }]),
    // Ecología del área (chunk) donde está `to`; con hours, antes adelanta su reloj (/ecologia avanzar).
    ecologyArea: (to, hours = 0) => {
      const cx = Math.floor(Position.x[to] / CHUNK), cy = Math.floor(Position.y[to] / CHUNK), now = Date.now();
      return hours ? ecology.skip(cx, cy, hours, now) : ecology.area(cx, cy, now);
    },
    // Cambia el rol en la DB y, si está conectado, al momento. Devuelve [kind, texto] para el autor.
    // `name` es un personaje (cambia el rol de su cuenta) o, si no hay ninguno con ese nombre, el usuario de la cuenta.
    setRole: (name, role) => {
      const char = db.getCharacterByName(name);
      const user = char ? db.getUserById(char.user_id) : db.getUserByName(name);
      if (!user) return ['warn', `No existe el personaje ni la cuenta ${name}.`];
      db.setRole(user.id, role);
      const p = byUser.get(user.id);
      if (p !== undefined) {
        Player.role[p] = role;
        log(p, 'sys', `Ahora eres ${role}.`);
      }
      return ['sys', `${char ? char.name : user.username} ahora es ${role}.`];
    },
    // Banea la cuenta de un personaje (o un usuario) ms milisegundos (-1 = para siempre, 0 = quitar el ban): borra sus
    // sesiones y, si está conectada, la desconecta con el motivo. Nadie banea a su mismo rol o superior (en la arena sí).
    ban: (name, ms, reason) => {
      const char = db.getCharacterByName(name);
      const user = char ? db.getUserById(char.user_id) : db.getUserByName(name);
      if (!user) return ['warn', `No existe el personaje ni la cuenta ${name}.`];
      const who = char ? char.name : user.username;
      if (user.id === Player.userId[eid]) return ['warn', 'No puedes banearte a ti mismo.'];
      if (!ARENA && (ROLES[user.role] ?? 0) >= ROLES[Player.role[eid]]) return ['warn', 'No puedes usar comandos sobre alguien de tu mismo rol o superior.'];
      // Un ban que solo pudo poner un admin (para siempre o más largo que el tope de un mod) solo lo cambia o quita un admin.
      const until = db.banText(user) ? user.banned_until : null;
      if (until != null && ROLES[Player.role[eid]] < ROLES.admin && (until === -1 || until - Date.now() > BAN_MOD_DAYS * 86_400_000)) {
        return ['warn', `${who} tiene un ban de administrador: solo un admin puede cambiarlo o quitarlo.`];
      }
      if (!ms) {
        db.setBan(user.id, null, null);
        return ['sys', `${who} ya no está baneado.`];
      }
      db.setBan(user.id, ms === -1 ? -1 : Date.now() + ms, reason);
      db.deleteSessionsOf(user.id);
      const text = db.banText(db.getUserById(user.id));
      const p = byUser.get(user.id);
      // El motivo de cierre admite 123 bytes (UTF-8): se corta en bytes, no en caracteres.
      if (p !== undefined) sockets.get(p)?.close(4002, Buffer.from(text).subarray(0, 120).toString());
      return ['sys', `${who}: ${text}.`];
    },
    // Datos de la cuenta de un personaje (o de un usuario) para /cuenta: líneas de texto o null si no existe.
    account: (name) => {
      const char = db.getCharacterByName(name);
      const user = char ? db.getUserById(char.user_id) : db.getUserByName(name);
      if (!user) return null;
      const chars = db.charactersOf(user.id).map((c) => c.name).join(', ') || 'ninguno';
      const p = byUser.get(user.id);
      return [
        `Cuenta ${user.username} (#${user.id}) · rol ${user.role} · creada ${new Date(user.created * 1000).toLocaleDateString('es')}`,
        `Ban: ${db.banText(user) ?? 'no'}`,
        `Personajes: ${chars}${p !== undefined ? ` · jugando con ${Player.name[p]}` : ' · desconectada'}`,
      ];
    },
  };
}

// Un handler por tipo de mensaje. Cada uno valida lo suyo (el servidor es autoritativo).
const HANDLERS = {
  // Ir y hacer (mirar → Enter): {x, y, target?, reach: [min, max], then?}. Camina hasta quedar a esa distancia de la
  // casilla (o de la entidad target, Net.id, que sigue si se mueve) y entonces pasa `then` (una acción de GOTO_THEN, sin
  // dx/dy) a su handler, que valida como siempre. Sin `then`, solo va.
  goto(eid, msg) {
    if (hasComponent(world, eid, Dying)) return; // nadando sí (ir a la orilla); la acción valida lo suyo al llegar
    if (hasComponent(world, eid, Driving) && !(msg.then?.t === 'drive')) return log(eid, 'warn', 'Vas en el pescante: guía la carreta con las direcciones (o bájate con G).');
    if (hasComponent(world, eid, Aboard) && !(msg.then?.t === 'board')) return log(eid, 'warn', 'Vas a bordo: rema con las direcciones desde la proa (o bájate con G).');
    // Un fantasma solo se desplaza o va a volver a la vida (muerte y resurrección, fase 1).
    if (hasComponent(world, eid, Ghost) && msg.then && msg.then.t !== 'pray') return log(eid, 'warn', 'Eres un fantasma: no puedes tocar nada.');
    const x = Number(msg.x), y = Number(msg.y);
    if (!Number.isInteger(x) || !Number.isInteger(y) || !inBounds(x, y)) return;
    // reach: el alcance de la acción tal cual (un arco: 1–120); lo que no se ve lo filtran `sight` y el handler.
    const r = msg.reach;
    if (!Array.isArray(r) || r.length !== 2 || !r.every((n) => Number.isInteger(n) && n >= 0) || r[0] > r[1]) return;
    if (Math.max(Math.abs(x - Position.x[eid]), Math.abs(y - Position.y[eid])) > GOTO_MAX) return log(eid, 'warn', 'Eso está demasiado lejos.');
    const then = msg.then === undefined || msg.then === null ? null : msg.then;
    if (then && (typeof then !== 'object' || !GOTO_THEN.has(then.t))) return;
    const target = msg.target === undefined ? -1 : byNet(msg.target);
    if (target === undefined || (target >= 0 && !perceives(world, eid, target))) return log(eid, 'warn', 'No lo ves.');
    const { dx, dy, ...rest } = then ?? {}; // dx/dy los pone travelSystem al llegar
    const chase = msg.chase === true && CHASE.has(then?.t) && target >= 0; // atacar persiguiendo hasta terminar (fases 2 y 3)
    startTravel(world, eid, target >= 0 ? Position.x[target] : x, target >= 0 ? Position.y[target] : y, target, r, then && rest, Date.now(), chase, msg.sight === true);
  },

  // Tarea en un área (mirar + Shift + dirección → Enter): {tiles: [[x, y]…], reach, then, name}. Hace `then` (una acción de
  // AREA_THEN, sin dx/dy) en cada casilla, la más cercana primero (areaTick), hasta terminar o hasta que algo la corte.
  area(eid, msg) {
    if (!canHandle(eid)) return;
    const r = msg.reach, then = msg.then;
    if (!Array.isArray(r) || r.length !== 2 || !r.every((n) => Number.isInteger(n) && n >= 0) || r[0] > r[1]) return;
    if (!then || typeof then !== 'object' || !AREA_THEN.has(then.t)) return;
    if (!Array.isArray(msg.tiles) || !msg.tiles.length || msg.tiles.length > AREA_MAX) return;
    const seen = new Set(), tiles = [];
    for (const p of msg.tiles) {
      if (!Array.isArray(p) || !Number.isInteger(p[0]) || !Number.isInteger(p[1]) || !inBounds(p[0], p[1]) || seen.has(`${p[0]},${p[1]}`)) return;
      seen.add(`${p[0]},${p[1]}`);
      tiles.push([p[0], p[1]]);
    }
    const { dx, dy, x, y, ...rest } = then; // la dirección la pone ir y hacer al llegar
    const name = typeof msg.name === 'string' && msg.name.trim() ? msg.name.trim().slice(0, 60) : 'la tarea';
    areas.set(eid, { name, tiles, reach: [r[0], r[1]], then: rest, cur: null, warned: false });
    world.dirtySelf.add(eid);
    handleEvents([{ type: 'areaStart', a: eid, name, n: tiles.length, private: true }]);
  },

  // Autoexplorar (tecla O, issue #7): camina solo hacia lo que no vio hasta que algo lo detiene (travelSystem); si ya
  // explora, se detiene. No está en STOPS_TRAVEL (si no, el viaje se cortaría antes de saber si había que detenerlo).
  explore(eid) {
    const err = startExplore(world, eid, Date.now());
    if (err) log(eid, 'warn', err);
    world.dirtySelf.add(eid);
  },

  // Atacar a la entidad {id} (Net.id) que tienes al lado (mirar → atacar; de lejos, `goto` con chase la repite hasta que
  // cae). Enciende el modo combate si hace falta. Si no se puede, corta la persecución.
  attack(eid, msg) {
    if (hasComponent(world, eid, Ghost) || hasComponent(world, eid, Dying)) return;
    if (cuffed(eid)) return log(eid, 'warn', 'Llevas grilletes: no puedes pelear.');
    const b = byNet(msg.id);
    const r = b === undefined ? 'Ya no está.' : startMelee(world, eid, b);
    if (typeof r === 'string') return log(eid, 'warn', r); // persiguiendo, handleEvents (arrive) corta la persecución
    handleEvents(r);
  },

  // Muerte y resurrección, fase 1: un fantasma junto a un altar (o encima: lo atraviesa) vuelve a la vida, débil (revive).
  pray(eid, msg) {
    if (!hasComponent(world, eid, Ghost)) return log(eid, 'warn', 'Estás vivo: el altar devuelve la vida a los fantasmas.');
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0), t = TILES[tileAt(Position.x[eid] + dx, Position.y[eid] + dy)];
    if (!t?.altar) return log(eid, 'warn', 'Ahí no hay ningún altar.');
    const events = [];
    if (!revive(world, eid, true, events)) return;
    handleEvents([...events, { type: 'revive', a: eid, aName: Look.name[eid], where: t.name, weak: REVIVE_WEAK }]);
    syncChunks(eid);
    notePile(eid);
    db.savePosition(Player.charId[eid], Position.x[eid], Position.y[eid]);
  },

  move(eid, msg) {
    const dx = Math.sign(Number(msg.dx) || 0);
    const dy = Math.sign(Number(msg.dy) || 0);
    if (!dx && !dy) return;
    enqueueMove(world, eid, dx, dy); // cola corta; la velocidad la aplica nextMove
    // Rendimiento (issue #21): si ya le toca, el paso se da ahora y no en el próximo tick. Dentro del tick (ir y hacer
    // llega por handleEvents) se deja en la cola: movementSystem ya pasó y lo da el tick siguiente, como antes.
    const now = Date.now();
    if (inTick || now < Actor.nextMove[eid]) return;
    const events = [];
    const moved = stepQueued(world, eid, now, events);
    if (moved || events.length) flushMoves(moved ? [eid] : [], events, true);
  },

  chat(eid, msg) {
    const text = String(msg.text ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, CHAT_MAX);
    if (!text) return;
    if (text.startsWith('/')) {
      if (!ARENA && Player.role[eid] !== 'jugador') console.log(`[cmd] ${Player.name[eid]} (${Player.role[eid]}) → ${text}`);
      return runCommand(commandCtx(eid), text);
    }
    const until = muted.get(Player.userId[eid]) ?? 0;
    if (until > Date.now()) return log(eid, 'warn', `Estás silenciado (${Math.ceil((until - Date.now()) / 60_000)} min).`);
    broadcast({ t: 'chat', from: Player.name[eid], text, ts: Date.now() });
  },

  combat(eid) {
    if (hasComponent(world, eid, Ghost)) return log(eid, 'warn', 'Eres un fantasma: no puedes combatir.');
    const on = !hasComponent(world, eid, CombatMode);
    if (on && cuffed(eid)) return log(eid, 'warn', 'Llevas grilletes: no puedes pelear.');
    (on ? addComponent : removeComponent)(world, eid, CombatMode);
    log(eid, 'combat', on ? '⚔ MODO COMBATE ACTIVADO: chocar contra alguien lo ataca.' : 'Modo combate desactivado.');
    world.dirtySelf.add(eid);
  },

  // Recoger del montón de tu casilla o de una vecina {dx, dy} (tecla g con dirección, `,` aquí, mirar → Enter).
  pickup(eid, msg) {
    if (!canHandle(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    const pile = pileAt(world, Position.x[eid] + dx, Position.y[eid] + dy);
    if (pile === undefined) return log(eid, 'warn', dx || dy ? 'No hay nada ahí.' : 'No hay nada aquí.');
    const free = INVENTORY_MAX - Inventory.items[eid].length;
    if (free <= 0) return log(eid, 'warn', 'Llevas demasiadas cosas.');
    // Por peso: solo lo que quepa (en orden), sin pasar de la carga pesada.
    let lb = weightOf(Inventory.items[eid]);
    const max = limits(Actor.stats[eid].ab.fue).heavy, want = [], heavy = [];
    // Tarea en un área: `all` = todo el montón (las casillas no saben de antemano qué hay en cada una).
    for (const id of (msg.all === true ? Pile.items[pile].map((i) => i.id) : itemIds(msg.ids)).slice(0, free)) {
      const it = Pile.items[pile].find((i) => i.id === id);
      if (!it) continue;
      const w = ITEMS[it.base].lb * it.qty;
      if (lb + w <= max) {
        lb += w;
        want.push(id);
      } else {
        heavy.push(it);
      }
    }
    if (heavy.length) log(eid, 'warn', `Demasiado peso: no puedes cargar ${names(heavy)} (máximo ${max} lb; suelta algo con d).`);
    const taken = takeFromPile(world, pile, want);
    if (!taken.length) return;
    if (!Pile.items[pile].length) despawn(pile);
    addToInventory(eid, taken);
    log(eid, 'info', `Recoges: ${names(taken)}.`);
  },

  drop(eid, msg) {
    if (!canHandle(eid)) return;
    const want = new Set(itemIds(msg.ids));
    const dropped = Inventory.items[eid].filter((i) => want.has(i.id));
    if (!dropped.length) return;
    Inventory.items[eid] = Inventory.items[eid].filter((i) => !want.has(i.id));
    const [x, y] = here(eid);
    db.groundItems(dropped.map((i) => i.id), x, y);
    addToPile(world, x, y, dropped.map(({ id, base, qty }) => ({ id, base, qty })));
    log(eid, 'info', `Sueltas: ${names(dropped)}.`);
    world.dirtySelf.add(eid);
  },

  equip(eid, msg) {
    if (!canHandle(eid) || !Number.isInteger(msg.id)) return;
    const items = Inventory.items[eid];
    if (!toggleEquip(items, msg.id)) return;
    db.saveEquipped(items);
    const it = items.find((i) => i.id === msg.id);
    log(eid, 'info', `${it.equipped ? 'Te equipas' : 'Te quitas'}: ${ITEMS[it.base].name}.`);
    if (ITEMS[it.base].cat === 'luz' && litItems.delete(it.id)) world.dirty.add(eid); // día y noche, fase 3: guardarla la apaga
    for (const o of items) if (!o.equipped && litItems.delete(o.id)) world.dirty.add(eid); // la que se quitó al empuñar otra cosa
    Actor.nextAttack[eid] = Math.max(Actor.nextAttack[eid], Date.now() + ROUND_MS); // cambiar equipo gasta el asalto
    world.dirtySelf.add(eid);
  },

  // Modo sigilo (tecla s): media velocidad; al asalto siguiente intenta ocultarse.
  sneak(eid) {
    if (!canHandle(eid)) return;
    const on = !hasComponent(world, eid, Sneaking);
    if (on) {
      if (hasComponent(world, eid, Running)) removeComponent(world, eid, Running); // sigilo y correr se excluyen
      world.dirty.add(eid);
      addComponent(world, eid, Sneaking);
      Sneaking.nextCheck[eid] = 0;
    } else {
      removeComponent(world, eid, Sneaking);
      reveal(world, eid);
    }
    log(eid, 'combat', on
      ? 'SIGILO ACTIVADO: vas a media velocidad e intentas ocultarte (quien ya te mira te sigue viendo).'
      : 'Sigilo desactivado.');
    world.dirtySelf.add(eid);
  },

  // Nadar y trepar árboles (tecla "): interruptores guardados en stats (desactivados por defecto). Es una preferencia: no cansa.
  moves(eid, msg) {
    const what = msg.what === 'swim' || msg.what === 'climb' ? msg.what : null;
    if (!what) return;
    const s = Actor.stats[eid], on = !s[what];
    if (on) s[what] = true; else delete s[what];
    db.saveStats(Player.charId[eid], s);
    log(eid, 'sys', `${what === 'swim' ? 'Nadar' : 'Trepar árboles'}: ${on ? 'ACTIVADO (caminar hacia el agua o un árbol tira la habilidad)' : 'desactivado'}.`);
    world.dirtySelf.add(eid);
  },

  // Correr (tecla R): ×4 velocidad, sin atacar y desprevenido; gasta aliento (runSystem).
  run(eid) {
    if (!canHandle(eid)) return;
    const on = !hasComponent(world, eid, Running);
    const winded = Math.ceil((Actor.windedUntil[eid] - Date.now()) / 1000);
    if (on && winded > 0) return log(eid, 'warn', `Estás sin aliento: no puedes correr todavía (${winded} s).`);
    if (on && !canRun(Actor.stats[eid])) return log(eid, 'warn', 'Estás demasiado cansado para correr. Descansa junto a una fogata (z).');
    if (on) {
      addComponent(world, eid, Running);
      removeComponent(world, eid, Sneaking); // correr y sigilo se excluyen
      reveal(world, eid);
    } else {
      removeComponent(world, eid, Running);
    }
    log(eid, 'combat', on
      ? '» CORRIENDO: vas mucho más rápido, pero no puedes atacar y te pillan desprevenido. R para parar.'
      : 'Dejas de correr.');
    world.dirty.add(eid);
    world.dirtySelf.add(eid);
  },

  // Gastar un punto de característica (+1 a msg.ab).
  raise(eid, msg) {
    if (!ABILITIES.includes(msg.ab)) return;
    const events = [];
    const value = raiseAbility(world, eid, msg.ab, events);
    if (value === null) return log(eid, 'warn', 'No tienes puntos de característica para gastar.');
    handleEvents([{ type: 'raise', a: eid, ab: msg.ab, value, private: true }, ...events]);
  },

  // Bloquear/desbloquear una habilidad (una bloqueada no pierde rangos por el tope total).
  lock(eid, msg) {
    if (typeof msg.skill !== 'string' || !Object.hasOwn(SKILLS, msg.skill)) return;
    const locked = toggleLock(world, eid, msg.skill);
    log(eid, 'info', `${SKILLS[msg.skill].name}: ${locked ? 'bloqueada (no perderá rangos)' : 'desbloqueada'}.`);
    db.saveStats(Player.charId[eid], Actor.stats[eid]);
  },

  // Día y noche, fase 3: cargar una lámpara (desde su ficha) con una unidad de carbón (4 h de juego) o, si no hay, de madera
  // (2 h), hasta su capacidad. Cansa y gasta el asalto.
  fuel(eid, msg) {
    if (!canHandle(eid) || !Number.isInteger(msg.id)) return;
    const it = Inventory.items[eid].find((i) => i.id === msg.id);
    if (!it || !ITEMS[it.base].refuel) return;
    const cap = ITEMS[it.base].cap, now = Date.now();
    if (fillOf(world, it) >= cap) return log(eid, 'warn', `La ${ITEMS[it.base].name} ya está llena.`);
    if (now < Actor.nextAttack[eid]) return;
    const fuel = Object.keys(FUELS).find((f) => Inventory.items[eid].some((i) => matches(i.base, f)));
    if (!fuel) return log(eid, 'warn', 'No llevas carbón ni madera para cargarla.');
    consume(eid, { [fuel]: 1 });
    setFill(it, Math.min(cap, fillOf(world, it) + FUELS[fuel]));
    Actor.nextAttack[eid] = now + ROUND_MS;
    const events = [{ type: 'fuel', a: eid, name: ITEMS[it.base].name, fuel: fuel === 'carbon' ? 'carbón' : 'madera', min: fillOf(world, it), private: true }];
    tire(world, eid, FATIGUE.fuel, events);
    handleEvents(events);
    world.dirty.add(eid);
    world.dirtySelf.add(eid);
  },

  // Día y noche, fase 3: encender (con pedernal: se usa, no se gasta) o apagar la luz empuñada (desde su ficha). Encender
  // gasta el asalto y cansa un poco; apagar no.
  light(eid, msg) {
    if (!canHandle(eid) || !Number.isInteger(msg.id)) return;
    const it = Inventory.items[eid].find((i) => i.id === msg.id);
    if (!it || ITEMS[it.base].cat !== 'luz') return;
    const name = ITEMS[it.base].name, now = Date.now();
    if (litItems.delete(it.id)) {
      handleEvents([{ type: 'lightOff', a: eid, name, private: true }]);
    } else {
      if (!it.equipped) return log(eid, 'warn', `Primero empuña la ${name} (en la mano del escudo).`);
      if (fillOf(world, it) <= 0) return log(eid, 'warn', `La ${name} no tiene combustible${ITEMS[it.base].refuel ? ': cárgala con carbón o madera' : ''}.`);
      if (!Inventory.items[eid].some((i) => matches(i.base, 'pedernal'))) return log(eid, 'warn', 'Necesitas un pedernal para encenderla.');
      if (now < Actor.nextAttack[eid]) return;
      Actor.nextAttack[eid] = now + ROUND_MS;
      litItems.add(it.id);
      const events = [{ type: 'lightOn', a: eid, name, private: true }];
      tire(world, eid, FATIGUE.kindle, events);
      handleEvents(events);
    }
    world.dirty.add(eid);
    world.dirtySelf.add(eid);
  },

  // Día y noche, fase 4: colocar la antorcha o lámpara {id} en la casilla vecina {dx, dy} (colgada de un muro de piedra, de
  // madera o una columna) o en el suelo (también el propio). Si estaba encendida, sigue ardiendo. En la ciudad no.
  hang(eid, msg) {
    if (!canHandle(eid) || !Number.isInteger(msg.id)) return;
    const inv = Inventory.items[eid], it = inv.find((i) => i.id === msg.id);
    if (!it || ITEMS[it.base].cat !== 'luz') return;
    const x = Position.x[eid] + Math.sign(Number(msg.dx) || 0), y = Position.y[eid] + Math.sign(Number(msg.dy) || 0), id = tileAt(x, y);
    if (inTown(x, y)) return log(eid, 'warn', 'Eso es de la ciudad: sus calles ya tienen faroles.');
    if (!canHold(id, TILES[id])) return log(eid, 'warn', 'Ahí no se puede: cuélgala de un muro o ponla en el suelo.');
    if (lights.has(`${x},${y}`)) return log(eid, 'warn', 'Ahí ya hay una luz.');
    if (!spendRound(eid)) return;
    const left = fillOf(world, it), lit = litItems.delete(it.id) && left > 0;
    inv.splice(inv.indexOf(it), 1);
    db.deleteItem(it.id);
    fills.delete(it.id);
    saveLight(x, y, { kind: it.base, left: lit ? 0 : left, until: lit ? Date.now() + left * GAME_MIN : null, owner: Player.charId[eid] });
    const events = [{ type: 'hang', a: eid, name: ITEMS[it.base].name, wall: HANG_WALLS.has(id), lit, private: true }];
    tire(world, eid, FATIGUE.hang, events);
    handleEvents(events);
    world.dirty.add(eid); // si era la que empuñaba, deja de alumbrar en su mano
    world.dirtySelf.add(eid);
  },
  // Día y noche, fase 4: la luz colocada en {dx, dy}. act 'light' la enciende (pedernal) o la apaga; 'fuel' carga la lámpara
  // (carbón 4 h, madera 2 h); 'take' la descuelga (a tu inventario, con lo que le queda; apagada). El trabajo es libre:
  // cualquiera puede; si no es tuya, a su dueño le llega el aviso.
  lamp(eid, msg) {
    if (!canHandle(eid) || !['light', 'fuel', 'take'].includes(msg.act)) return;
    const at = lightNear(eid, msg);
    if (!at) return;
    const { x, y, l } = at, name = ITEMS[l.kind].name, now = Date.now(), left = lampLeft(l, now), events = [];
    if (msg.act === 'light' && l.until) {
      saveLight(x, y, { ...l, until: null, left });
      events.push({ type: 'lightOff', a: eid, name, private: true });
    } else if (msg.act === 'light') {
      if (left <= 0) return log(eid, 'warn', `La ${name} no tiene combustible${ITEMS[l.kind].refuel ? ': cárgala con carbón o madera' : ''}.`);
      if (!Inventory.items[eid].some((i) => matches(i.base, 'pedernal'))) return log(eid, 'warn', 'Necesitas un pedernal para encenderla.');
      if (!spendRound(eid)) return;
      saveLight(x, y, { ...l, left: 0, until: now + left * GAME_MIN });
      events.push({ type: 'lightOn', a: eid, name, private: true });
      tire(world, eid, FATIGUE.kindle, events);
    } else if (msg.act === 'fuel') {
      const cap = ITEMS[l.kind].cap;
      if (!ITEMS[l.kind].refuel) return log(eid, 'warn', `La ${name} no se recarga: cuando se acaba, se consume.`);
      if (left >= cap) return log(eid, 'warn', `La ${name} ya está llena.`);
      const fuel = Object.keys(FUELS).find((f) => Inventory.items[eid].some((i) => matches(i.base, f)));
      if (!fuel) return log(eid, 'warn', 'No llevas carbón ni madera para cargarla.');
      if (!spendRound(eid)) return;
      consume(eid, { [fuel]: 1 });
      const n = Math.min(cap, left + FUELS[fuel]);
      saveLight(x, y, l.until ? { ...l, until: now + n * GAME_MIN } : { ...l, left: n });
      events.push({ type: 'fuel', a: eid, name, fuel: fuel === 'carbon' ? 'carbón' : 'madera', min: n, private: true });
      tire(world, eid, FATIGUE.fuel, events);
    } else {
      if (!spendRound(eid)) return;
      saveLight(x, y, null);
      const id = giveOrDrop(eid, l.kind, 1);
      setFill({ id }, left);
      events.push({ type: 'lampTake', a: eid, name, private: true });
      const o = charEid(l.owner);
      if (o !== undefined && o !== eid) events.push({ type: 'lampTaken', a: o, name, who: Look.name[eid], at: [x, y], private: true });
      tire(world, eid, FATIGUE.hang, events);
    }
    handleEvents(events);
    world.dirtySelf.add(eid);
  },

  // Ciudad, fase 4: pedir auxilio a la guardia (tecla A, /auxilio): si alguien te robó o te atacó hace poco y estás en la
  // zona de la ciudad, lo buscan. Gritar cansa un poco.
  auxilio(eid) {
    if (hasComponent(world, eid, Ghost)) return log(eid, 'warn', 'Eres un fantasma: nadie te oye.');
    const events = [{ type: 'cry', a: eid, aName: Look.name[eid] }], now = Date.now();
    tire(world, eid, FATIGUE.shout, events);
    handleEvents(events);
    const rec = lastCrime.get(Player.charId[eid]);
    if (!rec || now - rec.at > AUXILIO_MS) return log(eid, 'warn', 'Nadie te hizo nada hace poco: la guardia no acude.');
    if (!inTownArea(Position.x[eid], Position.y[eid])) return log(eid, 'warn', 'Estás lejos de la ciudad: la guardia no te oye.');
    const c = charEid(rec.culprit);
    if (c === undefined || hasComponent(world, c, Ghost)) return log(eid, 'warn', 'Quien te lo hizo ya no está.');
    lastCrime.delete(Player.charId[eid]);
    log(eid, 'info', wantFor(c, rec.crime) ? `La guardia te oye: va por ${Look.name[c]}.` : `La guardia ya busca a ${Look.name[c]}.`);
  },
  // Ciudad, fase 4: trepar al muro de piedra vecino {dx, dy} (Trepar, CD muy alta: WALL_DC). Pedirlo a propósito: chocar con una
  // pared no trepa. Encima del muro se anda sin tirada; bajar es un paso normal. Granja silvestre: también la cerca o la
  // tranquera cerrada (FENCE_DC, fácil); encima no se anda: se baja.
  climb(eid, msg) {
    if (!canHandle(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0), x = Position.x[eid] + dx, y = Position.y[eid] + dy;
    if ((!dx && !dy) || !(WALLS.has(tileAt(x, y)) || FENCES.has(tileAt(x, y)))) return log(eid, 'warn', 'Ahí no hay un muro ni una cerca que trepar.');
    (world.climbs ??= new Map()).set(eid, `${x},${y}`);
    enqueueMove(world, eid, dx, dy);
  },

  // Ciudad, fase 3: comerciar con el vendedor vecino {dx, dy} (manda su tienda) y comprarle {id, qty} de su cofre.
  trade(eid, msg) {
    if (!canHandle(eid)) return;
    const s = vendorAt(eid, msg);
    if (s) sendShop(eid, s);
  },
  buy(eid, msg) {
    if (!canHandle(eid)) return;
    const s = vendorAt(eid, msg);
    if (!s) return;
    const it = s.list.find((i) => i.id === msg.id), qty = Number(msg.qty ?? 1), price = it && forSale(s.kind, it.base) && salePrice(it.base);
    if (!it || !price) return sendShop(eid, s);
    if (!Number.isInteger(qty) || qty < 1 || qty > it.qty) return log(eid, 'warn', 'No le quedan tantos.');
    const total = price * qty, name = CREATURES[s.kind].name;
    if (purse(eid) < total) return log(eid, 'warn', `No te alcanza: ${itemName(it.base, qty)} cuesta ${money(total)} y llevas ${money(purse(eid))}.`);
    const stacks = ITEMS[it.base].stack && !ITEMS[it.base].rotMin && Inventory.items[eid].some((i) => i.base === it.base && plain(i));
    if (!stacks && Inventory.items[eid].length >= INVENTORY_MAX) return log(eid, 'warn', 'Llevas demasiadas cosas.');
    if (!fits(eid, ITEMS[it.base].lb * qty)) return log(eid, 'warn', 'No puedes cargar con eso: pesa demasiado.');
    pay(eid, total, s);
    if (qty === it.qty) { // el objeto entero pasa del cofre al inventario
      s.list.splice(s.list.indexOf(it), 1);
      addToInventory(eid, [it]);
    } else {
      it.qty -= qty;
      db.setQty(it.id, it.qty);
      addToInventory(eid, [{ id: db.createItem(Player.charId[eid], it.base, { qty }), base: it.base, qty }]);
    }
    const events = [{ type: 'buy', a: eid, b: s.v, bName: label(world, s.v), item: it.base, qty, price: total, private: true }];
    tire(world, eid, FATIGUE.trade, events);
    handleEvents(events);
    sendShop(eid, s);
  },

  // Fase 6: trueque. `barter {dx, dy}` lo abre con el jugador vecino (también de lejos, por goto); los demás actúan sobre el
  // trueque en curso: `barterSet {id, qty}` (tu oferta), `barterEven` (igualar con monedas), `barterOk` (aceptar o retirar la
  // aceptación), `barterCancel`.
  // Vida de los NPC, fase 6: dar una propina al bardo que tienes al lado ({dx, dy, pc}): va a su bolsa y te canta ya un rumor.
  tip(eid, msg) {
    if (!canHandle(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0), pc = Number(msg.pc);
    const c = world.occupancy.get(`${Position.x[eid] + dx},${Position.y[eid] + dy}`);
    if ((!dx && !dy) || c === undefined || !world.purses?.has(c) || !CREATURES[Creature.kind[c]]?.bard || hasComponent(world, c, Dying)) return log(eid, 'warn', 'No tienes al bardo al lado.');
    if (!Number.isInteger(pc) || pc < 1 || pc > 100_000) return log(eid, 'warn', 'La propina va en monedas de cobre (1 o más).');
    if (Creature.state[c] === 'dormir') return log(eid, 'warn', `${label(world, c)} está durmiendo.`);
    if (!pay(eid, pc)) return log(eid, 'warn', 'No te alcanzan las monedas.');
    world.purses.set(c, world.purses.get(c) + pc);
    const b = world.bards?.get(c);
    if (b) b.force = true; // canta en su próxima decisión
    world.dirtySelf.add(eid);
    const events = [];
    tire(world, eid, FATIGUE.talk, events);
    events.push({ type: 'tip', a: eid, b: c, bName: label(world, c), pc, private: true });
    handleEvents(events);
  },
  // Vida de los NPC, fase 5: Hablar con la gente de la ciudad que tienes al lado: te cuenta un consejo de su oficio (evento `say`).
  // Cansa poco (FATIGUE.talk). Desde lejos llega por mirar → Enter (GOTO_THEN).
  talk(eid, msg) {
    if (hasComponent(world, eid, Ghost) || hasComponent(world, eid, Dying)) return log(eid, 'warn', 'Ahora no puedes hablar con nadie.');
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    const c = world.occupancy.get(`${Position.x[eid] + dx},${Position.y[eid] + dy}`);
    if ((!dx && !dy) || c === undefined || !hasComponent(world, c, Creature) || !CREATURES[Creature.kind[c]].npc || Math.max(Math.abs(dx), Math.abs(dy)) > TALK_R) {
      return log(eid, 'warn', 'No tienes a nadie de la ciudad al lado para hablar.');
    }
    if (hasComponent(world, c, Dying)) return log(eid, 'warn', `${label(world, c)} no está para charlas.`);
    if (Creature.state[c] === 'dormir') return log(eid, 'warn', `${label(world, c)} está durmiendo.`);
    const events = [];
    busyWith(c); // cerrajería, fase 3: hablando, casi no se da cuenta de nada
    tire(world, eid, FATIGUE.talk, events);
    events.push({ type: 'say', a: c, aName: label(world, c), b: eid, text: tipFor(Creature.kind[c]) });
    handleEvents(events);
  },
  barter(eid, msg) {
    if (!canHandle(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    const b = world.occupancy.get(`${Position.x[eid] + dx},${Position.y[eid] + dy}`);
    if ((!dx && !dy) || b === undefined || !hasComponent(world, b, Player) || !sockets.has(b)) return log(eid, 'warn', 'Para comerciar tienes que tener a otro jugador al lado.');
    if (barters.has(eid)) return log(eid, 'warn', 'Ya estás en un trueque (Esc en su ventana lo cancela).');
    if (barters.has(b) || hasComponent(world, b, Ghost) || hasComponent(world, b, Jailed)) return log(eid, 'warn', `${Look.name[b]} no puede comerciar ahora.`);
    const s = { a: eid, b, offer: new Map([[eid, new Map()], [b, new Map()]]), ok: new Set() };
    barters.set(eid, s);
    barters.set(b, s);
    log(b, 'info', `${Look.name[eid]} quiere comerciar contigo: se abre el trueque (Esc lo rechaza).`);
    sendBarter(s);
  },
  barterSet(eid, msg) {
    const s = barters.get(eid), qty = Number(msg.qty);
    if (!s || !Number.isInteger(qty) || qty < 0) return;
    const it = Inventory.items[eid].find((i) => i.id === msg.id);
    if (!it || it.equipped) return log(eid, 'warn', 'Eso no lo puedes ofrecer (lo equipado, quítatelo antes).');
    setOffer(s, eid, it.id, Math.min(qty, it.qty));
  },
  barterEven(eid) {
    const s = barters.get(eid);
    if (!s) return;
    let need = offerValue(s, other(s, eid)) - offerValue(s, eid);
    if (need <= 0) return log(eid, 'info', 'Tu oferta ya vale lo mismo o más que la suya.');
    const mine = s.offer.get(eid), coins = COINS.map((base) => Inventory.items[eid].find((i) => i.base === base)).filter(Boolean);
    for (const it of coins) { // de la moneda más grande a la más chica, sin pasarse
      const v = ITEMS[it.base].coin, n = Math.min(it.qty - (mine.get(it.id) ?? 0), Math.floor(need / v));
      if (n > 0) { mine.set(it.id, (mine.get(it.id) ?? 0) + n); need -= n * v; }
    }
    for (const it of [...coins].reverse()) { // lo que queda, con la moneda más chica que alcance (te pasas un poco)
      if (need <= 0) break;
      if (it.qty - (mine.get(it.id) ?? 0) > 0) { mine.set(it.id, (mine.get(it.id) ?? 0) + 1); need -= ITEMS[it.base].coin; }
    }
    if (need > 0) log(eid, 'warn', 'No te alcanzan las monedas para igualar: pones todo lo que tienes.');
    s.ok.clear();
    sendBarter(s);
  },
  barterOk(eid) {
    const s = barters.get(eid);
    if (!s) return;
    if (s.ok.has(eid)) s.ok.delete(eid);
    else s.ok.add(eid);
    if (s.ok.size === 2) return doBarter(s);
    sendBarter(s);
  },
  barterCancel(eid) { endBarter(eid, 'cancelaste'); },

  // Fase 5: venderle al vendedor vecino {dx, dy} el objeto {id, qty} de tu inventario (lo de su oficio, a la mitad del precio
  // de D&D), si le alcanza la bolsa y le cabe en el cofre. El objeto va a su cofre (lo revende) y las monedas salen de él.
  sell(eid, msg) {
    if (!canHandle(eid)) return;
    const s = vendorAt(eid, msg);
    if (!s) return;
    const it = Inventory.items[eid].find((i) => i.id === msg.id), qty = Number(msg.qty ?? 1);
    if (!it || it.equipped || !buys(s.kind, it.base)) return sendShop(eid, s);
    if (!Number.isInteger(qty) || qty < 1 || qty > it.qty) return log(eid, 'warn', 'No tienes tantos.');
    if (s.kind === 'tabernero' && sellToBarrel(eid, s, it)) return;
    const total = buyPrice(it.base) * qty, name = CREATURES[s.kind].name;
    if (chestPurse(s.list) < total) return log(eid, 'warn', `Al ${name} no le alcanza: tiene ${money(chestPurse(s.list))} y eso vale ${money(total)}.`);
    const same = ITEMS[it.base].stack && !ITEMS[it.base].rotMin && plain(it) && s.list.find((i) => i.base === it.base && plain(i));
    if (!same && s.list.length >= CHEST_MAX) return log(eid, 'warn', `El ${name} no tiene dónde guardarlo: su cofre está lleno.`);
    const whole = qty === it.qty;
    if (whole) Inventory.items[eid] = Inventory.items[eid].filter((i) => i !== it);
    else {
      it.qty -= qty;
      db.setQty(it.id, it.qty);
    }
    if (same) { // se junta con su pila del cofre
      same.qty += qty;
      db.setQty(same.id, same.qty);
      if (whole) db.deleteItem(it.id);
    } else if (whole) {
      db.groundItems([it.id], s.x, s.y);
      s.list.push({ id: it.id, base: it.base, qty });
    } else s.list.push({ id: db.createItem(null, it.base, { x: s.x, y: s.y, qty }), base: it.base, qty });
    takeCoins(s.list, s.x, s.y, total);
    for (const [base, n] of coinsFor(total)) giveOrDrop(eid, base, n);
    world.dirtySelf.add(eid);
    const events = [{ type: 'sell', a: eid, b: s.v, bName: label(world, s.v), item: it.base, qty, price: total, private: true }];
    tire(world, eid, FATIGUE.trade, events);
    handleEvents(events);
    sendShop(eid, s);
  },

  // Robar a un jugador adyacente en la dirección {dx, dy}, o a un vendedor de la ciudad (de su cofre; ciudad, fase 4).
  steal(eid, msg) {
    if (!canHandle(eid) || !notRunning(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    const b = world.occupancy.get(`${Position.x[eid] + dx},${Position.y[eid] + dy}`);
    // Cerrajería, fase 3 (decisión del usuario): a un NPC se le roba lo que lleva encima (sus llaves), no lo de su cofre.
    const npc = b !== undefined && hasComponent(world, b, Creature) && CREATURES[Creature.kind[b]].npc;
    if ((!dx && !dy) || b === undefined || (!hasComponent(world, b, Player) && !npc)) return log(eid, 'warn', 'Solo puedes robar a otro jugador o a alguien de la ciudad que tengas al lado.');
    if (Inventory.items[eid].length >= INVENTORY_MAX) return log(eid, 'warn', 'Llevas demasiadas cosas.');
    const now = Date.now();
    if (now < Actor.nextAttack[eid]) return log(eid, 'warn', 'Todavía te estás recuperando de tu última acción.');
    const from = npc ? npcCarry(b) : Inventory.items[b];
    const r = steal(world, eid, b, now, from);
    if (r.item && npc && r.item.base === 'llave') { // una llave del NPC: el ladrón se lleva una con su código; hoy no la recupera (townLocks cambia la cerradura)
      const l = locks.get(r.item.id);
      if (!world.keysTaken.has(b)) world.keysTaken.set(b, new Set());
      world.keysTaken.get(b).add(r.item.id);
      world.keysStolen.add(r.item.id);
      if (l) giveKey(eid, l.code);
    } else if (r.item) {
      Inventory.items[b] = Inventory.items[b].filter((i) => i !== r.item);
      stolen.set(r.item.id, { char: Player.charId[b] });
      world.dirtySelf.add(b);
      if (fits(eid, ITEMS[r.item.base].lb * r.item.qty)) addToInventory(eid, [r.item]);
      else { // demasiado peso: cae a los pies del ladrón
        const [x, y] = here(eid);
        db.groundItems([r.item.id], x, y);
        addToPile(world, x, y, [{ id: r.item.id, base: r.item.base, qty: r.item.qty }]);
        log(eid, 'warn', 'Demasiado peso: lo robado cae a tus pies.');
      }
    }
    handleEvents(r.events);
  },

  // Trabajar el tile adyacente en la dirección {dx, dy} (talar, picar…), o el propio con {0, 0} (despiezar lo que
  // tienes a los pies, cortar los juncos que pisas): oficios, ver `work` en tiles.js.
  work(eid, msg) {
    if (!canHandle(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    const r = startWork(world, eid, Position.x[eid] + dx, Position.y[eid] + dy, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents([r]);
  },

  // Reparar lo construido en la casilla vecina {dx, dy} (mirar → Enter; estructuras, fase 2): cualquiera, con martillo y material.
  repair(eid, msg) {
    if (!canHandle(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    const r = startRepair(world, eid, Position.x[eid] + dx, Position.y[eid] + dy, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents([r]);
  },

  // Inspeccionar la casilla vecina o la propia {dx, dy} (tecla e): busca carnada y a quien esté oculto ahí.
  // Cerrajería, fase 2: trancar con su llave la cerradura destrancada (forzada) de la casilla vecina {dx, dy} (mirar → Enter).
  relock(eid, msg) {
    if (!canHandle(eid)) return;
    const x = Position.x[eid] + Math.sign(Number(msg.dx) || 0), y = Position.y[eid] + Math.sign(Number(msg.dy) || 0), l = locks.get(`${x},${y}`);
    if (!l) return log(eid, 'warn', 'Ahí no hay ninguna cerradura.');
    if (!l.loose) return log(eid, 'warn', 'Ya está trancada.');
    if (!hasKeyFor(eid, l)) return log(eid, 'warn', 'Para trancarla necesitas su llave.');
    if (!spendRound(eid)) return;
    setLock(x, y, { ...l, loose: false });
    const events = [{ type: 'relock', a: eid, what: TILES[tileAt(x, y)].name, lock: lockName(l.lvl), at: [x, y], private: true }];
    tire(world, eid, FATIGUE.relock, events);
    handleEvents(events);
  },

  // Cerrajería, fase 2: forzar con ganzúa la cerradura de la casilla vecina {dx, dy} (mirar → Enter; a distancia: GOTO_THEN).
  pick(eid, msg) {
    if (!canHandle(eid)) return;
    const x = Position.x[eid] + Math.sign(Number(msg.dx) || 0), y = Position.y[eid] + Math.sign(Number(msg.dy) || 0);
    if (!inBounds(x, y)) return;
    const r = startPick(world, eid, x, y, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents([r]);
  },

  search(eid, msg) {
    if (!canHandle(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    if (!inBounds(Position.x[eid] + dx, Position.y[eid] + dy)) return;
    const r = startWork(world, eid, Position.x[eid] + dx, Position.y[eid] + dy, Date.now(), true);
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents([r]);
  },

  // Leer la zona (tecla X): bioma, agua cercana y, con Supervivencia, cuánto queda de cada especie.
  survey(eid) {
    if (!canHandle(eid)) return;
    const now = Date.now(), r = survey(world, eid, (cx, cy) => ecology.area(cx, cy, now), now);
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents(r);
  },

  // Comer o beber una comida o bebida del inventario {id} (acción de su ficha): gasta el asalto; lo crudo puede contagiar la
  // fiebre. Supervivencia, fase 1: no si no hace falta (ni hambre ni sed de lo que quita).
  eat(eid, msg) {
    if (!canHandle(eid) || !Number.isInteger(msg.id)) return;
    const it = Inventory.items[eid].find((i) => i.id === msg.id), food = it && ITEMS[it.base];
    if (!food?.food && !food?.water) return log(eid, 'warn', 'Eso no se come.');
    const s = Actor.stats[eid];
    if ((!food.food || s.hunger < SATED) && (!food.water || s.thirst < SATED)) return log(eid, 'warn', food.food ? 'No tienes hambre.' : 'No tienes sed.');
    const now = Date.now();
    if (now < Actor.nextAttack[eid]) return log(eid, 'warn', 'Todavía te estás recuperando de tu última acción.');
    Actor.nextAttack[eid] = now + ROUND_MS;
    const events = [];
    eatMeal(eid, it, now, events);
    handleEvents(events);
  },

  // Agricultura (supervivencia y agricultura, fase 3): sembrar las semillas {id} en el surco vecino o propio {dx, dy}, sin
  // cultivo (cualquiera siembra y cosecha en cualquier surco: decisión del usuario, fase 7), en cualquier bioma (granja
  // silvestre, fase 1: fuera del suyo crece a la mitad y la CD sube). Agricultura contra la CD del cultivo (farmCheck): si
  // sale, suma un cuidado; la semilla queda plantada igual. Gasta el asalto y cansa. También desde mirar → Enter (GOTO_THEN).
  sow(eid, msg) {
    if (!canHandle(eid) || !Number.isInteger(msg.id)) return;
    const it = Inventory.items[eid].find((i) => i.id === msg.id), kind = it && SEEDS[it.base];
    if (!kind) return log(eid, 'warn', 'Eso no se siembra.');
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0), x = Position.x[eid] + dx, y = Position.y[eid] + dy;
    if (tileAt(x, y) !== FIELD) return log(eid, 'warn', 'Se siembra en un surco: ara la tierra antes (B, con una azada).');
    if (crops.has(`${x},${y}`)) return log(eid, 'warn', 'Ese surco ya está sembrado.');
    if (!spendRound(eid)) return;
    const now = Date.now(), off = !growsIn(kind, biomeAt(x, y)), events = [];
    const check = farmCheck(world, eid, CROPS[kind].dc + (off ? OFF_BIOME_DC : 0), events);
    consume(eid, { [it.base]: 1 });
    saveCrop(x, y, { kind, grown: 0, t: now, wet: now, care: check.ok ? 1 : 0, irrigated: irrigated(x, y), off, wk: weatherKey(world, now) }, now);
    tire(world, eid, FATIGUE.sow, events);
    events.unshift({ type: 'sow', a: eid, aName: Player.name[eid], name: CROPS[kind].name, irrigated: crops.get(`${x},${y}`).irrigated, off: off && biomesText(kind, BIOME_NAMES), ...check, at: [x, y], private: true });
    handleEvents(events);
  },

  // Agricultura: regar el cultivo de {dx, dy} y sus vecinos (WATER_R) con WATER_TRAGOS tragos de agua de los odres o baldes
  // que lleve (fase 7). También desde mirar → Enter y desde la ficha del odre o balde de agua. Granja silvestre, fase 1: si
  // alguno tenía sed, una tirada de Agricultura contra WATER_DC (+OFF_BIOME_DC si alguno está fuera de su bioma); si sale,
  // cada uno de los que tenían sed suma un cuidado (hasta CARE_MAX). Regar lo que no tiene sed no cuenta (ni entrena).
  water(eid, msg) {
    if (!canHandle(eid)) return;
    if (tragosIn(world, Inventory.items[eid], 'agua') < WATER_TRAGOS) return log(eid, 'warn', `Necesitas ${WATER_TRAGOS} tragos de agua para regar (llena un odre o un balde en un río, un lago o la fuente).`);
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0), x = Position.x[eid] + dx, y = Position.y[eid] + dy;
    const thirsty = [];
    for (let j = -WATER_R; j <= WATER_R; j++) for (let i = -WATER_R; i <= WATER_R; i++) {
      const c = crops.get(`${x + i},${y + j}`);
      if (c && !c.irrigated) thirsty.push([x + i, y + j]);
    }
    if (!thirsty.length) return log(eid, 'warn', crops.has(`${x},${y}`) ? 'Ese cultivo tiene riego: el agua dulce está cerca.' : 'Ahí no hay nada sembrado que regar.');
    if (!spendRound(eid)) return;
    const now = Date.now();
    spendLiquid(eid, 'agua', WATER_TRAGOS);
    const events = [], dry = thirsty.map(([cx, cy]) => crops.get(`${cx},${cy}`)).filter((c) => now >= c.wet);
    const check = dry.length ? farmCheck(world, eid, WATER_DC + (dry.some((c) => c.off) ? OFF_BIOME_DC : 0), events) : null;
    if (check?.ok) for (const c of dry) c.care = Math.min(CARE_MAX, (c.care ?? 0) + 1);
    for (const [cx, cy] of thirsty) waterCrop(cx, cy, now);
    tire(world, eid, FATIGUE.water, events);
    events.unshift({ type: 'water', a: eid, aName: Player.name[eid], n: thirsty.length, ...check, at: [x, y], private: true });
    handleEvents(events);
  },

  // Agricultura: cosechar el cultivo maduro de {dx, dy} (tuyo): Agricultura contra su CD (reapCrop) → producto y semillas al
  // inventario (o a los pies). El surco queda libre (la alfalfa vuelve a brotar). También desde mirar → Enter.
  reap(eid, msg) {
    if (!canHandle(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0), x = Position.x[eid] + dx, y = Position.y[eid] + dy;
    const c = crops.get(`${x},${y}`), now = Date.now();
    if (!c) return log(eid, 'warn', 'Ahí no hay nada sembrado.');
    advance(c, now);
    if (stageOf(c) < 2) return log(eid, 'warn', `${CROPS[c.kind].name} todavía no está maduro.`);
    if (!spendRound(eid)) return;
    const events = reapCrop(world, eid, c, x, y), ev = events[0], info = CROPS[c.kind];
    if (info.regrow) saveCrop(x, y, { ...c, grown: 0, t: now, care: 0, view: null }, now);
    else saveCrop(x, y, null, now);
    giveOrDrop(eid, info.item, ev.qty);
    if (ev.seeds) giveOrDrop(eid, info.seed, ev.seeds);
    for (const [base, n] of Object.entries(info.extra ?? {})) giveOrDrop(eid, base, n); // fase 6: la paja
    handleEvents(events);
  },

  // Supervivencia, fase 2: aplicar el remedio {id} a quien está en {dx, dy} (0, 0 = a ti mismo; si no, un jugador vecino)
  // contra su enfermedad (treatDisease: Supervivencia contra la CD; si sale, cuenta como una salvación superada). Se gasta
  // salga o no; gasta el asalto. También desde mirar → Enter (GOTO_THEN).
  treat(eid, msg) {
    if (!canHandle(eid) || !Number.isInteger(msg.id)) return;
    const it = Inventory.items[eid].find((i) => i.id === msg.id);
    if (!it || !ITEMS[it.base].cure) return log(eid, 'warn', 'Eso no es un remedio.');
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    const b = !dx && !dy ? eid : world.occupancy.get(`${Position.x[eid] + dx},${Position.y[eid] + dy}`);
    if (b === undefined || !hasComponent(world, b, Player) || hasComponent(world, b, Ghost)) return log(eid, 'warn', 'Ahí no hay nadie a quien curar.');
    if (!Actor.stats[b].disease) return log(eid, 'warn', b === eid ? 'No estás enfermo.' : `${Player.name[b]} no está enfermo.`);
    if (!spendRound(eid)) return;
    const r = treatDisease(world, eid, b, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    consume(eid, { [it.base]: 1 });
    handleEvents(r);
  },

  // Supervivencia, fase 2: pedirle al sacerdote del templo (al lado, despierto) que te quite la enfermedad: CURE_PC (150 po, el
  // precio de D&D) que van a su bolsa. Lo perdido (Des, Con) no lo devuelve: se recupera solo. También desde mirar → Enter.
  cure(eid, msg) {
    if (!canHandle(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    const c = world.occupancy.get(`${Position.x[eid] + dx},${Position.y[eid] + dy}`);
    if ((!dx && !dy) || c === undefined || !hasComponent(world, c, Creature) || !CREATURES[Creature.kind[c]].priest || hasComponent(world, c, Dying)) {
      return log(eid, 'warn', 'No tienes al sacerdote al lado.');
    }
    if (Creature.state[c] === 'dormir') return log(eid, 'warn', `${label(world, c)} está durmiendo.`);
    const s = Actor.stats[eid];
    if (!s.disease) return log(eid, 'warn', 'No estás enfermo.');
    if (!pay(eid, CURE_PC)) return log(eid, 'warn', `Quitar una enfermedad cuesta ${money(CURE_PC)} y no te alcanza.`);
    world.purses.set(c, (world.purses.get(c) ?? 0) + CURE_PC);
    const name = TRAITS[s.disease.key].name;
    s.disease = null;
    world.dirtySelf.add(eid);
    world.dirty.add(eid);
    const events = [];
    tire(world, eid, FATIGUE.talk, events);
    events.push({ type: 'cure', a: c, b: eid, aName: label(world, c), bName: label(world, eid), name, pc: CURE_PC });
    handleEvents(events);
  },

  // Supervivencia, fase 1: beber del agua dulce de la casilla vecina o la propia {dx, dy} (río, lago, arroyo, vado, foso,
  // fuente: `drink` en tiles.js; el mar no). Quita toda la sed; gasta el asalto y cansa (FATIGUE.drink).
  drink(eid, msg) {
    if (!canHandle(eid)) return;
    const w = freshWater(eid, msg);
    if (!w) return;
    if (Actor.stats[eid].thirst < SATED) return log(eid, 'warn', 'No tienes sed.');
    if (!spendRound(eid)) return;
    const events = [];
    setNeed(world, eid, 'thirst', 0, events);
    tire(world, eid, FATIGUE.drink, events);
    events.push({ type: 'drink', a: eid, what: w.t.name, at: [w.x, w.y], private: true });
    handleEvents(events);
  },

  // Llenar de agua dulce (la casilla vecina o la propia {dx, dy}) los odres y baldes vacíos y los de agua a medias que lleves:
  // todos los que pueda cargar (fillVessels). Gasta el asalto y cansa como beber.
  fill(eid, msg) {
    if (!canHandle(eid)) return;
    const w = freshWater(eid, msg);
    if (!w) return;
    const inv = Inventory.items[eid];
    if (!inv.some((i) => ITEMS[i.base].vessel || (ITEMS[i.base].holds === 'agua' && fillOf(world, i) < ITEMS[i.base].cap)))
      return log(eid, 'warn', 'No llevas odres ni baldes vacíos (el curtidor vende odres; el balde lo hace el carpintero).');
    if (!spendRound(eid)) return;
    const r = fillVessels(eid, 'agua', Infinity);
    if (!r.k) return log(eid, 'warn', `No puedes con más peso: el agua pesa ${TRAGO_LB} lb por trago.`);
    const events = [];
    tire(world, eid, FATIGUE.drink, events);
    events.push({ type: 'fill', a: eid, n: r.k, of: r.of, what: w.t.name, at: [w.x, w.y], private: true });
    handleEvents(events);
  },

  // Barriles (supervivencia y agricultura, fase 7). Echar al barril vecino {dx, dy} el líquido {liquid} de los odres y baldes que
  // lleve (el barril vacío o con ese mismo líquido; la leche no: se agria). Sin cerradura, como los cofres. También desde mirar → Enter.
  pour(eid, msg) {
    if (!canHandle(eid) || !Object.hasOwn(LIQUIDS, msg.liquid ?? '')) return;
    const at = barrelNear(eid, msg);
    if (!at) return;
    const l = msg.liquid, b = at.b, have = tragosIn(world, Inventory.items[eid], l);
    if (LIQUIDS[l].rotMin) return log(eid, 'warn', `La ${LIQUIDS[l].name} se agria en el barril: bébela o dásela a alguien.`);
    const tl = tavernLiquid(at.x, at.y);
    if (tl && tl !== l) return log(eid, 'warn', `Ese barril de la taberna es solo de ${LIQUIDS[tl].name}.`);
    if (b && b.liquid !== l) return log(eid, 'warn', `El barril tiene ${LIQUIDS[b.liquid].name}: lleva un solo líquido (sácalo antes).`);
    if (!have) return log(eid, 'warn', `No llevas ${LIQUIDS[l].name}.`);
    const n = Math.min(have, BARREL_CAP - (b?.n ?? 0));
    if (n <= 0) return log(eid, 'warn', `El barril está lleno (${BARREL_CAP} tragos).`);
    if (!spendRound(eid)) return;
    spendLiquid(eid, l, n);
    saveBarrel(at.x, at.y, { liquid: l, n: (b?.n ?? 0) + n });
    const events = [];
    tire(world, eid, FATIGUE.drink, events);
    events.unshift({ type: 'pour', a: eid, liquid: LIQUIDS[l].name, n, total: (b?.n ?? 0) + n, cap: BARREL_CAP, at: [at.x, at.y], private: true });
    handleEvents(events);
  },
  // Llenar del barril vecino {dx, dy} los odres y baldes que lleve (los que tienen ese líquido a medias y los vacíos).
  draw(eid, msg) {
    if (!canHandle(eid)) return;
    const at = barrelNear(eid, msg);
    if (!at) return;
    const b = at.b;
    if (!b) return log(eid, 'warn', 'El barril está vacío.');
    const inv = Inventory.items[eid];
    if (!inv.some((i) => ITEMS[i.base].vessel || (ITEMS[i.base].holds === b.liquid && fillOf(world, i) < ITEMS[i.base].cap)))
      return log(eid, 'warn', 'No llevas odres ni baldes vacíos (ni a medias de lo mismo) para llenar.');
    if (!spendRound(eid)) return;
    const r = fillVessels(eid, b.liquid, b.n);
    if (!r.n) return log(eid, 'warn', `No puedes con más peso: cada trago pesa ${TRAGO_LB} lb.`);
    saveBarrel(at.x, at.y, { liquid: b.liquid, n: b.n - r.n });
    if (tavernLiquid(at.x, at.y)) crime(eid, 'robo', vendors.get('tabernero') ?? -1); // el barril del tabernero: es robo
    const events = [];
    tire(world, eid, FATIGUE.drink, events);
    events.unshift({ type: 'draw', a: eid, liquid: LIQUIDS[b.liquid].name, n: r.n, k: r.k, left: b.n - r.n, at: [at.x, at.y], private: true });
    handleEvents(events);
  },
  // Supervivencia, fase 7: comprarle al tabernero vecino {dx, dy} del barril de {liquid} (TAVERN_LIQUIDS): {mode: 'sip'} un trago
  // que bebes en la barra, {mode: 'fill'} que te llene los odres y baldes (los tragos que te alcancen). Se paga por trago
  // (tragoSale) y va a su bolsa. También desde mirar → Enter (GOTO_THEN).
  tavern(eid, msg) {
    if (!canHandle(eid) || !TAVERN_LIQUIDS.includes(msg.liquid)) return;
    const s = vendorAt(eid, msg);
    if (!s) return;
    if (s.kind !== 'tabernero') return log(eid, 'warn', 'Eso se le pide al tabernero.');
    const l = msg.liquid, name = LIQUIDS[l].name, at = tavernBarrel(l), b = at?.b, price = tragoSale(l);
    if (!b?.n) return log(eid, 'warn', `Al tabernero no le queda ${name}.`);
    const can = Math.floor(purse(eid) / price);
    if (!can) return log(eid, 'warn', `No te alcanza: el trago de ${name} cuesta ${money(price)}.`);
    const events = [];
    let n = 1, k = 0;
    if (msg.mode === 'sip') eatMeal(eid, { base: filled('odre', l), bar: true }, Date.now(), events);
    else {
      const inv = Inventory.items[eid];
      if (!inv.some((i) => ITEMS[i.base].vessel || (ITEMS[i.base].holds === l && fillOf(world, i) < ITEMS[i.base].cap)))
        return log(eid, 'warn', `No llevas odres ni baldes vacíos (ni a medias de ${name}) para que te llene.`);
      ({ n, k } = fillVessels(eid, l, Math.min(b.n, can)));
      if (!n) return log(eid, 'warn', `No puedes con más peso: cada trago pesa ${TRAGO_LB} lb.`);
    }
    pay(eid, n * price, s);
    saveBarrel(at.x, at.y, { liquid: l, n: b.n - n });
    world.dirtySelf.add(eid);
    tire(world, eid, FATIGUE.trade, events);
    events.unshift({ type: 'tavern', a: eid, bName: label(world, s.v), liquid: name, n, k, sip: msg.mode === 'sip', price: n * price, private: true });
    handleEvents(events);
  },

  // Cervecería: cualquiera (el trabajo es libre: decisión del usuario) hace fermentar el agua del barril vecino {dx, dy} en {kind} (BREWS): 1 ingrediente cada BREW_PER
  // tragos (los lleva encima). Tirada (brewCheck); si sale, gasta los ingredientes y fermenta BREW_MS (tile BREWING); si falla,
  // pierde uno. Gasta el asalto.
  brew(eid, msg) {
    if (!canHandle(eid) || !Object.hasOwn(BREWS, msg.kind ?? '')) return;
    const at = barrelNear(eid, msg);
    if (!at) return;
    const b = at.b, need = BREWS[msg.kind].needs;
    if (b?.liquid !== 'agua') return log(eid, 'warn', `Para ${msg.kind === 'cerveza' ? 'la cerveza' : 'el hidromiel'} el barril tiene que tener agua (échale la de tus odres o baldes).`);
    const k = Math.ceil(b.n / BREW_PER), has = Inventory.items[eid].reduce((t, i) => t + (i.base === need ? i.qty : 0), 0);
    if (has < k) return log(eid, 'warn', `Para ${b.n} tragos de agua necesitas ${itemName(need, k)} (1 cada ${BREW_PER} tragos); llevas ${has}.`);
    if (!spendRound(eid)) return;
    const events = brewCheck(world, eid, msg.kind, at.x, at.y), ev = events[0];
    Object.assign(ev, { n: b.n, need: itemName(need, ev.ok ? k : 1) });
    consume(eid, { [need]: ev.ok ? k : 1 });
    if (ev.ok) {
      saveBarrel(at.x, at.y, { liquid: 'agua', n: b.n, brew: msg.kind, until: Date.now() + BREW_MS });
      changeTile(at.x, at.y, BREWING);
    }
    handleEvents(events);
  },

  // Mascotas: alimentar (y domesticar) al animal de la casilla vecina {dx, dy} con la comida {id} del inventario.
  feed(eid, msg) {
    if (!canHandle(eid) || !Number.isInteger(msg.id)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    if (!dx && !dy) return;
    const r = feedAnimal(world, eid, dx, dy, msg.id, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents(r);
  },

  // Orden {pet, order, target?} (Net.id de la mascota y del objetivo de `atacar`) a una mascota propia (menú m).
  order(eid, msg) {
    if (hasComponent(world, eid, Ghost) || typeof msg.order !== 'string') return;
    const c = byNet(msg.pet), t = msg.target === undefined ? -1 : byNet(msg.target) ?? -1;
    if (c === undefined) return log(eid, 'warn', 'Esa mascota no está cerca.');
    // Vehículos, fase 4: atar a un punto elegido (msg.at = [x, y]).
    const at = Array.isArray(msg.at) && Number.isInteger(msg.at[0]) && Number.isInteger(msg.at[1]) ? { x: msg.at[0], y: msg.at[1] } : null;
    const r = orderPet(world, eid, c, msg.order, t, Date.now(), at);
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents(r);
  },

  // Vida de los NPC, fase 2: ponerle nombre {pet, name} a una mascota propia ('' se lo quita), desde cualquier distancia.
  petName(eid, msg) {
    const c = byNet(msg.pet), name = msg.name === '' ? '' : cleanName(msg.name);
    if (c === undefined || !hasComponent(world, c, Creature) || Creature.owner[c] !== Player.charId[eid]) return log(eid, 'warn', 'Esa mascota no es tuya o no está en el mundo.');
    if (name === null) return log(eid, 'warn', 'El nombre tiene que tener de 1 a 20 letras (y espacios).');
    const before = label(world, c);
    setNick(world, c, name);
    storePet(c);
    world.dirtySelf.add(eid); // el menú m muestra el nombre
    handleEvents([{ type: 'petName', a: eid, b: c, before, name, private: true }]);
  },

  // Arrear (mascotas, fase 2): alterna; tus mascotas cercanas se apartan de ti y se quedan donde las dejes.
  herd(eid) {
    if (hasComponent(world, eid, Ghost)) return;
    handleEvents([toggleHerd(world, eid)]);
  },

  // Entrenar a la mascota propia {pet} (Net.id) en el truco {trick} (mascotas, fase 3): un trabajo con ella al lado.
  train(eid, msg) {
    if (!canHandle(eid) || typeof msg.trick !== 'string') return;
    const c = byNet(msg.pet);
    if (c === undefined) return log(eid, 'warn', 'Esa mascota no está cerca.');
    const r = startTraining(world, eid, c, msg.trick, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents([r]);
  },

  // Lazo: soltar al animal que tienes enlazado (el lazo queda en tu mano).
  unlasso(eid) {
    if (!world.lassos.has(eid)) return log(eid, 'warn', 'No tienes a nadie enlazado.');
    const events = [];
    freeLasso(world, world.lassos.get(eid), events, 'released');
    handleEvents(events);
  },

  // Vehículos (fase 1): agarrar el de la casilla vecina {dx, dy} para empujarlo (tecla G, como en CDDA) o, si ya empujas uno,
  // soltarlo (sin dirección también).
  grab(eid, msg) {
    if (!hasComponent(world, eid, Grabbing) && !canHandle(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0), x = Position.x[eid] + dx, y = Position.y[eid] + dy;
    // Fase 4: un mueble o estación (`drag` en tiles.js) se levanta como entidad para arrastrarlo; si no se agarra, vuelve a tile
    // en el próximo tick (settleFurniture). Lo de la ciudad no se mueve.
    if (!hasComponent(world, eid, Grabbing) && (dx || dy) && TILES[tileAt(x, y)]?.drag && !isOccupied(world, x, y)) {
      if (inTown(x, y)) return log(eid, 'warn', 'Eso es de la ciudad: no se mueve de su sitio.');
      liftFurniture(x, y);
    }
    const r = grab(world, eid, dx, dy);
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents(r);
  },

  // Vehículos, fase 3: subir al pescante de la carreta de la casilla vecina {dx, dy} (Montar) o, si ya conduces, bajar.
  drive(eid, msg) {
    if (!canHandle(eid)) return;
    const r = drive(world, eid, Math.sign(Number(msg.dx) || 0), Math.sign(Number(msg.dy) || 0), Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents(r);
  },

  // Embarcaciones: subir a la pieza de la casilla vecina {dx, dy} (Marinero si está en el agua; también nadando) o, si vas a bordo,
  // bajar.
  board(eid, msg) {
    if (hasComponent(world, eid, Ghost) || hasComponent(world, eid, Dying) || cuffed(eid)) return log(eid, 'warn', 'Ahora no puedes subir a ninguna parte.');
    const r = board(world, eid, Math.sign(Number(msg.dx) || 0), Math.sign(Number(msg.dy) || 0), Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents(r);
  },

  // Vehículos, fase 2: enganchar tu mascota {pet} al carro que tenga al lado (tú, al lado de ella o del carro) o, si ya lo está,
  // desengancharla.
  hitch(eid, msg) {
    if (!canHandle(eid)) return;
    const c = byNet(msg.pet);
    if (c === undefined) return log(eid, 'warn', 'Esa mascota no está cerca.');
    const r = hitchPet(world, eid, c, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents(r);
  },

  // Fase 4: montar la mascota {pet} (a su lado, adulta, Grande y ensillada) o, si ya vas montado, bajarte.
  mount(eid, msg) {
    if (hasComponent(world, eid, Ghost) || hasComponent(world, eid, Dying)) return;
    if (hasComponent(world, eid, Mounted)) {
      const events = [];
      dismount(world, eid, events);
      return handleEvents(events);
    }
    const c = byNet(msg.pet);
    if (c === undefined) return log(eid, 'warn', 'Esa mascota no está cerca.');
    const r = mountPet(world, eid, c, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents(r);
  },

  // Fase 4: poner o quitar {on} la silla o las alforjas {what} a la mascota {pet}, a su lado.
  petGear(eid, msg) {
    if (!canHandle(eid) || typeof msg.what !== 'string') return;
    const c = byNet(msg.pet);
    if (c === undefined) return log(eid, 'warn', 'Esa mascota no está cerca.');
    const r = petGear(world, eid, c, msg.what, !!msg.on);
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents(r);
  },

  // Fase 4: ordeñar, esquilar o desplumar {what} a la mascota {pet}, a su lado.
  produce(eid, msg) {
    if (!canHandle(eid) || typeof msg.what !== 'string') return;
    const c = byNet(msg.pet);
    if (c === undefined) return log(eid, 'warn', 'Esa mascota no está cerca.');
    const r = petProduce(world, eid, c, msg.what, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents(r);
  },

  // Pide la lista de mascotas al día (al abrir el menú m): llega con `self`.
  pets(eid) {
    world.dirtySelf.add(eid);
  },

  // Despiezar un cadáver (o un pez) del inventario {id} (acción de su ficha): se deja a tus pies y se despieza ahí.
  butcher(eid, msg) {
    if (!canHandle(eid) || !Number.isInteger(msg.id)) return;
    const it = Inventory.items[eid].find((i) => i.id === msg.id);
    if (!it || ITEMS[it.base].cat !== 'cadaver') return;
    if (!bestTool(Inventory.items[eid], 'cuchillo')) return log(eid, 'warn', 'Necesitas un cuchillo para despiezar (cuchillo de cazador o daga).');
    const [x, y] = here(eid);
    Inventory.items[eid] = Inventory.items[eid].filter((i) => i !== it);
    db.groundItems([it.id], x, y);
    addToPile(world, x, y, [{ id: it.id, base: it.base, qty: it.qty }]);
    world.dirtySelf.add(eid);
    const r = startWork(world, eid, x, y, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents([r]);
  },

  // Pescar (tecla p): lanza el anzuelo a {x, y} con la carnada {id} del inventario.
  fish(eid, msg) {
    if (!canHandle(eid) || !Number.isInteger(msg.id) || !Number.isInteger(msg.x) || !Number.isInteger(msg.y) || !inBounds(msg.x, msg.y)) return;
    const r = startFishing(world, eid, msg.x, msg.y, msg.id, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents([r]);
  },

  // Fabricar la receta msg.key (RECIPES); las que colocan algo usan la casilla vecina {dx, dy}.
  craft(eid, msg) {
    if (!canHandle(eid) || typeof msg.key !== 'string' || !Object.hasOwn(RECIPES, msg.key)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    if (RECIPES[msg.key].place && !dx && !dy) return;
    const x = Position.x[eid] + dx, y = Position.y[eid] + dy;
    if (RECIPES[msg.key].place && !inBounds(x, y)) return;
    if (RECIPES[msg.key].copyKey && Number.isInteger(msg.id)) copyFrom.set(eid, msg.id); // cerrajería: duplicar la llave de su ficha
    const r = craft(world, eid, msg.key, x, y, Date.now()); // empieza el trabajo; al terminar, crafted()
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents([r]);
  },

  // Abrir o cerrar la puerta de la casilla vecina {dx, dy} (tecla o; chocar contra una cerrada también la abre). Para
  // cerrarla tiene que estar libre (nadie encima ni objetos).
  door(eid, msg) {
    if (!canHandle(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0), x = Position.x[eid] + dx, y = Position.y[eid] + dy;
    const t = TILES[tileAt(x, y)];
    if ((!dx && !dy) || !t?.door) return log(eid, 'warn', 'Ahí no hay ninguna puerta.');
    if (t.walkable && (isOccupied(world, x, y) || pileAt(world, x, y) !== undefined)) return log(eid, 'warn', 'Algo bloquea la puerta: no se puede cerrar.');
    if (!t.walkable && !opensLock(world, eid, x, y)) return handleEvents([{ type: 'locked', a: eid, x, y, what: t.name, at: [x, y], private: true }]); // cerrajería
    handleEvents([{ type: 'door', a: eid, x, y, into: t.door, private: true }]); // handleEvents cambia el tile
  },

  // Cerrajería, fase 1: poner o cambiar la cerradura de la casilla vecina {dx, dy} con la mejor cerradura que lleves. Lo que se
  // coloca no trae cerradura: se le pone después. Sin cerradura: en lo tuyo (o de nadie, fuera de la ciudad: isMine) la llave es
  // tuya; en lo de otro, solo con su dueño a ≤ OWNER_R (el cerrajero que trabaja para él) y la llave le llega al dueño. Con una
  // cerradura, si llevas su llave (te llevas la nueva). Código nuevo: las llaves viejas ya no abren; la cerradura vieja vuelve a
  // tu mochila. Mirar → Enter (a distancia: GOTO_THEN).
  // (`lock` ya es bloquear una habilidad en la hoja.)
  fitLock(eid, msg) {
    if (!canHandle(eid)) return;
    const x = Position.x[eid] + Math.sign(Number(msg.dx) || 0), y = Position.y[eid] + Math.sign(Number(msg.dy) || 0), t = TILES[tileAt(x, y)];
    if (!t?.lock) return log(eid, 'warn', 'Eso no lleva cerradura (solo los cofres y las puertas).');
    const old = locks.get(`${x},${y}`);
    if (old && !hasKeyFor(eid, old)) return handleEvents([{ type: 'locked', a: eid, x, y, what: t.name, at: [x, y], private: true }]);
    const owner = old || isMine(world, eid, x, y) ? eid : ownerNear(x, y);
    if (owner < 0) return log(eid, 'warn', 'Eso no es tuyo: para ponerle cerradura, su dueño tiene que estar cerca (la llave es para él).');
    const inv = Inventory.items[eid], it = inv.filter((i) => ITEMS[i.base].lock).sort((a, b) => ITEMS[b.base].lock - ITEMS[a.base].lock)[0];
    if (!it) return log(eid, 'warn', 'Necesitas una cerradura en la mochila (se hacen en el torno de cerrajero).');
    if (!spendRound(eid)) return;
    if (it.qty > 1) { it.qty--; db.setQty(it.id, it.qty); }
    else { inv.splice(inv.indexOf(it), 1); db.deleteItem(it.id); }
    if (old) giveOrDrop(eid, LOCKS[old.lvl].item, 1);
    lockUp(owner, x, y, ITEMS[it.base].lock);
    const lock = lockName(ITEMS[it.base].lock), events = [{ type: 'lockSet', a: eid, bName: owner === eid ? null : Look.name[owner], what: t.name, lock, old: old ? lockName(old.lvl) : null, at: [x, y], private: true }];
    if (owner !== eid) events.push({ type: 'lockGot', a: owner, aName: Look.name[eid], what: t.name, lock, at: [x, y], private: true }); // al dueño, con su llave
    tire(world, eid, FATIGUE.lock, events);
    handleEvents(events);
  },

  // Lo que hay cerca para fabricar (industria, fase 4): {base: cantidad} de los montones y cofres a la vista a ≤ CRAFT_R
  // (sin el inventario, que el cliente ya conoce). Lo pide el cliente al abrir los menús de construir/fabricar.
  near(eid) {
    const items = {};
    for (const src of craftSources(world, eid).slice(1)) for (const i of src.items) items[i.base] = (items[i.base] ?? 0) + i.qty;
    send(sockets.get(eid), { t: 'near', items });
  },

  // Cofres (industria, fase 2): abrir (ver el contenido), guardar y sacar. Sin dueño todavía: cualquiera usa cualquiera.
  chest(eid, msg) {
    if (!canHandle(eid)) return;
    const d = chestDir(eid, msg);
    if (d) sendChest(eid, d);
  },
  stash(eid, msg) {
    if (!canHandle(eid)) return;
    const d = chestDir(eid, msg);
    if (!d) return;
    const list = d.list, want = new Set(itemIds(msg.ids));
    const put = Inventory.items[eid].filter((i) => want.has(i.id));
    if (!put.length) return;
    const stored = [];
    let lb = weightOf(list);
    for (const it of put) {
      const same = ITEMS[it.base].stack && !ITEMS[it.base].rotMin && plain(it) && list.find((i) => i.base === it.base && plain(i)); // las pilas se juntan (lo gastado no)
      if (!same && list.length >= CHEST_MAX) {
        log(eid, 'warn', `${d.name} está lleno (${CHEST_MAX} cosas).`);
        break;
      }
      const w = ITEMS[it.base].lb * it.qty;
      if (d.maxLb && lb + w > d.maxLb) { // alforjas: lo que aguanta el animal; vehículo: su carga máxima
        log(eid, 'warn', `No cabe en ${d.art ?? 'el'} ${d.name}: ${itemName(it.base, it.qty)} (carga ${Math.round(lb)}/${d.maxLb} lb).`);
        continue;
      }
      lb += w;
      Inventory.items[eid].splice(Inventory.items[eid].indexOf(it), 1);
      if (same) {
        same.qty += it.qty;
        db.setQty(same.id, same.qty);
        db.deleteItem(it.id);
      } else {
        d.store([it.id]);
        list.push({ id: it.id, base: it.base, qty: it.qty });
      }
      stored.push(it);
    }
    if (!stored.length) return;
    log(eid, 'info', `Guardas en ${d.art ?? 'el'} ${d.name}: ${names(stored)}.`);
    world.dirtySelf.add(eid);
    if (d.vehicle !== undefined) cargoChanged(d.vehicle);
    sendChest(eid, d);
  },
  unstash(eid, msg) {
    if (!canHandle(eid)) return;
    const d = chestDir(eid, msg);
    if (!d) return;
    const list = d.list;
    let free = INVENTORY_MAX - Inventory.items[eid].length, lb = weightOf(Inventory.items[eid]);
    const max = limits(Actor.stats[eid].ab.fue).heavy, taken = [];
    for (const id of itemIds(msg.ids)) {
      const it = list.find((i) => i.id === id);
      if (!it) continue;
      const w = ITEMS[it.base].lb * it.qty, joins = ITEMS[it.base].stack && !ITEMS[it.base].rotMin && plain(it) && Inventory.items[eid].some((i) => i.base === it.base && plain(i));
      if (lb + w > max) { log(eid, 'warn', `Demasiado peso: no puedes cargar ${itemName(it.base, it.qty)}.`); continue; }
      if (!joins && free <= 0) { log(eid, 'warn', 'Llevas demasiadas cosas.'); break; }
      lb += w;
      if (!joins) free--;
      list.splice(list.indexOf(it), 1);
      taken.push(it);
    }
    if (!taken.length) return;
    addToInventory(eid, taken);
    log(eid, 'info', `Sacas de ${d.art ?? 'el'} ${d.name}: ${names(taken)}.`);
    const owner = d.vehicle !== undefined ? Vehicle.owner[d.vehicle] : 0;
    if (owner && owner !== Player.charId[eid]) { // vehículos: sacar de la carga ajena es robo (la guardia se lo devuelve al dueño)
      for (const it of taken) stolen.set(it.id, { char: owner });
      crime(eid, 'robo');
    } else if (d.pet === undefined && d.vehicle === undefined && !isMine(world, eid, d.x, d.y)) { // ciudad, fase 4: sacar de un cofre ajeno es robo
      for (const it of taken) stolen.set(it.id, { x: d.x, y: d.y });
      crime(eid, 'robo', vendorOfChest(d.x, d.y));
    }
    if (d.pet !== undefined) world.dirtySelf.add(eid); // carga de las alforjas en el menú m
    if (d.vehicle !== undefined) cargoChanged(d.vehicle);
    sendChest(eid, d);
  },

  // Descansar junto a una fogata (tecla z): activa/desactiva.
  rest(eid) {
    if (!canHandle(eid)) return;
    const r = toggleRest(world, eid);
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents([r]);
  },

  // Disparar el arma a distancia empuñada con la munición elegida (`ammo`, id; desde su ficha) o la primera pila de su tipo.
  fire(eid, msg) {
    if (!canHandle(eid) || !notRunning(eid)) return;
    const items = Inventory.items[eid], w = equipped(items).weapon;
    if (!w?.ammo) return log(eid, 'warn', 'No empuñas un arma a distancia (arco, ballesta u honda).');
    const fits = (i) => ITEMS[i.base].cat === 'municion' && ITEMS[i.base].ammo === w.ammo;
    const ammo = items.find((i) => i.id === msg.ammo && fits(i)) ?? items.find(fits);
    if (!ammo) return log(eid, 'warn', `No tienes munición para ${w.name}.`);
    launch(eid, msg, 'fire', w, ammo);
  },

  // Arrojar cualquier objeto del inventario (si estaba equipado, se lo quita).
  throw(eid, msg) {
    if (!canHandle(eid) || !notRunning(eid)) return;
    const it = Inventory.items[eid].find((i) => i.id === msg.id);
    if (!it) return log(eid, 'warn', 'Ya no llevas eso para arrojar.'); // autodisparo: se acabaron las jabalinas (corta la persecución)
    launch(eid, msg, 'throw', ITEMS[it.base], it);
  },

  // Issue #8: elegir lo del carcaj (tecla Q o la ficha del objeto): munición o jabalinas que lleves. Es configuración: no gasta
  // el asalto ni cansa.
  quiver(eid, msg) {
    if (!canHandle(eid)) return;
    const base = typeof msg.base === 'string' ? msg.base : '';
    if (!quiverable(base) || !Inventory.items[eid].some((i) => i.base === base)) return log(eid, 'warn', 'En el carcaj solo va munición o algo para arrojar que lleves (jabalinas, piedras, redes, lazos).');
    Actor.stats[eid].quiver = base;
    db.saveStats(Player.charId[eid], Actor.stats[eid]);
    log(eid, 'info', `Carcaj: ${itemName(base, 2)}.`);
    world.dirtySelf.add(eid);
  },
};

export function handleMessage(eid, ws, raw) {
  if (sockets.get(eid) !== ws) return;
  let msg;
  try { msg = JSON.parse(raw); } catch { return; }
  if (!msg || typeof msg !== 'object') return;
  if (msg.t === 'ping') { // issue #19: responde enseguida y no cuenta como actividad (lobby); `rtt` = el último que midió
    const rtt = Number(msg.rtt);
    if (Number.isFinite(rtt) && rtt >= 0 && rtt < 60_000) pings.set(ws, Math.round(rtt));
    return send(ws, { t: 'pong', ts: Number(msg.ts) || 0 });
  }
  if (!Object.hasOwn(HANDLERS, msg.t)) return;
  lastSeen.set(eid, Date.now()); // lobby: inactivo
  if (STOPS_TRAVEL.has(msg.t)) stopTravel(world, eid, []); // moverse a mano u otra acción: deja de ir
  if (areas.has(eid) && (STOPS_TRAVEL.has(msg.t) || AREA_STOPS.has(msg.t))) stopArea(eid); // y deja la tarea del área
  HANDLERS[msg.t](eid, msg);
}

// ---------- Bucle ----------
// Al pisar un montón, dice qué hay.
function notePile(eid) {
  const pile = pileAt(world, ...here(eid));
  if (pile !== undefined) log(eid, 'info', `Ves aquí: ${names(Pile.items[pile])}.`);
}

function tick() {
  const now = Date.now();
  // Día y noche, fase 2: la luz se recalcula en cada tick (las luces se mueven); al cambiar la fase (anochece, amanece)
  // se reenvían todas las entidades: cambia quién se ve y quién lleva antorcha (los guardias).
  resetLight(world);
  const dark = darkness(world, now);
  if (dark !== world.lastDark) {
    if (world.lastDark !== undefined) for (const e of query(world, [Net, Position])) world.dirty.add(e);
    world.lastDark = dark;
  }
  for (const c of faunaSystem(world, now, (cx, cy) => ecology.area(cx, cy, now))) despawn(c); // fauna por bioma: aparece y desaparece cerca de los jugadores
  const herdEvents = herdSystem(world, now); // arrear (mascotas, fase 2): antes de que piensen
  const aiEvents = [...herdEvents, ...aiSystem(world, now)];
  aiEvents.push(...travelSystem(world, now)); // ir y hacer: el próximo paso (o la acción al llegar) antes de moverse
  const { moved, events } = movementSystem(world, now);
  events.unshift(...aiEvents);
  events.push(...combatSystem(world, now), ...dyingSystem(world, now), ...stealthSystem(world, now), ...runSystem(world, now),
    ...workSystem(world, now), ...fishingSystem(world, now, (cx, cy) => ecology.area(cx, cy, now)), ...farmSystem(world, now), ...lassoSystem(world, now));
  events.push(...regenSystem(world, now), ...fatigueSystem(world, now), ...conditionSystem(world, now), ...toxinSystem(world, now), ...needsSystem(world, now), ...weatherSystem(world, now));
  burnOut(now);
  lightTick(now); // día y noche, fase 3: combustible de las luces empuñadas
  rot(now);
  regrowth(now);
  cropTick(now);
  barrelTick(now);
  repairTown(now);
  townDay(now);
  payroll(now);
  npcPlans(now);
  handleEvents(greetSystem(world, now)); // vida de los NPC, fase 5: saludos
  prisons(now);
  barterCheck(now);
  camp(now);

  flushMoves(moved, events);
  // Tareas en un área: después de flushMoves, que es donde se hace la acción de la casilla a la que se llegó (`arrive`): antes,
  // el viaje ya no está y parecería libre (mandaba a la próxima sin haber hecho esta y la acción chocaba con el asalto).
  areaTick(Date.now());
}

// ---------- Tareas en un área ----------
// areas: eid → {name, tiles: [[x, y]…] que faltan, reach, then, cur (la de ahora), warned}. El jugador va a la casilla más cercana
// y hace `then` como ir y hacer (HANDLERS.goto: los handlers validan todo como siempre); cuando quedó libre (sin ir, trabajar,
// pescar ni esperar el asalto), la siguiente. La cortan: moverse u otra acción a mano (handleMessage), lo que corta ir y hacer
// o el trabajo (AREA_STOP_EVENTS) y cualquier aviso del handler de una casilla (`warned`, por `log`).
const areas = new Map();

function stopArea(eid, done = false) {
  const a = areas.get(eid);
  if (!a) return;
  areas.delete(eid);
  world.dirtySelf.add(eid);
  handleEvents([{ type: done ? 'areaDone' : 'areaStop', a: eid, name: a.name, left: a.tiles.length + (a.cur && !done ? 1 : 0), private: true }]);
}

function areaTick(now) {
  for (const [eid, a] of areas) {
    if (!entityExists(world, eid) || !sockets.has(eid)) { areas.delete(eid); continue; }
    if (a.warned || hasComponent(world, eid, Ghost) || hasComponent(world, eid, Dying)) { stopArea(eid); continue; }
    if (hasComponent(world, eid, Travel) || hasComponent(world, eid, Working) || hasComponent(world, eid, Fishing) || now < Actor.nextAttack[eid]) continue;
    a.cur = null; // la anterior terminó
    if (!a.tiles.length) { stopArea(eid, true); continue; }
    const px = Position.x[eid], py = Position.y[eid], d = ([x, y]) => Math.max(Math.abs(x - px), Math.abs(y - py));
    let best = 0;
    for (let i = 1; i < a.tiles.length; i++) if (d(a.tiles[i]) < d(a.tiles[best])) best = i;
    a.cur = a.tiles.splice(best, 1)[0];
    areaEid = eid;
    try { HANDLERS.goto(eid, { x: a.cur[0], y: a.cur[1], reach: a.reach, then: a.then }); } finally { areaEid = -1; }
    world.dirtySelf.add(eid);
  }
}

// El final del tick: visión, eventos, guardar vehículos y enviar lo que cambió. También lo usa el paso inmediato del
// handler `move` (issue #21) con `partial`: la visibilidad completa solo para quien se movió; a los demás jugadores
// solo se les revisa lo que cambió (el tick siguiente hace la pasada completa, como siempre).
function flushMoves(moved, events, partial = false) {
  // Un jugador arrastrado (vehículos, fase 4) también cambia de lugar sin haber pedido el paso.
  const movedPlayers = [...new Set([...moved, ...[...world.dirty].filter((e) => hasComponent(world, e, Dragged) || hasComponent(world, e, Aboard))])].filter((e) => hasComponent(world, e, Player)); // y los pasajeros de una embarcación
  for (const eid of movedPlayers) updateVision(world, eid);
  handleEvents(events);
  settleFurniture(); // vehículos, fase 4: el mueble soltado vuelve a ser tile

  const changed = new Set([...moved, ...world.dirty]);
  world.dirty.clear();
  for (const e of changed) if (hasComponent(world, e, Vehicle) && Vehicle.head[e] < 0) saveVehicle(e); // se movió o cambió su carga
  for (const e of changed) if (hasComponent(world, e, Vehicle) && Vehicle.head[e] >= 0 && !changed.has(Vehicle.head[e])) saveVehicle(e); // la caja sola
  if (changed.size) syncVisibility(changed, partial ? new Set(movedPlayers) : null);
  for (const eid of movedPlayers) {
    syncChunks(eid);
    notePile(eid);
    if (zoneName(Position.x[eid], Position.y[eid]) !== zones.get(eid)) world.dirtySelf.add(eid); // panel: cambió de zona o bioma
  }
  for (const eid of world.dirtySelf) if (sockets.has(eid)) sendSelf(eid);
  world.dirtySelf.clear();
}

export function startLoop() {
  // Objetos del suelo guardados → montones.
  for (const r of db.loadGroundItems()) {
    if (!ITEMS[r.base]) continue;
    const it = { id: r.id, base: r.base, qty: r.qty };
    noteFill(r); // supervivencia, fase 7: lo que le queda a un odre o balde
    if (TILES[tileAt(r.x, r.y)]?.chest) chestAt(r.x, r.y).push(it); // dentro de un cofre
    else addToPile(world, r.x, r.y, [it]);
    if (r.born !== null) rotting.set(r.id, r.born); // lo perecedero sigue envejeciendo (rot)
  }
  for (const f of db.loadFires()) fires.set(`${f.x},${f.y}`, f.until); // las vencidas se apagan en el primer tick
  for (const t of db.loadTraps()) traps.set(`${t.x},${t.y}`, { kind: t.kind, under: t.under, since: t.since });
  for (const b of db.loadBuilds()) world.builds.set(`${b.x},${b.y}`, b.owner); // dueños de lo construido
  for (const r of db.loadIntegrity()) world.integrity.set(`${r.x},${r.y}`, r.hp); // lo construido con daño
  for (const r of db.loadLocks()) locks.set(`${r.x},${r.y}`, { lvl: r.lvl, code: r.code, loose: !!r.loose }); // cerrajería (loose: forzada, fase 2)
  townLocks(); // fase 3: las de la ciudad (un mundo generado antes las recibe ahora)
  for (const row of db.loosePets()) { // mascotas que quedaron en el mundo (orden quedarse)
    const at = CREATURES[row.kind] && row.x !== null && spawnSpot(world, row.kind, row.x, row.y, 6);
    if (at) spawnPet(row, at.x, at.y);
  }
  for (const r of db.loadVehicles()) { // vehículos (fase 1): donde quedaron, con su carga
    if (!VEHICLES[r.kind]) continue;
    const n = VEHICLES[r.kind].segments ?? 1, free = (x, y) => afloat(r.kind, x, y) && !isOccupied(world, x, y);
    const at = free(r.x, r.y) && rowSpots(r.x, r.y, n, free) ? { x: r.x, y: r.y } : freeTileNear(world, r.x, r.y, 6, (x, y) => free(x, y) && !!rowSpots(x, y, n, free));
    if (!at) continue;
    // Las demás piezas (carreta, embarcaciones): donde quedaron si siguen en fila desde la principal y libres; si no, en fila de nuevo.
    const kept = r.rest.length === n - 1 && r.rest.every(([x, y], i) => {
      const [px, py] = i ? r.rest[i - 1] : [at.x, at.y];
      return Math.max(Math.abs(x - px), Math.abs(y - py)) === 1 && free(x, y) && (x !== at.x || y !== at.y);
    });
    const rest = kept ? r.rest : rowSpots(at.x, at.y, n, free);
    const cargo = db.loadCart(r.id).filter((i) => ITEMS[i.base]).map((i) => (noteFill(i), { id: i.id, base: i.base, qty: i.qty }));
    spawnVehicle(world, r.kind, at.x, at.y, r.id, r.owner ?? 0, cargo, rest);
  }
  for (const r of db.loadRegrow()) regrow.set(`${r.x},${r.y}`, { tile: r.tile, into: r.spent, at: r.at }); // rebrotes pendientes
  for (const r of db.loadBarrels()) { // fase 7: lo que tiene cada barril (si ya no hay barril, se borra)
    if (tileAt(r.x, r.y) !== BARREL && tileAt(r.x, r.y) !== BREWING) db.deleteBarrel(r.x, r.y);
    else barrels.set(`${r.x},${r.y}`, { liquid: r.liquid, n: r.n, brew: r.brew, until: r.until });
  }
  for (const r of db.loadLights()) { // día y noche, fase 4: las luces colocadas (si ya no hay muro ni suelo, se borra)
    const id = tileAt(r.x, r.y);
    if (!ITEMS[r.kind] || inTown(r.x, r.y) || !canHold(id, TILES[id])) db.deleteLight(r.x, r.y);
    else lights.set(`${r.x},${r.y}`, { kind: r.kind, left: r.fuel, until: r.until, owner: r.owner });
  }
  for (const r of db.loadCrops()) { // agricultura: lo sembrado (si el surco ya no está o el cultivo no existe, se borra)
    if (tileAt(r.x, r.y) !== FIELD || !CROPS[r.kind]) db.deleteCrop(r.x, r.y);
    else crops.set(`${r.x},${r.y}`, { kind: r.kind, grown: r.grown, t: r.t, wet: r.wet, care: r.care, irrigated: irrigated(r.x, r.y), off: !growsIn(r.kind, biomeAt(r.x, r.y)), wk: weatherKey(world, Date.now()) });
  }
  world.dirty.clear();
  setInterval(timedTick, TICK_MS);
}

// Rendimiento (issue #19): el tick con su duración total y la parte en SQLite (ventana de PERF_N ticks).
function timedTick() {
  const t0 = performance.now(), d0 = db.dbTime.ms;
  inTick = true;
  try { tick(); } finally {
    inTick = false;
    perf.ticks.push(performance.now() - t0);
    perf.dbTicks.push(db.dbTime.ms - d0);
    if (perf.ticks.length > PERF_N) { perf.ticks.shift(); perf.dbTicks.shift(); }
  }
}
const pct = (list, p) => {
  if (!list.length) return 0;
  const a = [...list].sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.floor((p / 100) * a.length))];
};
// /perf: las cifras y, después, empieza a contar de nuevo lo que es "desde el último /perf".
function perfReport() {
  const ms = (n) => `${n.toFixed(1)} ms`, secs = Math.max(1, (Date.now() - perf.since) / 1000), lag = (ns) => Math.max(0, ns / 1e6 - LOOP_RES), lp = (p) => lag(perf.loop.percentile(p));
  const players = query(world, [Player]);
  const lines = [
    `Tick (últimos ${perf.ticks.length}, cada ${TICK_MS} ms): p50 ${ms(pct(perf.ticks, 50))} · p99 ${ms(pct(perf.ticks, 99))} · máx ${ms(Math.max(0, ...perf.ticks))}`,
    `SQLite por tick: media ${ms(perf.dbTicks.reduce((a, b) => a + b, 0) / Math.max(1, perf.dbTicks.length))} · p99 ${ms(pct(perf.dbTicks, 99))} · máx ${ms(Math.max(0, ...perf.dbTicks))}`,
    `Desde el último /perf (${Math.round(secs)} s): lag del event loop p50 ${ms(lp(50))} · p99 ${ms(lp(99))} · máx ${ms(lag(perf.loop.max))} · SQLite ${ms(db.dbTime.ms - perf.db0)} en total · enviado ${(perf.bytes / 1024 / secs).toFixed(1)} KB/s`,
    `Jugadores ${players.length} · entidades con red ${query(world, [Net]).length}`,
    `Ping: ${players.map((p) => `${Player.name[p]} ${pings.get(sockets.get(p)) ?? '?'} ms${lagged.get(sockets.get(p)) ? ` (+${lagged.get(sockets.get(p))} /lag)` : ''}`).join(' · ') || '—'}`,
  ];
  perf.bytes = 0;
  perf.since = Date.now();
  perf.db0 = db.dbTime.ms;
  perf.loop.reset();
  return lines;
}

export function saveAll() {
  for (const eid of sockets.keys()) ungrab(world, eid); // vehículos, fase 4: al apagar, lo arrastrado se suelta…
  settleFurniture(); // …y el mueble vuelve a ser tile (si no, se perdería)
  for (const c of query(world, [Creature])) storePet(c);
  for (const eid of sockets.keys()) {
    noteRiding(eid);
    db.savePosition(Player.charId[eid], Position.x[eid], Position.y[eid]);
    db.saveStats(Player.charId[eid], Actor.stats[eid]);
  }
}
// Montado al salir o al apagar: stats.riding = id de la mascota (tabla pets) para volver a montarla al entrar.
function noteRiding(eid) {
  const s = Actor.stats[eid];
  if (hasComponent(world, eid, Mounted) && entityExists(world, Mounted.mount[eid])) s.riding = Creature.petId[Mounted.mount[eid]];
  else delete s.riding;
}
