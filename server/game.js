// Orquestación: conexiones, mensajes del cliente, bucle de tick y envío por FOV.
// La lógica de juego vive en ecs/systems.js; los textos del log en messages.js. Los efectos de cada área (objetos, luces, granja,
// vehículos, mascotas, ciudad, justicia, trueque) están en server/game/*.js; el mundo bitECS en server/game/state.js.
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { createWorld, addComponent, removeComponent, hasComponent, query, entityExists } from 'bitecs';
import {
  Position, Player, MoveIntent, Net, Look, Actor, AttackIntent, Inventory, CombatMode, Creature, Dying, Ghost, Pile, Sneaking, Hidden, Running, Sprinting, Working,
  Resting, Collider, Prone, Grappled, Underwater, Fishing, Entangled, Snared, Pitted, Herding, Mounted, Lassoed, Travel, Jailed, Vehicle, Grabbing, Driving, Dragged, Furniture, Aboard,
  Busy, Robbed, Purse, Hunter, Bard, NpcJob, ClimbIntent, Lair, Hoarder, Drunk, Paralyzed, Poisoned, Cocooned,
} from './ecs/components.js';
import {
  relockSystem, jailSystem, npcEconomySystem, hunterPlan, judge, crimeOf, isGuard as isGuardOf, CHEST_MAX,
  countIn, room as roomIn, chestPurse, townLockSpots,
} from './ecs/town.js';
import {
  movementSystem, combatSystem, aiSystem, dyingSystem, regenSystem, stealthSystem, runSystem, startSprint, stealChoices, breathMax, enqueueMove, stepQueued,
  isOccupied, lbOf, updateVision, raiseAbility, toggleLock, toggleTrainMode, toggleTrain, toggleFeat,
  perceives, darkness, lightOf, heldLight, resetLight, reveal, steal, FOV_RADIUS, spawnPlayer, destroyEntity, addToPile, takeFromPile, pileAt, rangedAttack,
  startWork, startRepair, startPick, startDisarm, coverPit, isBusy, workSystem, craft, toggleRest, gear, fatigueSystem, faunaSystem, lairSystem, freeTileNear, vacate, occupy,
  coatCheck, learnCoat, conditionSystem, toxinSystem, cocoonSystem, recocoon, uncocoon, cutFree, needsSystem, weatherSystem, weatherAt, weatherKey, guardFire, drinkBeer, brewCheck, fillOf, tragosIn, setNeed, treatDisease, inTree, craftSources, updatePileLook, workVerb, catchDisease, survey, senseAltar, startFishing, fishingSystem, trapHaul,
  spawnCreature, spawnSpot, feedAnimal, orderPet, petsOf, toggleHerd, herdSystem, setTame, startTraining, setTricks,
  mountPet, dismount, petGear, petProduce, farmSystem, freeLasso, lassoSystem, travelSystem, startTravel, stopTravel, startMelee, startExplore,
  spawnVehicle, grab, ungrab, grabbed, vehicleLb, hitchPet, drive, undrive, mainOf, vehicleIn, rawLb, spawnFurniture, isDragged, board, unboard, piecesOf, sit, freeSeatAt, seatDriver, seatRider, heldOar,
  tire, reapCrop, farmCheck, isMine, opensLock, inTownArea, cellEntrance, label, setNick, greetSystem, revive, REVIVE_WEAK, kill as slay, freeNet,
  campSystem, vesselsOf,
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
import { POISONS, coatable } from './rules/poisons.js';
import { ITEMS, equipped, toggleEquip, itemName, needName, slotOf, quiverable, bestTool, matches, coinsFor, money, priceOf, COINS, PERSON_CORPSE, LIQUIDS, BARREL_CAP, TRAGO_LB, filled, FUELS, itemGrade } from './rules/items.js';
import { newCharacter, needsCharacter as needsNew, migrateCharacter, sheet, title, ROUND_MS, ABILITIES, canRun, ranks, skillBonus, rapidShot, throwMax, featSum } from './rules/dnd.js';
import { petLimit, hdOf, tamable, tameGrade, bondStage, BOND_DAYS, LOYAL_LOSS, STAYS, TRICKS, knows, mountable, packLb, PRODUCTS, productDays } from './rules/pets.js';
import { DAY_MS, WEEK_MS, HOUR_MS } from './rules/time.js';
import { MAX_LIGHT, HANG_WALLS, canHold } from './rules/light.js';
import { limits, fatigueState, FATIGUE } from './rules/load.js';
import { ARCHETYPES, SKILLS, FEATS, START_PURSE, COMMON_KIT } from './rules/progression.js';
import { VEHICLES } from './rules/vehicles.js';
import { RECIPES, FIRE_MS, REST_R, recipeTab, TABS } from './rules/recipes.js';
import { TRAPS } from './rules/fishing.js';
import { CREATURES } from './rules/creatures.js';
import * as ecology from './ecology.js';
import { WATER, WALLS, FENCES, TRAITS, CURE_PC, NEUTRALIZE_PC } from './rules/traits.js';
import { butcherYields } from './rules/hunting.js';
import { needState, needy, SATED, BREW_MS, BREWS, BREW_PER } from './rules/needs.js';
import { FREEZE_CHANCE } from './rules/weather.js';
import { CROPS, SEEDS, FIELD, WET_MS, IRRIGATE_R, WATER_R, WATER_TRAGOS, CROP_TICK, OFF_BIOME_DC, WATER_DC, CARE_MAX, advance, growsIn, biomesText, stageOf, withered, cropView } from './rules/farming.js';
import * as db from './db.js';
import { describe } from './messages.js';
import { runCommand, ROLES, BAN_MOD_DAYS } from './commands.js';
import { barterCheck, barters, doBarter, endBarter, offerValue, other, sendBarter, setOffer } from './game/barter.js';
import { VEIN_REGROW_MS, TRAP_REARM_MS, LAMP_EVERY } from './rules/lairs.js';
import { PITS, WEB_TILE } from './rules/traps.js';
import { loadPits, pitsIn, setPit, dropPit, openPit, learnPit, netSprung, spiderWeave } from './game/pits.js';
import { dropLoad, dropLoot, lairDeath, lairLights, lairMeal, lairMine, lairRepop, lairRise, riseNow, lairWeave, weaveNow, lairHatch, hatchNow, lairStash, lairSteal, lairStock, lairTraps, lairVeins, loadLairs, nearestLair, resetLair, rushLair, setPantry, setFort } from './game/lairs.js';
import { raging } from './ecs/systems.js';
import {
  bardLine, busyWith, forSale, hunterButcher, hunterDeath, hunterSell, npcBuy, npcCarry, npcCraft, npcEat, pay, payroll,
  purse, putIn, repairTown, rumorOf, rumors, sendShop, stockTools, takeCoins, townDay, townLocks, vendorAt, vendorChest, vendors,
} from './game/city.js';
import {
  BARREL, BREWING, TAVERN_LIQUIDS, barrelAt, barrelNear, barrelTick, barrels, barrelsIn, cropTick, crops, cropsIn,
  irrigated, regrow, regrowth, saveBarrel, saveCrop, sellToBarrel, tavernBarrel, tavernLiquid, waterCrop, rushBarrels
} from './game/farm.js';
import {
  addToInventory, checkTrap, chestAt, chestDir, consume, consumeNear, copyFrom, crafted, eatMeal, fillVessels, fills,
  fits, giveKey, giveOrDrop, giveOrDropItem, hasKeyFor, inner, packChest, placeFrom, itemIds, launchOne, lockUp, locks, locksIn, names, noteFill, ownerNear, pickWorn,
  picked, place, plain, rot, rotAt, sendChest, setFill, setIntegrity, setLock, setOwner, sip, spendLiquid, spillChest,
  withFill, rushRot, wearItem, pileSip, setCoat, coats, netCast
} from './game/items.js';
import {
  AUXILIO_MS, applyCrime, arrest, confiscate, crime, freeJail, giveBackHeld, isGuard, jail, lastCrime, releaseJail,
  stolen, vendorOfChest, wantFor,
} from './game/justice.js';
import { GAME_MIN, burnOut, dropLight, lampLeft, lightNear, lightTick, lights, lightsIn, litItems, saveLight } from './game/lights.js';
import { dropCarry, dropPetGear, dropPets, petEvent, spawnPet, storePet } from './game/pets.js';
import { world } from './game/state.js';
import { afloat, cargoChanged, liftFurniture, newVehicle, rowSpots, saveVehicle, settleFurniture } from './game/vehicles.js';

const TICK_MS = 100;
const CHAT_MAX = 200;
const VIEW_R = 2;          // chunks enviados alrededor del jugador (radio Chebyshev: 5×5)
const KEEP_R = 3;          // más lejos que esto, el cliente los descarta (misma regla en ambos lados)
export const INVENTORY_MAX = 52;  // letras a–z y A–Z
const HINT_MS = 2000;      // el aviso "modo combate desactivado" se repite como mucho cada HINT_MS
// Ir y hacer (handler goto): acciones que se pueden pedir a distancia (el personaje va y al llegar se pasan a su handler)
// y hasta dónde. Una acción nueva sobre una casilla o entidad = su `t` aquí y su fila en TILE_ACTIONS (public/ui/actions.js).
const GOTO_THEN = new Set(['hang', 'lamp', 'grab', 'hitch', 'drive', 'board', 'pour', 'draw', 'brew', 'tavern', 'sow', 'water', 'reap', 'treat', 'cure', 'drink', 'fill', 'tip', 'talk', 'barter', 'trade', 'climb', 'work', 'repair', 'craft', 'chest', 'door', 'search', 'feed', 'pickup', 'drop', 'steal', 'move', 'mount', 'petGear', 'produce', 'order', 'train', 'attack', 'fire', 'throw', 'pray', 'fitLock', 'pick', 'relock', 'disarm', 'cover', 'cutFree']);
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

export const sockets = new Map(); // eid -> ws
export const byUser = new Map();  // id de cuenta -> eid (una conexión por cuenta)
// eid -> {cx, cy, sent: Set<"cx,cy">, ents: Set<eid>}: chunks y entidades que tiene dibujados ese cliente.
export const views = new Map();
const hintAt = new Map();  // eid -> último aviso de modo combate
export const since = new Map();   // eid -> cuándo entró (lobby: conectado)
const lastSeen = new Map(); // eid -> último mensaje recibido (lobby: inactivo)
const newChars = new Map(); // id de personaje -> {archetype, rolls}: tirada recién hecha, joinPlayer la cuenta en el log
const muted = new Map();   // id de cuenta -> hasta cuándo no puede chatear (ms; /silenciar)
export const rotting = new Map(); // id de objeto perecedero (suelo o inventario) -> cuándo se creó (items.born, ms)
export const fires = new Map();   // "x,y" -> hasta cuándo arde la fogata (copia en memoria de la tabla `fires`)
export const traps = (world.traps = new Map()); // "x,y" -> {kind, under, since}: trampas tendidas (copia en memoria de la tabla `traps`, pesca fase 3); la IA lo lee (grados, 5.2b)
// Cofres (industria, fase 2): "x,y" -> [{id, base, qty}]. En la DB son objetos del suelo (owner NULL) en la casilla del cofre:
// al arrancar, los que caen sobre un tile con `chest` vienen aquí en vez de a un montón.
export const chests = world.chests; // también lo leen los sistemas (fabricar con lo cercano)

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
export function send(ws, msg) {
  if (ws?.readyState === ws.OPEN) sendRaw(ws, JSON.stringify(msg));
}
function broadcast(msg) {
  const data = JSON.stringify(msg);
  for (const ws of sockets.values()) if (ws.readyState === ws.OPEN) sendRaw(ws, data);
}
// Tareas en un área: un aviso del handler que hace una de sus casillas (areaEid) la corta (decisión del usuario: cualquier
// fallo para toda la tarea). Los textos de los eventos van por `send`, no por aquí (no la cortan).
let areaEid = -1;
export const log = (eid, kind, text) => {
  if (kind === 'warn' && eid === areaEid && areas.has(eid)) areas.get(eid).warned = true;
  send(sockets.get(eid), { t: 'log', kind, text });
};
export const here = (eid) => [Position.x[eid], Position.y[eid]];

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
    v.cargo = Math.round(lbOf(world, Vehicle.items[m]));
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
  if (hasComponent(world, eid, Sprinting)) v.sprint = true; // dotes, D3: el sprint se ve en el mapa (STATUS)
  if (hasComponent(world, eid, Resting)) v.resting = true;
  if (hasComponent(world, eid, Actor) && lightOf(world, eid)) v.light = lightOf(world, eid); // día y noche: lleva luz (radio)
  if (hasComponent(world, eid, Actor) && fatigueState(Actor.stats[eid])) v.tired = fatigueState(Actor.stats[eid]); // 1 fatigado, 2 exhausto
  if (hasComponent(world, eid, Working)) v.work = [Working.x[eid], Working.y[eid]]; // el cliente hace parpadear ese tile
  if (hasComponent(world, eid, NpcJob) && NpcJob.until[eid]) v.work = [NpcJob.x[eid], NpcJob.y[eid]]; // vida de los NPC, fase 3: el NPC trabajando (estación)
  if (hasComponent(world, eid, Hunter) && Hunter.until[eid] && Hunter.corpse[eid]) v.work = [Hunter.corpse[eid].x, Hunter.corpse[eid].y]; // fase 4: el cazador despiezando
  if (hasComponent(world, eid, Fishing)) v.hook = [Fishing.x[eid], Fishing.y[eid]]; // pesca: el anzuelo parpadea
  if (hasComponent(world, eid, Creature) && Creature.mood[eid]) v.mood = Creature.mood[eid]; // alerta / hostil / huye
  if (hasComponent(world, eid, Creature) && raging(world, eid)) v.rage = true; // G4a2: en furia (rasgo `furia`)
  if (hasComponent(world, eid, Paralyzed)) v.paralyzed = true; // G4b2: paralizado (el toque del necrófago)
  if (hasComponent(world, eid, Creature) && Creature.owner[eid]) v.owner = Creature.ownerName[eid]; // mascota de ese personaje
  if (hasComponent(world, eid, Creature) && Creature.owner[eid]) v.bond = bondStage(CREATURES[Creature.kind[eid]], Creature.bond[eid]); // grados, fase 5.2b
  else if (hasComponent(world, eid, Creature) && tamable(CREATURES[Creature.kind[eid]])) v.tameGrade = tameGrade(CREATURES[Creature.kind[eid]]); // se doma: de qué grado
  // Grados, fase 5.2c (leer animales al mirar): temperamento y hambre de los animales salvajes; el cliente los muestra según
  // la Supervivencia de quien mira (self.read = tomar 10). Es un dato de juego, no un secreto: el servidor no decide nada con él.
  if (hasComponent(world, eid, Creature) && !Creature.owner[eid] && CREATURES[Creature.kind[eid]].type === 'animal') {
    v.temper = CREATURES[Creature.kind[eid]].temper;
    if (Creature.hunger[eid] >= 50) v.starving = true;
  }
  if (hasComponent(world, eid, Creature) && Creature.order[eid] === 'atar') v.tied = true; // atada con una correa (fase 2)
  if (hasComponent(world, eid, Creature) && Creature.carry[eid]) v.carry = Creature.carry[eid].base; // lo que trae en la boca (fase 3)
  if (hasComponent(world, eid, Hoarder) && Hoarder.load[eid].length) v.carry = Hoarder.load[eid][0].base; // guaridas: lo que lleva a su cofre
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
  if (hasComponent(world, eid, Creature) && CREATURES[Creature.kind[eid]].traits?.includes('inmovil')) v.pulse = true; // G4c (#109): el saco de huevos late
  if (hasComponent(world, eid, Drunk)) v.drunk = Drunk.level[eid]; // G3b2: criatura ebria (1) o mareada (2): `¿` como el jugador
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
    if (hasComponent(world, eid, Pitted)) v.pit = true; // guaridas, G3a: dentro de un foso
    if (hasComponent(world, eid, Entangled) || hasComponent(world, eid, Snared)) v.net = true; // enredado en una red (pesca, fase 3) o presa de una trampa (grados, 5.2b)
    if (hasComponent(world, eid, Cocooned)) v.cocoon = true; // G4c (#110): envuelto en un capullo (el cliente lo dibuja como capullo)
    if (hasComponent(world, eid, Entangled) || hasComponent(world, eid, Cocooned)) v.cut = true; // #124: se le puede cortar (mirar → Enter)
    if (Actor.stats[eid].poison || Actor.stats[eid].disease || hasComponent(world, eid, Poisoned)) v.sick = true; // G4d1: también la criatura envenenada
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
    t: 'self', sheet: sheet(s, gear(world, eid)), items: items.map((i) => withFill(i, eid)),
    combat: hasComponent(world, eid, CombatMode), down: hasComponent(world, eid, Dying),
    sneak: hasComponent(world, eid, Sneaking), hidden: hasComponent(world, eid, Hidden),
    seenBy: world.spotted.get(eid)?.size ?? 0, // cuántos lo detectaron estando oculto
    running: hasComponent(world, eid, Running), sprint: hasComponent(world, eid, Sprinting), // dotes, D3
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
    prone: hasComponent(world, eid, Prone), grappled: hasComponent(world, eid, Grappled), net: hasComponent(world, eid, Entangled), pit: hasComponent(world, eid, Pitted),
    paralyzed: hasComponent(world, eid, Paralyzed), // G4b2: el toque del necrófago
    cocoon: hasComponent(world, eid, Cocooned), // G4c (#110): envuelto en un capullo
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
      grade: tameGrade(CREATURES[Creature.kind[c]]), bond: bondStage(CREATURES[Creature.kind[c]], Creature.bond[c]), // grados, fase 5.2b
      bondDays: Math.floor(Creature.bond[c]), bondMax: BOND_DAYS[tameGrade(CREATURES[Creature.kind[c]])], loss: LOYAL_LOSS[tameGrade(CREATURES[Creature.kind[c]])],
      carry: Creature.carry[c]?.base ?? null,
      // Fase 4: sexo, cría, equipo, alforjas (lo que lleva y su carga máxima), si se monta y qué productos da.
      sex: Creature.sex[c], young: !!Creature.born[c], gear: Creature.gear[c], ridden: Creature.rider[c] >= 0,
      hitched: grabbed(world, c) >= 0 ? Look.name[grabbed(world, c)] : null, // vehículos, fase 2: a qué está enganchada
      mountable: mountable(CREATURES[Creature.kind[c]]), packLb: packLb(CREATURES[Creature.kind[c]]),
      bag: Creature.bag[c].length, bagLb: lbOf(world, Creature.bag[c]),
      products: Object.entries(PRODUCTS).filter(([, p]) => !p.auto && p.who(CREATURES[Creature.kind[c]], Creature.kind[c]) && (!p.female || Creature.sex[c] === 'h'))
        .map(([key, p]) => ({ key, verb: p.verb, name: p.name, wait: Math.max(0, (Creature.prod[c][key] ?? 0) + productDays(key, Creature.kind[c]) * DAY_MS - Date.now()) })),
      tricks: Object.entries(TRICKS).map(([key, t]) => ({ // fase 3: qué sabe, qué puede aprender y cuánto le falta
        key, name: t.name, text: t.text, dc: t.dc, n: Creature.tricks[c][key] ?? 0, of: t.sessions,
        known: knows(Creature.tricks[c], key), can: t.who(CREATURES[Creature.kind[c]]),
      })),
    })),
    petLimit: petLimit(ranks(s, 'trato_con_animales'), featSum(s, 'pet', 'extra')), // Señor de las bestias (dotes, D4)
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
    read: skillBonus(s, gear(world, eid), 'supervivencia') + 10, // fase 5.2c: Supervivencia tomando 10 (leer animales al mirar)
    area: areas.has(eid) ? { name: areas.get(eid).name, tiles: areas.get(eid).tiles } : null, // tarea en un área: las casillas que faltan
  });
}

// eid del jugador conectado con ese personaje, o undefined.
export const charEid = (charId) => query(world, [Player]).find((p) => Player.charId[p] === charId);
// Entidad por su Net.id (lo que manda el cliente), o undefined.
const byNet = (id) => (Number.isInteger(id) ? query(world, [Net]).find((e) => Net.id[e] === id) : undefined);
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
export function despawn(eid) {
  if (hasComponent(world, eid, Hoarder)) dropLoad(eid); // guaridas: lo que llevaba al cofre cae al suelo (muerte o lejos)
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
      list.push({ cx: x, cy: y, data: Buffer.from(getChunk(x, y)).toString('latin1'), dmg: damageIn(x, y), crops: cropsIn(x, y, Date.now()), barrels: barrelsIn(x, y), lights: lightsIn(x, y), locks: locksIn(x, y), pits: pitsIn(x, y, eid) });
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
export function changeTile(x, y, id) {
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
// Un animal muerto deja su cadáver (`cadaver_<especie>`, si tiene carne): se despieza con un cuchillo (Supervivencia) y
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
  // Grados, fase 5.3a: desmontar un cofre, armario o estante (`carry`) lo da con lo que tiene dentro y su cerradura (packChest).
  const carry = ev.into && ev.item && TILES[tileAt(ev.x, ev.y)]?.chest && ITEMS[ev.item]?.carry;
  if (carry) {
    const it = { id: db.createItem(null, ev.item, { x: ev.px, y: ev.py }), base: ev.item, qty: 1 };
    packChest(ev.x, ev.y, it.id);
    setOwner(ev.x, ev.y, null);
    setIntegrity(ev.x, ev.y, null);
    changeTile(ev.x, ev.y, ev.into);
    if (entityExists(world, ev.a) && hasComponent(world, ev.a, Player)) giveOrDropItem(ev.a, it);
    else addToPile(world, ev.px, ev.py, [it]);
    return;
  }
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
  sweep: () => 'hit', // A2 (#137): la casilla barrida (ev.at)
  sense: (ev) => (ev.ok ? 'sense' : 'miss'), // fantasmas: hacia dónde queda el altar (ev.at: 3 pasos en ese rumbo)
  locked: () => 'miss', // cerrajería: cerrado con llave (ev.at: la puerta o el cofre)
  pick: () => 'found', // fase 2: forzaste la cerradura
  // Guaridas, G3a: fosos (ev.at = la casilla del foso).
  pitFall: () => 'down',
  pitDodge: () => 'miss',
  pitSpot: () => 'found',
  pitOut: () => 'found',
  pitStuck: () => 'miss',
  pitDisarm: () => 'found',
  pitDisarmFail: () => 'miss',
  pitCover: () => 'found',
  // G4c (#108): telarañas (ev.at = la casilla de la telaraña).
  webStuck: () => 'down',
  webHidden: () => 'down',
  webPass: () => 'miss',
  webBreak: () => 'miss',
  webAlarm: () => 'miss',
  netTrap: () => 'down', // G4c (#111): la trampa de red envuelve a quien la pisa
  relock: () => 'found', // fase 2: la trancaste con su llave
  pickFail: () => 'miss', // fase 2: no cedió
  sprint: (ev) => (ev.ok ? 'found' : null), // dotes, D3: arrancas el sprint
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
  lairAlarm: () => 'miss', // guaridas (épica #70): el que da la alarma
  creatureDrink: () => 'found', // G3b2: bebe el alcohol tirado
  rout: () => 'miss', // cayó su jefe: huye
  lairClear: () => 'found', // la guarida quedó vacía (en el último que cayó)
  lairStash: () => 'found', // un acumulador guarda lo que juntó (ev.at: el cofre)
  lairMine: () => 'hit', // G2: un minero da un golpe de pico en la veta (ev.at)
  lairChop: () => 'hit', // G4a1: un leñador da un hachazo en el árbol
  rage: () => 'hit', // G4a2: entra en furia (ev.at)
  treeFlee: () => 'miss', // G4c (#121): el ettercap huye a las copas (ev.at)
  webOut: () => 'miss', // y se quedó sin redes
  spiderDrop: () => 'hit', // G4c (#122): la tejedora cae del árbol (ev.at: donde cae)
  spiderWeave: () => 'found', // y teje una telaraña (ev.at: la casilla, que queda marcada para quien la vio)
  leap: () => 'hit', // G4c (#123): la araña grande salta junto a su presa (ev.at: donde cae)
  wrapStart: () => 'hit', // G4c (#110): empieza a envolver (ev.at: el indefenso)
  cocoon: () => 'down', // G4c (#110): quedó envuelto
  cocoonFree: () => 'found', // salió del capullo
  devour: () => 'down', // se lo comió
  cutFree: () => 'found', // #124: le cortaron la red, la telaraña o el capullo
  cocoonHint: () => 'found', // G4c (#109): e sobre un capullo (ev.at)
  cocoonSurprise: () => 'hit', // la araña que dormía en el capullo (ev.at: donde sale)
  eggAlarm: () => 'hit', // golpearon un saco de huevos: la tela tiembla (ev.at: el saco)
  lairHatch: (ev) => (ev.at ? 'found' : null), // eclosión (ev.at: el saco); agendar no destella
  paralyze: (ev) => (ev.saved ? 'miss' : 'down'), // G4b2: el toque del necrófago (ev.at: el tocado)
  shove: () => 'hit', // G4a2: el ogro lo empuja (ev.at: donde quedó)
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
  dragUnder: () => 'hit', // G4d3: el cocodrilo hunde a su presa (ev.at)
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
  bond: () => 'found', // grados, fase 5.2b: la mascota sube de etapa de vínculo (en ella)
  snared: () => 'found', // grados, fase 5.2b: una presa cae en la trampa (ev.at)
  snareDodge: () => 'miss',
  snareFree: () => 'miss',
  trust: () => 'found',
  trustFail: () => 'miss',
};

export function handleEvents(events) {
  const now = Date.now();
  for (const ev of events) {
    applyCrime(crimeOf(world, ev)); // ciudad, fase 4: ¿es un crimen y lo vio la guardia? (decide town.js)
    if (ev.type === 'relock' && ev.npc) { // cerrajería, fase 3: el dueño tranca su cerradura forzada (relockSystem)
      const l = locks.get(`${ev.at[0]},${ev.at[1]}`);
      if (l) setLock(ev.at[0], ev.at[1], { ...l, loose: false });
    }
    if (ev.type === 'npcBuy') npcBuy(ev); // vida de los NPC, fase 3: de cofre a cofre (npcEconomySystem)
    if (ev.type === 'lairStock') lairStock(ev); // guaridas (épica #70): el tesoro del cofre y su cerradura (lairSystem)
    if (ev.type === 'lairRepop') lairRepop(ev); // la guarida vacía vuelve a poblarse
    if (ev.type === 'lairStash') lairStash(ev); // un acumulador deja su carga en el cofre
    if (ev.type === 'lairSteal') lairSteal(ev); // G4a2: el ladrón se lleva lo robado al dormido
    if (ev.type === 'lairMine' || ev.type === 'lairChop') lairMine(ev); // G2: el mineral del golpe de pico, y la veta agotada (G4a1: o el árbol talado)
    if (ev.type === 'lairVeins') lairVeins(ev); // G2: rebrotan las vetas de la guarida
    if (ev.type === 'lairTraps') lairTraps(ev); // G3a: se rearman los fosos frente a la entrada
    if (ev.type === 'lairWeave') lairWeave(ev); // G4c (#109): la madriguera se vuelve a tejer (mientras viva el ettercap)
    if (ev.type === 'lairHatch') lairHatch(ev); // G4c (#109): los sacos de huevos agendan o eclosionan
    if (ev.type === 'lairLights') lairLights(ev); // G4a1: de noche, encienden las lámparas de la aldea
    if (ev.type === 'lairMeal') lairMeal(ev); // G3b2: la olla del fogón sale de la despensa
    if (ev.type === 'uncoat') { // G4d1: se gastó el veneno untado (golpe que acierta, bocado o trago)
      setCoat(ev.id, null);
      if (sockets.has(ev.a)) world.dirtySelf.add(ev.a);
    }
    if (ev.type === 'lairRise') lairRise(ev); // G4b1: los muertos de la cripta se levantan (de noche, si vive el necrófago)
    if (ev.type === 'creatureDrink') pileSip(ev.pile, ev.item); // G3b2: una criatura bebió un trago del alcohol tirado
    if (ev.type === 'hoardTake' && ev.empty) despawn(ev.pile); // se llevó lo último del montón
    if (ev.type === 'campEat') { // campamento: come o bebe lo que lleva (campSystem)
      const sub = [];
      eatMeal(ev.a, ev.item, now, sub);
      handleEvents(sub);
    }
    if (ev.type === 'jailOut' && releaseJail(ev.a, true)) handleEvents([{ type: 'freed', a: ev.a, aName: ev.aName }]); // cárcel (jailSystem)
    if (ev.type === 'cellClose') { // la celda que abrió el guardia: su liberado ya salió
      changeTile(ev.x, ev.y, TILES[tileAt(ev.x, ev.y)].door);
      world.openCells.delete(`${ev.x},${ev.y}`);
    }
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
      dropLoot(ev.b); // guaridas (épica #70): el equipo del monstruo (`loot` de su ficha) cae al suelo
      const cleared = lairDeath(ev); // su puesto queda muerto (el jefe suelta la llave del cofre); el último deja la guarida vacía
      if (cleared) handleEvents([cleared]);
      if (hasComponent(world, ev.b, Purse) && Purse.pc[ev.b]) { // fase 6: la bolsa del bardo
        const x = Position.x[ev.b], y = Position.y[ev.b];
        addToPile(world, x, y, coinsFor(Purse.pc[ev.b]).map(([base, qty]) => ({ id: db.createItem(null, base, { x, y, qty }), base, qty })));
      }
      const corpse = dropCorpse(ev.b);
      // Lo mató el cazador o su perro: va a despiezarlo.
      const hk = hasComponent(world, ev.a, Hunter) ? ev.a : world.dogs?.get(ev.a);
      if (hk !== undefined && hasComponent(world, hk, Hunter) && corpse && !Hunter.corpse[hk]) Hunter.corpse[hk] = { ...corpse, kind: Creature.kind[ev.b] };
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
    else if (ev.type === 'netGone') db.deleteItem(ev.itemId); // G4c (#110, #124): la red cortada o perdida en el capullo se rompe
    else if (ev.type === 'demolish') demolished(ev);
    else if (ev.type === 'repair') repaired(ev);
    else if (ev.type === 'butcher') butcher(ev);
    else if (ev.type === 'haulPile' && entityExists(world, ev.pile) && hasComponent(world, ev.pile, Pile)) db.groundItems(Pile.items[ev.pile].map((i) => i.id), ev.x, ev.y); // fase 4: el montón arrastrado
    else if (ev.type === 'forage' && ev.item) giveOrDrop(ev.a, ev.item, ev.qty ?? 1);
    else if (ev.type === 'catch') caught(ev, now);
    else if (ev.type === 'fishCatch' || ev.type === 'fishLost') fished(ev, now);
    else if (ev.type === 'trapCheck') checkTrap(ev, now);
    else if (ev.type === 'craft' || ev.type === 'craftFail') crafted(ev);
    else if (ev.type === 'door' && TILES[tileAt(ev.x, ev.y)]?.door) changeTile(ev.x, ev.y, ev.into); // chocar abre la puerta
    else if (ev.type === 'pick') picked(ev);
    else if (ev.type === 'pickFail') pickWorn(ev);
    // Guaridas, G3a: fosos. Disparado queda abierto; descubierto, lo sabe ese personaje; desarmar gasta un uso del desarmador.
    else if (ev.web && (ev.type === 'webHidden' || ev.type === 'pitDodge')) { // G4c: la telaraña oculta, disparada, queda a la vista
      dropPit(ev.x, ev.y);
      changeTile(ev.x, ev.y, WEB_TILE);
    }
    else if (ev.net && (ev.type === 'netTrap' || ev.type === 'pitDodge')) netSprung(ev); // G4c (#111): la trampa de red, disparada
    else if (ev.type === 'netCast') netCast(ev); // G4c (#121): la red del ettercap (o de la araña), envolviendo al enredado o en el suelo
    else if (ev.type === 'spiderWeave') spiderWeave(ev); // G4c (#122): la tejedora dejó una telaraña oculta junto a su árbol
    else if (ev.type === 'webBreak' && TILES[tileAt(ev.x, ev.y)]?.web) changeTile(ev.x, ev.y, ev.into); // rota o mal cortada
    else if (ev.type === 'pitFall' || ev.type === 'pitDodge') openPit(ev.x, ev.y);
    else if (ev.type === 'pitSpot') learnPit(ev.charId, ev.x, ev.y);
    else if (ev.type === 'pitDisarm' || ev.type === 'pitDisarmFail') {
      if (ev.type === 'pitDisarm') dropPit(ev.x, ev.y);
      if (ev.id !== null) wearItem(ev.a, ev.id, ev.left);
    } else if (ev.type === 'pitCover') {
      dropPit(ev.x, ev.y);
      for (const [base, n] of Object.entries(ev.back ?? {})) giveOrDrop(ev.a, base, n);
    }
    else if (['tame', 'tameSet', 'obey', 'wild', 'release', 'train', 'fetchTake', 'fetchDrop', 'petGear', 'produce', 'lay', 'birth', 'grown', 'bond'].includes(ev.type)) petEvent(ev, now);
    if (['tame', 'tameFail', 'trust', 'trustFail', 'obey', 'disobey', 'forage', 'catch', 'catchFail', 'survey', 'fishCatch', 'fishLost', 'reelIn', 'noBite', 'trapCheck', 'death', 'level', 'skill', 'competence', 'feat', 'steal', 'raise', 'revive', 'harvest', 'demolish', 'repair', 'butcher', 'meal', 'need', 'starve', 'drink', 'treat', 'cure', 'sow', 'water', 'reap', 'beer', 'sober', 'tavern', 'expose', 'brew', 'pour', 'draw', 'fill', 'craft', 'craftFail', 'fatigue', 'poison', 'poison2', 'coat', 'taste', 'antidote', 'infect', 'disease', 'abilityHeal'].includes(ev.type)) {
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
  const items = db.loadInventory(char.id).filter((i) => ITEMS[i.base]).map(({ fill, coat, ...i }) => (noteFill({ id: i.id, fill, coat }), i)); // G4d1: coat = lo untado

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
    brews: BREWS, // grados, fase 5.1: lo que se prepara en el barril (mirar → Enter)
    recipes: Object.entries(RECIPES).map(([key, r]) => ({
      key, name: r.name, needs: r.needs, liquid: r.liquid ?? null, place: !!(r.place || r.pit), pit: !!r.pit, fire: !!r.fire, skill: SKILLS[r.skill].name, skillKey: r.skill, on: r.on ?? null,
      grade: r.grade, lose: r.lose ?? null, tool: r.tool ?? null, station: r.station ?? null, stationName: r.station?.map((id) => TILES[id].name).join(' o ') ?? null,
      tab: recipeTab(r), dc: r.dc, item: r.item ?? null, vehicle: r.vehicle ? VEHICLES[r.vehicle].name : null, verb: r.verb ?? 'fabricar', // menús de construir/fabricar (fase 4)
    })),
    tabs: TABS,
    // Dotes, D1 (#64): qué hace cada habilidad y cada dote, para la columna de info de la hoja (@). Fijos: solo en init.
    texts: { skills: Object.fromEntries(Object.entries(SKILLS).map(([k, v]) => [k, v.text ?? ''])), feats: Object.fromEntries(Object.entries(FEATS).map(([k, v]) => [k, v.text ?? ''])) },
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
  if (stats.cocoon) { const ev = []; recocoon(world, eid, Date.now(), ev); handleEvents(ev); } // G4c (#110): salir del juego no salva del capullo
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
  placeFrom.delete(eid);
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

// Disparo o lanzamiento hacia (msg.x, msg.y): valida casilla visible, alcance y asalto; resuelve con
// rangedAttack y mueve el objeto que vuela (it: entrada del inventario; weapon: catálogo del arma usada).
function launch(eid, msg, mode, weapon, it) {
  const { x, y } = msg, now = Date.now();
  if (!Number.isInteger(x) || !Number.isInteger(y) || !inBounds(x, y)) return;
  const tiles = Math.max(Math.abs(x - Position.x[eid]), Math.abs(y - Position.y[eid]));
  if (!tiles) return;
  if (!world.vision.get(eid)?.has(y * gameMap.width + x)) return log(eid, 'warn', 'No ves ese lugar.');
  const max = mode === 'fire' ? weapon.fireTiles : throwMax(Actor.stats[eid], ITEMS[it.base]); // Brazo fuerte (dotes, D2)
  if (tiles > max) return log(eid, 'warn', `Está fuera de alcance (máximo ${max} casillas).`);
  if (now < Actor.nextAttack[eid]) return log(eid, 'warn', 'Todavía te estás recuperando del último ataque.');
  // Disparo rápido (dote, vida de los NPC, fase 4) y Lanzamiento rápido (dotes, D2): dos tiros seguidos en el mismo asalto, los
  // dos a −2; el segundo solo si el primero dio en alguien que sigue en pie y queda munición (o algo igual para arrojar). No con
  // red ni lazo.
  const rapid = rapidShot(Actor.stats[eid], mode) && !weapon.entangle && !weapon.lasso;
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
export const cuffed = (eid) => hasComponent(world, eid, Lassoed) && Lassoed.item[eid] === null; // grilletes de un guardia (ciudad, fase 4)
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
  if (hasComponent(world, eid, Paralyzed)) return log(eid, 'warn', 'Estás paralizado: no puedes hacer nada.'), false; // G4b2
  if (hasComponent(world, eid, Cocooned)) return log(eid, 'warn', 'Estás envuelto en un capullo: muévete para intentar salir.'), false; // G4c (#110)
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
export function teleport(eid, x, y) {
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
  for (const C of [MoveIntent, Working, Resting, Running, Fishing, Entangled, Pitted, Travel, Paralyzed]) removeComponent(world, eid, C);
  uncocoon(world, eid); // G4c (#110): moverlo lo saca del capullo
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
    // Grados, fase 5.2b (comando /trampas): las trampas tendidas a ≤ r casillas de (x, y) llevan `min` minutos más tendidas y su
    // presa viva (Snared) intenta soltarse en el próximo tick (sin esperar SNARE_ESCAPE_MS). Devuelve cuántas.
    ageTraps: (x, y, r, min) => {
      let n = 0;
      const prey = [...query(world, [Snared])];
      for (const [k, t] of traps) {
        const [tx, ty] = k.split(',').map(Number);
        if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) > r) continue;
        for (const e of prey) if (Snared.x[e] === tx && Snared.y[e] === ty) Snared.next[e] = 0;
        t.since -= min * 60_000;
        db.setTrap(tx, ty, t.kind, t.under, t.since);
        n++;
      }
      return n;
    },
    brewNow: (x, y, r) => {
      let n = 0;
      for (const [k, b] of barrels) {
        const [bx, by] = k.split(',').map(Number);
        if (!b.brew || Math.max(Math.abs(bx - x), Math.abs(by - y)) > r) continue;
        b.until = 0;
        n++;
      }
      rushBarrels();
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
    // Guaridas de monstruos (épica #70; comandos /guarida, /repoblar, /vaciar): la más cercana; poblarla entera ya (quita a los
    // que estaban: aparecen de nuevo en el próximo tick); repoblar ya la vacía.
    nearestLair,
    resetLair: (id, kind) => {
      for (const c of [...query(world, [Lair])]) if (Lair.id[c] === id) despawn(c);
      resetLair(id, kind);
    },
    rushLair,
    lairVeins: (id) => lairVeins({ id, next: Date.now() + VEIN_REGROW_MS }), // G2, /vetas: rebrotan ya (cuántas)
    lairTraps: (id) => lairTraps({ id, next: Date.now() + TRAP_REARM_MS }), // G3a, /rearmar: se rearman ya (cuántos)
    lairLights: (id) => lairLights({ id, next: Date.now() + LAMP_EVERY }), // G4a1, /lamparas: se encienden ya (cuántas)
    // G3b2: /despensa (vaciar o poner n panes en el cofre) y /comida (la comida empieza ya: ¿hubo qué comer?).
    setPantry,
    setFort, // G3b3, /fort (arena): el campamento cambia de variante y se reestampa
    lairMeal: (id) => lairMeal({ id, at: Date.now() }),
    riseNow, // G4b1, /levantar: los muertos se levantan ya (cuántos; -1 si cayó el jefe)
    weaveNow, // G4c (#109), /tejer: la madriguera se vuelve a tejer ya (cuántas; -1 si cayó el ettercap; null si no teje)
    hatchNow, // G4c (#109), /eclosion: los sacos eclosionan en un momento (cuántos; -1 sin sacos; null si no tiene huevos)
    // G3a: /foso pone uno oculto de nadie; /fosos los muestra (los aprende el personaje).
    setPit: (x, y, kind) => setPit(x, y, kind, 0, 0, PITS[kind].spot),
    pitsNear: (x, y, r) => [...world.pits].map(([k, p]) => [...k.split(',').map(Number), p]).filter(([px, py]) => Math.max(Math.abs(px - x), Math.abs(py - y)) <= r),
    learnPit,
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
      rushRot(); // el próximo tick los pudre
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
      const [c] = query(world, [Hunter]);
      if (c === undefined) return null;
      Hunter.force[c] = true;
      hunterPlan(world, c);
      return label(world, c);
    },
    hunterLoad: () => {
      const [c] = query(world, [Hunter]);
      if (c === undefined) return null;
      const plan = Hunter.plan[c], dog = Hunter.dog[c];
      return { name: label(world, c), bag: Hunter.bag[c], purse: Hunter.purse[c], dog: dog >= 0 ? label(world, dog) : null, plan: plan?.sell ? `vender al ${plan.sell}` : plan === 'hunt' ? 'cazar' : 'descansar' };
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
    // Inicio rápido (#118, comando /apagar): los fuegos que arden solos a ≤ r casillas se apagan en el próximo tick (burnOut).
    quench: (r) => {
      let n = 0;
      for (const k of fires.keys()) {
        const [x, y] = k.split(',').map(Number);
        if (Math.max(Math.abs(x - Position.x[eid]), Math.abs(y - Position.y[eid])) <= r) fires.set(k, 0), n++;
      }
      return n;
    },
    // Inicio rápido (#115, comando /surtir): vuelve a poner las herramientas iniciales en el cofre de un vendedor (cuántas).
    addTools: (kind) => stockTools(kind),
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
    let lb = lbOf(world, Inventory.items[eid]);
    const max = limits(Actor.stats[eid].ab.fue).heavy, want = [], heavy = [];
    // Tarea en un área: `all` = todo el montón (las casillas no saben de antemano qué hay en cada una).
    for (const id of (msg.all === true ? Pile.items[pile].map((i) => i.id) : itemIds(msg.ids)).slice(0, free)) {
      const it = Pile.items[pile].find((i) => i.id === id);
      if (!it) continue;
      const w = lbOf(world, [it]);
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

  // Sprint (dote Sprint, tecla V; dotes D3): ×10 corriendo 3 asaltos, una vez por día de juego. Las mismas condiciones que correr.
  sprint(eid) {
    if (!canHandle(eid)) return;
    const winded = Math.ceil((Actor.windedUntil[eid] - Date.now()) / 1000);
    if (winded > 0) return log(eid, 'warn', `Estás sin aliento: no puedes correr todavía (${winded} s).`);
    if (!canRun(Actor.stats[eid])) return log(eid, 'warn', 'Estás demasiado cansado para correr. Descansa junto a una fogata (z).');
    handleEvents(startSprint(world, eid, Date.now()));
  },

  // Gastar un punto de característica (+1 a msg.ab).
  raise(eid, msg) {
    if (!ABILITIES.includes(msg.ab)) return;
    const events = [];
    const value = raiseAbility(world, eid, msg.ab, events);
    if (value === null) return log(eid, 'warn', 'No tienes puntos de característica para gastar.');
    handleEvents([{ type: 'raise', a: eid, ab: msg.ab, value, private: true }, ...events]);
  },

  // Bloquear/desbloquear el aprendizaje de una habilidad (una bloqueada no sube, en ningún modo).
  lock(eid, msg) {
    if (typeof msg.skill !== 'string' || !Object.hasOwn(SKILLS, msg.skill)) return;
    const locked = toggleLock(world, eid, msg.skill);
    log(eid, 'info', `${SKILLS[msg.skill].name}: ${locked ? 'bloqueada (no aprende)' : 'desbloqueada (aprende)'}.`);
    db.saveStats(Player.charId[eid], Actor.stats[eid]);
  },

  // Entrenamiento automático (todo lo que haces) o manual (solo las habilitadas con `trainSkill`).
  trainMode(eid) {
    const mode = toggleTrainMode(world, eid);
    log(eid, 'info', mode === 'manual' ? 'Entrenamiento manual: solo suben las habilidades habilitadas (T en la hoja).' : 'Entrenamiento automático: sube todo lo que haces.');
    db.saveStats(Player.charId[eid], Actor.stats[eid]);
  },
  // Dotes, D6: apagar o encender una dote con `toggle` (D en la hoja: Disparo rápido, Lanzamiento rápido).
  featToggle(eid, msg) {
    if (typeof msg.feat !== 'string') return;
    const on = toggleFeat(world, eid, msg.feat);
    if (on === null) return;
    log(eid, 'info', `${FEATS[msg.feat].name}: ${on ? 'encendida' : 'apagada (la tienes, pero no la usas)'}.`);
    db.saveStats(Player.charId[eid], Actor.stats[eid]);
  },
  trainSkill(eid, msg) { // (`train` es entrenar a una mascota)
    if (typeof msg.skill !== 'string' || !Object.hasOwn(SKILLS, msg.skill)) return;
    const on = toggleTrain(world, eid, msg.skill);
    log(eid, 'info', `${SKILLS[msg.skill].name}: ${on ? 'habilitada para entrenar' : 'no entrena (en modo manual)'}.`);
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
    addComponent(world, eid, ClimbIntent);
    [ClimbIntent.x[eid], ClimbIntent.y[eid]] = [x, y];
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
    if ((!dx && !dy) || c === undefined || !hasComponent(world, c, Purse) || !CREATURES[Creature.kind[c]]?.bard || hasComponent(world, c, Dying)) return log(eid, 'warn', 'No tienes al bardo al lado.');
    if (!Number.isInteger(pc) || pc < 1 || pc > 100_000) return log(eid, 'warn', 'La propina va en monedas de cobre (1 o más).');
    if (Creature.state[c] === 'dormir') return log(eid, 'warn', `${label(world, c)} está durmiendo.`);
    if (!pay(eid, pc)) return log(eid, 'warn', 'No te alcanzan las monedas.');
    Purse.pc[c] += pc;
    if (hasComponent(world, c, Bard)) Bard.force[c] = true; // canta en su próxima decisión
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
    if (inner.has(it.id)) return log(eid, 'warn', `El ${itemName(it.base)} tiene cosas dentro: colócalo y vacíalo antes de venderlo.`); // grados, fase 5.3a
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
    // Elegir qué robar (dotes, D3): sin `id`, primero la lista de lo que se puede elegir (no gasta el asalto); el cliente
    // abre el menú y vuelve a mandar `steal` con el id elegido (steal valida que esté en la lista).
    const choices = msg.id === undefined ? stealChoices(world, eid, from) : null;
    if (choices) {
      if (!choices.length) return log(eid, 'warn', 'No lleva nada que puedas robarle.');
      return send(sockets.get(eid), { t: 'stealList', dx, dy, name: label(world, b), items: choices.map((i) => ({ id: i.id, base: i.base, qty: i.qty, grade: itemGrade(i.base) })) });
    }
    const r = steal(world, eid, b, now, from, Number.isInteger(msg.id) ? msg.id : null);
    if (r.item && npc && r.item.base === 'llave') { // una llave del NPC: el ladrón se lleva una con su código; hoy no la recupera (townLocks cambia la cerradura)
      const l = locks.get(r.item.id);
      if (!hasComponent(world, b, Robbed)) {
        addComponent(world, b, Robbed);
        Robbed.keys[b] = new Set();
      }
      Robbed.keys[b].add(r.item.id);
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

  // Guaridas, G3a: desarmar el foso de la casilla vecina {dx, dy} con un desarmador (Juego de manos), o tapar el tuyo.
  disarm(eid, msg) {
    if (!canHandle(eid)) return;
    const x = Position.x[eid] + Math.sign(Number(msg.dx) || 0), y = Position.y[eid] + Math.sign(Number(msg.dy) || 0);
    if (!inBounds(x, y)) return;
    const r = startDisarm(world, eid, x, y, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents([r]);
  },
  cover(eid, msg) {
    if (!canHandle(eid)) return;
    const x = Position.x[eid] + Math.sign(Number(msg.dx) || 0), y = Position.y[eid] + Math.sign(Number(msg.dy) || 0);
    if (!inBounds(x, y)) return;
    const r = coverPit(world, eid, x, y, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents(r);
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
  // Un fantasma no lee la zona: siente hacia dónde queda el altar más cercano (senseAltar).
  survey(eid) {
    const ghost = hasComponent(world, eid, Ghost);
    if (!ghost && !canHandle(eid)) return;
    const now = Date.now(), r = ghost ? senseAltar(world, eid, now) : survey(world, eid, (cx, cy) => ecology.area(cx, cy, now), now);
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents(r);
    const tracks = r.find((ev) => ev.type === 'survey')?.tracks; // grados, fase 5.2c: las huellas, para dibujarlas en el mapa
    if (tracks?.length) send(sockets.get(eid), { t: 'tracks', list: tracks.map(({ name, size, trail }) => ({ name, size, trail })) });
  },

  // Comer o beber una comida o bebida del inventario {id} (acción de su ficha): gasta el asalto; lo crudo puede contagiar la
  // fiebre. Supervivencia, fase 1: no si no hace falta (ni hambre ni sed de lo que quita).
  eat(eid, msg) {
    if (!canHandle(eid) || !Number.isInteger(msg.id)) return;
    const it = Inventory.items[eid].find((i) => i.id === msg.id), food = it && ITEMS[it.base];
    if (!food?.food && !food?.water && !food?.poison && !food?.antidote) return log(eid, 'warn', 'Eso no se come.');
    const s = Actor.stats[eid];
    if (!food.poison && !food.antidote && (!food.food || s.hunger < SATED) && (!food.water || s.thirst < SATED)) return log(eid, 'warn', food.food ? 'No tienes hambre.' : 'No tienes sed.');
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
  // G4d1 (#101): untar el objeto {target} con una dosis de veneno de {src} (un odre o balde de veneno: un trago; o una glándula de
  // veneno). Se unta un arma cuerpo a cuerpo o arrojadiza, una pila de munición, o una comida o bebida (coatable); la dosis se gasta
  // en el primer golpe que acierta o en el primer bocado o trago. Con un 1 natural te envenenas (coatCheck). Gasta el asalto.
  coat(eid, msg) {
    if (!canHandle(eid) || !Number.isInteger(msg.src) || !Number.isInteger(msg.target) || msg.src === msg.target) return;
    const inv = Inventory.items[eid], src = inv.find((i) => i.id === msg.src), target = inv.find((i) => i.id === msg.target);
    const kind = src && ITEMS[src.base].poison;
    if (!kind || !POISONS[kind]) return log(eid, 'warn', 'Eso no es veneno.');
    if (!target || !coatable(ITEMS[target.base]) || ITEMS[target.base].poison) return log(eid, 'warn', 'Eso no se puede untar: un arma, munición, comida o bebida.');
    if (coats.has(target.id)) return log(eid, 'warn', `${itemName(target.base)} ya está untado con veneno.`);
    if (!spendRound(eid)) return;
    if (ITEMS[src.base].holds) sip(eid, src);
    else consume(eid, { [src.base]: 1 });
    setCoat(target.id, kind);
    learnCoat(world, eid, target.id); // quien la unta sabe que está envenenada (se guarda con el personaje: evento `coat`)
    world.dirtySelf.add(eid);
    handleEvents(coatCheck(world, eid, target, kind, Date.now()));
  },

  treat(eid, msg) {
    if (!canHandle(eid) || !Number.isInteger(msg.id)) return;
    const it = Inventory.items[eid].find((i) => i.id === msg.id);
    if (!it || !ITEMS[it.base].cure) return log(eid, 'warn', 'Eso no es un remedio.');
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    const b = !dx && !dy ? eid : world.occupancy.get(`${Position.x[eid] + dx},${Position.y[eid] + dy}`);
    if (b === undefined || !hasComponent(world, b, Player) || hasComponent(world, b, Ghost)) return log(eid, 'warn', 'Ahí no hay nadie a quien curar.');
    if (!Actor.stats[b].disease) return log(eid, 'warn', b === eid ? 'No estás enfermo.' : `${Player.name[b]} no está enfermo.`);
    if (!spendRound(eid)) return;
    const r = treatDisease(world, eid, b, Date.now(), it.base);
    if (typeof r === 'string') return log(eid, 'warn', r);
    consume(eid, { [it.base]: 1 });
    handleEvents(r);
  },

  // Supervivencia, fase 2: pedirle al sacerdote del templo (al lado, despierto) que te quite la enfermedad: CURE_PC (150 po, el
  // precio de D&D) que van a su bolsa. Lo perdido (Des, Con) no lo devuelve: se recupera solo. También desde mirar → Enter.
  // G4d1: con {what: 'poison'}, neutralizar el veneno (NEUTRALIZE_PC, 280 po: ya no hay segunda tirada; lo perdido tampoco vuelve).
  cure(eid, msg) {
    if (!canHandle(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    const c = world.occupancy.get(`${Position.x[eid] + dx},${Position.y[eid] + dy}`);
    if ((!dx && !dy) || c === undefined || !hasComponent(world, c, Creature) || !CREATURES[Creature.kind[c]].priest || hasComponent(world, c, Dying)) {
      return log(eid, 'warn', 'No tienes al sacerdote al lado.');
    }
    if (Creature.state[c] === 'dormir') return log(eid, 'warn', `${label(world, c)} está durmiendo.`);
    const s = Actor.stats[eid], venom = msg.what === 'poison', pc = venom ? NEUTRALIZE_PC : CURE_PC;
    if (venom ? !s.poison : !s.disease) return log(eid, 'warn', venom ? 'No estás envenenado.' : 'No estás enfermo.');
    if (!pay(eid, pc)) return log(eid, 'warn', `${venom ? 'Neutralizar un veneno' : 'Quitar una enfermedad'} cuesta ${money(pc)} y no te alcanza.`);
    if (!hasComponent(world, c, Purse)) {
      addComponent(world, c, Purse);
      Purse.pc[c] = 0;
    }
    Purse.pc[c] += pc;
    const name = venom ? s.poison.name ?? 'veneno' : TRAITS[s.disease.key].name;
    if (venom) s.poison = null;
    else s.disease = null;
    world.dirtySelf.add(eid);
    world.dirty.add(eid);
    const events = [];
    tire(world, eid, FATIGUE.talk, events);
    events.push({ type: 'cure', a: c, b: eid, aName: label(world, c), bName: label(world, eid), name, venom, pc });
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
    const b = at.b, { needs, per } = BREWS[msg.kind];
    if (b?.liquid !== 'agua') return log(eid, 'warn', `Para preparar ${LIQUIDS[msg.kind].name} el barril tiene que tener agua (échale la de tus odres o baldes).`);
    // G4d1: `needs` = {ingrediente: n}; hacen falta n × per cada BREW_PER tragos de cada uno (los venenos, ranas, hierbas y pescado).
    const k = per * Math.ceil(b.n / BREW_PER), has = (need) => Inventory.items[eid].reduce((t, i) => t + (matches(i.base, need) ? i.qty : 0), 0);
    const want = Object.fromEntries(Object.entries(needs).map(([need, n]) => [need, n * k]));
    const short = Object.entries(want).filter(([need, n]) => has(need) < n);
    if (short.length) return log(eid, 'warn', `Para ${b.n} tragos de agua necesitas ${Object.entries(want).map(([need, n]) => needName(need, n)).join(', ')} (cada ${BREW_PER} tragos); te falta ${short.map(([need, n]) => needName(need, n - has(need))).join(', ')}.`);
    if (!spendRound(eid)) return;
    const events = brewCheck(world, eid, msg.kind, at.x, at.y), ev = events[0];
    // Al fallar se pierde uno de cada ingrediente (o ninguno con la dote de aprendiz de Cervecería: brewCheck).
    const spent = ev.ok ? want : ev.lost ? Object.fromEntries(Object.keys(want).map((need) => [need, ev.lost])) : null;
    Object.assign(ev, { n: b.n, need: spent ? Object.entries(spent).map(([need, n]) => needName(need, n)).join(', ') : null });
    if (spent) consume(eid, spent);
    if (ev.ok) {
      saveBarrel(at.x, at.y, { liquid: 'agua', n: b.n, brew: msg.kind, until: Date.now() + Math.round(BREW_MS * ev.pace) }); // Fermento vivo: ¾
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

  // G4c (#124): cortar la red, la telaraña o el capullo de quien está en la casilla vecina {dx, dy} (cutFree decide).
  cutFree(eid, msg) {
    if (!canHandle(eid) || !notRunning(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    if (!dx && !dy) return log(eid, 'warn', 'No puedes cortarte tú mismo: muévete para intentar soltarte.');
    const o = world.occupancy.get(`${Position.x[eid] + dx},${Position.y[eid] + dy}`);
    const r = cutFree(world, eid, o ?? -1, Date.now());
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
    const r = petGear(world, eid, c, msg.what, !!msg.on, typeof msg.base === 'string' ? msg.base : null); // base: qué silla (5.3b)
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
    else if (Number.isInteger(msg.id)) placeFrom.set(eid, msg.id); // grados, fase 5.3a: el contenedor elegido en su ficha (con lo de adentro)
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
    let lb = lbOf(world, list);
    for (const it of put) {
      const same = ITEMS[it.base].stack && !ITEMS[it.base].rotMin && plain(it) && list.find((i) => i.base === it.base && plain(i)); // las pilas se juntan (lo gastado no)
      if (!same && list.length >= (d.max ?? CHEST_MAX)) {
        log(eid, 'warn', `${d.name} está lleno (${d.max ?? CHEST_MAX} cosas).`);
        break;
      }
      const w = lbOf(world, [it]);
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
    let free = INVENTORY_MAX - Inventory.items[eid].length, lb = lbOf(world, Inventory.items[eid]);
    const max = limits(Actor.stats[eid].ab.fue).heavy, taken = [];
    for (const id of itemIds(msg.ids)) {
      const it = list.find((i) => i.id === id);
      if (!it) continue;
      const w = lbOf(world, [it]), joins = ITEMS[it.base].stack && !ITEMS[it.base].rotMin && plain(it) && Inventory.items[eid].some((i) => i.base === it.base && plain(i));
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
  handleEvents(lairSystem(world, now)); // guaridas de monstruos (épica #70): aparecen sus habitantes, se llena el cofre, se repueblan
  const herdEvents = herdSystem(world, now); // arrear (mascotas, fase 2): antes de que piensen
  const aiEvents = [...herdEvents, ...aiSystem(world, now)];
  aiEvents.push(...travelSystem(world, now)); // ir y hacer: el próximo paso (o la acción al llegar) antes de moverse
  const { moved, events } = movementSystem(world, now);
  events.unshift(...aiEvents);
  events.push(...combatSystem(world, now), ...dyingSystem(world, now), ...stealthSystem(world, now), ...runSystem(world, now),
    ...workSystem(world, now), ...fishingSystem(world, now, (cx, cy) => ecology.area(cx, cy, now)), ...farmSystem(world, now), ...lassoSystem(world, now));
  events.push(...regenSystem(world, now), ...fatigueSystem(world, now), ...conditionSystem(world, now), ...cocoonSystem(world, now), ...toxinSystem(world, now), ...needsSystem(world, now), ...weatherSystem(world, now));
  burnOut(now);
  lightTick(now); // día y noche, fase 3: combustible de las luces empuñadas
  rot(now);
  regrowth(now);
  cropTick(now);
  barrelTick(now);
  repairTown(now);
  townDay(now);
  payroll(now);
  handleEvents(npcEconomySystem(world, now)); // vida de los NPC: qué fabrica o compra cada vendedor; el plan del cazador
  handleEvents(greetSystem(world, now)); // vida de los NPC, fase 5: saludos
  handleEvents([...relockSystem(world, now), ...jailSystem(world, now)]); // cerrajería y cárcel
  barterCheck(now);
  handleEvents(campSystem(world, now)); // campamento: come y bebe al descansar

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
  // Y los pasajeros de una embarcación, lo arrastrado y (G4a2) los empujados por una embestida (world.shoved, índice de un tick).
  const movedPlayers = [...new Set([...moved, ...(world.shoved ?? []), ...[...world.dirty].filter((e) => hasComponent(world, e, Dragged) || hasComponent(world, e, Aboard) || hasComponent(world, e, Pitted))])].filter((e) => entityExists(world, e) && hasComponent(world, e, Player));
  world.shoved?.clear();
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
  // Grados, fase 5.3a: lo guardado dentro de los contenedores llevables (items.inside) y sus cerraduras (items.seal).
  const box = (id) => inner.get(id) ?? inner.set(id, { items: [], lock: null }).get(id);
  for (const r of db.loadInner()) {
    if (!ITEMS[r.base]) continue;
    noteFill(r);
    box(r.inside).items.push({ id: r.id, base: r.base, qty: r.qty });
    if (r.born !== null) rotting.set(r.id, r.born);
  }
  for (const s of db.loadSeals()) box(s.id).lock = s.lock;
  for (const f of db.loadFires()) fires.set(`${f.x},${f.y}`, f.until); // las vencidas se apagan en el primer tick
  for (const t of db.loadTraps()) traps.set(`${t.x},${t.y}`, { kind: t.kind, under: t.under, since: t.since });
  for (const b of db.loadBuilds()) world.builds.set(`${b.x},${b.y}`, b.owner); // dueños de lo construido
  for (const r of db.loadIntegrity()) world.integrity.set(`${r.x},${r.y}`, r.hp); // lo construido con daño
  loadPits(); // guaridas, G3a: los fosos (los de las guaridas se rearman con lairTraps)
  for (const r of db.loadLocks()) locks.set(`${r.x},${r.y}`, { lvl: r.lvl, code: r.code, loose: !!r.loose }); // cerrajería (loose: forzada, fase 2)
  townLocks(); // fase 3: las de la ciudad (un mundo generado antes las recibe ahora)
  loadLairs(); // guaridas de monstruos (épica #70): quién murió, si están vacías y su tipo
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
