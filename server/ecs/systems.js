// Sistemas ECS: toda la lógica de juego. Los sistemas no envían nada por red ni escriben en la DB:
// devuelven eventos con datos ({type, a, b, …}) que game.js reparte (texto en messages.js) y persiste.
//
// Estado extra del mundo (createWorld en game.js):
//   occupancy  Map "x,y" → eid con Collider        vision  Map eid → Set de casillas visibles
//   piles      Map "x,y" → eid del montón          nextNetId  contador de Net.id
//   dirty      Set de eids cuyo aspecto cambió (se reenvían a quien los ve)
//   dirtySelf  Set de jugadores cuya hoja/inventario cambió (se les manda `self`)
//   spotted    Map eid oculto → Set de observadores que lo detectaron (sigilo)
//   study      Map eid oculto → Map objetivo → asaltos estudiándolo sin ser detectado (golpe mortal)
//   chests     Map "x,y" → [{id, base, qty}] contenido de cada cofre (industria, fase 2; game.js lo carga y escribe)
//   builds     Map "x,y" → id de usuario que construyó esa casilla (industria, fase 2; game.js lo carga y escribe)
//   integrity  Map "x,y" → integridad de lo construido dañado (estructuras; sin entrada = intacto; game.js lo escribe)
//   hooks      Map eid del pez → eid del pescador cuyo anzuelo persigue (pesca, fase 2; lo crea fishingSystem)
//   lassos     Map eid de quien sostiene un lazo → eid del enlazado (lazo, mascotas)
//   cocooned   Set de eids con Cocooned (índice: G4c #110; solo `cocoon`/`uncocoon` lo escriben, destroyEntity lo limpia)
import { query, addEntity, removeEntity, addComponent, removeComponent, hasComponent, entityExists } from 'bitecs';
import {
  Position, Player, MoveIntent, Collider, Net, Look, Actor, Inventory, CombatMode,
  Creature, AttackIntent, Dying, Ghost, Pile, Sneaking, Hidden, Running, Sprinting, Working, Resting, Prone, Grappled, Underwater, Fishing, Entangled, Snared, Pitted, Trail, Herding, Mounted, Lassoed, Travel, Jailed, Vehicle, Grabbing, Driving, Dragged, Furniture, Aboard,
  Busy, Hunter, Bard, NpcJob, NpcPath, ClimbIntent, ForcedSneak, Scared, Witness, Guardian, Lair, Hoarder, Miner, Drunk, Rage, Paralyzed, Poisoned, Venom, WebShots, Cocooned,
} from './components.js';
import {
  VEHICLES, PULL, DRAG, BODY_LB, PERSON_LB, canPull, pullTier, playerCap, HITCH_DC, HITCH_R, DRIVE_DC, ROW_DC, HELM_DC, BAD_WEATHER, BOARD_DC, CAPSIZE_BY, HELM_SPEED,
  AID_SPEED, AID_SPEED_MAX, aidOf, PASSIVE_XP,
} from '../rules/vehicles.js';
import { townSpots, townSize, inTownRect } from '../world/town.js';
import { inHermitRect, HERMIT_ALTAR } from '../world/hermitage.js';
import { findPath } from './path.js';
import { world as gameMap, isWalkable, isOpaque, inBounds, tileAt, biomeAt, groundAt, inTown, lairAt, CHUNK } from '../world/map.js';
import { lairSpots, storeSpot } from '../world/lairs.js';
import { hash2 } from '../world/noise.js';
import { hoardable, MINE_NOISE, LAIR_HUNGER_MS, mealTime, MEALS as LAIR_MEALS, COCOON_SURPRISE, COCOON_HINT_DC, cocoonHints, pantryFood } from '../rules/lairs.js';
import { lairDecide, webAlarm } from './lairs.js';
export { lairSystem } from './lairs.js';
import { TILES } from '../world/tiles.js';
import { STRUCT, DEMOLISH_MS, DEMOLISH_DICE, NOISE_R, maxHp, demolishTool, REPAIR_DC, REPAIR_MS, repairPlan, repairHp, DISMANTLE_XP } from '../rules/structures.js';
import { computeFov, line } from '../../public/fov.js';
import { ITEMS, equipped, itemName, bestTool, toolIs, matches, needName, LIQUIDS, itemGrade, priceOf, PERSON_CORPSE, slotOf } from '../rules/items.js';

// Líquidos (supervivencia y agricultura, fase 7): tragos que le quedan al odre o balde lleno `it` (world.fills, lo lleva game.js:
// id → n; sin entrada = lleno) y cuántos tragos de `liquid` hay en una lista de objetos.
export const fillOf = (world, it) => world.fills.get(it.id) ?? ITEMS[it.base].cap;
// De los objetos con usos que cumplen `test`, el más gastado (se gasta antes; los enteros van apilados). Genérico (`uses` en ITEMS).
export const wornest = (world, items, test) => items.filter(test).sort((a, b) => fillOf(world, a) - fillOf(world, b))[0];
export const tragosIn = (world, items, liquid) => items.reduce((t, i) => t + (ITEMS[i.base]?.holds === liquid ? fillOf(world, i) * i.qty : 0), 0);
const tragos = (n) => `${n} trago${n === 1 ? '' : 's'}`;
import { BUTCHER, CORPSE_FOOD, butcherYields, MEALS, DRINKS, HIDE_DC, hideOf } from '../rules/hunting.js';
import { CROPS, OFF_BIOME_DC, careBonus, GRAINS, SCARE_R, SCARE_MS, SCARE_IMMUNE_MS, SCARE_FLEE_R, SCARE_SIZE } from '../rules/farming.js';
import { weatherOf, periodOf, regionCenter, FIRE_DC, COLD_BIOMES, HOT_BIOMES, EXPOSE_MS, EXPOSE_DC, SURVIVAL_RANKS, COLD_FATIGUE, HEAT_THIRST } from '../rules/weather.js';
import { NEEDS, RATE, CHECK_MS, NEED_TICK, NEED_MAX, NEED_FATIGUE, BEER_DC, BEER_STEP, BEER_WINDOW, DRUNK_MS, BREWS, needState, needy } from '../rules/needs.js';
import { loadOf, FATIGUE, FATIGUED, fatigueState, conFactor, FATIGUE_PENALTY } from '../rules/load.js';
import { CREATURES } from '../rules/creatures.js';
import { LOCKS, lockName, PICK_MS } from '../rules/locks.js';
import { PITS, NOTICE_R, NOTICE_EVERY, PIT_CLIMB_MS, DISARM_MS, PIT_FALL_BY, pitDc, pitDmg, WEB_LIGHT, WEB_SYN, WEB_SYN_RANKS } from '../rules/traps.js';
import * as dnd from '../rules/dnd.js';
import { SNEAK_HAND, SNEAK_NOTICE, BUSY_NOTICE, SNEAK_RANGE, STUDY_ROUNDS, HEAR_R, HEAR_EVERY, WINDED_ROUNDS, RUN_XP, SKILLS, FEATS, SPRINT_MULT, SPRINT_ROUNDS } from '../rules/progression.js';
import { RECIPES, REST_R, REST_MULT, COMFORT, SHELTER_MAX, FIRE_LIGHT, CRAFT_R } from '../rules/recipes.js';
import { POISONS, SECONDARY_MS, COAT_SLIP, TASTE_SKILLS, ANTIDOTE_BONUS, KNOWN_MAX } from '../rules/poisons.js';
import { TRAITS, hasTrait, mindless, FLANK_ATK, ASLEEP_SPOT, DAY_MS, ABILITY_HEAL_FIRE, WATER, DEEP, TREES, CLIMB_DC, WALLS, WALL_DC, FENCES, FENCE_DC, CUFFS_DC, JAIL_DC, SINK_BY, SWIM_SLOW, SIZE_MOD, SENSE_DC, SENSE_PER, SENSE_FAR } from '../rules/traits.js';
import { FAUNA, FAUNA_MAX, ACTIVE_R, SPAWN_MS, DESPAWN_MS, CRITTERS, CRITTER_MAX, NEAR_R, FISH, FISH_MAX } from '../rules/fauna.js';
import {
  BAIT, FIND, NIGHT_FINDS, fieldExtra, TRACKS_R, trackGround, TRACK_SIZE, TRACK_PER, TRACK_SHOW, TRAIL_LEN, TRAIL_MS, TRAIL_KEEP, fitsTrap, TRAP_LURE_R, TRAP_LURE, SNARE_ESCAPE_MS, SNARE_BURST, forageList, SEARCH_MS, SURVEY_R, SURVEY_DC, SEARCH_SPOT, SURVEY_SPOT, HEAR_DC, abundance, SEA, TRAPS, NET, CAST_TILES, LURE_R, LURE_MS, BITE_CHANCE, SPAWN_R, FISH_WAIT, SWIM_WAIT,
} from '../rules/fishing.js';
import { BIOME_NAMES } from '../world/generate.js';
import { greetFor, GREET_R } from '../rules/dialogue.js';
import { SING_MS, SING_R, SING_SHOW } from '../rules/rumors.js';
import { hourOf, phaseOf } from '../rules/time.js';
import { MAX_LIGHT, DARK_SPOT, DIM_SPOT, GUARD_LIGHT, nightRadius } from '../rules/light.js';
import {
  tamable, tameDc, tameGrade, LOYAL_LOSS, BOND_DAYS, bondStage, domesticated, feeds, petLimit, hdOf, ORDERS, LOYAL_MAX, LOYAL_DECAY_MS, OBEY_DC, OBEY_FREE, FOLLOW_R, STAY_R, FED_FOOD,
  TRUST_R, GROUND_DC, GROUND_MAX, LURE_HUNGER, CALM_TAME, waryOf, TIE_R, FEEDER_R, HERD_R, HERD_DC, STAYS,
  TRICKS, TRAIN_MS, knows, CARRY_LB, GUARD_R, TRACK_R, TRACK_STOP,
  LASSO_R, LASSO_ESCAPE, carryMax, mountable, MOUNT_DC, STAY_DC, packLb, FARM_MS, BREED_TAME, BREED_R, BREED_DAYS, GROW_MS, PRODUCTS, productDays,
} from '../rules/pets.js';

export const FOV_RADIUS = 20; // metros (tiles)

const key = (x, y) => `${x},${y}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const dist = (a, b) => Math.max(Math.abs(Position.x[a] - Position.x[b]), Math.abs(Position.y[a] - Position.y[b]));

// ---------- Ocupación (colisiones) ----------
export function occupy(world, eid) {
  world.occupancy.set(key(Position.x[eid], Position.y[eid]), eid);
}
export function vacate(world, eid) {
  const k = key(Position.x[eid], Position.y[eid]);
  if (world.occupancy.get(k) === eid) world.occupancy.delete(k);
}
export function isOccupied(world, x, y) {
  return world.occupancy.has(key(x, y));
}

// Casilla caminable (u `ok(x, y)`) y libre más cercana a (x, y) (anillos crecientes), o null.
export function freeTileNear(world, x, y, maxR = 12, ok = isWalkable) {
  for (let r = 0; r <= maxR; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (ok(x + dx, y + dy) && !isOccupied(world, x + dx, y + dy)) return { x: x + dx, y: y + dy };
      }
    }
  }
  return null;
}

// Sitio libre para que aparezca una criatura de `kind` cerca de (x, y): los peces (acuatico), en agua de su `waters`.
export function spawnSpot(world, kind, x, y, maxR = 12) {
  const c = CREATURES[kind];
  return freeTileNear(world, x, y, maxR, hasTrait(c, 'acuatico') ? (tx, ty) => c.waters.includes(tileAt(tx, ty)) : isWalkable);
}

// ---------- Entidades ----------
// Entidad visible (con Net, Position y Look). look = {glyph, color, name}.
export function spawnEntity(world, x, y, look) {
  const eid = addEntity(world);
  for (const C of [Position, Net, Look]) addComponent(world, eid, C);
  Net.id[eid] = world.nextNetId++;
  Position.x[eid] = x;
  Position.y[eid] = y;
  Look.glyph[eid] = look.glyph;
  Look.color[eid] = look.color;
  Look.name[eid] = look.name;
  world.dirty.add(eid); // se envía a quien la vea en el próximo tick
  return eid;
}

// Borra la entidad y su rastro en los índices del mundo (game.js avisa antes a los clientes).
export function destroyEntity(world, eid) {
  if (hasComponent(world, eid, Collider)) vacate(world, eid);
  if (hasComponent(world, eid, Pile)) world.piles.delete(key(Position.x[eid], Position.y[eid]));
  world.vision.delete(eid);
  world.explored.delete(eid); // autoexplorar: lo visto en la sesión
  world.spotted.delete(eid);
  world.study.delete(eid);
  world.heard?.delete(eid); // oído automático (stealthSystem)
  for (const m of world.heard?.values() ?? []) m.delete(eid);
  world.dogs?.delete(eid); // índice perro → cazador (vida de los NPC, fase 4)
  for (const s of world.spotted.values()) s.delete(eid); // el eid se recicla: que no quede "detectando"
  for (const s of world.study.values()) s.delete(eid);
  world.dirty.delete(eid);
  world.dirtySelf.delete(eid);
  // Pesca: un pez que desaparece suelta el anzuelo; un pescador que se va suelta a su pez (los eid se reciclan).
  if (world.hooks?.has(eid)) {
    Fishing.fish[world.hooks.get(eid)] = -1;
    world.hooks.delete(eid);
  }
  for (const [f, p] of world.hooks ?? []) if (p === eid) world.hooks.delete(f);
  // Mascotas, fase 4: si era una montura, su jinete queda a pie; si era un jinete, la montura vuelve al suelo.
  if (hasComponent(world, eid, Creature) && Creature.rider[eid] >= 0) removeComponent(world, Creature.rider[eid], Mounted);
  if (hasComponent(world, eid, Mounted)) dismount(world, eid, []);
  // Lazo: si sostenía uno, el enlazado queda libre; si era el enlazado, el lazo queda en la mano de su dueño.
  if (world.lassos?.has(eid)) freeLasso(world, world.lassos.get(eid), []);
  if (hasComponent(world, eid, Lassoed)) world.lassos?.delete(Lassoed.by[eid]);
  // Vehículos: quien empujaba suelta; si era el vehículo, quien lo empujaba queda con las manos libres.
  if (hasComponent(world, eid, Grabbing)) ungrab(world, eid);
  if (hasComponent(world, eid, Vehicle) && Vehicle.by[eid] >= 0) removeComponent(world, Vehicle.by[eid], Grabbing);
  if (hasComponent(world, eid, Dragged) && entityExists(world, Dragged.by[eid])) removeComponent(world, Dragged.by[eid], Grabbing); // fase 4
  if (hasComponent(world, eid, Driving)) undrive(world, eid); // fase 3: quien conducía baja del pescante
  if (hasComponent(world, eid, Vehicle) && Vehicle.driver[eid] >= 0) removeComponent(world, Vehicle.driver[eid], Driving);
  if (hasComponent(world, eid, Aboard)) unboard(world, eid); // embarcaciones: quien iba a bordo baja
  // G4c (#110): el eid se recicla: si envolvió a alguien, queda sin dueño (sin plazo); si era el envuelto, sale del índice.
  for (const e of world.cocooned ?? []) if (Cocooned.by[e] === eid) Cocooned.by[e] = -1;
  world.cocooned?.delete(eid);
  if (hasComponent(world, eid, Vehicle) && Vehicle.driver[eid] >= 0) removeComponent(world, Vehicle.driver[eid], Aboard); // la pieza: queda en el agua
  removeEntity(world, eid);
}

function addActor(world, eid, stats) {
  addComponent(world, eid, Actor);
  Actor.stats[eid] = stats;
  Actor.nextMove[eid] = Actor.nextAttack[eid] = Actor.lastFight[eid] = Actor.lastMove[eid] = 0;
  Actor.breath[eid] = Actor.nextBreath[eid] = Actor.windedUntil[eid] = 0;
  Actor.lastRegen[eid] = Date.now();
}

export function spawnCreature(world, kind, x, y) {
  const c = CREATURES[kind];
  const eid = spawnEntity(world, x, y, c);
  addActor(world, eid, dnd.newCreature(kind, c));
  addComponent(world, eid, Collider);
  addComponent(world, eid, Creature);
  Creature.kind[eid] = kind;
  Creature.target[eid] = -1;
  Creature.nextWander[eid] = 0;
  Creature.state[eid] = 'deambular';
  Creature.mood[eid] = '';
  Creature.hunger[eid] = Math.random() * 40; // llegan más o menos saciadas
  Creature.homeX[eid] = x;
  Creature.homeY[eid] = y;
  Creature.lastHit[eid] = 0;
  Creature.lastHitBy[eid] = -1;
  Creature.warnedAt[eid] = 0;
  Creature.nextThink[eid] = Creature.lastThink[eid] = Date.now();
  Creature.awayFrom[eid] = 0;
  Creature.areaX[eid] = Creature.areaY[eid] = -1;
  Creature.chargedAt[eid] = Creature.weaveAt[eid] = Creature.leapAt[eid] = Creature.wrapAt[eid] = 0; // G4c: tejer, saltar y envolver
  Creature.owner[eid] = Creature.tame[eid] = Creature.petId[eid] = 0; // salvaje (mascotas: rules/pets.js)
  Creature.bond[eid] = 0; // grados, fase 5.2b: vínculo (días)
  Creature.keep[eid] = 1; // dotes, D4: Lealtad del dueño
  Creature.ownerName[eid] = Creature.order[eid] = '';
  Creature.aim[eid] = -1;
  Creature.tricks[eid] = {};
  Creature.carry[eid] = null;
  Creature.sex[eid] = Math.random() < 0.5 ? 'm' : 'h';
  Creature.born[eid] = Creature.bred[eid] = 0;
  Creature.prod[eid] = {};
  Creature.gear[eid] = {};
  Creature.bag[eid] = [];
  Creature.rider[eid] = -1;
  Creature.mealAt[eid] = 0;
  Creature.stealAt[eid] = 0;
  Creature.nick[eid] = '';
  if (c.witness) addComponent(world, eid, Witness); // da la voz si nota un crimen (judge de town.js)
  if (c.venom) { addComponent(world, eid, Venom); Venom.kind[eid] = c.venom; } // G4d1: arma envenenada (clave de POISONS)
  if (c.hoard) { addComponent(world, eid, Hoarder); Hoarder.load[eid] = []; } // guaridas: lleva al cofre lo que hay tirado
  if (c.miner) { addComponent(world, eid, Miner); Miner.x[eid] = Miner.y[eid] = -1; Miner.until[eid] = 0; } // guaridas (G2): pica las vetas de su cueva
  if (c.guardian) { // protege una zona de las amenazas (regla `proteger`): 'town' = la ciudad y GUARD_ZONE alrededor; true = su territorio
    const z = c.guardian === 'town' ? townArea() : { x0: x - c.territory, y0: y - c.territory, x1: x + c.territory, y1: y + c.territory };
    if (z) setGuardian(world, eid, z, 0);
  }
  occupy(world, eid);
  return eid;
}

// Jugador: stats de dnd.js, items del inventario. Un fantasma no ocupa casilla.
// user = cuenta (rol, dueño de construcciones), char = personaje (nombre, ficha, inventario).
export function spawnPlayer(world, user, char, x, y, stats, items) {
  const eid = spawnEntity(world, x, y, { glyph: '@', color: '#fff', name: char.name });
  addComponent(world, eid, Player);
  Player.userId[eid] = user.id;
  Player.charId[eid] = char.id;
  Player.name[eid] = char.name;
  addActor(world, eid, stats);
  addComponent(world, eid, Inventory);
  Inventory.items[eid] = items;
  if (stats.ghost) {
    addComponent(world, eid, Ghost);
  } else {
    addComponent(world, eid, Collider);
    occupy(world, eid);
    if (stats.hp <= 0) setDying(world, eid, Date.now());
  }
  return eid;
}

// Nombre para los mensajes: "el perro salvaje", "el lobo de Ana" (mascota) o el nombre del jugador.
// Cómo la nombra el log: «el lobo», «la cría de oveja de Ana»; con nombre propio (fase 2 de la vida de los NPC), delante:
// «Borin el herrero», «Ilda la herrera», «Firulais el perro de Ana». Las mujeres de la ciudad, con su oficio en femenino (`fem`).
export function label(world, eid) {
  if (!hasComponent(world, eid, Creature)) return Look.name[eid];
  const c = CREATURES[Creature.kind[eid]], fem = Creature.sex[eid] === 'h' && c.fem;
  const who = `${fem ? 'la' : c.article} ${Creature.born[eid] ? 'cría de ' : ''}${fem || c.name}${Creature.owner[eid] ? ` de ${Creature.ownerName[eid]}` : ''}`;
  return Creature.nick[eid] ? `${Creature.nick[eid]} ${who}` : who;
}
// Le pone nombre propio (o se lo quita con ''): lo que se ve al mirar es «Nombre - oficio» (como el jugador, «Nombre - Título»).
export function setNick(world, c, nick) {
  const info = CREATURES[Creature.kind[c]], fem = Creature.sex[c] === 'h' && info.fem;
  Creature.nick[c] = nick;
  Look.name[c] = nick ? `${nick} - ${fem || info.name}` : info.name;
  world.dirty.add(c);
}

// ---------- Montones de objetos en el suelo ----------
export function updatePileLook(world, eid) {
  const items = Pile.items[eid], last = items[items.length - 1], top = ITEMS[last.base];
  // Muerte y resurrección, fase 1: con un cadáver de persona, el montón se ve como el cadáver (con lo que llevaba encima).
  const body = items.find((i) => ITEMS[i.base].cat === 'restos');
  Look.glyph[eid] = body ? ITEMS[body.base].glyph : top.glyph;
  Look.color[eid] = body ? ITEMS[body.base].color : items.length > 1 ? '#fff' : top.color; // blanco = varios objetos
  Look.name[eid] = body ? `${ITEMS[body.base].name}${items.length > 1 ? ` (y ${items.length - 1} objetos)` : ''}`
    : items.length > 1 ? `${items.length} objetos` : itemName(last.base, last.qty);
  world.dirty.add(eid);
}

export const pileAt = (world, x, y) => world.piles.get(key(x, y));

// Agrega objetos [{id, base, qty}] al montón de (x, y) (lo crea si no hay).
export function addToPile(world, x, y, items) {
  if (!items.length) return;
  let eid = pileAt(world, x, y);
  if (eid === undefined) {
    eid = spawnEntity(world, x, y, { glyph: ')', color: '#ccc', name: 'objetos' });
    addComponent(world, eid, Pile);
    Pile.items[eid] = [];
    world.piles.set(key(x, y), eid);
  }
  Pile.items[eid].push(...items);
  updatePileLook(world, eid);
}

// Saca del montón los ids pedidos que estén. Devuelve los objetos sacados. Si queda vacío, game.js lo borra.
export function takeFromPile(world, eid, ids) {
  const want = new Set(ids);
  const taken = Pile.items[eid].filter((i) => want.has(i.id));
  Pile.items[eid] = Pile.items[eid].filter((i) => !want.has(i.id));
  if (Pile.items[eid].length) updatePileLook(world, eid);
  return taken;
}

// Prueba de habilidad `skill` de eid contra `dc` con la regla de 3.5 de "tomar 10": fuera de peligro (inDanger), si su
// bonificador + 10 alcanza la CD sale seguro; si no, o en peligro, tira d20. Para enganchar, subir al pescante y montar.
// Devuelve {roll, bonus, ok, take10}.
function skillCheck(world, eid, skill, dc, now, extra = 0) {
  const bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), skill) + extra, take10 = !inDanger(world, eid, now) && bonus + 10 >= dc;
  const roll = take10 ? 10 : dnd.d20();
  return { roll, bonus, ok: roll + bonus >= dc, take10 };
}

// ---------- Vehículos (rules/vehicles.js) ----------
// Crea el vehículo `kind` en (x, y): ocupa su casilla (Collider) y no es combatiente. id = su fila de la tabla `vehicles`
// (game.js la crea y guarda su posición y su carga); owner = id de personaje de quien lo hizo.
// Una carreta (segments 2) lleva además su caja, vecina: otra entidad con head = la principal. Una embarcación, sus piezas en fila
// (rest = [[x, y], …] de la segunda en adelante, cada una vecina de la anterior; tail = la de atrás, head = la principal).
export function spawnVehicle(world, kind, x, y, id = 0, owner = 0, items = [], rest = []) {
  const v = VEHICLES[kind];
  const piece = (px, py, head) => {
    const eid = spawnEntity(world, px, py, v);
    addComponent(world, eid, Collider);
    addComponent(world, eid, Vehicle);
    Vehicle.kind[eid] = kind;
    Vehicle.id[eid] = id;
    Vehicle.owner[eid] = owner;
    Vehicle.items[eid] = head < 0 ? items : [];
    Vehicle.by[eid] = Vehicle.tail[eid] = Vehicle.driver[eid] = -1;
    Vehicle.head[eid] = head;
    occupy(world, eid);
    return eid;
  };
  const eid = piece(x, y, -1);
  let prev = eid;
  for (const [px, py] of rest.slice(0, (v.segments ?? 1) - 1)) prev = Vehicle.tail[prev] = piece(px, py, eid);
  return eid;
}
// Las piezas de un vehículo, de la principal hacia atrás.
export function piecesOf(world, m) {
  const out = [];
  for (let q = m; q >= 0 && entityExists(world, q) && out.length < 8; q = Vehicle.tail[q]) out.push(q);
  return out;
}
// Quien va sentado en la pieza q (a bordo o en el pescante), o −1.
const seatOf = (world, q) => {
  const d = Vehicle.driver[q];
  return d >= 0 && entityExists(world, d) && (hasComponent(world, d, Aboard) || hasComponent(world, d, Driving)) ? d : -1;
};
// Mueve la fila de piezas desde q (la primera a (x, y), cada una a la casilla que dejó la de adelante) con quien va sentado en
// cada una. Vacía todo antes de ocupar (las casillas se pisan entre sí). Marca dirty (se reenvía y game.js guarda la posición).
function followChain(world, q, x, y) {
  const moves = [];
  for (; q >= 0 && entityExists(world, q) && (Position.x[q] !== x || Position.y[q] !== y); q = Vehicle.tail[q]) {
    moves.push([q, x, y]);
    [x, y] = [Position.x[q], Position.y[q]];
  }
  for (const [p] of moves) {
    vacate(world, p);
    if (seatOf(world, p) >= 0) vacate(world, seatOf(world, p));
  }
  for (const [p, px, py] of moves) {
    Position.x[p] = px;
    Position.y[p] = py;
    if (hasComponent(world, p, Collider)) occupy(world, p);
    world.dirty.add(p);
    const d = seatOf(world, p);
    if (d < 0) continue;
    Position.x[d] = px;
    Position.y[d] = py;
    if (hasComponent(world, d, Collider)) occupy(world, d);
    world.dirty.add(d);
    if (isPlayer(world, d)) world.dirtySelf.add(d);
  }
}
// La pieza principal de un vehículo (la caja de una carreta lleva a su pescante: carga, fila de la DB y enganche).
export const mainOf = (v) => (Vehicle.head[v] >= 0 ? Vehicle.head[v] : v);
// El vehículo (su pieza principal) en (x, y): una pieza que ocupa la casilla o la carreta de quien va sentado en ella. −1 si no.
export function vehicleIn(world, x, y) {
  const o = world.occupancy.get(key(x, y));
  if (o === undefined) return -1;
  if (hasComponent(world, o, Vehicle)) return mainOf(o);
  if (hasComponent(world, o, Aboard) && entityExists(world, Aboard.piece[o])) return mainOf(Aboard.piece[o]); // embarcaciones
  return hasComponent(world, o, Driving) && entityExists(world, Driving.vehicle[o]) ? Driving.vehicle[o] : -1;
}
// Grados, fase 5.3a: peso (lb) de una lista de objetos contando lo que va dentro de cada contenedor cerrado (world.inner: id del
// cofre, armario o estante → {items, lock}; recursivo: un cofre puede ir dentro de otro). Usar esto, no weightOf, en lo que se carga.
// Grados, fase 5.3b: con un carcaj en la lista la munición pesa `quiverLb` (la mitad) y una mochila descuenta `pack` lb (solo
// la mejor de cada una): equivale a subir los límites de carga sin tocar cada comprobación.
export function lbOf(world, items) {
  let quiver = 1, pack = 0;
  for (const i of items) {
    const it = ITEMS[i.base];
    if (it?.quiverLb) quiver = Math.min(quiver, it.quiverLb);
    if (it?.pack) pack = Math.max(pack, it.pack);
  }
  const lb = items.reduce((t, i) => t + (ITEMS[i.base]?.lb ?? 0) * i.qty * (ITEMS[i.base]?.cat === 'municion' ? quiver : 1)
    + (world.inner?.has(i.id) ? lbOf(world, world.inner.get(i.id).items) : 0), 0);
  return Math.max(0, lb - pack);
}
// Peso total (lb): el vehículo y su carga.
export const vehicleLb = (world, v) => VEHICLES[Vehicle.kind[v]].lb + lbOf(world, Vehicle.items[v]);
// Lo que agarra eid (−1 = nada; comprueba que siga siendo suyo: los eid se reciclan): un vehículo (Vehicle.by) o, fase 4,
// cualquier otra cosa que arrastra (Dragged.by).
export const grabbed = (world, eid) => {
  if (!hasComponent(world, eid, Grabbing)) return -1;
  const v = Grabbing.vehicle[eid];
  if (!entityExists(world, v)) return -1;
  if (hasComponent(world, v, Vehicle)) return Vehicle.by[v] === eid ? v : -1;
  return hasComponent(world, v, Dragged) && Dragged.by[v] === eid ? v : -1;
};
// Peso total (lb) de lo que se agarra: un vehículo con su carga, un montón, un mueble con su contenido, un cuerpo (por tamaño;
// un jugador, PERSON_LB más lo que lleva).
export function rawLb(world, t) {
  if (hasComponent(world, t, Vehicle)) return vehicleLb(world, mainOf(t));
  if (hasComponent(world, t, Pile)) return lbOf(world, Pile.items[t]);
  if (hasComponent(world, t, Furniture)) { const w = TILES[Furniture.tile[t]].work; return (ITEMS[w.item]?.lb ?? 10) * w.qty + lbOf(world, Furniture.items[t]); }
  if (hasComponent(world, t, Creature)) return BODY_LB[CREATURES[Creature.kind[t]].size] ?? 200;
  return PERSON_LB + lbOf(world, Inventory.items[t] ?? []);
}
// ¿Se lo lleva del cabestro? Una mascota que puede andar (ni moribunda ni enredada) camina con sus patas: no pesa.
const led = (world, t) => hasComponent(world, t, Creature) && Creature.owner[t] > 0 && !hasComponent(world, t, Dying) && !hasComponent(world, t, Entangled);
// Lo que pesa para quien lo mueve (3.5): sobre ruedas ÷ PULL; arrastrado ÷ DRAG; llevado del cabestro, nada.
const haulLb = (world, t) => (led(world, t) ? 0 : rawLb(world, t) / (hasComponent(world, t, Vehicle) ? PULL : DRAG));
// Cómo se nombra en los mensajes (con artículo).
function haulName(world, t) {
  if (hasComponent(world, t, Vehicle)) return `${VEHICLES[Vehicle.kind[t]].art} ${Look.name[t]}`;
  if (hasComponent(world, t, Pile)) return `el montón (${Look.name[t]})`;
  if (hasComponent(world, t, Furniture)) return `${TILES[Furniture.tile[t]].art === 'un' ? 'el' : 'la'} ${Look.name[t]}`;
  return label(world, t);
}
// Mueble levantado (fase 4; game.js lo crea al agarrarlo y lo devuelve a tile al soltarlo): ocupa su casilla como el tile.
export function spawnFurniture(world, x, y, tile, owner, hp, items) {
  const t = TILES[tile], eid = spawnEntity(world, x, y, { glyph: t.glyph, color: t.color, name: t.name });
  addComponent(world, eid, Collider);
  addComponent(world, eid, Furniture);
  Furniture.tile[eid] = tile;
  Furniture.owner[eid] = owner;
  Furniture.hp[eid] = hp;
  Furniture.items[eid] = items;
  occupy(world, eid);
  return eid;
}
// ¿Lo arrastra alguien? (mueble que game.js tiene que devolver a tile si no)
export const isDragged = (world, t) => hasComponent(world, t, Dragged) && entityExists(world, Dragged.by[t]) && grabbed(world, Dragged.by[t]) === t;

// Carga máxima (lb) de quien tira: un jugador, la pesada de su Fue base; un animal, la de la ficha de su especie (CREATURES:
// Fue × tamaño × cuadrúpedo, carryMax de pets.js). Las criaturas no tienen `ab` en Actor.stats: su ficha es la de la especie.
const pullCap = (world, eid) => (hasComponent(world, eid, Creature) ? carryMax(CREATURES[Creature.kind[eid]]) : playerCap(Actor.stats[eid].ab.fue));
// Qué tan cargado va eid con su vehículo (pullTier: 0–3), o 0 si no lleva ninguno.
const towTier = (world, eid) => (grabbed(world, eid) >= 0 ? pullTier(pullCap(world, eid), haulLb(world, grabbed(world, eid))) : 0);

// Agarrar (tecla G, como en CDDA) lo de la casilla vecina (dx, dy) para moverlo; si ya agarra algo, lo suelta. Un vehículo
// (cualquiera usa cualquiera, decisión del usuario) o, fase 4, arrastrar: tu mascota (Trato con animales; no montada, enganchada
// ni atada), un indefenso (moribundo o enredado en una red), un montón (cadáveres incluidos) o un mueble ya levantado por game.js
// (Furniture). Devuelve eventos o un texto de error.
export function grab(world, eid, dx, dy, now = Date.now()) {
  if (hasComponent(world, eid, Grabbing)) return ungrab(world, eid);
  if (!dx && !dy) return 'Elige la casilla vecina donde está lo que quieres agarrar.';
  if (hasComponent(world, eid, Mounted)) return 'Montado no puedes agarrar nada: bájate primero.';
  if (hasComponent(world, eid, Driving)) return 'Vas en el pescante: bájate primero (G).';
  if (hasComponent(world, eid, Aboard)) return 'Vas a bordo: bájate primero (G).';
  const x = Position.x[eid] + dx, y = Position.y[eid] + dy, o = world.occupancy.get(key(x, y));
  let v = vehicleIn(world, x, y);
  if (v < 0 && o !== undefined && (hasComponent(world, o, Furniture) || hasComponent(world, o, Creature) || hasComponent(world, o, Player))) v = o;
  if (v < 0 && pileAt(world, x, y) !== undefined) v = pileAt(world, x, y);
  if (v < 0) return 'Ahí no hay nada que agarrar.';
  const events = [], name = haulName(world, v);
  if (hasComponent(world, v, Vehicle)) {
    if (VEHICLES[Vehicle.kind[v]].noPush) return `${cap(name)} no se empuja a mano: engánchale un animal y súbete al pescante (mirar → Enter).`;
    if (Vehicle.by[v] >= 0 && entityExists(world, Vehicle.by[v])) return `${cap(name)} ya lo lleva ${label(world, Vehicle.by[v])}.`;
    if (VEHICLES[Vehicle.kind[v]].boat && piecesOf(world, v).some((q) => seatOf(world, q) >= 0)) return `Hay alguien a bordo: que baje primero.`;
  } else {
    if (isDragged(world, v)) return `${cap(name)} ya lo arrastra ${label(world, Dragged.by[v])}.`;
    if (hasComponent(world, v, Creature) && Creature.owner[v] === Player.charId[eid]) { // tu mascota
      if (Creature.rider[v] >= 0) return `${cap(name)} lleva jinete.`;
      if (hasComponent(world, v, Grabbing)) return `${cap(name)} está enganchada a un vehículo: desengánchala primero.`;
      if (Creature.order[v] === 'atar') return `${cap(name)} está atada: desátala primero (T en m).`;
      if (now < Actor.nextAttack[eid]) return 'Todavía te estás recuperando de tu última acción.';
      Actor.nextAttack[eid] = now + dnd.ROUND_MS;
      const r = skillCheck(world, eid, 'trato_con_animales', HITCH_DC, now); // "manejar un animal": que se deje llevar
      trainSkill(world, eid, 'trato_con_animales', dnd.rollXp(HITCH_DC - r.bonus, r.ok), events);
      if (!r.ok) return [{ type: 'haulFail', a: eid, bName: name, ...r, dc: HITCH_DC, private: true }, ...events];
    } else if ((hasComponent(world, v, Creature) || hasComponent(world, v, Player)) && !hasComponent(world, v, Dying) && !hasComponent(world, v, Entangled) && !hasComponent(world, v, Cocooned)) {
      return `Solo puedes arrastrar a ${name} si está indefenso (moribundo, enredado o envuelto); a tus mascotas, sí.`;
    }
    if (hasComponent(world, v, Ghost)) return 'A un fantasma no se lo agarra.';
  }
  addComponent(world, eid, Grabbing);
  Grabbing.vehicle[eid] = v;
  if (hasComponent(world, v, Vehicle)) Vehicle.by[v] = eid;
  else {
    addComponent(world, v, Dragged);
    Dragged.by[v] = eid;
    if (hasComponent(world, v, MoveIntent)) MoveIntent.queue[v].length = 0;
  }
  stopWork(world, eid, events);
  tire(world, eid, FATIGUE.grab, events); // toda acción cansa
  world.dirty.add(v);
  world.dirtySelf.add(eid);
  const lb = Math.round(rawLb(world, v)), heavy = !canPull(pullCap(world, eid), haulLb(world, v));
  events.unshift({ type: 'cartGrab', a: eid, what: name, lb, heavy, wheels: hasComponent(world, v, Vehicle), led: led(world, v), at: [Position.x[v], Position.y[v]],
    b: hasComponent(world, v, Player) ? v : -1, private: true }); // b: arrastrar a un jugador (game.js: delito si está protegido)
  return events;
}

// Suelta lo que agarra (si agarra algo). Lo llaman grab, la muerte, caer, teleport, destroyEntity y tryStep (si ya no está al
// lado). Una mascota soltada se queda donde quedó (su casa pasa a ser esa); un mueble lo vuelve a tile game.js (settleFurniture).
export function ungrab(world, eid, events = []) {
  if (!hasComponent(world, eid, Grabbing)) return events;
  const v = grabbed(world, eid);
  removeComponent(world, eid, Grabbing);
  world.dirtySelf.add(eid);
  if (v < 0) return events;
  if (hasComponent(world, v, Vehicle)) Vehicle.by[v] = -1;
  else removeComponent(world, v, Dragged);
  if (hasComponent(world, v, Creature)) {
    Creature.homeX[v] = Position.x[v];
    Creature.homeY[v] = Position.y[v];
  }
  world.dirty.add(v);
  events.push({ type: 'cartRelease', a: eid, what: haulName(world, v), private: true });
  return events;
}

// Mueve con eid lo que agarra: primero con el mismo desplazamiento (dx, dy), que conserva dónde está respecto de él; si esa casilla
// está tapada, se acomoda a la que eid deja (queda detrás: siempre vecina). Solo empujándolo de frente contra algo no avanza
// (acomodarse sería atravesarlo). Su casilla nueva tiene que ser transitable (no nada, no trepa) y libre (un montón o un mueble,
// además, sin otro montón; un mueble no entra en la ciudad); quien empuja tampoco puede meterse en el agua ni en un árbol (salvo la
// casilla de lo agarrado, que se corre). Un animal enganchado (fase 2) lo remolca: el vehículo va siempre a la casilla que deja
// (detrás) y el animal no puede pisarlo.
// Devuelve {v, x, y} (lo agarrado y su casilla nueva), −1 si no agarra nada, o null si no se puede mover (no avanza).
function cartStep(world, eid, nx, ny, dx, dy, now, events) {
  const v = grabbed(world, eid);
  if (v < 0) return hasComponent(world, eid, Grabbing) ? (ungrab(world, eid, events), -1) : -1;
  const vx = Position.x[v], vy = Position.y[v], px = Position.x[eid], py = Position.y[eid];
  if (Math.max(Math.abs(vx - px), Math.abs(vy - py)) > 1) return ungrab(world, eid, events), -1; // ya no está al lado
  if (!canPull(pullCap(world, eid), haulLb(world, v))) {
    Actor.nextMove[eid] = now + dnd.ROUND_MS; // un aviso por asalto mientras insiste
    events.push({ type: 'cartHeavy', a: eid, what: haulName(world, v), lb: Math.round(rawLb(world, v)), private: true });
    return null;
  }
  const t = hasComponent(world, v, Vehicle) ? Vehicle.tail[v] : -1, intoTail = t >= 0 && nx === Position.x[t] && ny === Position.y[t]; // la caja de la carreta (fase 3)
  const tx = vx + dx, ty = vy + dy, intoCart = (nx === vx && ny === vy) || intoTail;
  if (!intoCart && !isWalkable(nx, ny)) return null;
  if (!isPlayer(world, eid)) return intoCart ? null : { v, x: px, y: py }; // remolque: detrás del animal
  const flat = hasComponent(world, v, Pile) || hasComponent(world, v, Furniture), furn = hasComponent(world, v, Furniture);
  const boat = hasComponent(world, v, Vehicle) && VEHICLES[Vehicle.kind[v]].boat; // embarcaciones: se empuja al agua (botarla) y de vuelta
  const free = (x, y) => (isWalkable(x, y) || (boat && WATER[tileAt(x, y)] !== undefined)) && (!flat || pileAt(world, x, y) === undefined) && !(furn && inTown(x, y))
    && ((x === px && y === py) || !isOccupied(world, x, y));
  if (free(tx, ty)) return { v, x: tx, y: ty };
  return intoCart || !free(px, py) ? null : { v, x: px, y: py }; // se acomoda detrás; de frente contra algo, no se avanza
}

// ---------- Combate: utilidades ----------
export function profile(world, eid, i = 0) {
  const s = Actor.stats[eid];
  if (!hasComponent(world, eid, Creature)) return dnd.characterProfile(s, gear(world, eid));
  // Criatura cansada: −1 / −3 al ataque y a la CA (como −2 / −6 de Fue y Des); exhausta, media velocidad.
  // i = cuál de sus ataques (el ataque completo los usa todos).
  const p0 = dnd.creatureProfile(CREATURES[s.kind], i), st = fatigueState(s), pen = FATIGUE_PENALTY[st] / 2;
  const r = raging(world, eid) ? TRAITS.furia : null; // G4a2: en furia, +ataque y −CA (el daño lo suma attack())
  const p = r ? { ...p0, atk: p0.atk + r.atk, ac: p0.ac + r.ac, flat: p0.flat + r.ac } : p0;
  return st ? { ...p, atk: p.atk - pen, ac: p.ac - pen, flat: p.flat - pen, speed: st === 2 ? p.speed / 2 : p.speed } : p;
}
// ¿Está en furia (G4a2, rasgo `furia`)?
export const raging = (world, e) => hasComponent(world, e, Rage) && Rage.until[e] > Date.now();

// Equipo de un jugador para las reglas: lo equipado ({weapon, armor, shield}) + el peso que lleva (lb) y su
// carga (índice de LOADS). Usar esto, no equipped(), en todo lo que pase por dnd.js.
// Empujando un vehículo (Grabbing), su peso total ÷ PULL se suma a la carga (3.5: arrastrar sobre ruedas); arrastrando otra
// cosa (fase 4), ÷ DRAG.
export function gear(world, eid) {
  const items = Inventory.items[eid], lb = lbOf(world, items) + (grabbed(world, eid) >= 0 ? haulLb(world, grabbed(world, eid)) : 0);
  return { ...equipped(items), lb, load: loadOf(Actor.stats[eid], lb) };
}

// Se le puede atacar: existe, es combatiente, no es fantasma ni criatura ya muerta (los moribundos sí).
export const targetable = (world, e) =>
  e >= 0 && entityExists(world, e) && hasComponent(world, e, Actor) && !hasComponent(world, e, Ghost) && Actor.stats[e].hp > (hasComponent(world, e, Creature) ? 0 : -10);
// Puede actuar (moverse por su cuenta o atacar).
const canAct = (world, e) => targetable(world, e) && !hasComponent(world, e, Dying) && !hasComponent(world, e, Paralyzed) // G4b2: paralizado tampoco
  && !hasComponent(world, e, Cocooned); // G4c (#110): envuelto, tampoco (solo intenta salir: tryStep, cocoonSystem)
export const isPlayer = (world, e) => hasComponent(world, e, Player);

function setDying(world, eid, now) {
  if (hasComponent(world, eid, Mounted)) dismount(world, eid, []); // cae de la montura
  ungrab(world, eid); // y suelta el vehículo que empujaba
  undrive(world, eid, [], true); // o cae del pescante
  unboard(world, eid, [], true); // o de la embarcación (embarcaciones)
  addComponent(world, eid, Dying);
  Dying.nextBleed[eid] = now + dnd.ROUND_MS;
  Dying.stable[eid] = false;
  removeComponent(world, eid, AttackIntent);
  removeComponent(world, eid, MoveIntent);
  removeComponent(world, eid, Running);
  removeComponent(world, eid, Working);
  removeComponent(world, eid, Resting);
  world.dirty.add(eid);
}

// Ejecuta fn y avisa si cambió el título del jugador (sus habilidades o su característica más alta) o
// si ganó o perdió dotes (dependen de rangos, características y nivel).
function watch(eid, events, fn) {
  const s = Actor.stats[eid], title = dnd.title(s), feats = dnd.featsOf(s), comps = dnd.competencesOf(s);
  fn();
  const after = dnd.featsOf(s), compsAfter = dnd.competencesOf(s);
  // Competencias de armadura y escudo: salen de los rangos de Armadura / Escudo.
  for (const key of compsAfter) if (!comps.includes(key)) events.push({ type: 'competence', a: eid, key, private: true });
  for (const key of comps) if (!compsAfter.includes(key)) events.push({ type: 'competence', a: eid, key, lost: true, private: true });
  for (const key of after) if (!feats.includes(key)) events.push({ type: 'feat', a: eid, key, private: true });
  for (const key of feats) if (!after.includes(key)) events.push({ type: 'feat', a: eid, key, lost: true, private: true });
  if (dnd.title(s) !== title) events.push({ type: 'title', a: eid, title: dnd.title(s), grade: dnd.titleGrade(s), private: true });
}

// XP para una habilidad de un jugador (la única fuente de progreso). Avisa de los rangos que suben, del tope total
// lleno, de las subidas de nivel, dotes y título.
export function trainSkill(world, eid, key, xp, events, force = false) {
  if (!isPlayer(world, eid) || xp <= 0) return;
  watch(eid, events, () => {
    const r = dnd.gainSkill(Actor.stats[eid], key, xp, force); // force: /hab aunque no aprenda (bloqueada o no habilitada)
    if (r.up) events.push({ type: 'skill', a: eid, key, value: r.up, private: true });
    if (r.capped) events.push({ type: 'skillCap', a: eid, key, private: true });
    for (const up of r.levels) events.push({ type: 'level', a: eid, ...up, private: true });
  });
  world.dirtySelf.add(eid);
}

// Agotamiento de un jugador o una criatura (la única entrada, como trainSkill): amount > 0 cansa (× factor de Con), < 0
// recupera. Al cambiar de estado avisa (`fatigue`) y aplica sus efectos: fatigado no corre; exhausto no trabaja.
export function tire(world, eid, amount, events) {
  if (!hasComponent(world, eid, Actor) || hasComponent(world, eid, Ghost) || !amount) return;
  if (hasTrait(traitsOf(world, eid) ?? {}, 'no_muerto')) return; // G4b1: los no muertos no se cansan
  const s = Actor.stats[eid];
  const con = hasComponent(world, eid, Creature) ? CREATURES[s.kind].abilities.con : s.ab.con;
  // Supervivencia, fase 1: con hambre o sed, todo cansa el doble (NEED_FATIGUE).
  const need = amount > 0 && isPlayer(world, eid) && needy(s) ? NEED_FATIGUE : 1;
  setFatigue(world, eid, (s.fatigue ?? 0) + (amount > 0 ? amount * conFactor(dnd.mod(con)) * need : amount), events);
}

// Fija el agotamiento (0–100) y aplica el cambio de estado (también lo usa /fatiga de la arena).
export function setFatigue(world, eid, value, events) {
  const s = Actor.stats[eid], before = s.fatigue ?? 0, prev = fatigueState(s);
  s.fatigue = Math.max(0, Math.min(100, value));
  if (Math.floor(s.fatigue) !== Math.floor(before)) world.dirtySelf.add(eid);
  const state = fatigueState(s);
  if (state === prev) return;
  world.dirty.add(eid); // los demás ven `tired`
  if (state >= 1 && hasComponent(world, eid, Running)) removeComponent(world, eid, Running);
  if (state === 2) stopWork(world, eid, events);
  events.push({ type: 'fatigue', a: eid, aName: label(world, eid), state, prev });
}

// Práctica de una competencia de armadura/escudo que le falta (ser atacado llevándola). Solo jugadores.

// XP general sin habilidad (solo el comando /xp de la arena): sube el nivel.
export function grantXp(world, eid, xp, events) {
  if (xp <= 0) return;
  events.push({ type: 'xp', a: eid, xp, private: true });
  watch(eid, events, () => {
    for (const up of dnd.gainXp(Actor.stats[eid], xp)) events.push({ type: 'level', a: eid, ...up, private: true });
  });
  world.dirtySelf.add(eid);
}

// Fija el rango de una habilidad (arena). Subir pasa por gainSkill (respeta el tope total); bajar es directo.
export function setSkillRank(world, eid, key, rank, events) {
  const s = Actor.stats[eid], xp = dnd.rankXp(rank) - (s.skillXp[key] ?? 0);
  if (xp > 0) return trainSkill(world, eid, key, xp, events, true);
  watch(eid, events, () => { s.skillXp[key] = dnd.rankXp(rank); });
  world.dirtySelf.add(eid);
}

// Gasta un punto de característica.
export function raiseAbility(world, eid, ab, events) {
  let v = null;
  watch(eid, events, () => { v = dnd.raiseAbility(Actor.stats[eid], ab); });
  world.dirtySelf.add(eid);
  return v;
}

// Apaga o enciende una dote con `toggle` (dotes, D6; D en la hoja). Devuelve si quedó encendida, o null si no se puede apagar.
export function toggleFeat(world, eid, key) {
  if (!Object.hasOwn(FEATS, key) || !FEATS[key].toggle) return null;
  world.dirtySelf.add(eid);
  return dnd.toggleFeat(Actor.stats[eid], key);
}

// Entrenamiento automático/manual y qué habilidades entrena en manual (dnd.js). Devuelven el modo / si quedó habilitada.
export function toggleTrainMode(world, eid) {
  world.dirtySelf.add(eid);
  return dnd.toggleTrainMode(Actor.stats[eid]);
}
export function toggleTrain(world, eid, key) {
  world.dirtySelf.add(eid);
  return dnd.toggleTrain(Actor.stats[eid], key);
}

// Bloquea/desbloquea el aprendizaje de una habilidad (L en la hoja). Devuelve si quedó bloqueada.
export function toggleLock(world, eid, key) {
  world.dirtySelf.add(eid);
  return dnd.toggleLock(Actor.stats[eid], key);
}

// Jugador muerto → fantasma: suelta todo en el suelo y deja de ocupar casilla.
function makeGhost(world, eid, ev) {
  if (hasComponent(world, eid, Mounted)) dismount(world, eid, []); // muerto, la montura queda en el suelo
  ungrab(world, eid); // el vehículo que empujaba queda donde está
  undrive(world, eid); // y la carreta que conducía
  unboard(world, eid); // y la embarcación en la que iba
  if (hasComponent(world, eid, Lassoed)) freeLasso(world, eid, []); // y el lazo se suelta (como la red)
  if (world.lassos?.has(eid)) freeLasso(world, world.lassos.get(eid), []);
  const items = Inventory.items[eid];
  Inventory.items[eid] = [];
  ev.dropped = items.map((i) => i.id);
  ev.x = Position.x[eid];
  ev.y = Position.y[eid];
  addToPile(world, ev.x, ev.y, items.map(({ id, base, qty }) => ({ id, base, qty })));
  vacate(world, eid);
  reveal(world, eid);
  for (const C of [Collider, Dying, AttackIntent, MoveIntent, CombatMode, Sneaking, Running, Working, Resting, Prone, Grappled, Underwater, Fishing, Entangled, Pitted, Travel, Jailed, Paralyzed]) removeComponent(world, eid, C);
  uncocoon(world, eid); // G4c (#110)
  delete Actor.stats[eid].jailUntil; // muerto, la condena se acaba
  addComponent(world, eid, Ghost);
  Actor.stats[eid].ghost = true;
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}

// killer = eid del que dio el golpe final o -1 (se desangró); skill = habilidad con la que lo dio (recibe la
// XP por la víctima, según su VD o su nivel).
export function kill(world, b, killer, events, skill) {
  const creature = hasComponent(world, b, Creature);
  const ev = { type: 'death', a: killer, b, aName: killer >= 0 ? label(world, killer) : null, bName: label(world, b), creature };
  events.push(ev);
  freeNet(world, b, events); // la red que lo envolvía queda donde cae
  if (!creature) makeGhost(world, b, ev); // las criaturas las borra game.js (avisa a los clientes)
  if (killer >= 0 && entityExists(world, killer) && isPlayer(world, killer) && !hasComponent(world, killer, Ghost)) {
    const s = Actor.stats[b];
    const cr = creature ? CREATURES[s.kind].cr : dnd.level(s);
    if (skill) trainSkill(world, killer, skill, dnd.xpForKill(dnd.level(Actor.stats[killer]), cr), events);
  }
}

function damage(world, b, dmg, killer, now, events, skill) {
  const s = Actor.stats[b];
  s.hp -= dmg;
  if ((hasComponent(world, b, Mounted) || hasComponent(world, b, Driving)) && dmg > 0) stayMounted(world, b, now, events); // montado o en el pescante: tirada para no caerse
  if (isPlayer(world, b)) world.dirtySelf.add(b);
  if (hasComponent(world, b, Creature)) {
    if (s.hp <= 0) kill(world, b, killer, events, skill);
    return;
  }
  if (s.hp <= -10) return kill(world, b, killer, events, skill);
  if (s.hp > 0) return;
  if (hasComponent(world, b, Dying)) {
    Dying.stable[b] = false; // un golpe a un estabilizado lo vuelve a desangrar
  } else {
    setDying(world, b, now);
    events.push({ type: 'down', b, bName: label(world, b), hp: s.hp });
  }
}

// Un ataque de a contra b. p = perfil del atacante (por defecto el de cuerpo a cuerpo; rangedAttack pasa
// el de distancia); extra = campos que se suman al evento (ranged, path…). Devuelve el evento.
function attack(world, a, b, now, events, p = profile(world, a), extra = {}) {
  const q = profile(world, b);
  // Atacante oculto que b no detectó: b queda desprevenido (+2 al ataque, CA sin Des). Atacar o ser
  // atacado rompe el ocultamiento.
  const unseen = unseenBy(world, a, b);
  const studied = (world.study.get(a)?.get(b) ?? 0) >= STUDY_ROUNDS; // antes de reveal (que borra el estudio)
  reveal(world, a);
  reveal(world, b);
  // Quien corre también está desprevenido (sin Des a la CA), pero sin el +2 de no ser visto.
  const flat = unseen || hasComponent(world, b, Running) || hasComponent(world, b, Paralyzed); // G4b2: el paralizado, también
  stopWork(world, a, events); // pelear interrumpe el trabajo (oficios) y el descanso
  stopWork(world, b, events);
  stopRest(world, a, events);
  stopRest(world, b, events);
  // Derribado: +4 a los ataques cuerpo a cuerpo contra él (3.5). Enredado (red): −2 al ataque y a la CA.
  // La red arrojada (extra.net) es un ataque de toque: contra la CA sin armadura ni escudo, y no hace daño.
  const net = !!extra.net || !!extra.lasso; // el lazo, igual: ataque de toque sin daño
  // Flanqueo (G4a2, 3.5): +2 cuerpo a cuerpo si otro enemigo de b está del otro lado (flanked), para todos.
  const flank = !extra.ranged && flanked(world, a, b) ? FLANK_ATK : 0;
  const atk = p.atk + (unseen ? 2 : 0) + flank + (hasComponent(world, a, Entangled) ? NET.atk : 0);
  const ac = (net ? touchAc(world, b, q) : flat ? q.flat : q.ac) - (hasComponent(world, b, Prone) && !extra.ranged ? 4 : 0)
    + (hasComponent(world, b, Entangled) ? NET.ac : 0);
  const roll = dnd.d20(), total = roll + atk;
  let hit = roll === 20 || (roll !== 1 && total >= ac); // 20 natural siempre impacta, 1 siempre falla
  // Combate montado (dotes, D3): una vez por asalto, el jinete tira Montar contra el ataque que golpea a su montura; si lo
  // iguala, no la toca.
  const rider = hit && !net && hasComponent(world, b, Creature) ? Creature.rider[b] : -1;
  let parried = null;
  if (rider >= 0 && entityExists(world, rider) && isPlayer(world, rider) && hasComponent(world, rider, Mounted) && Mounted.mount[rider] === b
    && canAct(world, rider) && now >= Mounted.parry[rider] && dnd.featSum(Actor.stats[rider], 'mount', 'parry')) {
    Mounted.parry[rider] = now + dnd.ROUND_MS;
    const rb = dnd.skillBonus(Actor.stats[rider], gear(world, rider), 'montar'), rr = dnd.d20();
    trainSkill(world, rider, 'montar', dnd.rollXp(total - rb, rr + rb >= total), events);
    if (rr + rb >= total) {
      hit = false;
      parried = { name: label(world, rider), roll: rr, bonus: rb };
    }
  }
  let crit = false, dmg = 0;
  const undead = hasTrait(traitsOf(world, b) ?? {}, 'no_muerto'); // G4b1 (3.5): inmune a críticos y ataque furtivo
  if (hit && !net) {
    crit = !undead && roll >= p.crit[0] && dnd.d20() + atk >= ac; // amenaza + tirada de confirmación
    for (let i = 0; i < (crit ? p.crit[1] : 1); i++) dmg += Math.max(1, dnd.roll(p.dmg));
  }
  // Ataque furtivo: jugador contra un objetivo desprevenido o flanqueado (a distancia, cerca y sin flanqueo).
  // Los dados extra no se multiplican por crítico (D&D 3.5). G4a2: también la criatura con el rasgo `furtivo` (el osgo).
  const ranged = !!extra.ranged, sa = Actor.stats[a], player = isPlayer(world, a);
  const furtive = !player && hasTrait(traitsOf(world, a) ?? {}, 'furtivo');
  // Golpe a traición (dotes, D2): también contra quien pelea con otro (`busyWith`), aunque te vea.
  const sneakOk = (player || furtive) && (flat || (!ranged && flanked(world, a, b)) || (player && dnd.featSum(sa, 'sneak', 'engaged') && busyWith(world, a, b)))
    && (!ranged || dist(a, b) <= SNEAK_RANGE);
  const sneak = hit && sneakOk && !net && !undead ? (furtive ? TRAITS.furtivo.dice : dnd.sneakDice(sa)) : 0;
  const sneakDmg = sneak ? dnd.roll(`${sneak}d6`) : 0;
  dmg += sneakDmg;
  if (hit && !net && raging(world, a)) dmg += TRAITS.furia.dmg * (crit ? p.crit[1] : 1); // G4a2: la Fuerza de la furia
  // Carga (dotes, D3): montado y moviéndote en el asalto, + al daño cuerpo a cuerpo.
  const charge = hit && !net && !ranged && isPlayer(world, a) && hasComponent(world, a, Mounted) && now - Actor.lastMove[a] < dnd.ROUND_MS
    ? dnd.featSum(sa, 'mount', 'charge') : 0;
  dmg += charge;
  // Armadura de adamantina: reducción de daño a cada golpe (3.5: puede dejarlo en 0). La lleva el perfil del defensor.
  // G4b2 (3.5): RD por tipo de arma de la ficha (`dr: {n, by}`: esqueleto 5/contundente, zombi 5/cortante): la resta todo golpe
  // cuyo tipo de daño no incluya `by` ('perforante o cortante' o 'contundente y perforante' cuentan como los dos).
  const typed = traitsOf(world, b)?.dr, byType = typed && !(p.dmgType ?? 'contundente').includes(typed.by) ? typed.n : 0;
  const dr = hit && !net && (q.dr || byType) ? Math.min((q.dr ?? 0) + byType, dmg) : 0;
  dmg -= dr;
  const deadly = hit && !ranged && unseen && studied && isPlayer(world, a) && dnd.hasFeat(sa, 'golpe_mortal');
  Actor.nextAttack[a] = now + dnd.ROUND_MS;
  Actor.lastFight[a] = Actor.lastFight[b] = now;
  tire(world, a, FATIGUE.attack, events); // pelear cansa: atacar y, la mitad, defenderse
  tire(world, b, FATIGUE.defend, events);
  if (hasComponent(world, b, Creature)) { // la IA decide si se defiende o huye (BEHAVIOR)
    Creature.lastHit[b] = now;
    Creature.lastHitBy[b] = a;
    Creature.nextThink[b] = 0;
  }
  const ev = {
    type: 'attack', a, b, aName: label(world, a), bName: label(world, b), weapon: p.weapon, verb: p.verb,
    roll, bonus: atk, total, ac, hit, crit, dmg, dr, drBy: byType ? typed.by : null, unseen, flat, flank, sneak, sneakDmg, charge, parried, ...extra,
  };
  events.push(ev);
  // XP según lo difícil que era impactar (lo que necesitaba el d20): la habilidad del arma y, si el
  // objetivo estaba desprevenido o flanqueado, Apuñalar (también sin dados todavía: así se empieza).
  if (isPlayer(world, a) && p.skill) {
    const xp = dnd.rollXp(ac - atk, hit);
    trainSkill(world, a, p.skill, xp, events);
    if (sneakOk) trainSkill(world, a, 'apunalar', xp, events);
  }
  if (isPlayer(world, b)) {
    // Recibir ataques con el equipo puesto entrena Armadura y Escudo: más contra quien cuesta parar (lo que el
    // defensor "necesitaba" es lo contrario de lo que necesitaba el atacante), nada contra quien nunca acierta.
    const eq = equipped(Inventory.items[b]), xp = dnd.rollXp(22 - (ac - atk), !hit);
    if (eq.armor) trainSkill(world, b, 'armadura', xp, events);
    if (eq.shield) trainSkill(world, b, 'escudo', xp, events);
  }
  if (hit && extra.lasso) lassoOn(world, a, b, extra.lasso, now, events);
  else if (hit && net) entangle(world, b, now, events);
  else if (hit) damage(world, b, dmg, a, now, events, sneak ? 'apunalar' : p.skill);
  // Golpe incapacitante (dotes, D2): el furtivo además resta Fuerza (a una criatura, PG: harmAbility).
  const cripple = sneak && player && targetable(world, b) ? dnd.featSum(sa, 'sneak', 'str') : 0;
  if (cripple) Object.assign(ev, { crippleHp: !isPlayer(world, b), cripple: harmAbility(world, b, 'fue', cripple, a, now, events) });
  if (hit && !ranged && hasComponent(world, a, Creature) && targetable(world, b)) onHit(world, a, b, now, events, p); // veneno, derribo, agarrón…
  // G4d1: veneno del arma. Lo untado (el arma empuñada del jugador o la munición o lo arrojado: extra.coatId) se gasta en este golpe
  // (evento `uncoat`: game.js lo borra); una criatura con `Venom` envenena con cada golpe que acierta.
  if (hit && !net && targetable(world, b)) {
    const coatId = ranged ? extra.coatId : player ? Inventory.items[a]?.find((i) => i.equipped && slotOf(i.base) === 'weapon')?.id : undefined;
    const coat = coatOf(world, coatId);
    if (coat) {
      const it = Inventory.items[a]?.find((i) => i.id === coatId);
      poison(world, a, b, now, events, coat);
      events.push({ type: 'uncoat', a, id: coatId, name: it ? itemName(it.base) : extra.coatName ?? 'munición' });
    } else if (hasComponent(world, a, Venom)) poison(world, a, b, now, events, Venom.kind[a]);
  }
  if (deadly && targetable(world, b)) deathAttack(world, a, b, now, events);
  if (hit && dmg > 0 && targetable(world, b)) enrage(world, b, now, events); // G4a2: el primer golpe del día lo enfurece (rasgo `furia`)
  ev.hp = Actor.stats[b].hp;
  ev.hpMax = hasComponent(world, b, Creature) ? Actor.stats[b].hpMax : dnd.hpMax(Actor.stats[b]);
  return ev;
}

// ¿o es enemigo de b? Una criatura que lo persigue (y no es de los suyos) o un jugador en modo combate.
const foeOf = (world, o, b) => (hasComponent(world, o, Creature) ? Creature.target[o] === b && !friend(world, o, b) : hasComponent(world, o, CombatMode));
// ¿b pelea cuerpo a cuerpo con otro que no es a (Golpe a traición, dotes D2)? Un enemigo suyo a su lado, o la criatura b persigue
// a alguien que tiene al lado.
function busyWith(world, a, b) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const o = world.occupancy.get(key(Position.x[b] + dx, Position.y[b] + dy));
    if (o === undefined || o === a || o === b || !canAct(world, o)) continue;
    if (foeOf(world, o, b) || (hasComponent(world, b, Creature) && Creature.target[b] === o)) return true;
  }
  return false;
}

// ¿b está flanqueado respecto de a? Otro enemigo de b (criatura que lo persigue o jugador en modo combate)
// en la casilla opuesta a la de a.
function flanked(world, a, b) {
  if (dist(a, b) !== 1) return false;
  const o = world.occupancy.get(key(2 * Position.x[b] - Position.x[a], 2 * Position.y[b] - Position.y[a]));
  if (o === undefined || o === a || !canAct(world, o)) return false;
  return foeOf(world, o, b);
}

// Golpe mortal: el objetivo tira Fortaleza contra la CD del asesino; si falla, una criatura muere y un
// jugador cae moribundo a −1.
function deathAttack(world, a, b, now, events) {
  const s = Actor.stats[b], creature = hasComponent(world, b, Creature);
  const fort = creature ? CREATURES[s.kind].saves.fort : dnd.saves(s).fort;
  const roll = dnd.d20(), dc = dnd.deathAttackDC(Actor.stats[a]), saved = roll + fort >= dc;
  events.push({ type: 'deathblow', a, b, aName: label(world, a), bName: label(world, b), roll, bonus: fort, dc, saved });
  if (saved) return;
  const lethal = creature ? s.hp : s.hp + 1; // criatura a 0 (muere); jugador a −1 (moribundo)
  if (lethal > 0) damage(world, b, lethal, a, now, events, 'apunalar');
}

// Ataque a distancia de un jugador hacia (tx, ty). shot = { mode: 'fire'|'throw', weapon (catálogo del arma
// disparada o del objeto arrojado), base (lo que vuela, para el dibujo) }.
// El proyectil sigue la línea: se detiene antes de una casilla opaca o en el primer combatiente, al que ataca.
// No toca la DB ni el inventario: devuelve { events, land: {x, y}, broke } y game.js mueve el objeto.
// Vida de los NPC, fase 5: saludo. Cada segundo, la gente de la ciudad (despierta y en paz) saluda a cada personaje que ve a
// ≤ GREET_R, una vez por día de juego (world.greeted: "charId:Net.id" → día; se vacía al cambiar el día). Evento `say` (texto y
// globo en game.js).
const SILENT = new Set(['dormir']);
export function greetSystem(world, now) {
  const events = [];
  if (now < (world.greetAt ?? 0)) return events;
  world.greetAt = now + 1000;
  const day = Math.floor(now / DAY_MS);
  if (world.greetDay !== day) [world.greeted, world.greetDay] = [new Map(), day];
  const players = query(world, [Player, Position]).filter((p) => !hasComponent(world, p, Ghost) && !hasComponent(world, p, Dying));
  if (!players.length) return events;
  for (const c of query(world, [Creature, Position])) {
    const info = CREATURES[Creature.kind[c]];
    if (!info.npc || hasComponent(world, c, Dying) || SILENT.has(Creature.state[c]) || Creature.mood[c] === 'hostil') continue;
    for (const p of players) {
      const k = `${Player.charId[p]}:${Net.id[c]}`;
      if (dist(c, p) > GREET_R || world.greeted.get(k) === day || !lineOfSight(c, p)) continue;
      world.greeted.set(k, day);
      events.push({ type: 'say', a: c, aName: label(world, c), b: p, text: greetFor(Creature.kind[c], Player.name[p]) });
      break; // un saludo por NPC y por segundo
    }
  }
  return events;
}

// La gente de la ciudad (`npc`) y el perro del cazador (vida de los NPC, fase 4: lo sigue a todos lados) caminan con A* (`npcStep`)
// y abren puertas; los demás animales van en línea recta (`step`) y se traban contra los muros.
const townFolk = (world, e) => !!traitsOf(world, e)?.npc || !!world.dogs?.has(e);
// Quién abre puertas además de los jugadores: la gente de la ciudad y, G4a1, las criaturas con `doors` (humanoides de las aldeas).
const opensDoors = (world, e) => townFolk(world, e) || !!traitsOf(world, e)?.doors;
// Vida de los NPC, fase 4: estados del cazador fuera de la ciudad (cansan como la jornada y hacen aparecer fauna a su alrededor).
const OUT_HUNTING = new Set(['batida', 'cazar_npc', 'despiezar']); // fatigueSystem
const HUNT_R = 30;            // recorre hasta HUNT_R casillas más allá de la muralla
const HUNT_WALK_MS = 60_000;  // si no llega al punto en este tiempo, elige otro
// Un punto transitable al azar alrededor de la ciudad, entre la muralla + 6 y + HUNT_R (null si no encontró en 8 intentos).
function huntSpot(world, c) {
  const town = gameMap.town, ts = townSize(town), cx = town.x + ts.w / 2, cy = town.y + ts.h / 2;
  for (let i = 0; i < 8; i++) {
    const a = Math.random() * 2 * Math.PI, r = Math.max(ts.w, ts.h) / 2 + 6 + Math.random() * HUNT_R;
    const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
    if (inBounds(x, y) && isWalkable(x, y) && canEnter(world, c, x, y)) return { x, y };
  }
  return null;
}
// Ataque a distancia de la ficha de una criatura (el que tiene `ranged: {inc, max, ammo}`, en casillas), o −1.
const rangedIndex = (info) => info.attacks?.findIndex((x) => x.ranged && !x.entangle) ?? -1; // la red (#121) la arroja solo `lanzared`
const webIndex = (info) => info.attacks?.findIndex((x) => x.ranged && x.entangle) ?? -1;
// La flecha de una criatura no cae al suelo (game.js no la mueve): el cazador recoge las suyas.
export function rangedAttack(world, a, tx, ty, shot, now) {
  const events = [], path = [];
  let land = { x: Position.x[a], y: Position.y[a] }, b = -1;
  for (const [x, y] of line(land.x, land.y, tx, ty).slice(1)) {
    if (isOpaque(x, y)) break;
    path.push([x, y]);
    if (isWalkable(x, y)) land = { x, y };
    const o = world.occupancy.get(key(x, y));
    if (o !== undefined && targetable(world, o) && !(hasComponent(world, a, Creature) && (friend(world, a, o) || kin(world, a, o)))) { b = o; break; } // la flecha del cazador pasa junto a su perro; la red de la araña, junto a las suyas
  }
  const look = ITEMS[shot.base];
  // G4d1: lo disparado o arrojado sale de una pila untada (world.coats): attack() gasta la dosis si acierta.
  const coated = coatOf(world, shot.itemId) ? { coatId: shot.itemId, coatName: itemName(shot.base) } : {};
  const fx = { ranged: shot.mode, path, ...coated, glyph: look.glyph, color: look.color, ...(shot.weapon.entangle ? { net: true } : {}),
    ...(shot.weapon.lasso ? { lasso: { dc: shot.weapon.lasso, grip: shot.weapon.grip ?? 0, item: shot.itemId } } : {}) }; // lazo: queda en la mano si acierta
  // Dotes de disparo (vida de los NPC, fase 4): `shot.rapid` = uno de los dos disparos seguidos de Disparo rápido (los decide
  // `launch` de game.js; la criatura lo tiene en `ranged.shots` y en el bono de su ficha), a −2; Disparo preciso quita el −4
  // por disparar a un trabado (abajo). El asalto sigue siendo uno: no acelera el cuerpo a cuerpo.
  const sa = isPlayer(world, a) ? Actor.stats[a] : null;
  Actor.nextAttack[a] = now + dnd.ROUND_MS;
  if (b < 0) {
    events.push({ type: 'missile', a, weapon: shot.weapon.name, ...fx });
    return { events, land, broke: false, b };
  }
  // Una criatura (vida de los NPC, fase 4) dispara con el ataque `shot.attack` de su ficha: −2 por incremento de distancia.
  const p = hasComponent(world, a, Creature)
    ? (({ atk, ...q }) => ({ ...q, atk: atk - 2 * Math.floor((dist(a, b) - 1) / CREATURES[Creature.kind[a]].attacks[shot.attack].ranged.inc) }))(profile(world, a, shot.attack))
    : dnd.rangedProfile(Actor.stats[a], gear(world, a), shot.weapon, shot.mode, dist(a, b), shot.mode === 'fire' ? look : null);
  // Disparar a alguien trabado en cuerpo a cuerpo con otro: −4 (D&D 3.5).
  const engaged = [...world.occupancy.values()].some((o) => o !== a && o !== b && targetable(world, o) && dist(o, b) <= 1);
  const precise = sa ? dnd.hasFeat(sa, 'disparo_preciso') : traitsOf(world, a)?.feats?.includes('Disparo preciso');
  if (engaged && !precise) p.atk -= 4; // la dote lo anula
  if (shot.rapid) p.atk -= 2;
  // Disparar o arrojar desde algo que te lleva en movimiento (montura, pescante, embarcación): −4 (D&D 3.5); Disparo montado
  // (dotes, D3) lo quita en todos (decisión del usuario).
  if (sa && carriedMoving(world, a, now) && !dnd.featSum(sa, 'mount', 'shoot')) p.atk -= 4;
  // Grados, fase 5.3b: munición contra un tipo de criatura (flechas de caza: +1 al daño contra animales).
  const vs = shot.mode === 'fire' && hasComponent(world, b, Creature) ? look?.ammoVs?.[CREATURES[Creature.kind[b]].type] ?? 0 : 0;
  if (vs) p.dmg = String(p.dmg).replace(/^(\d+d\d+)([+-]\d+)?$/, (_, d, n) => `${d}${dnd.signed(Number(n ?? 0) + vs)}`);
  const ev = attack(world, a, b, now, events, p, fx);
  // Al impactar, la munición disparada se rompe la mitad de las veces; lo arrojado se conserva. Un lazo que acierta queda en la
  // mano (held): game.js no lo suelta.
  return { events, land, broke: ev.hit && shot.mode === 'fire' && Math.random() < 0.5, held: ev.hit && !!shot.weapon.lasso, b, // b: a quién (o −1)
    tangled: ev.hit && !!shot.weapon.entangle }; // la red que enreda va con el enredado (game.js: Entangled.item)
}

// ¿a va llevado por algo (montura, pescante de una carreta, a bordo de una embarcación) que se movió en el último asalto?
// Lo usa el −4 de disparar en movimiento (dotes, D3). Un vehículo nuevo que lleve gente entra aquí con su componente.
function carriedMoving(world, a, now) {
  const moved = (e) => e >= 0 && entityExists(world, e) && now - Actor.lastMove[e] < dnd.ROUND_MS;
  if (hasComponent(world, a, Mounted) || hasComponent(world, a, Driving)) return moved(a);
  if (!hasComponent(world, a, Aboard)) return false;
  return moved(a) || piecesOf(world, mainOf(Aboard.piece[a])).some((q) => moved(Vehicle.driver[q])); // el remero mueve a todos
}

// Choque: si corresponde, convierte el movimiento en ataque. Un jugador sin modo combate que choca contra un critter
// (pesca, fase 1) intenta atraparlo; mientras se recupera del intento anterior, el choque no hace nada.
function bump(world, a, b, now, events) {
  if (!hasComponent(world, b, Actor)) return;
  if (isPlayer(world, a) && !hasComponent(world, a, CombatMode) && !hasComponent(world, a, Running) && !inWater(world, a)
    && hasComponent(world, b, Creature) && CREATURES[Creature.kind[b]].bait) {
    if (now < Actor.nextAttack[a]) return;
    const r = catchCritter(world, a, Position.x[b], Position.y[b], now);
    if (typeof r !== 'string') events.push(...r);
    return;
  }
  if (hasComponent(world, a, Creature)) {
    if (Creature.target[a] !== b || friend(world, a, b)) return; // una mascota que sigue a su dueño no lo ataca al chocar
  } else if (!hasComponent(world, a, CombatMode) || hasComponent(world, a, Running) || inWater(world, a)) {
    // corriendo o nadando no se ataca
    events.push({ type: 'peaceful', a, running: hasComponent(world, a, Running), swimming: inWater(world, a), private: true });
    return;
  }
  if (reachOf(world, a)[0] > 1) { events.push({ type: 'tooClose', a, private: true }); return; } // A1: con un arma de asta, no al de al lado
  if (!hasComponent(world, a, AttackIntent)) {
    addComponent(world, a, AttackIntent);
    AttackIntent.target[a] = b;
  }
}

// ---------- Rasgos (fauna, fase 4; datos en rules/traits.js) ----------
const traitsOf = (world, e) => (hasComponent(world, e, Creature) ? CREATURES[Creature.kind[e]] : null);
// A1 (#136): alcance cuerpo a cuerpo [mín, máx] en casillas. Criatura: el `reach` de su ficha (pies ÷ 5; el natural pega también
// al lado). Jugador: el arma empuñada (`reach` de ITEMS: las de asta de 3.5 pegan a 2 y no al lado; `adj`, también al lado).
export function reachOf(world, e) {
  if (hasComponent(world, e, Creature)) return [1, Math.max(1, Math.floor((CREATURES[Creature.kind[e]].reach ?? 5) / 5))];
  const w = equipped(Inventory.items[e] ?? []).weapon;
  return w?.reach ? [w.adj ? 1 : w.reach, w.reach] : [1, 1];
}
// A2 (#137): el barrido de a: {shape: 'fila' | 'arco', p: perfil con el que barre} o null. Jugador: su arma empuñada; criatura:
// el primer ataque cuerpo a cuerpo de su ficha con `sweep`.
function sweepOf(world, a, c) {
  if (!c) {
    const w = equipped(Inventory.items[a] ?? []).weapon;
    return w?.sweep && !w.fireTiles ? { shape: w.sweep, p: profile(world, a) } : null;
  }
  const i = c.attacks.findIndex((x) => x.sweep && !x.ranged);
  return i >= 0 ? { shape: c.attacks[i].sweep, p: profile(world, a, i) } : null;
}
const RING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
// Los que barre a al pegarle a b: 'fila' = la casilla de detrás de b en la línea de a a b; 'arco' = las 3 casillas al lado de a
// hacia b. Solo enemigos (`sweepable`), nunca b otra vez.
function sweepTargets(world, a, b, shape) {
  const dx = Math.sign(Position.x[b] - Position.x[a]), dy = Math.sign(Position.y[b] - Position.y[a]);
  const cells = shape === 'fila' ? [[Position.x[b] + dx, Position.y[b] + dy]]
    : [-1, 0, 1].map((r) => RING[(RING.findIndex(([x, y]) => x === dx && y === dy) + r + 8) % 8]).map(([x, y]) => [Position.x[a] + x, Position.y[a] + y]);
  return cells.map(([x, y]) => world.occupancy.get(key(x, y))).filter((o) => o !== undefined && o !== b && o !== a && sweepable(world, a, b, o));
}
// ¿El barrido de a alcanza a o? Nunca a los suyos (mascotas, dueño, su especie o su guarida). Un jugador barre a las criaturas
// que pelean con él o son de la especie de su blanco; una criatura, a los jugadores, a las mascotas y a quien pelea con ella.
function sweepable(world, a, b, o) {
  if (!targetable(world, o) || friend(world, a, o) || friend(world, o, a) || kin(world, a, o)) return false;
  if (isPlayer(world, a)) return hasComponent(world, o, Creature) && Creature.owner[o] !== Player.charId[a]
    && (Creature.target[o] === a || (!Creature.owner[o] && kindOf(world, o) === kindOf(world, b)));
  return isPlayer(world, o) || (hasComponent(world, o, Creature) && (Creature.owner[o] > 0 || Creature.target[o] === a));
}
// ¿b está al alcance cuerpo a cuerpo de a? A más de una casilla, con la línea despejada.
export function inReach(world, a, b) {
  const d = dist(a, b), [mn, mx] = reachOf(world, a);
  return d >= mn && d <= mx && (d <= 1 || lineOfSight(a, b));
}
const inWater = (world, e) => !hasComponent(world, e, Aboard) && WATER[tileAt(Position.x[e], Position.y[e])] !== undefined; // a bordo no se nada
// Trepado: en un árbol, sobre un muro de piedra (ciudad, fase 4) o sobre una cerca (granja silvestre).
export const inTree = (world, e) => { const t = tileAt(Position.x[e], Position.y[e]); return TREES.has(t) || WALLS.has(t) || FENCES.has(t); };
const sizeMod = (world, e) => SIZE_MOD[traitsOf(world, e)?.size ?? 'mediano'] ?? 0;
const strMod = (world, e) => (hasComponent(world, e, Creature) ? dnd.mod(traitsOf(world, e).abilities.fue) : dnd.mod(dnd.eff(Actor.stats[e], 'fue')));
const dexMod = (world, e) => (hasComponent(world, e, Creature) ? dnd.mod(traitsOf(world, e).abilities.des) : dnd.mod(dnd.eff(Actor.stats[e], 'des')));
// Soltarse de lo que ata (red, lazo, trampa de caza; el Escapismo de 3.5, decisión del usuario: sin habilidad nueva) por una de dos
// vías, la que tenga más alta: zafarse = Juego de manos (rangos + Des; una criatura, el `juego_de_manos` de su bloque o, sin rangos,
// su Des) o romperlo = Cuerpo a cuerpo + Fue (el bono de presa; una criatura, el `grapple` de su bloque, que ya suma el tamaño).
const slipBonus = (world, e) => (hasComponent(world, e, Creature)
  ? (CREATURES[Actor.stats[e].kind]?.skills?.juego_de_manos ?? dexMod(world, e))
  : dnd.skillBonus(Actor.stats[e], gear(world, e), 'robar'));
const burstBonus = (world, e) => grappleBonus(world, e);
// Un jugador entrena la vía que usó (antigrind: rollXp): Juego de manos al zafarse, Cuerpo a cuerpo al romper.
const trainFree = (world, e, burst, dc, bonus, ok, events) => {
  if (isPlayer(world, e)) trainSkill(world, e, burst ? 'cuerpo_a_cuerpo' : 'robar', dnd.rollXp(dc - bonus, ok), events);
};
// Bono de presa: el `grapple` del bloque de la criatura; un jugador, Cuerpo a cuerpo + Fue (sin BAB por nivel).
const grappleBonus = (world, e) => (hasComponent(world, e, Creature) ? traitsOf(world, e).grapple : dnd.ranks(Actor.stats[e], 'cuerpo_a_cuerpo') + strMod(world, e));
const conMod = (world, e) => (hasComponent(world, e, Creature) ? dnd.mod(traitsOf(world, e).abilities.con) : dnd.mod(dnd.eff(Actor.stats[e], 'con')));
const fortOf = (world, e) => (hasComponent(world, e, Creature) ? traitsOf(world, e).saves.fort : dnd.saves(Actor.stats[e]).fort);
const refOf = (world, e) => (hasComponent(world, e, Creature) ? traitsOf(world, e).saves.ref : dnd.saves(Actor.stats[e]).ref);

// ¿Puede eid pisar (x, y)? Los peces (acuatico), solo el agua de su `waters`. Lo transitable, todos. El agua: las criaturas que nadan y los jugadores (con tirada).
// Los árboles: las criaturas que trepan y los jugadores (con tirada). Los fantasmas, solo lo transitable.
// Nadar y trepar (tecla "): el jugador los activa en `stats.swim` / `stats.climb` (desactivados por defecto, para no meterse al
// agua ni subir a un árbol sin querer). Quien ya está en el agua (o en un árbol) siempre puede moverse por ahí y salir.
export function moveOn(world, eid, what) {
  if (Actor.stats[eid]?.[what]) return true;
  const here = tileAt(Position.x[eid], Position.y[eid]);
  return what === 'swim' ? WATER[here] !== undefined || hasComponent(world, eid, Underwater) : TREES.has(here);
}

export function canEnter(world, eid, x, y) {
  // Preso (ciudad, fase 4): solo dentro de las celdas.
  if (hasComponent(world, eid, Jailed) && !cellSet(world).has(key(x, y))) return false;
  // Atada con una correa (mascotas, fase 2): no se aleja más de TIE_R de donde se la ató.
  if (hasComponent(world, eid, Creature) && Creature.order[eid] === 'atar'
    && Math.max(Math.abs(x - Creature.homeX[eid]), Math.abs(y - Creature.homeY[eid])) > TIE_R) return false;
  // Enlazado: no se aleja de quien sostiene el lazo más que el largo de la cuerda.
  if (hasComponent(world, eid, Lassoed) && entityExists(world, Lassoed.by[eid])
    && Math.max(Math.abs(x - Position.x[Lassoed.by[eid]]), Math.abs(y - Position.y[Lassoed.by[eid]])) > LASSO_R) return false;
  // Con un vehículo (empujándolo o enganchado): solo lo transitable (ni agua, ni árboles, ni muros), por donde va él.
  if (hasComponent(world, eid, Grabbing) && !isWalkable(x, y)) return false;
  if (hasComponent(world, eid, Snared)) return false; // atrapada en una trampa (grados, fase 5.2b)
  const fish = traitsOf(world, eid);
  // Peces: solo su agua (la de debajo de una nasa o una red tendida cuenta: así caen en ella).
  if (fish && hasTrait(fish, 'acuatico')) return fish.waters.includes(world.traps?.get(key(x, y))?.under ?? tileAt(x, y));
  if (isWalkable(x, y)) return true;
  if (opensDoors(world, eid) && TILES[tileAt(x, y)]?.door) return true; // la gente de la ciudad (y el perro del cazador) abre puertas (tryStep); G4a1: y los de `doors`
  if (hasComponent(world, eid, Ghost)) return inBounds(x, y); // muerte y resurrección, fase 1: incorpóreo, atraviesa todo (muros, puertas, agua)
  const t = tileAt(x, y), c = traitsOf(world, eid);
  if (WATER[t] !== undefined) return c ? hasTrait(c, 'nadar') : isPlayer(world, eid) && moveOn(world, eid, 'swim');
  if (TREES.has(t)) return c ? hasTrait(c, 'trepar') : isPlayer(world, eid) && moveOn(world, eid, 'climb');
  // Muro de piedra (ciudad, fase 4): las criaturas que trepan; un jugador ya subido a un muro anda por encima, y para subir
  // tiene que pedirlo (handler `climb`: ClimbIntent guarda la casilla a la que quiere subir).
  if (WALLS.has(t)) return c ? hasTrait(c, 'trepar') : isPlayer(world, eid) && (WALLS.has(tileAt(Position.x[eid], Position.y[eid])) || wantsClimb(world, eid, x, y));
  // Cerca o tranquera cerrada (granja silvestre): solo un jugador que pidió treparla (handler `climb`); las criaturas, no.
  if (FENCES.has(t)) return !c && isPlayer(world, eid) && wantsClimb(world, eid, x, y);
  return false;
}
const wantsClimb = (world, eid, x, y) => hasComponent(world, eid, ClimbIntent) && ClimbIntent.x[eid] === x && ClimbIntent.y[eid] === y;

// Tirada de Nadar (agua: CD del tile; bajo el agua, para salir) o de Trepar (subir a un árbol, CD 15) de un
// jugador que da un paso. Devuelve el multiplicador del tiempo del paso (1 = normal, SWIM_SLOW nadando o trepando)
// o 0 si no avanzó: fallar por SINK_BY o más hunde (estando en el agua) o tira del árbol (1d6).
function moveCheck(world, eid, nx, ny, now, events) {
  const here = tileAt(Position.x[eid], Position.y[eid]), there = tileAt(nx, ny), under = hasComponent(world, eid, Underwater);
  const swim = under || WATER[there] !== undefined, climb = !swim && (TREES.has(there) || WALLS.has(there) || FENCES.has(there));
  removeComponent(world, eid, ClimbIntent); // el pedido de trepar vale para un intento
  if (!swim && !climb) return 1;
  if (climb && WALLS.has(here) && WALLS.has(there)) return SWIM_SLOW; // ya arriba: andar por el muro no pide tirada
  const key = swim ? 'nadar' : 'trepar', dc = swim ? WATER[there] ?? WATER[here] ?? 10 : WALLS.has(there) ? WALL_DC : FENCES.has(there) ? FENCE_DC : CLIMB_DC;
  const bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), key), roll = dnd.d20(), total = roll + bonus;
  trainSkill(world, eid, key, dnd.rollXp(dc - bonus, total >= dc), events);
  if (swim) tire(world, eid, FATIGUE.swim, events); // nadar cansa mucho
  else tire(world, eid, FATIGUE.climb * (1 - Math.min(1, dnd.featSum(Actor.stats[eid], 'tire', 'climb'))), events); // trepar cansa (Trepador incansable: nada)
  const check = { roll, bonus, dc };
  if (total >= dc) {
    if (under) {
      removeComponent(world, eid, Underwater);
      world.dirty.add(eid);
      world.dirtySelf.add(eid);
      events.push({ type: 'surface', a: eid, aName: label(world, eid), ...check });
    }
    return SWIM_SLOW;
  }
  Actor.nextMove[eid] = now + msPerStep(world, eid) * SWIM_SLOW; // el intento gasta el tiempo del paso
  const by = dc - total;
  if (swim && !under && WATER[here] !== undefined && by >= SINK_BY) {
    addComponent(world, eid, Underwater);
    Underwater.air[eid] = Math.max(1, 2 * dnd.eff(Actor.stats[eid], 'con') * dnd.featMult(Actor.stats[eid], 'air', 'hold')); // Con × 2 asaltos de aire (Pulmones: el doble)
    Underwater.extra[eid] = 0;
    Underwater.next[eid] = now + dnd.ROUND_MS;
    world.dirty.add(eid);
    world.dirtySelf.add(eid);
    events.push({ type: 'sink', a: eid, aName: label(world, eid), air: Underwater.air[eid], ...check });
  } else if (climb && by >= SINK_BY + dnd.featSum(Actor.stats[eid], 'climb', 'grip')) { // Agarre firme (dotes, D3)
    const dmg = dnd.roll('1d6');
    events.push({ type: 'fall', a: eid, aName: label(world, eid), dmg, ...check });
    damage(world, eid, dmg, -1, now, events);
  } else {
    events.push({ type: swim ? 'swimFail' : 'climbFail', a: eid, ...check, private: true });
  }
  return 0;
}

// Soltarse de un agarrón: presa enfrentada, una vez por asalto (al intentar moverse).
function escape(world, eid, now, events) {
  if (now < Grappled.nextEscape[eid]) return;
  Grappled.nextEscape[eid] = now + dnd.ROUND_MS;
  const by = Grappled.by[eid], me = dnd.d20() + grappleBonus(world, eid), them = dnd.d20() + grappleBonus(world, by);
  if (me > them) release(world, eid, events, 'escape');
  else events.push({ type: 'escapeFail', a: eid, b: by, bName: label(world, by), private: true });
}
function release(world, eid, events, why) {
  const by = Grappled.by[eid];
  if (Grappled.under[eid] && hasComponent(world, eid, Underwater)) removeComponent(world, eid, Underwater); // G4d3: suelto, sale a flote
  removeComponent(world, eid, Grappled);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  if (why) events.push({ type: why, a: eid, b: by, aName: label(world, eid), bName: entityExists(world, by) ? label(world, by) : '' });
}

// Red (pesca, fase 3): b queda enredado (no se mueve, −2 al ataque y a la CA) hasta que se suelte (escapeNet).
// G4c (#108): web = "x,y" de la telaraña que lo enreda (sus CD son las de PITS.telarana; romperse la destruye).
export function entangle(world, b, now, events, web = null) {
  if (hasComponent(world, b, Entangled)) return;
  addComponent(world, b, Entangled);
  Entangled.nextEscape[b] = now + dnd.ROUND_MS;
  Entangled.item[b] = null; // la red la pone game.js (launch): el eid se recicla
  Entangled.web[b] = web;
  Entangled.fails[b] = 0; // G4c (#110)
  if (hasComponent(world, b, Running)) removeComponent(world, b, Running);
  if (hasComponent(world, b, MoveIntent)) removeComponent(world, b, MoveIntent);
  stopWork(world, b, events);
  world.dirty.add(b);
  world.dirtySelf.add(b);
}
// Soltarse de la red al intentar moverse, una vez por asalto: zafarse (slipBonus) contra NET.escapeDc o romperla (burstBonus) contra
// NET.burstDc, la que le convenga más; entrena la que usó.
function escapeNet(world, eid, now, events) {
  if (now < Entangled.nextEscape[eid]) return;
  Entangled.nextEscape[eid] = now + dnd.ROUND_MS;
  const web = Entangled.web[eid], [wx, wy] = web ? web.split(',').map(Number) : [];
  const unweb = () => { removeComponent(world, eid, Entangled); world.dirty.add(eid); world.dirtySelf.add(eid); };
  if (web && !TILES[tileAt(wx, wy)]?.web) return unweb(); // G4c: alguien cortó o rompió la telaraña: queda suelto
  const des = slipBonus(world, eid), fue = burstBonus(world, eid);
  // grados, fase 5.2b: la red de cáñamo trae sus propias CD; G4c: la telaraña, las de su fila
  const net = web ? PITS.telarana.entangle : ITEMS[Entangled.item[eid]?.base]?.net ?? NET;
  const burst = fue - net.burstDc > des - net.escapeDc, bonus = burst ? fue : des, dc = burst ? net.burstDc : net.escapeDc;
  const roll = dnd.d20(), ok = roll + bonus >= dc;
  trainFree(world, eid, burst, dc, bonus, ok, events);
  if (ok) {
    freeNet(world, eid, events);
    unweb();
    // G4c (decisión del usuario): romperla la destruye (game.js: vuelve el suelo); zafarse la deja.
    if (web && burst) events.push({ type: 'webBreak', a: eid, x: wx, y: wy, into: groundAt(wx, wy), at: [wx, wy], private: true });
  } else Entangled.fails[eid]++; // G4c (#110): con 2 fallos queda indefenso para quien envuelve
  events.push({ type: ok ? 'netFree' : 'netFail', a: eid, aName: label(world, eid), burst, web: !!web, roll, bonus, dc, private: !ok });
}
// G4c (#108): Reflejos contra una telaraña: +WEB_SYN por Trampero y por Juego de manos con WEB_SYN_RANKS rangos (jugadores).
function webRef(world, eid) {
  if (!isPlayer(world, eid)) return { bonus: refOf(world, eid), syn: 0 };
  const s = Actor.stats[eid], syn = ['trampero', 'robar'].filter((k) => dnd.ranks(s, k) >= WEB_SYN_RANKS).length * WEB_SYN;
  return { bonus: refOf(world, eid) + syn, syn };
}
const weaves = (world, eid) => hasComponent(world, eid, Creature) && hasTrait(traitsOf(world, eid) ?? {}, 'tejedor');
// G4c: eid quiere entrar a la telaraña visible de (x, y): Reflejos contra la de su fila. Falla → enredado sin moverse (gasta el
// paso, `webStuck`); sale → entra (`webPass`). Devuelve si pasa. Los tejedores, los fantasmas y quien va encima de otro pasan.
function webStep(world, eid, x, y, now, events) {
  if (weaves(world, eid) || hasComponent(world, eid, Ghost) || hasComponent(world, eid, Mounted)) return true;
  const t = PITS.telarana, { bonus, syn } = webRef(world, eid), roll = dnd.d20(), ok = roll + bonus >= t.ref;
  const ev = { a: eid, aName: label(world, eid), roll, bonus, dc: t.ref, syn, x, y, at: [x, y] };
  if (ok) return events.push({ type: 'webPass', ...ev, private: true }), true;
  entangle(world, eid, now, events, key(x, y));
  Actor.nextMove[eid] = now + msPerStep(world, eid);
  events.push({ type: 'webStuck', ...ev });
  return false;
}
// La red que envuelve a eid (Entangled.item) cae al montón de su casilla actual (issue #29: si lo arrastraron, viajó con él);
// game.js la baja en la DB con el evento `netDrop`. No le quita Entangled: eso lo hace quien llama.
export function freeNet(world, eid, events) {
  const it = hasComponent(world, eid, Entangled) && Entangled.item[eid];
  if (!it) return;
  Entangled.item[eid] = null;
  const x = Position.x[eid], y = Position.y[eid];
  addToPile(world, x, y, [it]);
  events.push({ type: 'netDrop', itemId: it.id, x, y, private: true });
}
// ---------- G4c (#110, #124): la captura (rasgo `envolver`) y cortar la red de otro ----------
// Indefenso para envolverlo (decisión del usuario): paralizado, moribundo, con Fue o Des en 0 (un jugador: el daño del veneno; las
// criaturas pierden PG) o enredado tras 2 intentos fallidos de soltarse. El que ya está envuelto, no.
export function wrappable(world, t) {
  if (t < 0 || !targetable(world, t) || !hasComponent(world, t, Position) || hasComponent(world, t, Cocooned)) return false;
  if (hasComponent(world, t, Paralyzed) || hasComponent(world, t, Dying)) return true;
  if (hasComponent(world, t, Entangled) && Entangled.fails[t] >= 2) return true;
  const s = Actor.stats[t];
  return isPlayer(world, t) && (dnd.eff(s, 'fue') <= 0 || dnd.eff(s, 'des') <= 0);
}
// Las CD del capullo de una criatura: las de su red (su ataque `entangle` con munición) + TRAITS.envolver.plus; sin red, las fijas.
function cocoonDc(info) {
  const t = TRAITS.envolver, at = info?.attacks?.find((x) => x.entangle && x.ranged?.ammo), net = at && ITEMS[at.ranged.ammo]?.net;
  return net ? { escapeDc: net.escapeDc + t.plus, burstDc: net.burstDc + t.plus } : { ...t.dc };
}
// La hora de juego (0–23) en que empieza la próxima comida de la especie (MEALS de rules/lairs.js, por `active`).
export function nextMeal(world, info, now) {
  const h = hourOf(now, world.clockShift), starts = LAIR_MEALS[info?.active === 'noche' ? 'noche' : 'dia'];
  return starts.reduce((best, s) => ((s - h + 24) % 24 < (best - h + 24) % 24 ? s : best));
}
// c (o −1: /capullo, volver al juego) envuelve a b: la red que lo enredaba se pierde en el capullo, el moribundo se estabiliza y
// suelta lo que llevaba o montaba. dc = las CD a usar (las guardadas en stats.cocoon) o las de la red de c.
export function cocoon(world, c, b, now, events, dc = null) {
  const info = c >= 0 ? CREATURES[Creature.kind[c]] : null;
  if (hasComponent(world, b, Entangled)) {
    const it = Entangled.item[b];
    if (it) events.push({ type: 'netGone', itemId: it.id, private: true });
    Entangled.item[b] = null;
    removeComponent(world, b, Entangled);
  }
  if (hasComponent(world, b, Dying)) Dying.stable[b] = true; // el capullo lo estabiliza
  if (hasComponent(world, b, Mounted)) dismount(world, b, []);
  ungrab(world, b);
  undrive(world, b);
  unboard(world, b);
  for (const C of [Running, MoveIntent, AttackIntent, CombatMode, Resting, Travel]) if (hasComponent(world, b, C)) removeComponent(world, b, C);
  stopWork(world, b, events);
  const d = dc ?? cocoonDc(info);
  addComponent(world, b, Cocooned);
  Cocooned.by[b] = c;
  Cocooned.next[b] = now + dnd.ROUND_MS;
  Cocooned.escapeDc[b] = d.escapeDc;
  Cocooned.burstDc[b] = d.burstDc;
  Cocooned.warned[b] = false;
  (world.cocooned ??= new Set()).add(b);
  if (isPlayer(world, b)) Actor.stats[b].cocoon = { escapeDc: d.escapeDc, burstDc: d.burstDc }; // salir del juego no salva
  world.dirty.add(b);
  world.dirtySelf.add(b);
  events.push({ type: 'cocoon', a: c, b, aName: c >= 0 ? label(world, c) : '', bName: label(world, b), meal: c >= 0 ? nextMeal(world, info, now) : null,
    at: [Position.x[b], Position.y[b]] });
}
// Un jugador que vuelve al juego envuelto (stats.cocoon) sigue envuelto (salir no salva): su dueño es la criatura con `envolver` más
// cercana a ≤ TRAITS.envolver.ownerR (las criaturas no se guardan) o nadie (sin plazo). /capullo (`fresh`): con las CD de la red
// de esa criatura (cocoonDc), como si lo acabara de envolver.
export function recocoon(world, eid, now, events, fresh = false) {
  const dc = fresh ? null : Actor.stats[eid].cocoon;
  if ((!fresh && !dc) || !targetable(world, eid)) return void delete Actor.stats[eid].cocoon;
  const near = query(world, [Creature, Position]).filter((c) => !Creature.owner[c] && targetable(world, c)
    && hasTrait(CREATURES[Creature.kind[c]], 'envolver') && dist(c, eid) <= TRAITS.envolver.ownerR);
  uncocoon(world, eid);
  cocoon(world, nearest(world, eid, near), eid, now, events, dc);
}
// Sale del capullo (se zafó, lo rompió, se lo cortaron, murió o se lo movió): si lo arrastraban, lo sueltan.
export function uncocoon(world, b) {
  if (!hasComponent(world, b, Cocooned)) return;
  removeComponent(world, b, Cocooned);
  world.cocooned?.delete(b);
  if (Actor.stats[b]) delete Actor.stats[b].cocoon;
  if (isDragged(world, b)) ungrab(world, Dragged.by[b]);
  world.dirty.add(b);
  world.dirtySelf.add(b);
}
// Intentar salir del capullo, una vez por asalto: la vía más alta entre zafarse (Juego de manos) y romperlo (Cuerpo a cuerpo + Fue),
// como la red; entrena la que usó y cansa. Los jugadores al moverse (tryStep); las criaturas, en cocoonSystem.
function escapeCocoon(world, eid, now, events) {
  if (now < Cocooned.next[eid]) return;
  Cocooned.next[eid] = now + dnd.ROUND_MS;
  const des = slipBonus(world, eid), fue = burstBonus(world, eid), ed = Cocooned.escapeDc[eid], bd = Cocooned.burstDc[eid];
  const burst = fue - bd > des - ed, bonus = burst ? fue : des, dc = burst ? bd : ed;
  const roll = dnd.d20(), ok = roll + bonus >= dc;
  trainFree(world, eid, burst, dc, bonus, ok, events);
  tire(world, eid, FATIGUE.wrap, events);
  const at = [Position.x[eid], Position.y[eid]];
  if (ok) uncocoon(world, eid);
  events.push({ type: ok ? 'cocoonFree' : 'cocoonFail', a: eid, aName: label(world, eid), burst, roll, bonus, dc, at, private: !ok });
}
// Los envueltos (world.cocooned), una vez por segundo: el dueño que ya no está (o no envuelve) los deja sin plazo; las criaturas
// intentan salir; a un jugador se le avisa una hora de juego antes de la comida de su dueño.
export function cocoonSystem(world, now) {
  const events = [];
  if (!world.cocooned?.size || now < (world.cocoonAt ?? 0)) return events;
  world.cocoonAt = now + 1000;
  const h = hourOf(now, world.clockShift);
  for (const e of [...world.cocooned]) {
    if (!entityExists(world, e) || !hasComponent(world, e, Cocooned)) { world.cocooned.delete(e); continue; }
    const by = Cocooned.by[e];
    if (by >= 0 && !(entityExists(world, by) && targetable(world, by) && hasTrait(traitsOf(world, by) ?? {}, 'envolver'))) Cocooned.by[e] = -1;
    if (hasComponent(world, e, Creature) && !hasComponent(world, e, Dying)) escapeCocoon(world, e, now, events);
    if (!hasComponent(world, e, Cocooned) || Cocooned.by[e] < 0 || !isPlayer(world, e)) continue;
    const info = traitsOf(world, Cocooned.by[e]), eating = mealTime(info.active, h), soon = !eating && mealTime(info.active, (h + 1) % 24);
    if (soon && !Cocooned.warned[e]) {
      Cocooned.warned[e] = true;
      events.push({ type: 'cocoonWarn', b: e, aName: label(world, Cocooned.by[e]), private: true });
    } else if (!soon && !eating) Cocooned.warned[e] = false;
  }
  return events;
}
// Un filo para cortar (#124 cortar a otro, #109 abrir un capullo: `tool: 'filo'`): el mejor cuchillo que lleve o, si no, el arma
// cortante empuñada. null = no tiene.
export function bladeOf(items) {
  const w = equipped(items).weapon;
  return bestTool(items, 'cuchillo') ?? (w && /cortante/.test(w.dmgType ?? '') ? w : null);
}
// #124: a corta la red, la telaraña o el capullo que envuelve a b (vecino; a otro, no a sí mismo). Con cuchillo o arma cortante,
// un asalto, sin tirada (decisión del usuario: el de afuera trabaja tranquilo); lo cortado se rompe sin dejar nada. Cansa.
// Devuelve eventos o un texto de error.
export function cutFree(world, a, b, now) {
  if (a === b) return 'No puedes cortarte tú mismo: muévete para intentar soltarte.';
  if (b < 0 || !entityExists(world, b) || !hasComponent(world, b, Position) || dist(a, b) > 1) return 'Tienes que estar al lado.';
  const wrapped = hasComponent(world, b, Cocooned), net = hasComponent(world, b, Entangled);
  if (!wrapped && !net) return `${cap(label(world, b))} no está enredado ni envuelto.`;
  const blade = bladeOf(Inventory.items[a] ?? []);
  if (!blade) return 'Necesitas un cuchillo o un arma cortante.';
  if (now < Actor.nextAttack[a]) return 'Todavía te estás recuperando de tu última acción.';
  Actor.nextAttack[a] = now + dnd.ROUND_MS;
  const events = [], web = !wrapped && Entangled.web[b];
  events.push({ type: 'cutFree', a, b, aName: label(world, a), bName: label(world, b), what: wrapped ? 'capullo' : web ? 'telarana' : 'red', tool: blade.name,
    at: [Position.x[b], Position.y[b]] });
  stopWork(world, a, events);
  tire(world, a, FATIGUE.cut, events);
  if (wrapped) uncocoon(world, b);
  else {
    const it = Entangled.item[b];
    Entangled.item[b] = null;
    if (it) events.push({ type: 'netGone', itemId: it.id, private: true }); // la red cortada se rompe
    if (web) {
      const [wx, wy] = web.split(',').map(Number);
      if (TILES[tileAt(wx, wy)]?.web) events.push({ type: 'webBreak', a, x: wx, y: wy, into: groundAt(wx, wy), at: [wx, wy], private: true });
    }
    removeComponent(world, b, Entangled);
    world.dirty.add(b);
    world.dirtySelf.add(b);
  }
  return events;
}
// CA de toque (red): las criaturas, la de su bloque; un jugador, su CA sin armadura ni escudo.
function touchAc(world, b, q) {
  if (hasComponent(world, b, Creature)) return CREATURES[Creature.kind[b]].ac.touch;
  const eq = equipped(Inventory.items[b]);
  return q.ac - (eq.armor?.ac ?? 0) - (eq.shield?.ac ?? 0);
}

// Lo que hacen los rasgos de una criatura al impactar cuerpo a cuerpo (a criatura, b objetivo vivo).
// Furia (G4a2, rasgo `furia`): la criatura que la tiene y recibe un golpe entra en furia, una vez por día de juego: PG temporales
// (se los quita conditionSystem al terminar, junto con el cansancio) y los bonos de profile()/attack() mientras `raging`.
function enrage(world, b, now, events) {
  const c = hasComponent(world, b, Creature) && traitsOf(world, b);
  if (!c || !hasTrait(c, 'furia') || raging(world, b)) return;
  const day = Math.floor(now / DAY_MS);
  if (hasComponent(world, b, Rage) && Rage.day[b] === day) return;
  if (!hasComponent(world, b, Rage)) addComponent(world, b, Rage);
  const r = TRAITS.furia, hp = r.hpPerHd * (parseInt(c.hd, 10) || 1);
  Rage.until[b] = now + Math.max(1, r.rounds + dnd.mod(c.abilities.con + r.con)) * dnd.ROUND_MS;
  Rage.day[b] = day;
  Rage.hp[b] = hp;
  Actor.stats[b].hp += hp;
  world.dirty.add(b);
  events.push({ type: 'rage', a: b, aName: label(world, b), at: [Position.x[b], Position.y[b]] });
}
// Embestida (G4a2, rasgo `embestida`; 3.5: Fuerza + tamaño enfrentadas): si gana, b retrocede 1 casilla (+1 cada `per` de
// diferencia, hasta `max`) en la dirección del golpe, mientras la casilla esté libre y se pueda pisar o sea agua; un foso oculto
// en el camino lo hace caer (pitStep). No empuja a quien va montado, a bordo, atado, agarrado o ya en un foso.
const UNSHOVABLE = [Mounted, Aboard, Driving, Grabbing, Grappled, Lassoed, Pitted, Snared, Jailed, Vehicle];
function shove(world, a, b, now, events) {
  if (!targetable(world, b) || UNSHOVABLE.some((C) => hasComponent(world, b, C))) return;
  const t = TRAITS.embestida, mine = dnd.d20() + strMod(world, a) + sizeMod(world, a), theirs = dnd.d20() + strMod(world, b) + sizeMod(world, b);
  if (mine <= theirs) return;
  const dx = Math.sign(Position.x[b] - Position.x[a]), dy = Math.sign(Position.y[b] - Position.y[a]);
  let moved = 0;
  for (let i = Math.min(t.max, 1 + Math.floor((mine - theirs) / t.per)); i > 0; i--) {
    const nx = Position.x[b] + dx, ny = Position.y[b] + dy;
    if (isOccupied(world, nx, ny) || !(isWalkable(nx, ny) || WATER[tileAt(nx, ny)] !== undefined)) break;
    vacate(world, b);
    Position.x[b] = nx;
    Position.y[b] = ny;
    occupy(world, b);
    moved++;
    if (world.pits.size) pitStep(world, b, now, events);
    if (hasComponent(world, b, Pitted)) break;
  }
  if (!moved) return;
  removeComponent(world, b, MoveIntent);
  stopWork(world, b, events);
  world.dirty.add(b);
  world.dirtySelf.add(b);
  (world.shoved ??= new Set()).add(b); // game.js (flushMoves) le recalcula la visión, como a quien se movió
  events.push({ type: 'shove', a, b, aName: label(world, a), bName: label(world, b), n: moved, at: [Position.x[b], Position.y[b]] });
}
// G4d3, rasgo `arrastrar` (el cocodrilo): cada asalto con la presa agarrada, la mete en una casilla de agua libre al lado de los
// dos (como un empujón: `world.shoved`) y la hunde (`Underwater`: el jugador con su aire, Con × 2; la criatura sin aire, se ahoga
// desde ya). `Grappled.under` la saca a flote al soltarse (`release`). Si no hay agua al lado, solo aprieta.
function dragUnder(world, a, b, now, events) {
  if (UNSHOVABLE.some((C) => C !== Grappled && hasComponent(world, b, C))) return;
  if (!inWater(world, b)) {
    let to = null;
    for (let dy = -1; dy <= 1 && !to; dy++) for (let dx = -1; dx <= 1 && !to; dx++) {
      const x = Position.x[b] + dx, y = Position.y[b] + dy;
      if ((dx || dy) && WATER[tileAt(x, y)] !== undefined && !isOccupied(world, x, y) && Math.max(Math.abs(x - Position.x[a]), Math.abs(y - Position.y[a])) <= 1) to = [x, y];
    }
    if (!to) return;
    vacate(world, b);
    [Position.x[b], Position.y[b]] = to;
    occupy(world, b);
    removeComponent(world, b, MoveIntent);
    stopWork(world, b, events);
    (world.shoved ??= new Set()).add(b);
  }
  if (hasComponent(world, b, Underwater)) return;
  addComponent(world, b, Underwater);
  Underwater.air[b] = isPlayer(world, b) ? Math.max(1, 2 * dnd.eff(Actor.stats[b], 'con') * dnd.featMult(Actor.stats[b], 'air', 'hold')) : 0;
  Underwater.extra[b] = 0;
  Underwater.next[b] = now + dnd.ROUND_MS;
  Grappled.under[b] = 1;
  world.dirty.add(b);
  world.dirtySelf.add(b);
  events.push({ type: 'dragUnder', a, b, aName: label(world, a), bName: label(world, b), air: Underwater.air[b], at: [Position.x[b], Position.y[b]] });
}
// G4d2: ¿hay agua en la casilla de detrás de b, mirando desde a? (rasgo `al_agua`: solo embiste para tirarlo al agua)
function behindWater(world, a, b) {
  const x = Position.x[b] + Math.sign(Position.x[b] - Position.x[a]), y = Position.y[b] + Math.sign(Position.y[b] - Position.y[a]);
  return WATER[tileAt(x, y)] !== undefined;
}
function onHit(world, a, b, now, events, p) {
  const c = traitsOf(world, a), aName = label(world, a), bName = label(world, b);
  if (hasTrait(c, 'embestida')) shove(world, a, b, now, events); // G4a2: el ogro empuja
  else if (hasTrait(c, 'al_agua') && behindWater(world, a, b)) shove(world, a, b, now, events); // G4d2: el lagarto tira al agua
  // G4d1: el de su ficha (POISONS). #121 (3.5): si algún ataque de la ficha lleva `poisons` (el mordisco del ettercap), solo ese
  // envenena; las garras no. Sin la marca, cualquier golpe (la víbora, que solo muerde).
  if (hasTrait(c, 'veneno') && (p?.poisons || !c.attacks?.some((x) => x.poisons))) poison(world, a, b, now, events, c.poison ?? 'vibora');
  if (hasTrait(c, 'fiebre')) infect(world, a, b, now, events);
  if (hasTrait(c, 'paralisis')) paralyze(world, a, b, now, events); // G4b2: el necrófago
  if (hasTrait(c, 'derribo') && !hasComponent(world, b, Prone)) {
    // Fuerza (+ tamaño) contra la mejor de Fuerza o Destreza del objetivo (+ tamaño).
    const mine = dnd.d20() + strMod(world, a) + sizeMod(world, a);
    const theirs = dnd.d20() + Math.max(strMod(world, b), dexMod(world, b)) + sizeMod(world, b);
    if (mine > theirs) {
      addComponent(world, b, Prone);
      Prone.until[b] = now + dnd.ROUND_MS;
      removeComponent(world, b, MoveIntent);
      world.dirty.add(b);
      world.dirtySelf.add(b);
      events.push({ type: 'trip', a, b, aName, bName });
    }
  }
  if (hasTrait(c, 'agarron') && !hasComponent(world, b, Grappled) && !c.attacks.find((x) => x.name === p?.weapon)?.alt) { // G4d3: el ataque `alt` (coletazo) no agarra
    if (dnd.d20() + grappleBonus(world, a) > dnd.d20() + grappleBonus(world, b)) {
      addComponent(world, b, Grappled);
      Grappled.by[b] = a;
      Grappled.nextCrush[b] = now + dnd.ROUND_MS;
      Grappled.nextEscape[b] = 0;
      Grappled.under[b] = 0;
      removeComponent(world, b, MoveIntent);
      removeComponent(world, b, Running);
      world.dirty.add(b);
      world.dirtySelf.add(b);
      events.push({ type: 'grab', a, b, aName, bName });
    }
  }
}

// Veneno (3.5): Fortaleza o pierde `dmg` de la característica (las criaturas, PG); la salvación secundaria queda
// pendiente en stats.poison (toxinSystem).
// G4b2: parálisis (3.5, el necrófago): Fortaleza contra TRAITS.paralisis.dc o paralizado unos asaltos. Inmunes los no muertos.
function paralyze(world, a, b, now, events) {
  if (hasTrait(traitsOf(world, b) ?? {}, 'no_muerto') || hasComponent(world, b, Paralyzed)) return;
  const t = TRAITS.paralisis, roll = dnd.d20(), bonus = fortOf(world, b), saved = roll + bonus >= t.dc, rounds = saved ? 0 : dnd.roll(t.rounds);
  events.push({ type: 'paralyze', a, b, aName: label(world, a), bName: label(world, b), roll, bonus, dc: t.dc, saved, rounds, at: [Position.x[b], Position.y[b]] });
  if (!saved) paralyzeFor(world, b, rounds, now, events);
}
// Paraliza a e `rounds` asaltos (si ya lo estaba, se queda con lo que dure más). Corta lo que estaba haciendo. También /paralizar.
export function paralyzeFor(world, e, rounds, now, events) {
  const was = hasComponent(world, e, Paralyzed);
  if (!was) addComponent(world, e, Paralyzed);
  Paralyzed.until[e] = Math.max(was ? Paralyzed.until[e] : 0, now + rounds * dnd.ROUND_MS);
  stopWork(world, e, events);
  stopRest(world, e, events);
  for (const C of [AttackIntent, MoveIntent, Running, Travel]) removeComponent(world, e, C);
  world.dirty.add(e);
  world.dirtySelf.add(e);
}
// G4d1 (#101): el veneno `kind` (POISONS) en b, de a (o de lo que comió: `via` 'food'; a = b). Fortaleza o pierde `dmg` de `ab`;
// la segunda tirada, a SECONDARY_MS (jugador: stats.poison; criatura: componente Poisoned). Los no muertos son inmunes.
export function poison(world, a, b, now, events, kind, via = null) {
  const t = POISONS[kind];
  if (!t || hasTrait(traitsOf(world, b) ?? {}, 'no_muerto')) return; // G4b1: inmune al veneno
  const roll = dnd.d20(), bonus = poisonFort(world, b, now), saved = roll + bonus >= t.dc;
  const ev = { type: 'poison', a, b, aName: label(world, a), bName: label(world, b), name: t.name, via, roll, bonus, dc: t.dc, saved, ab: t.ab, dmg: 0, at: [Position.x[b], Position.y[b]] };
  events.push(ev);
  if (!saved) ev.dmg = harmAbility(world, b, t.ab, dnd.roll(t.dmg), a, now, events);
  if (!targetable(world, b)) return;
  if (isPlayer(world, b)) Actor.stats[b].poison = { at: now + SECONDARY_MS, dc: t.dc, ab: t.ab, dmg: t.dmg2, name: t.name };
  else {
    addComponent(world, b, Poisoned);
    Poisoned.kind[b] = kind;
    Poisoned.at[b] = now + SECONDARY_MS;
  }
}
// G4d1: el veneno untado en `id` (world.coats, de game/items.js: solo lo lee), o null.
// Fortaleza contra un veneno: la de siempre, +ANTIDOTE_BONUS si el jugador tomó antídoto hace menos de una hora de juego.
const poisonFort = (world, e, now) => fortOf(world, e) + (isPlayer(world, e) && (Actor.stats[e].antidote ?? 0) > now ? ANTIDOTE_BONUS : 0);
// Comida o bebida envenenada que el jugador eid sabe (stats.knownCoats, se guarda con el personaje: no se olvida al reiniciar).
export const knowsCoat = (world, eid, id) => !!Actor.stats[eid]?.knownCoats?.includes(id);
export function learnCoat(world, eid, id) {
  const s = Actor.stats[eid];
  if (!s || knowsCoat(world, eid, id)) return;
  s.knownCoats = [...(s.knownCoats ?? []), id].slice(-KNOWN_MAX);
}
const coatOf = (world, id) => (id === undefined || id === null ? null : world.coats?.get(id) ?? null);
// G4d1: untar el objeto `target` de eid con una dosis de `kind`. Regla de 3.5: con un 1 natural se envenena a sí mismo. Cansa.
// Devuelve los eventos (el primero, `coat`); game.js gasta la dosis y guarda lo untado.
export function coatCheck(world, eid, target, kind, now) {
  const events = [], roll = dnd.d20(), slip = roll <= COAT_SLIP;
  events.push({ type: 'coat', a: eid, name: itemName(target.base), poison: POISONS[kind].name, slip, private: true });
  tire(world, eid, FATIGUE.coat, events);
  if (slip) poison(world, eid, eid, now, events, kind, 'coat');
  return events;
}
// G4d1 (decisión del usuario): al ir a comer o beber algo envenenado, la mejor de Cervecería, Percepción y Supervivencia contra
// la CD del veneno. Si lo nota, no se lo come ('spotted'); si no, se envenena ('poisoned', y la dosis se gasta: evento `uncoat`).
// Sin veneno: null.
export function tasteCheck(world, eid, item, now, events) {
  const kind = coatOf(world, item.id);
  if (!kind) return null;
  const t = POISONS[kind], s = Actor.stats[eid], g = gear(world, eid);
  const skill = TASTE_SKILLS.reduce((best, k) => (dnd.skillBonus(s, g, k) > dnd.skillBonus(s, g, best) ? k : best));
  const bonus = dnd.skillBonus(s, g, skill), roll = dnd.d20(), ok = roll + bonus >= t.dc;
  trainSkill(world, eid, skill, dnd.rollXp(t.dc - bonus, ok), events);
  events.push({ type: 'taste', a: eid, name: itemName(item.base), poison: t.name, skill: SKILLS[skill].name, roll, bonus, dc: t.dc, ok, private: true });
  if (ok) return 'spotted';
  poison(world, eid, eid, now, events, kind, 'food');
  events.push({ type: 'uncoat', a: eid, id: item.id, name: itemName(item.base), quiet: true });
  return 'poisoned';
}
// Fiebre de la mugre (3.5): Fortaleza o se contagia (incuba unos días). Las criaturas solo pierden PG.
function infect(world, a, b, now, events) {
  if (hasTrait(traitsOf(world, b) ?? {}, 'no_muerto')) return; // G4b1: inmune a la enfermedad
  if (isPlayer(world, b)) return catchDisease(world, b, 'fiebre', now, events);
  if (dnd.d20() + fortOf(world, b) < TRAITS.fiebre.dc) damage(world, b, dnd.roll('1d6'), a, now, events);
}
// Contagio de una enfermedad (TRAITS[key]) a un jugador: Fortaleza contra su CD o empieza a incubarla. También
// la usa la carne cruda del campamento. Devuelve true si se contagió.
export function catchDisease(world, e, key, now, events) {
  const t = TRAITS[key], s = Actor.stats[e];
  if (s.disease || dnd.d20() + fortOf(world, e) >= t.dc) return false;
  s.disease = { key, next: now + dnd.roll(t.incubation) * DAY_MS, streak: 0 };
  world.dirtySelf.add(e);
  events.push({ type: 'infect', b: e, private: true });
  return true;
}
// Supervivencia, fase 2: `a` aplica un remedio de hierbas a `b` (él mismo o un jugador vecino) contra su enfermedad. Como «tratar
// enfermedad» de D&D 3.5 pero con Supervivencia: d20 + Supervivencia de `a` contra la CD de la enfermedad; si sale, cuenta como
// una salvación superada ya (`streak`: con `cure` seguidas se cura). Entrena Supervivencia (rollXp) y cansa (FATIGUE.treat).
// No toca el inventario (game.js gasta el remedio): devuelve los eventos o un texto de error.
// Grados, fase 5.2b: `base` = el remedio (ITEMS): su `treat` suma a la tirada (remedio fuerte +4); `cure: 'sure'` (elixir de flor
// de luna) cura sin tirada y sin XP (no puede fallar).
export function treatDisease(world, a, b, now, base = 'remedio_de_hierbas') {
  if (!isPlayer(world, b) || hasComponent(world, b, Ghost)) return 'Ahí no hay nadie a quien curar.';
  const s = Actor.stats[b], d = s.disease;
  if (!d) return a === b ? 'No estás enfermo.' : `${label(world, b)} no está enfermo.`;
  const it = ITEMS[base], sure = it.cure === 'sure', t = TRAITS[d.key];
  const roll = sure ? 0 : dnd.d20(), bonus = dnd.skillBonus(Actor.stats[a], gear(world, a), 'supervivencia') + (it.treat ?? 0), ok = sure || roll + bonus >= t.dc;
  const events = [], ev = { type: 'treat', a, b, aName: label(world, a), bName: label(world, b), name: t.name, remedy: it.name, sure, roll, bonus, dc: t.dc, ok };
  events.push(ev);
  if (sure || (ok && ++d.streak >= t.cure)) {
    s.disease = null;
    ev.cured = true;
  }
  if (ok && !ev.cured) ev.left = t.cure - d.streak;
  if (!sure) trainSkill(world, a, 'supervivencia', dnd.rollXp(t.dc - bonus, ok), events);
  tire(world, a, FATIGUE.treat, events);
  world.dirtySelf.add(b);
  world.dirty.add(b);
  return events;
}
// Granja silvestre, fase 1: Agricultura (+ la mejor azada que lleve) contra `dc`; entrena (rollXp) y devuelve la tirada.
const farmBonus = (world, eid) => dnd.skillBonus(Actor.stats[eid], gear(world, eid), 'agricultura') + (bestTool(Inventory.items[eid], 'azada')?.toolBonus ?? 0);
export function farmCheck(world, eid, dc, events) {
  const bonus = farmBonus(world, eid), roll = dnd.d20(), ok = roll + bonus >= dc;
  trainSkill(world, eid, 'agricultura', dnd.rollXp(dc - bonus, ok), events);
  return { roll, bonus, dc, ok };
}
// Agricultura (supervivencia y agricultura, fase 3): cosechar el cultivo maduro `crop` ({kind, care, off, irrigated}) en (x, y).
// d20 + Agricultura + cuidados (careBonus; granja silvestre, fase 1) contra su CD (+OFF_BIOME_DC fuera de su bioma; como Oficio
// (granjero) de D&D 3.5): si sale, todo lo que da (`qty` y `seeds`); si no, la mitad (mínimo 1) y una semilla.
// Entrena Agricultura (rollXp) y cansa. No toca el inventario ni los cultivos (game.js): devuelve los eventos; el primero es
// `reap` con lo que da (`qty`, `seeds`).
export function reapCrop(world, eid, crop, x, y) {
  const c = CROPS[crop.kind], bonus = farmBonus(world, eid) + careBonus(crop), dc = c.dc + (crop.off ? OFF_BIOME_DC : 0);
  const roll = dnd.d20(), ok = roll + bonus >= dc;
  const qty = ok ? c.qty + dnd.featSum(Actor.stats[eid], 'yield', 'agricultura') : Math.max(1, Math.floor(c.qty / 2)), seeds = ok ? c.seeds : Math.min(1, c.seeds);
  const extra = Object.entries(c.extra ?? {}).map(([b, n]) => itemName(b, n)).join(', ') || null;
  const events = [{ type: 'reap', a: eid, aName: label(world, eid), name: c.name, item: c.item, seed: c.seed, qty, seeds, extra, roll, bonus, dc, ok, at: [x, y], private: true }];
  trainSkill(world, eid, 'agricultura', dnd.rollXp(dc - bonus, ok), events);
  tire(world, eid, FATIGUE.reap, events);
  return events;
}

// Daño de característica a un jugador (devuelve el aplicado; Con 0 = muerte) o, a una criatura, PG.
function harmAbility(world, e, ab, n, killer, now, events) {
  if (!isPlayer(world, e)) return damage(world, e, n, killer, now, events), n;
  const s = Actor.stats[e], applied = dnd.damageAbility(s, ab, n);
  world.dirtySelf.add(e);
  world.dirty.add(e);
  if (dnd.eff(s, 'con') <= 0) kill(world, e, killer, events);
  else if (s.hp <= 0 && !hasComponent(world, e, Dying)) {
    setDying(world, e, now);
    events.push({ type: 'down', b: e, bName: label(world, e), hp: s.hp });
  }
  return applied;
}

// Condiciones por asalto: derribado (se levanta), agarrado (quien agarra repite su daño; si muere o se aleja,
// suelta) y bajo el agua (gasta aire; sin aire, Con contra CD 10 + asaltos o 1d6 de daño).
export function conditionSystem(world, now) {
  const events = [];
  for (const e of [...query(world, [Rage])]) { // G4a2: termina la furia: pierde los PG temporales y queda fatigado
    if (!Rage.until[e] || now < Rage.until[e]) continue;
    Rage.until[e] = 0;
    if (!targetable(world, e)) continue;
    Actor.stats[e].hp = Math.max(1, Actor.stats[e].hp - Rage.hp[e]);
    Rage.hp[e] = 0;
    tire(world, e, TRAITS.furia.fatigue, events);
    world.dirty.add(e);
    events.push({ type: 'rageEnd', a: e, aName: label(world, e) });
  }
  for (const e of [...query(world, [Paralyzed])]) { // G4b2: se le pasa la parálisis
    if (now < Paralyzed.until[e]) continue;
    removeComponent(world, e, Paralyzed);
    world.dirty.add(e);
    world.dirtySelf.add(e);
    if (targetable(world, e)) events.push({ type: 'paralyzeEnd', a: e, aName: label(world, e) });
  }
  for (const e of [...query(world, [Prone])]) {
    if (now < Prone.until[e]) continue;
    removeComponent(world, e, Prone);
    world.dirty.add(e);
    world.dirtySelf.add(e);
  }
  for (const e of [...query(world, [Grappled])]) {
    const by = Grappled.by[e];
    if (!targetable(world, e) || !entityExists(world, by) || !canAct(world, by) || dist(e, by) > 1) {
      release(world, e, events, entityExists(world, by) ? 'released' : null);
      continue;
    }
    if (now < Grappled.nextCrush[e]) continue;
    Grappled.nextCrush[e] = now + dnd.ROUND_MS;
    if (hasTrait(traitsOf(world, by) ?? {}, 'arrastrar')) dragUnder(world, by, e, now, events); // G4d3: el cocodrilo la hunde
    const dmg = Math.max(1, dnd.roll(profile(world, by).dmg));
    Actor.lastFight[e] = Actor.lastFight[by] = now;
    events.push({ type: 'crush', a: by, b: e, aName: label(world, by), bName: label(world, e), dmg });
    damage(world, e, dmg, by, now, events);
  }
  // Grados, fase 5.2b: la presa de una trampa intenta soltarse cada SNARE_ESCAPE_MS: lo mejor entre zafarse (slipBonus) contra
  // la CD de la trampa y romperla (burstBonus) contra esa CD + SNARE_BURST; si la trampa ya no está, queda libre.
  for (const e of [...query(world, [Snared])]) {
    const tr = world.traps?.get(key(Snared.x[e], Snared.y[e]));
    if (tr && now < Snared.next[e]) continue;
    Snared.next[e] = now + SNARE_ESCAPE_MS;
    const slip = slipBonus(world, e), fue = burstBonus(world, e), base = tr ? TRAPS[tr.kind].dc : 0;
    const burst = fue - SNARE_BURST > slip, roll = tr ? dnd.d20() : 0, bonus = burst ? fue : slip, dc = burst ? base + SNARE_BURST : base;
    if (tr && roll + bonus < dc) continue;
    removeComponent(world, e, Snared);
    world.dirty.add(e);
    if (tr) events.push({ type: 'snareFree', a: e, aName: label(world, e), trap: TRAPS[tr.kind].item, burst, roll, bonus, dc, at: [Position.x[e], Position.y[e]] });
  }
  // Guaridas, G3a: quien cayó en un foso. Sin foso (lo taparon o lo desarmaron) o fuera de él, queda libre; una criatura intenta
  // trepar cada PIT_CLIMB_MS (un jugador, al moverse: climbOut desde tryStep).
  // G3b2: se le pasa la borrachera (componente Drunk de una criatura; los jugadores usan stats.drunk en needsSystem).
  for (const e of [...query(world, [Drunk])]) {
    if (now < Drunk.until[e]) continue;
    removeComponent(world, e, Drunk);
    world.dirty.add(e);
  }
  for (const e of [...query(world, [Pitted])]) {
    if (!world.pits.has(key(Pitted.x[e], Pitted.y[e])) || Position.x[e] !== Pitted.x[e] || Position.y[e] !== Pitted.y[e]) unpit(world, e);
    else if (!isPlayer(world, e)) climbOut(world, e, now, events);
  }
  for (const e of [...query(world, [Underwater])]) {
    if (!inWater(world, e) || !targetable(world, e)) {
      removeComponent(world, e, Underwater);
      world.dirty.add(e);
      world.dirtySelf.add(e);
      continue;
    }
    if (now < Underwater.next[e]) continue;
    Underwater.next[e] = now + dnd.ROUND_MS;
    world.dirtySelf.add(e);
    if (Underwater.air[e] > 0) {
      Underwater.air[e]--;
      continue;
    }
    const roll = dnd.d20(), bonus = conMod(world, e), dc = 10 + Underwater.extra[e]++; // G4d3: también una criatura hundida
    if (roll + bonus >= dc) continue;
    const dmg = dnd.roll('1d6');
    events.push({ type: 'drown', a: e, aName: label(world, e), dmg, roll, bonus, dc });
    damage(world, e, dmg, -1, now, events);
  }
  return events;
}

// Venenos y enfermedades de los jugadores (cada segundo): salvación secundaria del veneno, días de la fiebre y
// curación del daño de característica (1 punto por día de juego, ABILITY_HEAL_FIRE veces más rápido descansando
// junto a la fogata).
export function toxinSystem(world, now) {
  const events = [];
  if (now < (world.toxinAt ?? 0)) return events;
  world.toxinAt = now + 1000;
  // G4d1: la segunda tirada del veneno de las criaturas (componente Poisoned).
  for (const e of [...query(world, [Poisoned])]) {
    if (now < Poisoned.at[e]) continue;
    const t = POISONS[Poisoned.kind[e]];
    removeComponent(world, e, Poisoned);
    if (t && targetable(world, e) && dnd.d20() + fortOf(world, e) < t.dc) harmAbility(world, e, t.ab, dnd.roll(t.dmg2), -1, now, events);
  }
  for (const e of query(world, [Player, Actor])) {
    if (hasComponent(world, e, Ghost)) continue;
    const s = Actor.stats[e];
    if (s.poison && now >= s.poison.at) {
      const p = s.poison, roll = dnd.d20(), bonus = poisonFort(world, e, now), saved = roll + bonus >= p.dc;
      s.poison = null;
      const ev = { type: 'poison2', b: e, roll, bonus, dc: p.dc, saved, ab: p.ab, dmg: 0, private: true };
      events.push(ev);
      if (!saved) ev.dmg = harmAbility(world, e, p.ab, dnd.roll(p.dmg), -1, now, events);
      world.dirtySelf.add(e);
      world.dirty.add(e);
    }
    if (s.disease && now >= s.disease.next && targetable(world, e)) {
      const t = TRAITS[s.disease.key], roll = dnd.d20(), bonus = fortOf(world, e), saved = roll + bonus >= t.dc;
      s.disease.next = now + DAY_MS;
      const ev = { type: 'disease', b: e, name: t.name, roll, bonus, dc: t.dc, saved, lost: [], private: true };
      events.push(ev);
      if (saved && ++s.disease.streak >= t.cure) {
        s.disease = null;
        ev.cured = true;
      } else if (!saved) {
        s.disease.streak = 0;
        for (const ab of t.abs) ev.lost.push([ab, harmAbility(world, e, ab, dnd.roll(t.dmg), -1, now, events)]);
      }
      world.dirtySelf.add(e);
      world.dirty.add(e);
    }
    const damaged = Object.keys(s.abDamage ?? {});
    if (!damaged.length) {
      s.abHealAt = 0;
      continue;
    }
    const every = DAY_MS / (hasComponent(world, e, Resting) ? ABILITY_HEAL_FIRE : 1);
    if (needy(s)) { // supervivencia, fase 1: con hambre o sed no se recupera (la cuenta vuelve a empezar al comer y beber)
      s.abHealAt = 0;
      continue;
    }
    if (!s.abHealAt) s.abHealAt = now + every;
    if (now < s.abHealAt) continue;
    s.abHealAt = now + every;
    for (const ab of damaged) dnd.healAbility(s, ab, 1);
    events.push({ type: 'abilityHeal', b: e, abs: damaged, private: true });
    world.dirtySelf.add(e);
  }
  return events;
}

// ---------- Movimiento ----------
const TICK_MS = 100;    // el tick de game.js: un paso más rápido que esto necesita varios pasos por tick
const MAX_STEPS = 3;    // pasos como mucho por tick y entidad

// Encola un paso (1 pendiente como máximo, 2 corriendo: así al soltar la tecla se para enseguida).
export function enqueueMove(world, eid, dx, dy) {
  if (!hasComponent(world, eid, MoveIntent)) {
    addComponent(world, eid, MoveIntent);
    MoveIntent.queue[eid] = [];
  }
  const max = hasComponent(world, eid, Running) ? 2 : 1;
  if (MoveIntent.queue[eid].length < max) MoveIntent.queue[eid].push([dx, dy]);
}

// Milisegundos por casilla: velocidad del perfil, ×2 en sigilo, ÷ multiplicador corriendo.
function msPerStep(world, eid) {
  // Montado (fase 4): va a la velocidad de su montura (que corre ×4 si galopa).
  if (hasComponent(world, eid, Mounted)) return dnd.msPerTile(profile(world, Mounted.mount[eid]).speed) / (hasComponent(world, eid, Running) ? 4 : 1);
  // Conduciendo (fase 3): al paso del animal enganchado (que galopa ×4 si el conductor corre).
  if (hasComponent(world, eid, Driving)) {
    const a = Vehicle.by[Driving.vehicle[eid]];
    return (a >= 0 && entityExists(world, a) && hasComponent(world, a, Creature) ? msPerStep(world, a) : dnd.ROUND_MS) / (hasComponent(world, eid, Running) ? 4 : 1);
  }
  if (hasComponent(world, eid, Aboard)) { // embarcaciones: la velocidad de la embarcación, más la maña del remero (Marinero)
    const m = mainOf(Aboard.piece[eid]), k = VEHICLES[Vehicle.kind[m]] ?? {};
    const aid = rowHelpers(world, m, eid).reduce((t, d) => t + helperAid(d), 0); // los pasajeros que reman con él
    const ms = dnd.msPerTile((k.speed ?? 15) + Math.min(HELM_SPEED, dnd.ranks(Actor.stats[eid], 'marinero')) + Math.min(AID_SPEED_MAX, AID_SPEED * aid)) * (rowTier(world, eid, m) ? 4 / 3 : 1);
    return ms / (hasComponent(world, eid, Running) ? 2 : 1) / dnd.featMult(Actor.stats[eid], 'boat', 'speed'); // remar a toda fuerza (cansa como correr); Buen rumbo (dotes, D4)
  }
  // #14: una criatura en el agua con velocidad de nado (`speed.swim` de su ficha) va a esa velocidad (cansada, a la mitad).
  const sp = profile(world, eid).speed, swim = hasComponent(world, eid, Creature) && inWater(world, eid) && CREATURES[Actor.stats[eid].kind]?.speed?.swim;
  let ms = dnd.msPerTile(swim ? swim * sp / CREATURES[Actor.stats[eid].kind].speed.land : sp);
  if (hasComponent(world, eid, Sneaking) && !(isPlayer(world, eid) && dnd.featSum(Actor.stats[eid], 'move', 'sneak'))) ms *= 2; // Paso sigiloso (dotes, D3)
  if (hasComponent(world, eid, Creature) && towTier(world, eid)) ms *= 4 / 3; // vehículos: un animal con carga media o pesada, a ¾ (3.5)
  if (hasComponent(world, eid, Running)) {
    ms /= hasComponent(world, eid, Creature) ? 4 : hasComponent(world, eid, Sprinting) ? SPRINT_MULT : dnd.runMultiplier(Actor.stats[eid], gear(world, eid)); // Sprint (dotes, D3)
  }
  return ms;
}

// Vehículos, fase 3: un paso del conductor de una carreta = un paso del animal enganchado en esa dirección (la carreta lo sigue y
// el conductor va en el pescante). Sin animal, agotado o contra algo, no avanza (choque = detenerse; sin daño por ahora).
function driveStep(world, eid, dx, dy, now, events) {
  const v = Driving.vehicle[eid], a = entityExists(world, v) && hasComponent(world, v, Vehicle) ? Vehicle.by[v] : -1;
  if (a < 0 || !entityExists(world, a) || !hasComponent(world, a, Creature) || grabbed(world, a) !== v) {
    Actor.nextMove[eid] = now + dnd.ROUND_MS; // un aviso por asalto
    events.push({ type: 'driveStuck', a: eid, what: Look.name[v], private: true });
    return false;
  }
  if (!canAct(world, a) || fatigueState(Actor.stats[a]) === 2) { // el instinto manda: exhausto, no tira
    Actor.nextMove[eid] = now + dnd.ROUND_MS;
    events.push({ type: 'driveStuck', a: eid, what: Look.name[v], bName: label(world, a), tired: true, private: true });
    return false;
  }
  const stuck = (why) => {
    Actor.nextMove[eid] = now + dnd.ROUND_MS; // un aviso por asalto
    events.push({ type: 'driveStuck', a: eid, what: Look.name[v], bName: label(world, a), [why]: true, private: true });
    return false;
  };
  if (!canPull(pullCap(world, a), haulLb(world, v))) return stuck('heavy');
  // Contra alguien, su propia carreta o lo que no se pisa: se detiene (sin atacar).
  if (isOccupied(world, Position.x[a] + dx, Position.y[a] + dy) || !canEnter(world, a, Position.x[a] + dx, Position.y[a] + dy)) return stuck('blocked');
  vacate(world, eid);
  const ok = tryStep(world, a, dx, dy, now, events); // mueve al animal, la carreta y al conductor (en el bloque del vehículo)
  if (hasComponent(world, eid, Collider)) occupy(world, eid);
  if (!ok) return stuck('blocked');
  world.dirty.add(a); // el animal no pasa por movementSystem (lo mueve el conductor): marcarlo para reenviarlo
  stopWork(world, eid, events);
  stopRest(world, eid, events);
  const ms = msPerStep(world, eid), base = ms < TICK_MS ? Math.max(Actor.nextMove[eid], now - TICK_MS) : now;
  Actor.nextMove[eid] = base + ms;
  Actor.lastMove[eid] = now;
  return true;
}

// Subir al pescante de la carreta en (x+dx, y+dy) (tú, al lado del pescante: la pieza de adelante) o, si ya conduces, bajar.
// Montar contra DRIVE_DC (falla = pierdes el asalto; entrena). Arriba, el pescante deja de ocupar casilla y tú vas encima.
// Cualquiera conduce cualquiera (decisión del usuario). Devuelve eventos o un texto de error.
export function drive(world, eid, dx, dy, now) {
  if (hasComponent(world, eid, Driving)) return undrive(world, eid);
  if (hasComponent(world, eid, Mounted)) return 'Montado no puedes subir al pescante: bájate primero.';
  if (hasComponent(world, eid, Aboard)) return 'Vas a bordo: bájate primero (G).';
  if (hasComponent(world, eid, Grabbing)) return 'Suelta primero lo que empujas (G).';
  if (hasComponent(world, eid, Running)) return 'Estás corriendo: pulsa R para parar.';
  const v = vehicleIn(world, Position.x[eid] + dx, Position.y[eid] + dy);
  if (v < 0 || !VEHICLES[Vehicle.kind[v]].drive) return 'Ahí no hay ninguna carreta.';
  if (Vehicle.driver[v] >= 0 && entityExists(world, Vehicle.driver[v])) return `Ya la conduce ${label(world, Vehicle.driver[v])}.`;
  if (dist(eid, v) > 1) return 'Tienes que estar al lado del pescante (la parte de adelante de la carreta).';
  if (now < Actor.nextAttack[eid]) return 'Todavía te estás recuperando de tu última acción.';
  Actor.nextAttack[eid] = now + dnd.ROUND_MS;
  const events = [], { roll, bonus, ok, take10 } = skillCheck(world, eid, 'montar', DRIVE_DC, now);
  stopWork(world, eid, events);
  trainSkill(world, eid, 'montar', dnd.rollXp(DRIVE_DC - bonus, ok), events);
  events.unshift({ type: ok ? 'drive' : 'driveFail', a: eid, aName: label(world, eid), what: Look.name[v], roll, bonus, dc: DRIVE_DC, take10,
    hitched: Vehicle.by[v] >= 0 && entityExists(world, Vehicle.by[v]) });
  if (!ok) return events;
  seatDriver(world, eid, v);
  return events;
}
// Sienta a eid en el pescante de v (sin tirada): el pescante deja de ocupar su casilla y la ocupa eid. La usan drive y joinPlayer.
export function seatDriver(world, eid, v) {
  vacate(world, eid);
  vacate(world, v);
  removeComponent(world, v, Collider);
  Position.x[eid] = Position.x[v];
  Position.y[eid] = Position.y[v];
  if (hasComponent(world, eid, Collider)) occupy(world, eid);
  addComponent(world, eid, Driving);
  Driving.vehicle[eid] = v;
  Vehicle.driver[v] = eid;
  world.dirty.add(v);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}

// Bajar (o caerse: fall) del pescante: a una casilla libre al lado; el pescante vuelve a ocupar la suya. Cayéndose, derribado.
// La llaman drive, la muerte, caer, teleport, salir y destroyEntity. stay (salir del juego): no se mueve; se guarda en el pescante
// y, al volver, joinPlayer lo sienta de nuevo si sigue libre.
export function undrive(world, eid, events = [], fall = false, stay = false) {
  if (!hasComponent(world, eid, Driving)) return events;
  const v = Driving.vehicle[eid];
  removeComponent(world, eid, Driving);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  if (!entityExists(world, v) || !hasComponent(world, v, Vehicle) || Vehicle.driver[v] !== eid) return events;
  Vehicle.driver[v] = -1;
  if (stay) {
    vacate(world, eid);
    addComponent(world, v, Collider);
    occupy(world, v);
    world.dirty.add(v);
    return events;
  }
  const spot = freeTileNear(world, Position.x[eid], Position.y[eid], 4);
  if (spot) {
    vacate(world, eid);
    Position.x[eid] = spot.x;
    Position.y[eid] = spot.y;
    if (hasComponent(world, eid, Collider)) occupy(world, eid);
  }
  addComponent(world, v, Collider);
  if (spot) occupy(world, v); // sin sitio (raro), el pescante queda bajo quien estaba encima
  world.dirty.add(v);
  if (fall && hasComponent(world, eid, Actor) && !hasComponent(world, eid, Ghost)) {
    addComponent(world, eid, Prone);
    Prone.until[eid] = Date.now() + dnd.ROUND_MS;
  }
  events.push({ type: 'undrive', a: eid, aName: label(world, eid), what: Look.name[v], fall });
  return events;
}

// ---------- Embarcaciones (rules/vehicles.js: boat) ----------
// ¿Empuña un remo? (decisión del usuario: hay que llevarlo equipado para remar)
export const heldOar = (world, eid) => !!Inventory.items[eid]?.some((i) => i.equipped && ITEMS[i.base]?.oar);
// Los de a bordo de m que no son el remero, y los que además ayudan a remar (remo empuñado, pueden actuar y no están agotados).
const crewOf = (world, m, rower) => piecesOf(world, m).map((q) => seatOf(world, q)).filter((d) => d >= 0 && d !== rower && hasComponent(world, d, Aboard));
const rowHelpers = (world, m, rower) => crewOf(world, m, rower).filter((d) => heldOar(world, d) && canAct(world, d) && fatigueState(Actor.stats[d]) < 2);
// Cuánto ayuda a remar d: según su Fuerza y su Marinero (aidOf).
const helperAid = (d) => aidOf(dnd.mod(dnd.eff(Actor.stats[d], 'fue')), dnd.ranks(Actor.stats[d], 'marinero'));
// Qué tan cargada va la embarcación m para el remero (pullTier: 0–3, como empujar un vehículo).
const rowTier = (world, eid, m) => pullTier(pullCap(world, eid), haulLb(world, m));

// Subir a la pieza de la embarcación en (x+dx, y+dy) (vecina, sin nadie sentado; desde tierra o nadando) o, si ya vas a bordo,
// bajar. Con la embarcación en el agua, Marinero contra BOARD_DC (tomar 10 fuera de peligro; falla = pierdes el asalto). En la
// proa (la pieza principal) remas; en las demás vas de pasajero. Cualquiera sube a cualquiera (el trabajo es libre).
// Devuelve eventos o un texto de error.
export function board(world, eid, dx, dy, now) {
  if (hasComponent(world, eid, Aboard)) return unboard(world, eid);
  if (hasComponent(world, eid, Mounted)) return 'Montado no puedes subir a bordo: bájate primero.';
  if (hasComponent(world, eid, Grabbing)) return 'Suelta primero lo que llevas (G).';
  if (hasComponent(world, eid, Driving)) return 'Vas en el pescante: bájate primero (G).';
  if (hasComponent(world, eid, Underwater)) return 'Estás bajo el agua: sal a la superficie primero.';
  if (Math.max(Math.abs(dx), Math.abs(dy)) !== 1) return 'Elige la casilla vecina donde está la embarcación.';
  const x = Position.x[eid] + dx, y = Position.y[eid] + dy, o = world.occupancy.get(key(x, y));
  if (o !== undefined && hasComponent(world, o, Aboard)) return `Ahí ya va sentado ${label(world, o)}: sube por otra parte.`;
  if (o === undefined || !hasComponent(world, o, Vehicle) || !VEHICLES[Vehicle.kind[o]]?.boat) return 'Ahí no hay ninguna embarcación.';
  const m = mainOf(o), k = VEHICLES[Vehicle.kind[m]];
  if (Vehicle.by[m] >= 0 && entityExists(world, Vehicle.by[m])) return `La sujeta ${label(world, Vehicle.by[m])}: que la suelte primero.`;
  if (now < Actor.nextAttack[eid]) return 'Todavía te estás recuperando de tu última acción.';
  Actor.nextAttack[eid] = now + dnd.ROUND_MS;
  const events = [], afloat = WATER[tileAt(x, y)] !== undefined, r = afloat ? skillCheck(world, eid, 'marinero', BOARD_DC, now) : null;
  if (r) trainSkill(world, eid, 'marinero', dnd.rollXp(BOARD_DC - r.bonus, r.ok), events);
  stopWork(world, eid, events);
  stopRest(world, eid, events);
  tire(world, eid, FATIGUE.row, events); // toda acción cansa
  events.unshift({ type: r && !r.ok ? 'boardFail' : 'board', a: eid, aName: label(world, eid), what: Look.name[m], art: k.art, rower: o === m,
    oar: heldOar(world, eid), ...(r ? { roll: r.roll, bonus: r.bonus, dc: BOARD_DC, take10: r.take10 } : {}) });
  if (r && !r.ok) return events;
  removeComponent(world, eid, Running);
  if (hasComponent(world, eid, MoveIntent)) MoveIntent.queue[eid].length = 0;
  sit(world, eid, o);
  return events;
}
// Sienta a eid en la pieza o (sin tirada): la pieza deja de ocupar su casilla y la ocupa eid. La usan board y joinPlayer (volver a
// entrar al juego en el asiento donde se salió).
export function sit(world, eid, o) {
  vacate(world, eid);
  vacate(world, o);
  removeComponent(world, o, Collider); // como el pescante: la ocupa quien va sentado
  Position.x[eid] = Position.x[o];
  Position.y[eid] = Position.y[o];
  if (hasComponent(world, eid, Collider)) occupy(world, eid);
  addComponent(world, eid, Aboard);
  Aboard.piece[eid] = o;
  Vehicle.driver[o] = eid;
  world.dirty.add(o);
  world.dirty.add(mainOf(o));
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}
// El asiento libre en (x, y), o −1: una pieza de embarcación o el pescante de una carreta sin nadie sentado. Para volver a entrar
// al juego donde se salió (joinPlayer: `sit` en la embarcación, `seatDriver` en el pescante).
export function freeSeatAt(world, x, y) {
  const o = world.occupancy.get(key(x, y)), k = o !== undefined && hasComponent(world, o, Vehicle) ? VEHICLES[Vehicle.kind[o]] : null;
  return k && Vehicle.driver[o] < 0 && (k.boat || (k.drive && Vehicle.head[o] < 0)) ? o : -1;
}

// Bajar de la embarcación (o caerse: fall, al volcar o caer moribundo) a una casilla libre al lado: tierra si hay a un paso; si no,
// el agua (se sigue nadando). La pieza vuelve a ocupar su casilla. La llaman board, volcar, la muerte, teleport y destroyEntity.
// stay (salir del juego): no se mueve; se guarda en su asiento y, al volver, joinPlayer lo sienta de nuevo si sigue libre.
export function unboard(world, eid, events = [], fall = false, stay = false) {
  if (!hasComponent(world, eid, Aboard)) return events;
  const p = Aboard.piece[eid];
  removeComponent(world, eid, Aboard);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  if (!entityExists(world, p) || !hasComponent(world, p, Vehicle) || Vehicle.driver[p] !== eid) return events;
  Vehicle.driver[p] = -1;
  const x = Position.x[eid], y = Position.y[eid], wet = (tx, ty) => isWalkable(tx, ty) || WATER[tileAt(tx, ty)] !== undefined;
  if (stay) { // la pieza vuelve a ocupar su casilla; el jugador sale del mundo ahí mismo
    vacate(world, eid);
    addComponent(world, p, Collider);
    occupy(world, p);
    world.dirty.add(p);
    return events;
  }
  const spot = (!fall && freeTileNear(world, x, y, 1)) || freeTileNear(world, x, y, fall ? 1 : 2, wet);
  if (spot) {
    vacate(world, eid);
    Position.x[eid] = spot.x;
    Position.y[eid] = spot.y;
    if (hasComponent(world, eid, Collider)) occupy(world, eid);
  }
  addComponent(world, p, Collider);
  if (spot) occupy(world, p); // sin sitio (raro), la pieza queda bajo quien iba sentado
  world.dirty.add(p);
  world.dirty.add(mainOf(p));
  const m = mainOf(p);
  events.push({ type: 'unboard', a: eid, aName: label(world, eid), what: Look.name[m], art: VEHICLES[Vehicle.kind[m]]?.art ?? 'la', fall,
    swim: !!spot && WATER[tileAt(spot.x, spot.y)] !== undefined });
  return events;
}

// Volcar la embarcación m: todos al agua (la carga queda en ella, que sigue a flote).
function capsize(world, m, events) {
  events.push({ type: 'capsize', a: seatOf(world, m), what: Look.name[m], art: VEHICLES[Vehicle.kind[m]].art, at: [Position.x[m], Position.y[m]] });
  for (const q of piecesOf(world, m)) if (seatOf(world, q) >= 0 && hasComponent(world, seatOf(world, q), Aboard)) unboard(world, seatOf(world, q), events, true);
}

// Un paso remando: las direcciones del que va en la proa mueven la proa y las demás piezas la siguen en fila (con quien va
// sentado en ellas). Hace falta el remo empuñado y agua delante (contra la orilla o algo, se detiene; hacia atrás, hay que girar).
// Fuerza contra la corriente (ROW_DC) y Marinero contra el oleaje (HELM_DC, peor con mal tiempo; fallar por CAPSIZE_BY la vuelca).
// Un pasajero no rema. Devuelve true si avanzó.
function rowStep(world, eid, dx, dy, now, events) {
  const p = Aboard.piece[eid], m = mainOf(p), k = VEHICLES[Vehicle.kind[m]];
  const stuck = (why, extra = {}) => {
    Actor.nextMove[eid] = now + dnd.ROUND_MS; // un aviso por asalto mientras insiste
    events.push({ type: 'rowStuck', a: eid, what: Look.name[m], art: k.art, [why]: true, ...extra, private: true });
    return false;
  };
  if (!entityExists(world, p) || !canAct(world, eid) || hasComponent(world, eid, Prone)) return false;
  if (p !== m) return stuck('seat');
  if (!heldOar(world, eid)) return stuck('oar');
  if (Vehicle.by[m] >= 0 && entityExists(world, Vehicle.by[m])) return stuck('held', { bName: label(world, Vehicle.by[m]) });
  if (fatigueState(Actor.stats[eid]) === 2) return stuck('tired');
  const nx = Position.x[m] + dx, ny = Position.y[m] + dy, t = tileAt(nx, ny);
  if (WATER[t] === undefined) return stuck('land');
  if (isOccupied(world, nx, ny)) return stuck('blocked'); // alguien, otra embarcación o su propia fila (hay que girar)
  if (!canPull(pullCap(world, eid), haulLb(world, m))) return stuck('heavy');
  // Remar (o intentarlo) cansa; la carga, más despacio (msPerStep). Remero (dotes, D4) ahorra la mitad, a cada uno la suya.
  const rowTire = (e) => FATIGUE.row * (1 - Math.min(1, dnd.featSum(Actor.stats[e], 'tire', 'row')));
  tire(world, eid, rowTire(eid), events);
  const helpers = rowHelpers(world, m, eid), aid = helpers.reduce((t, d) => t + helperAid(d), 0);
  for (const d of helpers) tire(world, d, rowTire(d), events); // ayudar a remar también cansa
  const cur = ROW_DC[t] ?? 0; // la corriente: prueba de Fuerza (característica: sin XP) + lo que ayudan los demás
  if (cur) {
    const roll = dnd.d20(), bonus = dnd.mod(dnd.eff(Actor.stats[eid], 'fue')) + aid;
    if (roll + bonus < cur) return stuck('current', { roll, bonus, dc: cur, aid });
  }
  const sky = weatherAt(world, nx, ny, now), helm = (HELM_DC[t] ?? 0) + (sky === 'lluvia' || sky === 'nieve' ? BAD_WEATHER : 0);
  if (helm) { // el oleaje: Marinero (tomar 10 fuera de peligro)
    const r = skillCheck(world, eid, 'marinero', helm, now);
    trainSkill(world, eid, 'marinero', dnd.rollXp(helm - r.bonus, r.ok), events);
    for (const d of crewOf(world, m, eid)) { // los demás aprenden mirando (pedido del usuario), con su propio bonificador
      const b = dnd.skillBonus(Actor.stats[d], gear(world, d), 'marinero');
      trainSkill(world, d, 'marinero', Math.floor(dnd.rollXp(helm - b, r.ok) * PASSIVE_XP), events);
    }
    if (!r.ok && helm - (r.roll + r.bonus) >= CAPSIZE_BY && !dnd.featSum(Actor.stats[eid], 'boat', 'steady')) return capsize(world, m, events), false; // Lobo de mar (dotes, D4)
    if (!r.ok) return stuck('waves', { roll: r.roll, bonus: r.bonus, dc: helm });
  }
  followChain(world, m, nx, ny);
  stopWork(world, eid, events);
  stopRest(world, eid, events);
  const ms = msPerStep(world, eid), base = ms < TICK_MS ? Math.max(Actor.nextMove[eid], now - TICK_MS) : now;
  Actor.nextMove[eid] = base + ms;
  Actor.lastMove[eid] = now;
  return true;
}

// Un paso: false si no se pudo (bloqueado, ocupado → choque, moribundo).
function tryStep(world, eid, dx, dy, now, events) {
  const actor = hasComponent(world, eid, Actor);
  if (hasComponent(world, eid, Paralyzed)) return false; // G4b2: paralizado, ni un paso
  // G4c (#110): envuelto en un capullo, moverse es intentar salir (las criaturas, en cocoonSystem).
  if (hasComponent(world, eid, Cocooned)) return !hasComponent(world, eid, Dying) && escapeCocoon(world, eid, now, events), false;
  // G4b2, rasgo `lento` (el zombi): en el asalto en que atacó no se mueve.
  if (!isPlayer(world, eid) && now < Actor.nextAttack[eid] && hasTrait(traitsOf(world, eid) ?? {}, 'lento')) return false;
  const nx = Position.x[eid] + dx, ny = Position.y[eid] + dy;
  // Puerta cerrada (industria, fase 2): un jugador que choca contra ella la abre (game.js cambia el tile); las criaturas no.
  // Preso (ciudad, fase 4): empujar la reja o la puerta de la celda es intentar fugarse (una tirada por asalto).
  if (hasComponent(world, eid, Jailed) && !cellSet().has(key(nx, ny))) return breakOut(world, eid, now, events, nx, ny), false;
  if (hasComponent(world, eid, Aboard)) return rowStep(world, eid, dx, dy, now, events); // embarcaciones: remar (o ir de pasajero)
  const door = TILES[tileAt(nx, ny)];
  if (door?.door && !door.walkable && (isPlayer(world, eid) || opensDoors(world, eid)) && canAct(world, eid) && !hasComponent(world, eid, Prone)
    && !hasComponent(world, eid, Grappled) && !hasComponent(world, eid, Entangled)) {
    // Cerrajería: con cerradura, solo la abre quien lleva su llave (la gente de la ciudad abre las suyas).
    if (isPlayer(world, eid) && !opensLock(world, eid, nx, ny)) events.push({ type: 'locked', a: eid, x: nx, y: ny, what: door.name, at: [nx, ny], private: true });
    else events.push({ type: 'door', a: eid, x: nx, y: ny, into: door.door, private: true });
    Actor.nextMove[eid] = now + msPerStep(world, eid);
    return false;
  }
  if (hasComponent(world, eid, Driving)) return driveStep(world, eid, dx, dy, now, events); // fase 3: mueve al animal
  const mount = hasComponent(world, eid, Mounted) ? Mounted.mount[eid] : -1; // montado: decide por dónde puede ir la montura
  // Nadar o trepar desactivado (tecla "): avisa y no gasta el paso.
  const off = mount < 0 && isPlayer(world, eid) && !hasComponent(world, eid, Ghost) && !hasComponent(world, eid, Grabbing)
    ? (WATER[tileAt(nx, ny)] !== undefined && !moveOn(world, eid, 'swim') ? 'nadar' : TREES.has(tileAt(nx, ny)) && !moveOn(world, eid, 'climb') ? 'trepar' : null) : null;
  if (off) return events.push({ type: 'moveOff', a: eid, what: off, private: true }), false;
  // Guaridas, G3a: en un foso, moverse es intentar trepar (un jugador; las criaturas lo intentan en conditionSystem).
  if (hasComponent(world, eid, Pitted)) return isPlayer(world, eid) && climbOut(world, eid, now, events), false;
  if (hasComponent(world, eid, Dying) || hasComponent(world, eid, Prone) || !canEnter(world, mount >= 0 ? mount : eid, nx, ny)) return false;
  if (hasComponent(world, eid, Grappled)) return escape(world, eid, now, events), false; // moverse = intentar soltarse
  if (hasComponent(world, eid, Entangled)) return escapeNet(world, eid, now, events), false; // enredado: intentar soltarse de la red
  if (actor && mount < 0 && TILES[tileAt(nx, ny)]?.web && !webStep(world, eid, nx, ny, now, events)) return false; // G4c: telaraña a la vista
  // Vehículos: lo que empuja se mueve con él (cartStep); su casilla no cuenta como choque.
  const move = cartStep(world, eid, nx, ny, dx, dy, now, events);
  if (move === null) return false;
  const cart = move === -1 ? -1 : move.v;
  const blocker = cart >= 0 && world.occupancy.get(key(nx, ny)) === cart ? undefined : world.occupancy.get(key(nx, ny)), ox = Position.x[eid], oy = Position.y[eid];
  // Mascotas: un jugador sin modo combate que choca contra la suya cambia de lugar con ella (no tapa pasillos).
  const pet = cart < 0 && blocker !== undefined && !hasComponent(world, blocker, Grabbing) && isPlayer(world, eid) && !hasComponent(world, eid, CombatMode) && hasComponent(world, blocker, Creature)
    && Creature.owner[blocker] === Player.charId[eid] && canAct(world, blocker) && canEnter(world, blocker, ox, oy) ? blocker : -1;
  if (!hasComponent(world, eid, Ghost) && blocker !== undefined && blocker !== eid && pet < 0) {
    if (actor) bump(world, eid, blocker, now, events);
    return false;
  }
  // Lazo: si al moverse el enlazado quedaría más lejos que la cuerda, hay que arrastrarlo (tirada enfrentada); si no sale, no avanza.
  const towed = world.lassos?.get(eid);
  if (towed !== undefined && Math.max(Math.abs(nx - Position.x[towed]), Math.abs(ny - Position.y[towed])) > LASSO_R && !drag(world, eid, towed, nx, ny, now, events)) {
    Actor.nextMove[eid] = now + msPerStep(world, eid) * 2;
    return false;
  }
  // Jugadores: entrar o moverse por el agua (o salir de debajo) tira Nadar; subir a un árbol, Trepar.
  const slow = isPlayer(world, eid) && !hasComponent(world, eid, Ghost) && mount < 0 ? moveCheck(world, eid, nx, ny, now, events) : 1;
  if (!slow) return false;
  const solid = hasComponent(world, eid, Collider);
  if (pet >= 0) vacate(world, pet);
  if (cart >= 0) vacate(world, cart);
  if (solid) vacate(world, eid);
  Position.x[eid] = nx;
  Position.y[eid] = ny;
  if (solid) occupy(world, eid);
  if (hasComponent(world, eid, Creature)) trapStep(world, eid, now, events); // grados, fase 5.2b: pisó una trampa
  if (world.pits.size && actor) { // guaridas, G3a: un foso oculto bajo los pies, o cerca (una tirada para verlo)
    pitStep(world, eid, now, events);
    if (isPlayer(world, eid)) pitNotice(world, eid, now, events);
  }
  if (!hasComponent(world, eid, Ghost)) footprint(world, eid, nx - dx, ny - dy, now); // grados, fase 5.2c: deja una huella donde estaba
  if (cart >= 0) { // lo agarrado, a la casilla de cartStep (después de que eid dejó la suya: tirar de él o acomodarse la ocupa)
    const cx = Position.x[cart], cy = Position.y[cart], veh = hasComponent(world, cart, Vehicle), t = veh ? Vehicle.tail[cart] : -1;
    if (hasComponent(world, cart, Pile)) world.piles.delete(key(cx, cy)); // un montón (fase 4): se lo busca por su casilla
    Position.x[cart] = move.x;
    Position.y[cart] = move.y;
    if (hasComponent(world, cart, Pile)) {
      world.piles.set(key(move.x, move.y), cart);
      events.push({ type: 'haulPile', a: eid, pile: cart, x: move.x, y: move.y }); // game.js mueve sus objetos en la DB
    }
    if (hasComponent(world, cart, Collider)) occupy(world, cart); // conducida, el pescante no ocupa: va el conductor encima
    world.dirty.add(cart); // se reenvía y game.js guarda su posición
    if (hasComponent(world, cart, Player)) world.dirtySelf.add(cart); // un jugador arrastrado (fase 4)
    const d = veh ? Vehicle.driver[cart] : -1; // el conductor va siempre sobre el pescante (fase 3)
    if (d >= 0 && entityExists(world, d) && hasComponent(world, d, Driving)) {
      vacate(world, d);
      Position.x[d] = move.x;
      Position.y[d] = move.y;
      if (hasComponent(world, d, Collider)) occupy(world, d);
      world.dirty.add(d);
    }
    if (t >= 0 && entityExists(world, t) && (cx !== move.x || cy !== move.y)) followChain(world, t, cx, cy); // la caja (o las piezas de atrás), en fila
  }
  if (pet >= 0) {
    Position.x[pet] = ox;
    Position.y[pet] = oy;
    occupy(world, pet);
    world.dirty.add(pet); // se reenvía a quien la ve
  }
  if (mount >= 0) { // la montura va debajo del jinete (sin Collider) y se cansa ella
    Position.x[mount] = nx;
    Position.y[mount] = ny;
    world.dirty.add(mount);
    tire(world, mount, FATIGUE.ride, events);
  }
  stopWork(world, eid, events); // moverse interrumpe el trabajo y el descanso
  stopRest(world, eid, events);
  if (actor) {
    // nextMove avanza desde su valor anterior para que el ritmo medio sea exacto aunque el paso dure menos que
    // un tick (corriendo); sin acumular crédito si estuvo quieto.
    const ms = msPerStep(world, eid) * slow;
    if (hasComponent(world, eid, Creature) && hasComponent(world, eid, Running)) Creature.chargedAt[eid] = now; // abalanzarse
    const base = ms < TICK_MS ? Math.max(Actor.nextMove[eid], now - TICK_MS) : now;
    Actor.nextMove[eid] = base + ms;
    Actor.lastMove[eid] = now;
    if (isPlayer(world, eid) && mount < 0) tire(world, eid, FATIGUE.carry[gear(world, eid).load], events); // cargar peso cansa (montado, carga la montura)
    else if (cart >= 0) tire(world, eid, FATIGUE.pull[Math.min(2, towTier(world, eid))], events); // vehículos: el animal que tira se cansa
  }
  return true;
}

// ---------- Sistemas ----------
// Ejecuta los pasos encolados que ya tocan (varios por tick si la velocidad lo pide), respetando las
// colisiones. Una criatura que corre pide el siguiente paso de persecución mientras le sobre tiempo.
// Devuelve { moved: eids que se movieron, events }.
export function movementSystem(world, now) {
  const moved = new Set(), events = [];
  for (const eid of [...query(world, [Position, MoveIntent])]) if (stepQueued(world, eid, now, events)) moved.add(eid);
  return { moved: [...moved], events };
}

// Los pasos encolados de eid que ya tocan (hasta MAX_STEPS). Devuelve si se movió. La usan movementSystem (tick) y
// el handler `move` de game.js, que da el paso al recibirlo si ya toca (rendimiento, issue #21).
export function stepQueued(world, eid, now, events) {
  if (!hasComponent(world, eid, MoveIntent)) return false;
  const actor = hasComponent(world, eid, Actor);
  const q = MoveIntent.queue[eid];
  let moved = false;
  for (let n = 0; n < MAX_STEPS && q.length; n++) {
    if (actor && now < Actor.nextMove[eid]) break;
    const [dx, dy] = q.shift();
    if (!tryStep(world, eid, dx, dy, now, events)) {
      q.length = 0;
      break;
    }
    moved = true;
    if (!q.length && hasComponent(world, eid, Creature) && hasComponent(world, eid, Running)) chase(world, eid);
  }
  if (!q.length) removeComponent(world, eid, MoveIntent);
  return moved;
}

// ---------- Ir y hacer (mirar → Enter a distancia) ----------
// Un jugador camina solo (A* de path.js) hasta quedar a [min, max] casillas de una casilla o de una entidad que sigue, y al
// llegar emite `arrive` con el mensaje de la acción (`then` + dx, dy calculados entonces): game.js lo pasa al handler de
// siempre, que valida como si lo hubiera mandado estando al lado. Caminar cansa como siempre (tryStep).
const TRAVEL_NODES = 4000; // tope de la búsqueda (≈ un radio de 30 casillas con obstáculos)
const TRAVEL_FAILS = 5;    // recálculos seguidos sin avanzar (alguien en el camino, una puerta…) antes de rendirse

// target = eid a seguir o −1 (casilla fija x, y); reach = [min, max]; then = mensaje sin dx/dy o null (solo ir);
// chase = atacar persiguiendo (then = attack o fire): no termina al llegar; sight = llegar viendo al objetivo.
export function startTravel(world, eid, x, y, target, reach, then, now, chase = false, sight = false) {
  if (!hasComponent(world, eid, Travel)) addComponent(world, eid, Travel);
  Travel.x[eid] = x;
  Travel.y[eid] = y;
  Travel.target[eid] = target;
  Travel.net[eid] = target >= 0 ? Net.id[target] : -1;
  [Travel.min[eid], Travel.max[eid]] = reach;
  Travel.then[eid] = then;
  Travel.path[eid] = null;
  Travel.at[eid] = null;
  Travel.fails[eid] = 0;
  Travel.since[eid] = now;
  Travel.chase[eid] = chase;
  Travel.sight[eid] = sight;
  Travel.explore[eid] = null;
  world.dirtySelf.add(eid); // el cliente hace parpadear el destino (self.goal)
}

// Deja de ir (llegó, se movió a mano, otra acción, algo lo detuvo). reason → evento para el log.
export function stopTravel(world, eid, events, reason) {
  if (!hasComponent(world, eid, Travel)) return;
  removeComponent(world, eid, Travel);
  world.dirtySelf.add(eid);
  if (reason) events.push({ type: reason, a: eid, private: true });
}

// ¿Puede pisar (x, y) yendo solo? Solo lo transitable (no se mete en el agua honda ni trepa árboles sin querer) y libre,
// salvo una mascota propia (tryStep cambia de lugar) o una puerta cerrada (tryStep la abre al chocar).
function travelPassable(world, eid, x, y) {
  if (hasComponent(world, eid, Ghost)) return inBounds(x, y); // el fantasma va en línea recta: atraviesa todo y a todos
  const who = hasComponent(world, eid, Mounted) ? Mounted.mount[eid] : eid;
  const t = TILES[tileAt(x, y)];
  if (t?.door && !t.walkable && isPlayer(world, eid) && !opensLock(world, eid, x, y)) return false; // cerrajería: cerrada con llave
  if (!(t?.door && !t.walkable) && !(isWalkable(x, y) && canEnter(world, who, x, y))) return false;
  const o = world.occupancy.get(key(x, y));
  return o === undefined || o === eid || (hasComponent(world, o, Creature) && Creature.owner[o] === Player.charId[eid]);
}

// ¿Se ve (x, y) desde (ax, ay)? Sin opacos en medio (la misma línea simétrica que inView y los proyectiles).
function clearLine(ax, ay, x, y) {
  const pts = ay < y || (ay === y && ax <= x) ? line(ax, ay, x, y) : line(x, y, ax, ay);
  for (let i = 1; i < pts.length - 1; i++) if (isOpaque(pts[i][0], pts[i][1])) return false;
  return true;
}

// Antes de movementSystem: decide el próximo paso de cada uno que va a algún lado. Devuelve eventos.
export function travelSystem(world, now) {
  const events = [];
  // Quién tiene encima a una criatura hostil (armado antes del bucle: no llamar a query() mientras se quitan componentes).
  const threatened = new Map();
  for (const c of query(world, [Creature])) if (Creature.mood[c] === 'hostil' && Creature.target[c] >= 0) threatened.set(Creature.target[c], c);
  const travelers = [...query(world, [Travel, Position])];
  // Autoexplorar: lo que hay en el mundo, también armado antes del bucle (solo si alguien explora).
  const nets = travelers.some((e) => Travel.explore[e]) ? [...query(world, [Net, Position])] : [];
  for (const eid of travelers) {
    if (!canAct(world, eid)) { stopTravel(world, eid, events); continue; }
    const t = Travel.target[eid], chase = Travel.chase[eid];
    if (t >= 0) { // sigue a una entidad: tiene que seguir siendo la misma y verse
      const same = entityExists(world, t) && Net.id[t] === Travel.net[eid] && hasComponent(world, t, Position);
      if (chase && !(same && targetable(world, t) && !hasComponent(world, t, Dying))) { stopTravel(world, eid, events); continue; } // cayó: terminó
      if (!same || !perceives(world, eid, t)) {
        stopTravel(world, eid, events, 'travelLost');
        continue;
      }
      if (Position.x[t] !== Travel.x[eid] || Position.y[t] !== Travel.y[eid]) {
        [Travel.x[eid], Travel.y[eid]] = [Position.x[t], Position.y[t]];
        Travel.path[eid] = null; // se movió: recalcular
        world.dirtySelf.add(eid); // el destino que parpadea en su pantalla
      }
    }
    const foe = threatened.get(eid);
    if (foe !== undefined && foe !== t) { stopTravel(world, eid, events); events.push({ type: 'travelStop', a: eid, bName: label(world, foe), private: true }); continue; }
    if (!chase && Actor.lastFight[eid] > Travel.since[eid]) { stopTravel(world, eid, events, 'travelHit'); continue; } // persiguiendo, pelear es lo esperado
    const why = Travel.explore[eid] && exploreCheck(world, eid, nets);
    if (why) { stopTravel(world, eid, events); events.push({ type: 'exploreStop', a: eid, ...why, private: true }); continue; }
    const tx = Travel.x[eid], ty = Travel.y[eid], px = Position.x[eid], py = Position.y[eid], dx = tx - px, dy = ty - py, d = Math.max(Math.abs(dx), Math.abs(dy));
    const ok = Travel.sight[eid] ? (x, y) => clearLine(x, y, tx, ty) : () => true;
    if (d >= Travel.min[eid] && d <= Travel.max[eid] && ok(px, py) && Travel.explore[eid]) { // autoexplorar: a la próxima frontera
      const next = frontier(world, eid);
      if (!next) { stopTravel(world, eid, events); events.push({ type: 'exploreStop', a: eid, why: 'done', private: true }); continue; }
      [Travel.x[eid], Travel.y[eid], Travel.path[eid]] = [next.x, next.y, next.path];
      world.dirtySelf.add(eid); // el destino que parpadea
      continue;
    }
    if (d >= Travel.min[eid] && d <= Travel.max[eid] && ok(px, py)) { // llegó: la acción, con la dirección y el objetivo de ahora
      const then = Travel.then[eid], msg = then && { ...then, dx, dy, x: tx, y: ty }; // fire/throw usan x, y; el resto dx, dy
      if (chase) { // persiguiendo: otro ataque en cuanto se resolvió el anterior (game.js la corta si no se pudo)
        Travel.path[eid] = null;
        if (!hasComponent(world, eid, AttackIntent) && now >= Actor.nextAttack[eid]) events.push({ type: 'arrive', a: eid, msg, chase: true, private: true });
        continue;
      }
      stopTravel(world, eid, events);
      events.push({ type: 'arrive', a: eid, msg, private: true });
      continue;
    }
    if (hasComponent(world, eid, MoveIntent)) continue; // el paso anterior todavía no se dio
    const at = Travel.at[eid];
    if (at && (at[0] !== px || at[1] !== py)) { // el último paso no se dio (alguien en medio, una puerta que se abrió…)
      Travel.path[eid] = null;
      if (++Travel.fails[eid] > TRAVEL_FAILS) { stopTravel(world, eid, events, 'travelFail'); continue; }
    } else if (at) Travel.fails[eid] = 0;
    let path = Travel.path[eid];
    if (!path?.length || !travelPassable(world, eid, px + path[0][0], py + path[0][1])) {
      path = Travel.path[eid] = findPath({ x: px, y: py }, { x: tx, y: ty }, [Travel.min[eid], Travel.max[eid]],
        (x, y) => travelPassable(world, eid, x, y), TRAVEL_NODES, ok);
      if (!path?.length) { stopTravel(world, eid, events, 'travelFail'); continue; }
    }
    const [sx, sy] = path.shift();
    Travel.at[eid] = [px + sx, py + sy];
    enqueueMove(world, eid, sx, sy);
    if (Travel.explore[eid]) { // autoexplorar: cuenta el paso y cansa un poco (además de la carga)
      Travel.explore[eid].left--;
      tire(world, eid, FATIGUE.explore, events);
    }
  }
  return events;
}

// ---------- Autoexplorar (issue #7) ----------
// Como en DCSS: el servidor camina solo hacia la frontera más cercana de lo explorado (world.explored, por sesión: lo que vio
// desde que entró, olvidando lo que queda a más de EXPLORE_KEEP chunks) hasta que algo lo detiene. Es un modo de Travel
// (Travel.explore): todo lo que corta un viaje (moverse a mano, otra acción, una amenaza, un golpe) también lo corta. Además: algo hostil a la vista, algo interesante nuevo (exploreSights),
// que empeore su estado (exploreState), EXPLORE_STEPS pasos o no quedar frontera alcanzable.
export const EXPLORE_STEPS = 200;
const EXPLORE_NODES = 20000; // tope de la búsqueda de frontera (casillas exploradas recorridas)
const PLACE_R = 32;          // un lugar (construcciones, vetas) detiene una vez por cuadro de PLACE_R casillas
const EXPLORE_KEEP = 4;      // chunks: lo explorado más lejos se olvida (la búsqueda no llega; tope de memoria por jugador)
const AROUND = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];

// Lo explorado va en un mapa de bits por chunk (CHUNK² bits = 512 bytes): "cx,cy" → Uint8Array.
function markExplored(seen, x, y) {
  const k = `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`, i = (y % CHUNK) * CHUNK + (x % CHUNK);
  let bits = seen.chunks.get(k);
  if (!bits) seen.chunks.set(k, bits = new Uint8Array(CHUNK * CHUNK / 8));
  bits[i >> 3] |= 1 << (i & 7);
}
function isExplored(seen, x, y) {
  const bits = seen.chunks.get(`${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`), i = (y % CHUNK) * CHUNK + (x % CHUNK);
  return !!bits && (bits[i >> 3] & (1 << (i & 7))) !== 0;
}
function forgetFar(seen, x, y) {
  const cx = Math.floor(x / CHUNK), cy = Math.floor(y / CHUNK);
  for (const k of seen.chunks.keys()) {
    const [kx, ky] = k.split(',').map(Number);
    if (Math.max(Math.abs(kx - cx), Math.abs(ky - cy)) > EXPLORE_KEEP) seen.chunks.delete(k);
  }
}

// Lo que, si empeora, lo detiene: hambre, sed, cansancio, enfermedad y poca vida (menos de la mitad).
function exploreState(world, eid) {
  const s = Actor.stats[eid];
  return [needState(s.hunger), needState(s.thirst), fatigueState(s), s.disease ? 1 : 0, s.hp * 2 < dnd.hpMax(s) ? 1 : 0];
}

// Lo interesante que percibe ahora: Map clave → nombre. Montones, gente (jugadores y NPC) y lugares (lo construido, vetas,
// la ciudad, las ermitas); la clave dice cuándo es "lo mismo" (world.explored.noted no vuelve a detenerlo).
function exploreSights(world, eid, nets) {
  const out = new Map(), w = gameMap.width;
  for (const p of nets) {
    if (p === eid || !entityExists(world, p) || !perceives(world, eid, p)) continue;
    if (hasComponent(world, p, Pile)) out.set(`p${Position.x[p]},${Position.y[p]}`, Look.name[p]);
    else if (hasComponent(world, p, Player) || (hasComponent(world, p, Creature) && CREATURES[Creature.kind[p]].npc)) out.set(`e${Net.id[p]}`, label(world, p));
  }
  for (const k of world.vision.get(eid) ?? []) {
    const x = k % w, y = (k - x) / w, h = inTown(x, y) ? gameMap.hermits.findIndex((e) => inHermitRect(e, x, y)) : -2;
    if (h === -1 || (h === -2 && inTownRect(gameMap.town, x, y))) out.set('lciudad', 'la ciudad');
    else if (h >= 0) out.set(`lermita${h}`, 'una ermita');
    else if (world.builds.has(`${x},${y}`) || TILES[tileAt(x, y)]?.work?.vein) {
      const t = TILES[tileAt(x, y)], place = `l${Math.floor(x / PLACE_R)},${Math.floor(y / PLACE_R)}`;
      if (!out.has(place)) out.set(place, t.work?.vein ? t.name : `${t.art ?? 'un'} ${t.name}`);
    }
  }
  return out;
}

// ¿Una criatura hostil a la vista? (la que caza o ataca, o un monstruo; no las mascotas propias)
function exploreDanger(world, eid, nets) {
  for (const c of nets) {
    if (!hasComponent(world, c, Creature) || !targetable(world, c) || friend(world, c, eid) || !perceives(world, eid, c)) continue;
    if (Creature.mood[c] === 'hostil' || CREATURES[Creature.kind[c]].temper === 'hostil') return c;
  }
  return -1;
}

// ¿Por qué tiene que detenerse ahora? {why, …} o null.
function exploreCheck(world, eid, nets) {
  const ex = Travel.explore[eid], foe = exploreDanger(world, eid, nets);
  if (foe >= 0) return { why: 'danger', bName: label(world, foe) };
  const noted = world.explored.get(eid)?.noted, fresh = [];
  for (const [k, name] of exploreSights(world, eid, nets)) if (noted && !noted.has(k)) { noted.add(k); fresh.push(name); }
  if (fresh.length) return { why: 'sight', what: fresh };
  const now = exploreState(world, eid), worse = now.findIndex((v, i) => v > ex.start[i]);
  if (worse >= 0) return { why: 'state', state: worse };
  if (ex.left <= 0) return { why: 'steps' };
  return null;
}

// La frontera más cercana: una casilla explorada y transitable al lado de una sin explorar (BFS por lo explorado, a lo sumo
// EXPLORE_NODES casillas). {x, y, path} o null si no queda ninguna alcanzable.
function frontier(world, eid) {
  const seen = world.explored.get(eid);
  if (!seen) return null;
  const w = gameMap.width, start = Position.y[eid] * w + Position.x[eid];
  const unknown = (x, y) => inBounds(x, y) && !isExplored(seen, x, y);
  const prev = new Map([[start, -1]]), queue = [start];
  for (let i = 0; i < queue.length && i < EXPLORE_NODES; i++) {
    const k = queue[i], x = k % w, y = (k - x) / w;
    if (i > 0 && AROUND.some(([dx, dy]) => unknown(x + dx, y + dy))) {
      const path = [];
      for (let c = k; prev.get(c) !== -1; c = prev.get(c)) {
        const p = prev.get(c), cx = c % w, pxx = p % w;
        path.push([cx - pxx, (c - cx) / w - (p - pxx) / w]);
      }
      return { x, y, path: path.reverse() };
    }
    for (const [dx, dy] of AROUND) {
      const nx = x + dx, ny = y + dy, nk = ny * w + nx;
      if (!inBounds(nx, ny) || prev.has(nk) || !isExplored(seen, nx, ny) || !travelPassable(world, eid, nx, ny)) continue;
      prev.set(nk, k);
      queue.push(nk);
    }
  }
  return null;
}

// Handler explore (tecla O): empieza a explorar (o, si ya explora, se detiene). Devuelve el texto de por qué no, o null.
export function startExplore(world, eid, now) {
  if (hasComponent(world, eid, Travel) && Travel.explore[eid]) { stopTravel(world, eid, []); return 'Dejas de explorar.'; }
  if (!canAct(world, eid)) return 'Ahora no puedes explorar.';
  if (hasComponent(world, eid, Driving)) return 'Vas en el pescante: guía la carreta con las direcciones (o bájate con G).';
  const nets = [...query(world, [Net, Position])], foe = exploreDanger(world, eid, nets);
  if (foe >= 0) return `No con ${label(world, foe)} a la vista.`;
  const next = frontier(world, eid);
  if (!next) return 'No queda nada por explorar a tu alcance.';
  const seen = world.explored.get(eid);
  for (const k of exploreSights(world, eid, nets).keys()) seen.noted.add(k); // lo que ya ves no te detiene
  startTravel(world, eid, next.x, next.y, -1, [0, 0], null, now);
  Travel.path[eid] = next.path;
  Travel.explore[eid] = { left: EXPLORE_STEPS, start: exploreState(world, eid) };
  return null;
}

// Atacar a b (handler attack: mirar → atacar, ir y hacer fase 2): al lado, no a la mascota propia; enciende el modo combate si
// hace falta y deja el ataque en cola (como chocar con modo combate). Devuelve eventos o el texto de por qué no.
export function startMelee(world, a, b) {
  if (b === a || !targetable(world, b)) return 'Ya no está.';
  if (!inReach(world, a, b)) return dist(a, b) < reachOf(world, a)[0] ? 'Está demasiado cerca para tu arma: apártate o cambia de arma.' : 'No lo tienes a tu alcance.'; // A1
  if (hasComponent(world, b, Creature) && Creature.owner[b] === Player.charId[a]) return 'Es tu mascota: no la atacas.';
  if (hasComponent(world, a, Running)) return 'Corriendo no puedes atacar: pulsa R para parar.';
  if (inWater(world, a)) return 'Nadando no puedes atacar.';
  const events = [];
  if (!hasComponent(world, a, CombatMode)) {
    addComponent(world, a, CombatMode);
    world.dirtySelf.add(a);
    events.push({ type: 'combatOn', a, private: true });
  }
  if (!hasComponent(world, a, AttackIntent)) {
    addComponent(world, a, AttackIntent);
    AttackIntent.target[a] = b;
  }
  return events;
}

// Resuelve los ataques listos (1 por asalto y entidad), en orden de iniciativa (d20 + Des).
export function combatSystem(world, now) {
  const events = [], ready = [];
  for (const a of query(world, [AttackIntent])) {
    const b = AttackIntent.target[a];
    if (!canAct(world, a) || !targetable(world, b) || !inReach(world, a, b) // A1 (#136): al alcance del arma o de la ficha
      || (hasComponent(world, b, Cocooned) && hasTrait(traitsOf(world, a) ?? {}, 'nido'))) { // G4c (#110): no muerde al envuelto
      removeComponent(world, a, AttackIntent);
      continue;
    }
    if (now < Actor.nextAttack[a] || hasComponent(world, a, Prone)) continue; // queda en cola (derribado no ataca)
    // G4b2, rasgo `lento` (el zombi): en el asalto en que se movió no ataca (queda en cola).
    if (now - Actor.lastMove[a] < dnd.ROUND_MS && hasTrait(traitsOf(world, a) ?? {}, 'lento')) continue;
    removeComponent(world, a, AttackIntent);
    ready.push({ a, b, init: dnd.d20() + profile(world, a).init });
  }
  ready.sort((x, y) => y.init - x.init);
  for (const { a, b } of ready) {
    if (!canAct(world, a) || !targetable(world, b)) continue; // pudo caer en este tick
    const c = traitsOf(world, a);
    if (!c && inWater(world, a)) continue; // nadando no se ataca
    if (c && inTree(world, b) && !inTree(world, a) && !hasTrait(c, 'trepar')) continue; // no lo alcanza en el árbol
    // Ataque completo: con varios ataques, si no se movió este asalto o si se abalanzó (llegó corriendo).
    const pounce = c && hasTrait(c, 'abalanzarse') && now - Creature.chargedAt[a] < dnd.ROUND_MS;
    const melee = c ? c.attacks.filter((x) => !x.ranged && !x.alt).length : 1; // el arco (`ranged`) y el ataque alternativo (`alt`) no entran en el ataque completo
    const full = c && melee > 1 && (pounce || now - Actor.lastMove[a] >= dnd.ROUND_MS);
    if (pounce) events.push({ type: 'pounce', a, b, aName: label(world, a), bName: label(world, b) });
    // G4d3: «mordisco o coletazo» (3.5): con un ataque `alt`, un dado elige cuál (como DCSS); sujetando a su presa solo aprieta
    // (el daño de la presa en conditionSystem), sin atacar aparte. Las criaturas sin `alt` (osos, león) siguen como antes.
    const alt = c ? c.attacks.findIndex((x) => x.alt) : -1;
    if (alt >= 0 && hasComponent(world, b, Grappled) && Grappled.by[b] === a) continue;
    if (alt >= 0 && dnd.d20() > 10) attack(world, a, b, now, events, profile(world, a, alt));
    else for (let i = 0; i < (full ? melee : 1) && targetable(world, b); i++) attack(world, a, b, now, events, profile(world, a, i));
    // A2 (#137): barrido. El arma (o el ataque de la ficha) con `sweep` pega también, con su propia tirada, a cada enemigo de la forma.
    const sw = sweepOf(world, a, c);
    if (sw) for (const o of sweepTargets(world, a, b, sw.shape)) {
      events.push({ type: 'sweep', a, b: o, aName: label(world, a), bName: label(world, o), weapon: sw.p.weapon, at: [Position.x[o], Position.y[o]] });
      attack(world, a, o, now, events, sw.p);
    }
  }
  return events;
}

// ---------- IA de criaturas ----------
// Cada THINK_MS una criatura mira lo que percibe y la primera regla de BEHAVIOR que decide gana. Nadie ataca
// "porque sí": solo el hambre del depredador, el territorio, defenderse, la manada o lo moribundo (y los
// monstruos `hostil`). Datos de cada especie en rules/creatures.js (diet, temper, prey, pack, courage…).
const THINK_MS = 400;
const HUNGRY = 50;            // hambre desde la que caza
const PECKISH = 30;           // hambre desde la que come lo que encuentre (carne, pasto)
const DEFEND_MS = 15_000;     // recuerda quién la atacó
const WARN_MS = 3000;         // del gruñido al ataque (territorio)
const MEAT_FOOD = 35;         // hambre que quita un trozo de carne
const GRASS_FOOD = 25;        // hambre que quita pastar un rato
const GRAZE = new Set(['g', 'p', 'y', 'j', 'f']); // tiles donde pastan los herbívoros
const EATS_MEAT = new Set(['carnivoro', 'omnivoro', 'carronero']);
const FIGHTERS = new Set(['defensivo', 'territorial', 'depredador', 'hostil']);
const HOME_R = 8;             // sin territorio, cuánto se aleja de su sitio al deambular

const kindOf = (world, e) => (hasComponent(world, e, Creature) ? Creature.kind[e] : null);
const hpFrac = (world, e) => {
  const s = Actor.stats[e];
  return s.hp / (hasComponent(world, e, Creature) ? s.hpMax : dnd.hpMax(s));
};
export const nearest = (world, c, list) => {
  let best = -1, d = Infinity;
  for (const o of list) if (dist(c, o) < d) [best, d] = [o, dist(c, o)];
  return best;
};
const homeDist = (c, e) => Math.max(Math.abs(Position.x[e] - Creature.homeX[c]), Math.abs(Position.y[e] - Creature.homeY[c]));
// Vida de los NPC, fase 1 (regla `taberna`): comen hasta bajar de NPC_FED (game.js deja el hambre en 0 al comer) y tardan
// EAT_MS en cada plato (y en volver a pedir si no hubo). La silla o la cama: la suya si ya está en una, si no la libre más cercana
// (o null si no hay ninguna libre: espera junto a la primera).
const NPC_FED = 10, EAT_MS = 8000;
const AT_TAVERN = new Set(['taberna', 'cenar', 'esperar_comida', 'dormir']); // estados de la regla `taberna`
function tavernSpot(world, c, name) {
  const spots = townSpots(gameMap.town, name);
  if (!spots.length) return null;
  const free = spots.filter((p) => [undefined, c].includes(world.occupancy.get(`${p.x},${p.y}`)));
  const d = (p) => Math.max(Math.abs(p.x - Position.x[c]), Math.abs(p.y - Position.y[c]));
  return free.sort((p, q) => d(p) - d(q))[0] ?? { ...spots[0], full: true };
}
// Quien la atacó hace poco y sigue a la vista (o -1).
export function attacker(k) {
  const a = Creature.lastHitBy[k.c];
  return a >= 0 && k.now - Creature.lastHit[k.c] < DEFEND_MS && k.seen.includes(a) && !kin(k.world, k.c, a) ? a : -1; // un golpe sin querer de los suyos no se venga
}
// ¿o es de su gente? Dos criaturas salvajes de la misma especie, de la misma guarida o las dos del nido de las arañas (rasgo `nido`:
// arañas y ettercap). No se tiran encima (el proyectil pasa de largo: rangedAttack) ni se vengan de un golpe sin querer (attacker).
export const kin = (world, c, o) => hasComponent(world, c, Creature) && hasComponent(world, o, Creature) && !Creature.owner[c] && !Creature.owner[o]
  && (Creature.kind[c] === Creature.kind[o] || (hasComponent(world, c, Lair) && hasComponent(world, o, Lair) && Lair.id[c] === Lair.id[o])
    || (hasTrait(CREATURES[Creature.kind[c]], 'nido') && hasTrait(CREATURES[Creature.kind[o]], 'nido')));
// ---------- G4b2 (máxima del usuario: las cualidades son de la criatura, valen donde esté) ----------
// Duerme: un jugador descansando (z). El rasgo `ladron` no lo ataca: le roba.
export const sleeping = (world, o) => isPlayer(world, o) && hasComponent(world, o, Resting);
// Alcohol tirado (un odre o balde de cerveza, hidromiel…): lo beben los de `drinks`.
export const boozy = (i) => !!LIQUIDS[ITEMS[i.base]?.holds]?.beer;
// Rasgo `ladron`: sin que lo ataquen y pasada su espera (Creature.stealAt), va en sigilo hacia el dormido más cercano de `list`
// y, a su lado, le roba (act `steal`). null = nadie a quien robarle. La guarida lo llama con su propio filtro (thiefStep).
export function stealStep(k, list) {
  const { world, c, info, now } = k;
  if (!hasTrait(info, 'ladron') || now < Creature.stealAt[c] || attacker(k) >= 0) return null;
  const t = nearest(world, c, list.filter((o) => sleeping(world, o) && !friend(world, c, o)));
  if (t < 0) return null;
  return dist(c, t) <= 1 ? { state: 'robar', target: t, mood: '', act: 'steal' }
    : { state: 'robar', target: t, x: Position.x[t], y: Position.y[t], mood: '', act: 'go', sneak: true };
}
// Rasgo `rematador`: el caído (derribado o moribundo) más cercano de `list` a ≤ TRAITS.rematador.range, o −1.
export const downed = (world, c, list) => nearest(world, c, list.filter((o) => (hasComponent(world, o, Dying) || hasComponent(world, o, Prone)) && dist(c, o) <= TRAITS.rematador.range));
// ¿Caza ahora? Con hambre (y come carne) o, si es un monstruo hostil, siempre.
const hungryHunter = (k) => k.info.temper === 'hostil' || (k.hunger >= HUNGRY && EATS_MEAT.has(k.info.diet));
// ¿o es presa para la criatura de k? Su especie está en `prey`; una persona, si es hostil o caza personas y está
// herida (< ½ PG), en el suelo o la manada es de 3 o más. G4d3, rasgo `orilla` (el cocodrilo; reutilizable para cualquier
// cazador del agua): también la persona sana que está en el agua o al lado (`atShore`); si se aleja del agua, deja de serlo.
const atShore = (world, o) => {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (WATER[tileAt(Position.x[o] + dx, Position.y[o] + dy)] !== undefined) return true;
  return false;
};
function isPrey(k, o) {
  const { world, info } = k, kind = kindOf(world, o);
  if (friend(world, k.c, o)) return false;
  if (hasComponent(world, o, Cocooned) && hasTrait(info, 'nido')) return false; // G4c (#110): el envuelto está guardado para comer
  if (kind) return info.prey.includes(kind);
  if (Creature.owner[k.c]) return false; // una mascota no caza personas (para eso, la orden atacar)
  return info.temper === 'hostil' || (!!info.huntsPeople && (hpFrac(world, o) < 0.5 || hasComponent(world, o, Dying) || k.allies.length >= 2 || (hasTrait(info, 'orilla') && atShore(world, o))));
}
// ¿o es de los suyos? Para una mascota: su dueño y las otras mascotas del mismo dueño (no los ataca ni los caza).
const friend = (world, c, o) => world.dogs?.get(c) === o || world.dogs?.get(o) === c || Creature.owner[c] > 0 && (hasComponent(world, o, Player)
  ? Player.charId[o] === Creature.owner[c] : hasComponent(world, o, Creature) && Creature.owner[o] === Creature.owner[c]);
// ---------- Guardianes (componente Guardian: la guardia, el truco «guardar» de las mascotas) ----------
// Quien inicializa el componente pone todos sus campos (eids reciclados).
function setGuardian(world, eid, z, pet) {
  addComponent(world, eid, Guardian);
  Guardian.x0[eid] = z.x0; Guardian.y0[eid] = z.y0; Guardian.x1[eid] = z.x1; Guardian.y1[eid] = z.y1;
  Guardian.pet[eid] = pet;
}
// Mascota con la orden «guardar»: Guardian en su sitio ± GUARD_R; con otra orden (o sin dueño), se lo quita. Un solo lugar
// (aiSystem, al pensar) cubre todas las formas de cambiar Creature.order y la mascota que vuelve a cargarse.
function petGuardian(world, c) {
  const want = Creature.owner[c] > 0 && Creature.order[c] === 'guardar', has = hasComponent(world, c, Guardian);
  if (want && (!has || Guardian.x0[c] !== Creature.homeX[c] - GUARD_R || Guardian.y0[c] !== Creature.homeY[c] - GUARD_R)) {
    const x = Creature.homeX[c], y = Creature.homeY[c];
    setGuardian(world, c, { x0: x - GUARD_R, y0: y - GUARD_R, x1: x + GUARD_R, y1: y + GUARD_R }, 1);
  } else if (!want && has && Guardian.pet[c]) removeComponent(world, c, Guardian);
}
// Estados de una criatura que va contra alguien (también `defender`: decisión del usuario, el guardián protege a la persona
// aunque ella haya provocado).
const ASSAULT = new Set(['cazar', 'acechar', 'territorio', 'rematar', 'defender']);
// ¿o es una amenaza para el guardián g? Una criatura salvaje (no de la ciudad, ni maniquí, ni otro guardián) dentro de su zona
// que es hostil o está atacando a una persona, a alguien de la ciudad o a una mascota.
function threat(world, g, o) {
  if (!hasComponent(world, o, Creature) || !targetable(world, o) || hasComponent(world, o, Dying) || Creature.owner[o]) return false;
  const info = CREATURES[Creature.kind[o]];
  if (info.npc || info.dummy || hasTrait(info, 'inmovil') || hasComponent(world, o, Guardian) || friend(world, g, o)) return false;
  if (Position.x[o] < Guardian.x0[g] || Position.x[o] > Guardian.x1[g] || Position.y[o] < Guardian.y0[g] || Position.y[o] > Guardian.y1[g]) return false;
  if (info.temper === 'hostil') return true;
  const t = Creature.target[o];
  if (!ASSAULT.has(Creature.state[o]) || t < 0 || !entityExists(world, t)) return false;
  return isPlayer(world, t) || !!traitsOf(world, t)?.npc || (hasComponent(world, t, Creature) && Creature.owner[t] > 0);
}
// La decisión del guardián: la amenaza que ya perseguía (si sigue siéndolo y la ve) o la más cercana; null si no hay.
function protect(k) {
  const { world, c } = k;
  if (!hasComponent(world, c, Guardian)) return null;
  const cur = Creature.target[c];
  const t = Creature.state[c] === 'proteger' && k.seen.includes(cur) && threat(world, c, cur) ? cur : nearest(world, c, k.seen.filter((o) => threat(world, c, o)));
  return t < 0 ? null : { state: 'proteger', target: t, mood: 'hostil', act: 'attack' };
}
// ¿o caza a c? (o es una criatura que tiene a la especie de c entre sus presas)
const huntsMe = (world, o, c) => !!kindOf(world, o) && CREATURES[kindOf(world, o)].prey.includes(Creature.kind[c]);

// G4c (#110): la regla `capullo`. Sus envueltos (Cocooned.by = c) salen del índice world.cocooned. Un envuelto sin dueño que ve lo
// toma como suyo (sin tirada: ya está envuelto). Arrastra solo lo que puede (canPull); si pesa demasiado, lo deja donde está.
export function cocoonStep(k) {
  const { world, c, info, now } = k;
  for (const o of k.wrapped ?? k.seen) if (hasComponent(world, o, Cocooned) && Cocooned.by[o] < 0) { // un envuelto sin dueño: ahora es suyo
    Cocooned.by[o] = c;
    Cocooned.warned[o] = false;
    k.events.push({ type: 'cocoonClaim', a: c, b: o, aName: label(world, c), meal: nextMeal(world, info, now), private: true });
  }
  const mine = [...(world.cocooned ?? [])].filter((e) => Cocooned.by[e] === c && entityExists(world, e) && hasComponent(world, e, Position));
  if (mine.length && mealTime(info.active, hourOf(now, world.clockShift))) { // su hora de comida: va por su envuelto y se lo come
    const t = nearest(world, c, mine);
    return dist(c, t) <= 1 ? { state: 'devorar', target: t, mood: 'comiendo', act: 'devour' }
      : { state: 'devorar', target: t, x: Position.x[t], y: Position.y[t], mood: 'hostil', act: 'go', near: 1 };
  }
  const t = nearest(world, c, k.seen.filter((o) => wrappable(world, o) && isPrey(k, o)));
  if (t >= 0) return wrapDecision(world, c, t);
  // #109: el de una guarida con despensa lo lleva junto al capullo de la despensa más cercano (ahí lo come); si no, a su casa.
  const pan = larderOf(world, c), den = pan ?? { x: Creature.homeX[c], y: Creature.homeY[c] }, r = pan ? 2 : 1;
  const home = (e) => Math.max(Math.abs(Position.x[e] - den.x), Math.abs(Position.y[e] - den.y));
  const held = grabbed(world, c), far = mine.find((e) => home(e) > r);
  if (far === undefined) {
    if (held >= 0 && mine.includes(held)) ungrab(world, c, k.events); // llegó: lo deja en su casa (o en la despensa)
    return null;
  }
  if (held === far) return { state: 'acarrear', target: far, x: den.x, y: den.y, mood: '', act: 'go', ...(pan ? { near: 1 } : {}) };
  if (!canPull(pullCap(world, c), haulLb(world, far))) return null; // demasiado pesado: lo deja donde quedó
  return dist(c, far) <= 1 ? { state: 'acarrear', target: far, mood: '', act: 'haul' }
    : { state: 'acarrear', target: far, x: Position.x[far], y: Position.y[far], mood: '', act: 'go', near: 1 };
}
// G4c (#109): el capullo de la despensa de la guarida de c más cercano a c ({x, y}), o null (suelta, o guarida sin despensa).
function larderOf(world, c) {
  if (!hasComponent(world, c, Lair)) return null;
  const l = gameMap.lairs.find((o) => o.id === Lair.id[c]);
  return (l && lairSpots(l, 'despensa').sort((a, b) => Math.max(Math.abs(a.x - Position.x[c]), Math.abs(a.y - Position.y[c])) - Math.max(Math.abs(b.x - Position.x[c]), Math.abs(b.y - Position.y[c])))[0]) ?? null;
}
// Ir a envolver a t (al lado: act `wrap`, TRAITS.envolver.rounds asaltos; el cliente lo anima con el mood).
const wrapDecision = (world, c, t) => (dist(c, t) <= 1 ? { state: 'envolver', target: t, mood: 'envolviendo', act: 'wrap' }
  : { state: 'envolver', target: t, x: Position.x[t], y: Position.y[t], mood: 'hostil', act: 'go', near: 1 });

// La regla `maniqui` (maniquíes y lo `inmovil`): quieto y hostil. G4c (#109): a un inmóvil de una guarida que acaban de golpear,
// la tela tiembla y toda la guarida va por quien lo atacó (webAlarm; evento `eggAlarm`; una vez por alarma: webAlarm
// también le pone Lair.alarm al saco).
function stillDecide(k) {
  const { world, c, now } = k, a = Creature.lastHitBy[c]; // no ve (percepción 0): el golpe le basta
  if (a >= 0 && now - Creature.lastHit[c] < DEFEND_MS && entityExists(world, a) && !kin(world, c, a) && hasComponent(world, c, Lair) && Lair.alarm[c] <= now) {
    if (webAlarm(world, Lair.id[c], a, now)) k.events.push({ type: 'eggAlarm', a, b: c, aName: label(world, a), bName: label(world, c), at: [Position.x[c], Position.y[c]] });
  }
  return { state: 'maniqui', mood: 'hostil', act: 'stay' };
}
// k = { world, c, info, now, seen (actores que percibe), allies (de su especie, a la vista), events }.
// Cada regla devuelve { state, target?, x?, y?, mood, act } o null. act: attack | flee | go | stay | eat | graze | wander.
const BEHAVIOR = [
  // Issue #8: maniquí de práctica (/maniqui): quieto, siempre hostil (el ataque automático lo elige) y sin atacar ni huir.
  // G4c (#109): también lo `inmovil` (los sacos de huevos). Si es de una guarida, quien lo ataca hace temblar la tela: alarma.
  { name: 'maniqui', decide: (k) => (k.info.dummy || hasTrait(k.info, 'inmovil') ? stillDecide(k) : null) },
  // Grados, fase 5.2b: atrapada en una trampa (Snared): forcejea quieta (conditionSystem tira para soltarse).
  // G4b2: mareado (Drunk 2, el alcohol tirado) duerme la borrachera; solo lo despierta un golpe. En todas partes (antes era solo
  // en la guarida).
  { name: 'borrachera', decide: (k) => (hasComponent(k.world, k.c, Drunk) && Drunk.level[k.c] >= 2 && attacker(k) < 0 ? { state: 'dormir', mood: 'durmiendo', act: 'stay' } : null) },
  { name: 'atrapada', decide: (k) => (hasComponent(k.world, k.c, Snared) ? { state: 'atrapada', mood: 'forcejea', act: 'stay' } : null) },
  { // Anzuelo (pesca, fase 2): el pez al que fishingSystem le asignó un anzuelo nada hasta él; al llegar, espera
    // (fishingSystem decide si pica). Va antes que huir: el pescador está en la orilla, a su lado.
    name: 'anzuelo',
    decide(k) {
      const { world, c } = k, p = world.hooks?.get(c);
      if (p === undefined) return null;
      if (!hasComponent(world, p, Fishing) || Fishing.fish[p] !== c) {
        world.hooks.delete(c);
        return null;
      }
      const x = Fishing.x[p], y = Fishing.y[p];
      return Position.x[c] === x && Position.y[c] === y ? { state: 'anzuelo', mood: '', act: 'stay' } : { state: 'anzuelo', x, y, mood: '', act: 'go' };
    },
  },
  // Proteger (componente Guardian): ataca a la amenaza de su zona (`threat`). Va antes que `justicia` (decisión del usuario:
  // primero las vidas; el buscado sigue buscado). Las mascotas no pasan por aquí: lo hacen en el truco `guardar` (petTrick),
  // después del instinto (huir, defenderse, hambre).
  { name: 'proteger', decide: (k) => (Creature.owner[k.c] ? null : protect(k)) },
  { // Justicia (ciudad, fase 4): un guardia va por el buscado (world.wanted, por personaje) más cercano dentro de la zona de la
    // ciudad (inTownArea): lo ejecuta (ataca hasta matarlo, también en el suelo) o lo apresa (act `arrest` al lado). Lo sabe
    // aunque no lo vea (dieron la voz). Fuera de la zona lo deja ir: sigue buscado y si vuelve, lo persiguen.
    name: 'justicia',
    decide(k) {
      const { world, c, info } = k;
      if (!info.guard) return null;
      // Lleva a un preso atado: a la entrada de la celda más cercana; ahí lo encierra (act `lockUp`).
      const held = world.lassos?.get(c);
      if (held !== undefined && hasComponent(world, held, Lassoed) && Lassoed.item[held] === null) {
        const door = townSpots(gameMap.town, 'entrada_celda').sort((p, q) => Math.max(Math.abs(p.x - Position.x[c]), Math.abs(p.y - Position.y[c]))
          - Math.max(Math.abs(q.x - Position.x[c]), Math.abs(q.y - Position.y[c])))[0];
        if (!door) return null;
        return Math.max(Math.abs(door.x - Position.x[c]), Math.abs(door.y - Position.y[c])) <= 1
          ? { state: 'justicia', target: held, mood: 'alerta', act: 'lockUp' }
          : { state: 'justicia', target: held, x: door.x, y: door.y, mood: 'alerta', act: 'go', near: 0 };
      }
      // Un preso que cumplió (Jailed.releasedAt, lo pone game.js): va a la entrada de su celda y lo suelta (act `release`).
      const freeIt = () => {
        const p = nearest(world, c, query(world, [Jailed]).filter((e) => Jailed.releasedAt[e] > 0));
        if (p < 0) return null;
        const door = cellEntrance(Position.x[p], Position.y[p]);
        return Math.max(Math.abs(door.x - Position.x[c]), Math.abs(door.y - Position.y[c])) <= 1
          ? { state: 'justicia', target: p, mood: '', act: 'release' } : { state: 'justicia', x: door.x, y: door.y, mood: '', act: 'go', near: 1 };
      };
      if (!world.wanted?.size) return freeIt();
      const t = nearest(world, c, query(world, [Player, Position]).filter((p) => world.wanted.has(Player.charId[p]) && targetable(world, p)
        && !hasComponent(world, p, Jailed) && !hasComponent(world, p, Lassoed) && inTownArea(Position.x[p], Position.y[p])));
      if (t < 0) return freeIt();
      if (world.wanted.get(Player.charId[t]).death) return { state: 'justicia', target: t, mood: 'hostil', act: 'attack' };
      return dist(c, t) <= 1 ? { state: 'justicia', target: t, mood: 'alerta', act: 'arrest' }
        : { state: 'justicia', target: t, x: Position.x[t], y: Position.y[t], mood: 'alerta', act: 'go', near: 1 };
    },
  },
  { // Huir: de quien la caza, de las personas si es asustadiza, o de quien la hirió si ya no le da el coraje.
    // En manada aguanta más (el coraje se reparte entre los que están).
    name: 'huir',
    decide(k) {
      const { world, c, info } = k, hurt = hpFrac(world, c) < info.courage / (1 + k.allies.length * 0.5);
      const a = attacker(k);
      // Estampida: si alguien de su manada huye de algo, huye también.
      const herd = (o) => hasTrait(info, 'estampida') && k.allies.some((al) => Creature.state[al] === 'huir' && Creature.target[al] === o);
      const scary = k.seen.filter((o) => (o === a && (hurt || info.temper === 'asustadizo'))
        || huntsMe(world, o, c) || herd(o)
        || (info.temper === 'asustadizo' && isPlayer(world, o) && dist(c, o) <= waryOf(info, Creature.tame[c]) && !friend(world, c, o)));
      const t = nearest(world, c, scary);
      return t < 0 ? null : { state: 'huir', target: t, mood: 'huye', act: 'flee' };
    },
  },
  // Guaridas de monstruos (épica #70, G1): la conducta de los que viven en una guarida (componente Lair). Después de `huir` (el
  // herido huye como siempre); manda sobre las demás reglas (decide siempre).
  { name: 'guarida', decide: (k) => (hasComponent(k.world, k.c, Lair) ? lairDecide(k) : null) },
  { // Defenderse: a quien la atacó, si su temperamento pelea (las asustadizas ya huyeron).
    name: 'defender',
    decide(k) {
      const a = attacker(k);
      return a < 0 || !FIGHTERS.has(k.info.temper) ? null : { state: 'defender', target: a, mood: 'hostil', act: 'attack' };
    },
  },
  { // Taberna (vida de los NPC, fase 1): un vendedor con hambre va a una silla libre de la taberna y come (evento `npcEat`:
    // game.js le cobra el plato de su bolsa y se lo da, o lo deja esperando si no hay comida o no le alcanza); fatigado, va a
    // una cama libre y duerme. No vuelve al puesto hasta haber comido y descansado. Los guardias también, pero por turnos: uno
    // solo deja la patrulla si no hay otro en la taberna (`k.away`), y perseguir a un buscado (regla `justicia`) va antes.
    name: 'taberna',
    decide(k) {
      const { world, c, info, now } = k;
      if ((!info.vendor && !info.guard && !info.hunter && !info.bard && !info.priest) || !gameMap.town) return null;
      const st = Creature.state[c], f = Actor.stats[c].fatigue ?? 0;
      const hungry = st === 'cenar' || st === 'esperar_comida' ? k.hunger >= NPC_FED : k.hunger >= HUNGRY;
      const tired = st === 'dormir' ? f > 0 : fatigueState(Actor.stats[c]) >= 1;
      if ((!hungry && !tired) || (info.guard && !AT_TAVERN.has(st) && [...k.away].some((g) => g !== c))) {
        Creature.mealAt[c] = 0;
        k.away.delete(c);
        return null;
      }
      if (info.guard) k.away.add(c);
      if (hasComponent(world, c, NpcJob) && NpcJob.until[c]) { // dejó el trabajo a medias: al volver lo empieza de nuevo
        NpcJob.until[c] = 0;
        world.dirty.add(c);
      }
      const spot = tavernSpot(world, c, hungry ? 'silla_taberna' : 'cama_taberna');
      if (!spot) return null; // sin taberna en el plano
      if (spot.full) { // todo ocupado: espera cerca hasta que se libere un sitio
        Creature.mealAt[c] = 0;
        const near = Math.max(Math.abs(spot.x - Position.x[c]), Math.abs(spot.y - Position.y[c])) <= 2;
        return near ? { state: 'taberna', mood: 'esperando sitio', act: 'stay' } : { state: 'taberna', x: spot.x, y: spot.y, near: 2, mood: '', act: 'go' };
      }
      if (Position.x[c] !== spot.x || Position.y[c] !== spot.y) {
        Creature.mealAt[c] = 0;
        return { state: 'taberna', x: spot.x, y: spot.y, mood: '', act: 'go' };
      }
      if (!hungry) return { state: 'dormir', mood: 'durmiendo', act: 'stay' };
      const waiting = st === 'esperar_comida';
      if (!Creature.mealAt[c]) Creature.mealAt[c] = now + EAT_MS; // se sienta: pide y come durante EAT_MS
      else if (now >= Creature.mealAt[c]) {
        Creature.mealAt[c] = now + EAT_MS; // si no pudo comer, vuelve a pedir al rato
        k.events.push({ type: 'npcEat', a: c, aName: label(world, c), quiet: waiting });
      }
      return waiting ? { state: st, mood: 'esperando comida', act: 'stay' } : { state: 'cenar', mood: 'comiendo', act: 'stay' };
    },
  },
  { // Bardo (vida de los NPC, fase 6): se queda junto al hogar de la taberna (su `home`, punto `bardo` del plano) y canta un
    // rumor cada SING_MS si hay público (un jugador que vea a ≤ SING_R), o ya si le dieron una propina (`force`, handler `tip`).
    // Evento `sing`: game.js elige qué canta (rumor reciente, pista del mundo o canción) y lo dice como `say`. Comer y dormir
    // (regla `taberna`) van antes. Su estado: componente Bard {next, until, force}.
    name: 'bardo',
    decide(k) {
      const { world, c, info, now } = k;
      if (!info.bard) return null;
      if (homeDist(c, c)) return { state: 'bardo', x: Creature.homeX[c], y: Creature.homeY[c], mood: '', act: 'go' };
      if (!hasComponent(world, c, Bard)) {
        addComponent(world, c, Bard);
        [Bard.next[c], Bard.until[c], Bard.force[c]] = [now + SING_MS, 0, false];
      }
      const audience = k.seen.some((o) => hasComponent(world, o, Player) && !hasComponent(world, o, Ghost) && dist(c, o) <= SING_R);
      if (Bard.force[c] || (audience && now >= Bard.next[c])) {
        [Bard.force[c], Bard.next[c], Bard.until[c]] = [false, now + SING_MS, now + SING_SHOW];
        k.events.push({ type: 'sing', a: c, aName: label(world, c) });
      }
      return { state: 'bardo', mood: now < Bard.until[c] ? 'cantando' : '', act: 'stay' };
    },
  },
  { // Cazador (vida de los NPC, fase 4): componente Hunter (lo pone game.js en `townDay` y lo planifica `npcEconomySystem` de town.js).
    // Con un cadáver suyo (lo mató él o su perro) va y lo despieza (BUTCHER.ms, foco en la casilla) → `hunterButcher`. Si el plan
    // es vender, va al puesto de ese vendedor → `hunterSell`. Si es cazar, dispara a la presa más cercana que vea (`prey`) o recorre
    // los alrededores de la ciudad (`huntSpot`). Sin plan, descansa en la taberna. Comer y dormir (regla `taberna`) van antes.
    name: 'cazador',
    decide(k) {
      const { world, c, info, now } = k;
      if (!info.hunter || !hasComponent(world, c, Hunter)) return null;
      const far = (x, y, n) => Math.max(Math.abs(x - Position.x[c]), Math.abs(y - Position.y[c])) > n;
      const corpse = Hunter.corpse[c], plan = Hunter.plan[c];
      if (corpse) {
        const { x, y } = corpse;
        if (far(x, y, 1)) {
          Hunter.until[c] = 0;
          return { state: 'despiezar', x, y, near: 1, mood: '', act: 'go' };
        }
        if (!Hunter.until[c]) {
          Hunter.until[c] = now + BUTCHER[CREATURES[corpse.kind].size].ms;
          world.dirty.add(c);
        } else if (now >= Hunter.until[c]) {
          Hunter.until[c] = 0;
          world.dirty.add(c);
          k.events.push({ type: 'hunterButcher', a: c, aName: label(world, c), at: [x, y] });
        }
        return { state: 'despiezar', mood: '', act: 'stay' };
      }
      if (plan?.sell) {
        const { x, y } = plan;
        if (far(x, y, 1)) return { state: 'vender', x, y, near: 1, mood: '', act: 'go' };
        k.events.push({ type: 'hunterSell', a: c, aName: label(world, c), to: plan.sell });
        Hunter.plan[c] = null; // game.js decide la próxima parada
        return { state: 'vender', mood: '', act: 'stay' };
      }
      if (plan === 'hunt') {
        const cur = Creature.target[c];
        const t = Creature.state[c] === 'cazar_npc' && k.seen.includes(cur) && targetable(world, cur) ? cur
          : nearest(world, c, k.seen.filter((o) => info.prey.includes(kindOf(world, o)) && !Creature.owner[o] && targetable(world, o)));
        if (t >= 0) return { state: 'cazar_npc', target: t, mood: 'hostil', act: 'attack' };
        if (!Hunter.spot[c] || !far(Hunter.spot[c].x, Hunter.spot[c].y, 2) || now - Hunter.spotAt[c] > HUNT_WALK_MS) {
          Hunter.spot[c] = huntSpot(world, c);
          Hunter.spotAt[c] = now;
        }
        const spot = Hunter.spot[c];
        return spot ? { state: 'batida', x: spot.x, y: spot.y, near: 2, mood: '', act: 'go' } : null;
      }
      const [bar] = townSpots(gameMap.town, 'tabernero'); // sin nada que hacer: descansa en la taberna, cerca de la barra
      if (!bar) return null;
      return far(bar.x, bar.y, 3) ? { state: 'descanso', x: bar.x, y: bar.y, near: 3, mood: '', act: 'go' } : { state: 'descanso', mood: '', act: 'stay' };
    },
  },
  { // Perro del cazador (vida de los NPC, fase 4; world.dogs: perro → cazador): lo sigue a todos lados (lleva sus alforjas),
    // ataca lo que él caza y come de su mano (no tiene hambre). Sin cazador (murió), espera a que aparezca el nuevo.
    name: 'jauria',
    decide(k) {
      const { world, c } = k, h = world.dogs?.get(c);
      if (h === undefined) return null;
      Creature.hunger[c] = 0;
      if (!entityExists(world, h) || !hasComponent(world, h, Hunter)) return { state: 'jauria', mood: '', act: 'stay' }; // murió (Hunter se va con él)
      const t = Creature.target[h];
      if (Creature.state[h] === 'cazar_npc' && t >= 0 && k.seen.includes(t) && targetable(world, t)) return { state: 'jauria', target: t, mood: 'hostil', act: 'attack' };
      return dist(c, h) > 2 ? { state: 'jauria', x: Position.x[h], y: Position.y[h], near: 1, mood: '', act: 'go' } : { state: 'jauria', mood: '', act: 'stay' };
    },
  },
  { // Oficio (vida de los NPC, fase 3): `npcEconomySystem` (town.js) le asigna un trabajo (componente NpcJob: receta, dónde, cuánto) cuando
    // le falta stock: va a la estación (o se queda en su puesto si la receta no pide estación), trabaja `ms` (foco en la casilla:
    // `entView.work`) y emite `npcCraft` (game.js gasta del cofre y guarda el producto). Va después de `taberna`.
    name: 'oficio',
    decide(k) {
      const { world, c, now } = k;
      if (!hasComponent(world, c, NpcJob)) return null;
      const x = NpcJob.x[c], y = NpcJob.y[c], near = NpcJob.near[c];
      if (Math.max(Math.abs(x - Position.x[c]), Math.abs(y - Position.y[c])) > near) {
        return { state: 'oficio', x, y, near, mood: '', act: 'go' };
      }
      if (!NpcJob.until[c]) {
        NpcJob.until[c] = now + NpcJob.ms[c];
        world.dirty.add(c);
      } else if (now >= NpcJob.until[c]) {
        const recipe = NpcJob.recipe[c];
        removeComponent(world, c, NpcJob);
        world.dirty.add(c);
        k.events.push({ type: 'npcCraft', a: c, aName: label(world, c), recipe, at: [x, y] });
      }
      return { state: 'oficio', mood: '', act: 'stay' };
    },
  },
  { // Templo (supervivencia, fase 2): el sacerdote vuelve junto al altar (su `home`, punto `sacerdote` del plano) y se queda ahí
    // para curar (handler `cure` de game.js). Comer y dormir (regla `taberna`) van antes.
    name: 'templo',
    decide(k) {
      const { c } = k;
      if (!k.info.priest) return null;
      return homeDist(c, c) ? { state: 'templo', x: Creature.homeX[c], y: Creature.homeY[c], mood: '', act: 'go' } : { state: 'templo', mood: '', act: 'stay' };
    },
  },
  { // Puesto (ciudad, fase 3): un vendedor de la ciudad (`npc`) vuelve a su puesto y se queda ahí atendiendo. Va después de
    // huir y defenderse: si lo atacan, huye primero y después vuelve.
    name: 'puesto',
    decide(k) {
      const { c } = k;
      if (!k.info.vendor) return null;
      return homeDist(c, c) ? { state: 'puesto', x: Creature.homeX[c], y: Creature.homeY[c], mood: '', act: 'go' } : { state: 'puesto', mood: '', act: 'stay' };
    },
  },
  { // Arreado (mascotas, fase 2): si su dueño arrea (Herding) y la última tirada salió, se aleja de él (salvo atada o atacando)
    // y se queda donde la deje (orden quedarse): así se mete al rebaño en el corral.
    name: 'arreado',
    decide(k) {
      const { world, c } = k, o = k.owner;
      if (o < 0 || !hasComponent(world, o, Herding) || !Herding.ok[o] || dist(c, o) > HERD_R || ['atar', 'atacar'].includes(Creature.order[c])) return null;
      Creature.order[c] = 'quedarse';
      Creature.homeX[c] = Position.x[c];
      Creature.homeY[c] = Position.y[c];
      const dx = Math.sign(Position.x[c] - Position.x[o]), dy = Math.sign(Position.y[c] - Position.y[o]);
      return { state: 'arreado', x: Position.x[c] + dx * 2, y: Position.y[c] + dy * 2, mood: '', act: 'go' };
    },
  },
  { // Mascota (rules/pets.js): cumple la orden de su dueño. Atacar: al objetivo mientras lo vea (si no, vuelve a seguir).
    // Traer, rastrear y guardar (fase 3): ver petTrick. Seguir: va hacia el dueño si se aleja y su sitio pasa a ser donde
    // está él (deambula a su lado); con el truco defender, ataca a quien ataque a su dueño. Quedarse o atada: no decide nada
    // (deambula cerca de donde la dejaron).
    name: 'mascota',
    decide(k) {
      const { world, c } = k, o = k.owner;
      if (!Creature.owner[c]) return null;
      if (o >= 0 && hasComponent(world, o, Working) && Working.train[o]?.pet === c) return { state: 'entrenar', mood: '', act: 'stay' }; // la están entrenando: quieta
      // Necesidades (instinto): con hambre o cansada, y sin peligro, deja la orden; las reglas de abajo cazan, comen, pastan,
      // descansan o le piden comida al dueño (`pedir`). Defenderse y huir ya van antes que esta regla: pasan por encima de toda orden.
      const need = petNeed(k);
      if (need === 'descansar') return { state: 'descansar', mood: '', act: 'stay' };
      if (need === 'comer') return null;
      if (Creature.carry[c] && Creature.order[c] !== 'traer') dropCarried(world, c, Position.x[c], Position.y[c], k.events, o); // se le ordenó otra cosa
      if (Creature.order[c] === 'atacar') {
        const t = Creature.aim[c];
        if (targetable(world, t) && k.seen.includes(t) && !friend(world, c, t)) return { state: 'mascota', target: t, mood: 'hostil', act: 'attack' };
        Creature.order[c] = 'seguir';
        Creature.aim[c] = -1;
      }
      const trick = petTrick(k);
      if (trick) return trick;
      if (o < 0 || Creature.order[c] !== 'seguir') return null;
      Creature.homeX[c] = Position.x[o];
      Creature.homeY[c] = Position.y[o];
      if (knows(Creature.tricks[c], 'defender')) {
        const foe = nearest(world, c, k.seen.filter((e) => !friend(world, c, e) && (hasComponent(world, e, Creature)
          ? Creature.target[e] === o && Creature.mood[e] === 'hostil' : hasComponent(world, e, AttackIntent) && AttackIntent.target[e] === o)));
        if (foe >= 0) return { state: 'mascota', target: foe, mood: 'hostil', act: 'attack' };
      }
      return dist(c, o) > FOLLOW_R ? { state: 'seguir', target: o, x: Position.x[o], y: Position.y[o], mood: '', act: 'go' } : null;
    },
  },
  // G4b2 (cualidades en todas partes): el ladrón (osgo) le roba al que duerme a la vista, también fuera de su guarida (en ella lo
  // decide `guarida`). Antes que `cazar`: al dormido no lo ataca.
  { name: 'robar', decide: (k) => (Creature.owner[k.c] ? null : stealStep(k, k.seen)) },
  { // Territorio: avisa (gruñido) al que entra en su zona y, si no se va en WARN_MS, ataca. Lo persigue
    // hasta 1,5 veces el radio de su sitio.
    name: 'territorio',
    decide(k) {
      const { world, c, info, now } = k;
      if (info.temper !== 'territorial' || Creature.owner[c]) return null; // una mascota no tiene territorio
      const cur = Creature.target[c];
      const keep = cur >= 0 && k.seen.includes(cur) && homeDist(c, cur) <= info.territory * 1.5
        && ['avisar', 'territorio'].includes(Creature.state[c]);
      const calm = (o) => isPlayer(world, o) && Creature.tame[c] >= CALM_TAME; // ya confía en las personas (mascotas: comida)
      const t = keep && !calm(cur) ? cur : nearest(world, c, k.seen.filter((o) => kindOf(world, o) !== info.key && homeDist(c, o) <= info.territory && !calm(o)));
      if (t < 0) return null;
      if (t !== cur || Creature.state[c] !== 'avisar' && Creature.state[c] !== 'territorio') {
        Creature.warnedAt[c] = now;
        k.events.push({ type: 'growl', a: c, b: t, aName: label(world, c) });
      }
      return now - Creature.warnedAt[c] < WARN_MS
        ? { state: 'avisar', target: t, mood: 'alerta', act: 'stay' }
        : { state: 'territorio', target: t, mood: 'hostil', act: 'attack' };
    },
  },
  // G4c (#110), rasgo `envolver` (cualidad de la criatura: suelta, con /spawn o de mascota no): a su hora de comida se come a su
  // envuelto; si ve a un indefenso que es su presa, lo envuelve; si no, lleva a su envuelto a casa (cocoonStep).
  { name: 'capullo', decide: (k) => (hasTrait(k.info, 'envolver') && !Creature.owner[k.c] ? cocoonStep(k) : null) },
  { // Acechar (emboscada): con hambre y la presa lejos, se acerca oculta (sigilo) hasta tenerla cerca.
    name: 'acechar',
    decide(k) {
      const { world, c, info } = k;
      if (!hasTrait(info, 'emboscada') || !hungryHunter(k)) return null;
      const t = nearest(world, c, k.seen.filter((o) => isPrey(k, o)));
      return t < 0 || dist(c, t) <= TRAITS.emboscada.range ? null : { state: 'acechar', target: t, mood: '', act: 'attack', sneak: true };
    },
  },
  { // Cazar: con hambre, la presa más cercana de su lista; personas solo si caza personas y están heridas,
    // en el suelo o la manada es de 3 o más. Los monstruos hostiles atacan a las personas siempre. Quien embosca
    // sigue oculto hasta el golpe (attack() lo revela).
    name: 'cazar',
    decide(k) {
      const { world, c, info } = k;
      if (!hungryHunter(k)) return null;
      const cur = Creature.target[c];
      // G4b2 (cualidades en todas partes): el ladrón no ataca al dormido (le roba: regla `robar`); el rematador va primero por
      // el caído; el furtivo se acerca en sigilo para golpear desde lo oculto.
      const prey = k.seen.filter((o) => isPrey(k, o) && !(hasTrait(info, 'ladron') && sleeping(world, o)));
      const down = hasTrait(info, 'rematador') ? downed(world, c, prey) : -1;
      const t = down >= 0 ? down : ['cazar', 'acechar'].includes(Creature.state[c]) && prey.includes(cur) ? cur : nearest(world, c, prey);
      const sneak = (hasTrait(info, 'emboscada') && hasComponent(world, c, Hidden)) || (hasTrait(info, 'furtivo') && dist(c, t) > 1);
      return t < 0 ? null : { state: 'cazar', target: t, mood: 'hostil', act: 'attack', sneak };
    },
  },
  { // Oportunismo: los carroñeros (y los depredadores con algo de hambre) van por lo que está en el suelo.
    name: 'rematar',
    decide(k) {
      const { world, c, info } = k;
      if (info.diet !== 'carronero' && !(info.temper === 'depredador' && k.hunger >= PECKISH)) return null;
      const t = nearest(world, c, k.seen.filter((o) => hasComponent(world, o, Dying) && !friend(world, c, o)));
      return t < 0 ? null : { state: 'rematar', target: t, mood: 'hostil', act: 'attack' };
    },
  },
  { // G4b2 (cualidades en todas partes): los de `drinks` van al alcohol que ven tirado y beben un trago (act `drinkPile`). En
    // una guarida lo decide `guarida` (drinkStep); un monstruo que ve a alguien lo ataca antes (regla `cazar`).
    name: 'beber',
    decide(k) {
      const { world, c, info } = k;
      if (!info.drinks || Creature.owner[c]) return null;
      const p = nearest(world, c, query(world, [Pile, Position]).filter((o) => dist(c, o) <= info.perception && Pile.items[o].some(boozy) && lineOfSight(c, o)));
      if (p < 0) return null;
      return dist(c, p) === 0 ? { state: 'beber', target: p, mood: '', act: 'drinkPile', item: Pile.items[p].find(boozy).id }
        : { state: 'beber', x: Position.x[p], y: Position.y[p], mood: '', act: 'go' };
    },
  },
  { // Comer: comida de su dieta en el suelo (cadáveres y carne si come carne; forraje si pasta: también la que le dejan las
    // personas para domesticarla, desde LURE_HUNGER) o pasto bajo sus pies (si pasta, desde PECKISH).
    // Granja silvestre, fase 3: las aves granívoras (`seeds`) solo van por semillas y granos (GRAINS), desde el doble de lejos;
    // y un animal salvaje que va a comer cerca de un espantapájaros o del fuego se enfrenta a él (`scared`): si pierde, huye.
    name: 'comer',
    decide(k) {
      const { world, c, info } = k;
      // G4b2, rasgo `come_muertos` (el necrófago): va por los cadáveres (también el de una persona) aunque no tenga hambre. En una
      // guarida lo decide la regla `guarida` (corpseStep); esto es para el que anda suelto (/spawn).
      const ghoul = hasTrait(info, 'come_muertos');
      if (k.hunger < LURE_HUNGER && !ghoul) return null;
      const reach = info.seeds ? info.perception * 2 : info.perception;
      const wants = (base) => (ghoul && (ITEMS[base]?.cat === 'cadaver' || base === PERSON_CORPSE))
        || (edible(info.diet, base) && (!info.seeds || GRAINS.has(base) || ITEMS[base].cat === 'cadaver'));
      const piles = query(world, [Pile, Position]).filter((p) => dist(c, p) <= reach
        && Pile.items[p].some((i) => wants(i.base)) && lineOfSight(c, p));
      const p = nearest(world, c, piles);
      const fear = p >= 0 ? scared(k, Position.x[p], Position.y[p]) : null;
      if (fear?.flee) return fear.flee;
      if (p >= 0 && !fear) return dist(c, p) === 0
        ? { state: 'comer', target: p, mood: '', act: 'eat' }
        : { state: 'comer', x: Position.x[p], y: Position.y[p], mood: '', act: 'go' };
      const f = feederNear(world, c, info.diet); // comedero (mascotas, fase 2): se come desde la casilla de al lado
      if (f) return Math.max(Math.abs(f.x - Position.x[c]), Math.abs(f.y - Position.y[c])) <= 1
        ? { state: 'comer', x: f.x, y: f.y, mood: '', act: 'eatFeeder' }
        : { state: 'comer', x: f.x, y: f.y, mood: '', act: 'go' };
      // Animales y cultivos (supervivencia y agricultura, fase 6): los herbívoros y omnívoros salvajes y el ganado suelto (sin
      // dueño) van por lo sembrado (world.crops, de game.js) y se lo comen: hay que cercar el campo. Las mascotas, no.
      if ((info.diet === 'herbivoro' || info.diet === 'omnivoro') && !Creature.owner[c]) {
        const cr = cropNear(world, c, reach, info.seeds);
        const fearCrop = cr ? scared(k, cr.x, cr.y) : null;
        if (fearCrop?.flee) return fearCrop.flee;
        if (cr && !fearCrop) return cr.d === 0 ? { state: 'comer', x: cr.x, y: cr.y, mood: '', act: 'eatCrop' } : { state: 'comer', x: cr.x, y: cr.y, mood: '', act: 'go' };
      }
      if (k.hunger < PECKISH) return null;
      if ((info.diet === 'herbivoro' || info.diet === 'omnivoro') && GRAZE.has(tileAt(Position.x[c], Position.y[c]))) {
        return { state: 'pastar', mood: '', act: 'graze' };
      }
      return null;
    },
  },
  { // Pedir (mascotas): con hambre y nada que comer cerca (las reglas de arriba no decidieron), va junto a su dueño y espera a
    // que le dé de comer.
    name: 'pedir',
    decide(k) {
      const { world, c } = k, o = k.owner;
      if (!Creature.owner[c] || o < 0 || k.hunger < HUNGRY) return null;
      return dist(c, o) > 1 ? { state: 'pedir', x: Position.x[o], y: Position.y[o], mood: '', act: 'go' } : { state: 'pedir', mood: '', act: 'stay' };
    },
  },
  { // Manada: sigue al líder (el de menor eid a la vista) si se aleja.
    name: 'manada',
    decide(k) {
      if (!k.info.pack || !k.allies.length) return null;
      const lead = Math.min(k.c, ...k.allies);
      return lead === k.c || dist(k.c, lead) <= 3 ? null
        : { state: 'manada', x: Position.x[lead], y: Position.y[lead], mood: '', act: 'go' };
    },
  },
  { // Trampa (grados, fase 5.2b): una presa salvaje que `fitsTrap` se acerca a veces a una trampa libre a ≤ TRAP_LURE_R
    // (curiosidad, olor), como al anzuelo; al pisarla, `trapStep` decide si cae. Después del instinto (huir, comer).
    name: 'trampa',
    decide(k) {
      const { world, c, info } = k;
      if (Creature.owner[c] || info.npc || !world.traps?.size || (Creature.state[c] !== 'trampa' && Math.random() >= TRAP_LURE)) return null;
      const t = trapNear(world, c, info);
      return t ? { state: 'trampa', x: t[0], y: t[1], mood: '', act: 'go' } : null;
    },
  },
  { // G4c (#122), rasgo `colgarse` (la araña tejedora): sin otra cosa que hacer, va al árbol libre más cercano; ahí teje telarañas
    // ocultas alrededor (hasta TRAITS.colgarse.webs, act `weave`) y espera escondida. Cualquier presa la interrumpe (regla `cazar`).
    name: 'tejer',
    decide(k) {
      const { world, c, info } = k;
      if (!hasTrait(info, 'colgarse')) return null;
      if (!onTree(c)) {
        const tree = treeNear(world, c, -1);
        return tree ? { state: 'colgarse', x: tree.x, y: tree.y, mood: '', act: 'go' } : null;
      }
      const spot = weaveSpot(world, c);
      return spot ? { state: 'tejer', x: spot.x, y: spot.y, mood: '', act: 'weave', sneak: true } : { state: 'colgada', mood: '', act: 'stay', sneak: true };
    },
  },
  { // Acecho: sin otra cosa que hacer, espera quieta y oculta (cocodrilo, víbora). #14, `anfibio`: espera en el agua (si está en
    // tierra, primero va a la más cercana; sin agua cerca, espera donde está).
    name: 'esperar',
    decide(k) {
      if (!hasTrait(k.info, 'acecho') || fatigueState(Actor.stats[k.c])) return null;
      const w = hasTrait(k.info, 'anfibio') && !inWater(k.world, k.c) && waterNear(k.world, k.c);
      return w ? { state: 'esperar', x: w.x, y: w.y, mood: '', act: 'go' } : { state: 'esperar', mood: '', act: 'stay', sneak: true };
    },
  },
  { // Descansar si está cansada.
    name: 'descansar',
    decide: (k) => (fatigueState(Actor.stats[k.c]) ? { state: 'descansar', mood: '', act: 'stay' } : null),
  },
  { // Deambular cerca de su sitio.
    name: 'deambular',
    decide(k) {
      const { c, info } = k;
      if (homeDist(c, c) > (Creature.owner[c] ? (Creature.order[c] === 'atar' ? TIE_R : STAY_R) : info.territory ?? HOME_R)) return { state: 'deambular', x: Creature.homeX[c], y: Creature.homeY[c], mood: '', act: 'go' };
      // #14, `anfibio`: no se aleja más de `range` casillas del agua (si se pasó, vuelve a la más cercana).
      const w = hasTrait(info, 'anfibio') && !Creature.owner[c] && waterNear(k.world, c);
      if (w && Math.max(Math.abs(w.x - Position.x[c]), Math.abs(w.y - Position.y[c])) > TRAITS.anfibio.range) return { state: 'deambular', x: w.x, y: w.y, mood: '', act: 'go' };
      return { state: 'deambular', mood: '', act: 'wander' };
    },
  },
];

// Peligro para una mascota: alguien la atacó hace poco, la orden atacar sigue en pie o una criatura hostil va por ella o por su
// dueño. Sin peligro, el hambre (≥ HUNGRY) o el cansancio pasan por encima de las órdenes (petNeed).
function petDanger(k) {
  const { world, c } = k;
  if (attacker(k) >= 0 || (Creature.order[c] === 'atacar' && k.seen.includes(Creature.aim[c]))) return true;
  return k.seen.some((e) => hasComponent(world, e, Creature) && Creature.mood[e] === 'hostil' && (Creature.target[e] === c || Creature.target[e] === k.owner));
}
// 'descansar' (fatigada: descansa hasta bajar de PET_RESTED), 'comer' (con hambre) o null.
const PET_RESTED = 20;
function petNeed(k) {
  const { c } = k, f = Actor.stats[c].fatigue ?? 0;
  const tired = Creature.state[c] === 'descansar' ? f > PET_RESTED : fatigueState(Actor.stats[c]) >= 1;
  if (!tired && k.hunger < HUNGRY) return null;
  if (petDanger(k)) return null;
  return tired ? 'descansar' : 'comer';
}

// Trucos con orden propia (mascotas, fase 3), para la regla `mascota`: traer (va al montón de `aim`, toma lo que pueda llevar,
// vuelve al dueño y lo deja a sus pies), rastrear (va hacia el animal de `aim` y se queda a TRACK_STOP avisando) y guardar
// (gruñe a quien se acerque a GUARD_R de su sitio y, si no se va en WARN_MS, ataca). null = no aplica (vuelve a seguir o deambula).
function petTrick(k) {
  const { world, c, now } = k, o = k.owner, order = Creature.order[c], t = Creature.aim[c];
  const back = () => { Creature.order[c] = 'seguir'; Creature.aim[c] = -1; return null; };
  if (order === 'traer') {
    if (Creature.carry[c]) {
      if (o < 0) return { state: 'traer', mood: '', act: 'dropFetch' }; // el dueño se fue: lo deja aquí
      return dist(c, o) <= 1 ? { state: 'traer', target: o, mood: '', act: 'dropFetch' } : { state: 'traer', x: Position.x[o], y: Position.y[o], mood: '', act: 'go' };
    }
    if (t < 0 || !entityExists(world, t) || !hasComponent(world, t, Pile)) return back();
    return dist(c, t) === 0 ? { state: 'traer', target: t, mood: '', act: 'fetch' } : { state: 'traer', x: Position.x[t], y: Position.y[t], mood: '', act: 'go' };
  }
  if (order === 'rastrear') {
    if (!targetable(world, t) || !hasComponent(world, t, Creature)) return back();
    return dist(c, t) <= TRACK_STOP ? { state: 'rastrear', mood: 'alerta', act: 'stay' } : { state: 'rastrear', x: Position.x[t], y: Position.y[t], mood: '', act: 'go' };
  }
  if (order === 'guardar') {
    const p = protect(k); // Guardian (petGuardian): primero las amenazas de su sitio
    if (p) return p;
    const cur = Creature.target[c];
    const intruder = (e) => !friend(world, c, e) && homeDist(c, e) <= GUARD_R && (isPlayer(world, e) || Creature.mood[e] === 'hostil');
    const tt = ['avisar', 'guardar'].includes(Creature.state[c]) && k.seen.includes(cur) && intruder(cur) ? cur : nearest(world, c, k.seen.filter(intruder));
    if (tt < 0) return null;
    if (tt !== cur || !['avisar', 'guardar'].includes(Creature.state[c])) {
      Creature.warnedAt[c] = now;
      k.events.push({ type: 'growl', a: c, b: tt, aName: label(world, c) });
    }
    return now - Creature.warnedAt[c] < WARN_MS ? { state: 'avisar', target: tt, mood: 'alerta', act: 'stay' } : { state: 'guardar', target: tt, mood: 'hostil', act: 'attack' };
  }
  return null;
}

// Suelta en (x, y) lo que lleva en la boca (traer): al montón de ahí; game.js mueve el objeto en la DB (evento `fetchDrop`).
// o = dueño conectado (recibe el aviso) o −1; delivered = se lo dejó a sus pies.
export function dropCarried(world, c, x, y, events, o = -1, delivered = false) {
  const it = Creature.carry[c];
  if (!it) return;
  Creature.carry[c] = null;
  addToPile(world, x, y, [it]);
  events.push({ type: 'fetchDrop', a: o, b: c, bName: label(world, c), item: it.base, qty: it.qty, itemId: it.id, x, y, at: [x, y], delivered, private: true });
}

// ---------- Lazo ----------
// a enlaza a b con el lazo de CD `dc` (id `item` de su inventario). Un lazo por mano: el anterior se suelta.
function lassoOn(world, a, b, { dc, grip, item }, now, events) {
  world.lassos ??= new Map();
  if (world.lassos.has(a)) freeLasso(world, world.lassos.get(a), events);
  if (hasComponent(world, b, Lassoed)) freeLasso(world, b, events);
  addComponent(world, b, Lassoed);
  Lassoed.by[b] = a;
  Lassoed.dc[b] = dc;
  Lassoed.item[b] = item;
  Lassoed.grip[b] = grip;
  Lassoed.next[b] = now + LASSO_ESCAPE * dnd.ROUND_MS;
  world.lassos.set(a, b);
  for (const C of [Running, MoveIntent]) if (hasComponent(world, b, C)) removeComponent(world, b, C);
  stopWork(world, b, events);
  world.dirty.add(b);
  world.dirtySelf.add(a);
  world.dirtySelf.add(b);
}

// Suelta al enlazado b (why: 'escaped' se soltó, 'released' lo soltó su dueño, otro = se cortó). El lazo sigue en la mano.
export function freeLasso(world, b, events, why = '') {
  if (!hasComponent(world, b, Lassoed)) return;
  const a = Lassoed.by[b], cuffs = Lassoed.item[b] === null; // grilletes de un guardia (ciudad, fase 4)
  removeComponent(world, b, Lassoed);
  if (world.lassos?.get(a) === b) world.lassos.delete(a);
  world.dirty.add(b);
  world.dirtySelf.add(b);
  if (entityExists(world, a)) world.dirtySelf.add(a);
  if (why) events.push({ type: 'lassoFree', a: b, b: a, aName: label(world, b), bName: entityExists(world, a) ? label(world, a) : '', why, cuffs });
}

// Arrastrar al enlazado t un paso hacia (nx, ny), adonde va su dueño a: d20 + presa de a contra d20 + presa de t. Entrena Cuerpo a
// cuerpo y cansa. true si lo arrastró (a puede avanzar). El paso de t sigue el camino (A*) hasta quedar al lado de a: rodea
// muebles y paredes y pasa por la puerta que a abrió (en línea recta se trababa entre una silla y una puerta).
const DRAG_NODES = 400;
function drag(world, a, t, nx, ny, now, events) {
  const hold = grappleBonus(world, a) + (Lassoed.grip[t] ?? 0); // el lazo de cuero agarra mejor
  const mine = dnd.d20() + hold, theirs = dnd.d20() + grappleBonus(world, t), ok = mine >= theirs;
  const pass = (x, y) => (x !== nx || y !== ny) && !isOccupied(world, x, y) && canEnter(world, t, x, y); // (nx, ny): adonde va a
  const [sx, sy] = findPath({ x: Position.x[t], y: Position.y[t] }, { x: Position.x[a], y: Position.y[a] }, [1, 1], pass, DRAG_NODES)?.[0]
    ?? [Math.sign(nx - Position.x[t]), Math.sign(ny - Position.y[t])];
  const tx = Position.x[t] + sx, ty = Position.y[t] + sy;
  const free = (sx || sy) && pass(tx, ty);
  if (isPlayer(world, a)) trainSkill(world, a, 'cuerpo_a_cuerpo', dnd.rollXp(theirs - hold, ok), events); // lo que necesitaba el d20
  tire(world, a, FATIGUE.drag, events);
  if (!ok || !free) {
    events.push({ type: 'dragFail', a, b: t, bName: label(world, t), blocked: ok && !free, private: true });
    return false;
  }
  const solid = hasComponent(world, t, Collider);
  if (solid) vacate(world, t);
  Position.x[t] = tx;
  Position.y[t] = ty;
  if (solid) occupy(world, t);
  stopWork(world, t, events);
  world.dirty.add(t);
  if (hasComponent(world, t, Creature)) Creature.nextThink[t] = 0;
  return true;
}

// Cada LASSO_ESCAPE asaltos el enlazado intenta soltarse (d20 + lo mejor entre zafarse, slipBonus, y romper, burstBonus, contra la CD del
// lazo + el agarre de quien lo sostiene; los grilletes, todavía Des en vez de zafarse: issue aparte) y, siempre, el lazo se corta si
// su dueño ya no puede sostenerlo (fantasma, en el suelo, sin el lazo en el inventario o demasiado lejos).
export function lassoSystem(world, now) {
  const events = [];
  for (const [a, b] of [...(world.lassos ?? [])]) {
    if (!hasComponent(world, b, Lassoed)) { world.lassos.delete(a); continue; }
    // Los grilletes del guardia (item null, ciudad fase 4) no son un objeto del inventario.
    const holds = entityExists(world, a) && canAct(world, a) && (Lassoed.item[b] === null || Inventory.items[a]?.some((i) => i.id === Lassoed.item[b])) && dist(a, b) <= LASSO_R + 2;
    if (!holds) { freeLasso(world, b, events, 'lost'); continue; }
    if (now < Lassoed.next[b]) continue;
    Lassoed.next[b] = now + LASSO_ESCAPE * dnd.ROUND_MS;
    // Contra la CD del lazo más el agarre de quien lo sostiene (Cuerpo a cuerpo + Fue): un buen lazo en buenas manos no se suelta.
    const cuffs = Lassoed.item[b] === null, slip = cuffs ? dexMod(world, b) : slipBonus(world, b);
    const fue = cuffs ? strMod(world, b) + sizeMod(world, b) : burstBonus(world, b);
    const bonus = Math.max(slip, fue), roll = dnd.d20(), dc = Lassoed.dc[b] + Math.max(0, grappleBonus(world, a)), ok = roll + bonus >= dc;
    if (!cuffs) trainFree(world, b, fue > slip, dc, bonus, ok, events);
    if (ok) freeLasso(world, b, events, 'escaped');
  }
  return events;
}

// ¿Se come eso una criatura de esa dieta? Cadáveres si come carne; si no, lo que tenga su dieta en `feeds` (items.js).
export const edible = (diet, base) => (EATS_MEAT.has(diet) && ITEMS[base].cat === 'cadaver') || feeds(base, diet);

// Comedero más cercano a ≤ FEEDER_R de c con algo de su dieta ({x, y}) o null (mascotas, fase 2). Lo huele: sin línea de visión.
function feederNear(world, c, diet) {
  let best = null, d = Infinity;
  for (const [k, items] of world.chests) {
    const [x, y] = k.split(',').map(Number), dd = Math.max(Math.abs(x - Position.x[c]), Math.abs(y - Position.y[c]));
    if (dd > FEEDER_R || dd >= d || !TILES[tileAt(x, y)]?.feeder || !items.some((i) => edible(diet, i.base))) continue;
    [best, d] = [{ x, y }, dd];
  }
  return best;
}

// Animales y cultivos (fase 6): el cultivo más cercano a ≤ r de la criatura c (world.crops: "x,y" → cultivo), o null.
function cropNear(world, c, r, grainOnly) {
  let best = null;
  for (const [k, cr] of world.crops ?? []) {
    if (cr.eaten || (grainOnly && !CROPS[cr.kind].grain)) continue;
    const [x, y] = k.split(',').map(Number), d = Math.max(Math.abs(x - Position.x[c]), Math.abs(y - Position.y[c]));
    if (d <= r && (!best || d < best.d)) best = { x, y, d };
  }
  return best;
}

// Granja silvestre, fase 3 (issue #27): ¿un espanto (tile con `scare`: espantapájaros, fogata, hogar) a ≤ SCARE_R de la comida
// de (x, y) le quita las ganas a la criatura salvaje k.c? Tirada enfrentada: el espanto d20 + scare contra el animal d20 +
// Voluntad + SCARE_SIZE (empate: gana el animal). Se recuerda por espanto (componente Scared: "x,y" → {until, brave}): si
// ganó el animal, no le teme a ese espanto por SCARE_IMMUNE_MS; si perdió, no vuelve a intentarlo por SCARE_MS. Devuelve null
// (nada lo asusta) o {flee}: la decisión de huir del espanto (null si ya está lejos: solo deja esa comida). fireOnly: solo el
// fuego (aiSystem: espanta a todo animal que se acerque, no solo al que viene a comer).
function scared(k, x, y, fireOnly = false) {
  const { world, c, info, now, events } = k;
  if (Creature.owner[c] || mindless(info)) return null; // G4c (#122): al sin mente no lo espanta nada (no piensa)
  let mem = hasComponent(world, c, Scared) ? Scared.mem[c] : null;
  for (let dy = -SCARE_R; dy <= SCARE_R; dy++) {
    for (let dx = -SCARE_R; dx <= SCARE_R; dx++) {
      const sx = x + dx, sy = y + dy, t = TILES[tileAt(sx, sy)];
      if (!t?.scare || (fireOnly && !t.fire)) continue;
      const key = `${sx},${sy}`, m = mem?.get(key);
      let afraid = m && now < m.until ? !m.brave : null;
      if (afraid === null) {
        const fright = dnd.d20() + t.scare, roll = dnd.d20(), bonus = (info.saves?.vol ?? 0) + (SCARE_SIZE[info.size] ?? 0);
        afraid = roll + bonus < fright;
        if (!mem) {
          addComponent(world, c, Scared);
          Scared.mem[c] = mem = new Map();
        }
        mem.set(key, { until: now + (afraid ? SCARE_MS : SCARE_IMMUNE_MS), brave: !afraid });
        events.push({ type: 'scare', a: c, aName: label(world, c), what: t.name, art: t.art === 'un' ? 'el' : 'la', roll, bonus, dc: fright, ok: afraid, at: [sx, sy] });
      }
      if (!afraid) continue;
      const far = Math.max(Math.abs(Position.x[c] - sx), Math.abs(Position.y[c] - sy)) > SCARE_FLEE_R;
      return { flee: far ? null : { state: 'espantado', x: sx, y: sy, mood: 'huye', act: 'fleeFrom' } };
    }
  }
  return null;
}

// Come una ración de su dieta del comedero de (x, y) (MEAT_FOOD de hambre). Lo quita de world.chests y devuelve lo que game.js
// persiste (evento `eat` con `chest`), o null.
function eatFromFeeder(world, x, y, diet) {
  const items = world.chests.get(key(x, y)), it = items?.find((i) => edible(diet, i.base));
  if (!it) return null;
  it.qty--;
  if (!it.qty) items.splice(items.indexOf(it), 1);
  return { itemId: it.id, left: it.qty, empty: false, food: MEAT_FOOD, name: ITEMS[it.base].name, chest: [x, y] };
}

// Come del montón: un cadáver entero (CORPSE_FOOD de hambre) o una ración de su dieta (MEAT_FOOD). Baja la cantidad
// en el mundo y devuelve lo que game.js persiste.
// people (G4b2, rasgo `come_muertos`: el necrófago): también el cadáver de una persona.
function eatFromPile(world, pile, diet, people = false) {
  const it = Pile.items[pile].find((i) => (EATS_MEAT.has(diet) && ITEMS[i.base].cat === 'cadaver') || (people && i.base === PERSON_CORPSE))
    ?? Pile.items[pile].find((i) => edible(diet, i.base));
  if (!it) return null;
  const food = ITEMS[it.base].cat === 'cadaver' ? CORPSE_FOOD : MEAT_FOOD, name = ITEMS[it.base].name;
  it.qty--;
  if (!it.qty) Pile.items[pile] = Pile.items[pile].filter((i) => i !== it);
  if (Pile.items[pile].length) updatePileLook(world, pile);
  else world.dirty.add(pile);
  return { itemId: it.id, left: it.qty, empty: !Pile.items[pile].length, food, name, coat: coatOf(world, it.id) }; // G4d1: envenenado
}

// Estampida: al huir arrolla a quien esté en la casilla hacia la que escapa (1 vez por asalto): Reflejos para
// la mitad del daño.
function trample(world, c, from, now, events) {
  const o = world.occupancy.get(key(Position.x[c] + Math.sign(Position.x[c] - Position.x[from]), Position.y[c] + Math.sign(Position.y[c] - Position.y[from])));
  if (o === undefined || o === c || kindOf(world, o) === Creature.kind[c] || !targetable(world, o) || now < Actor.nextAttack[c]) return;
  Actor.nextAttack[c] = now + dnd.ROUND_MS;
  const t = TRAITS.estampida, roll = dnd.d20(), bonus = refOf(world, o), saved = roll + bonus >= t.dc;
  const dmg = Math.max(1, Math.floor(dnd.roll(t.dmg) / (saved ? 2 : 1)));
  events.push({ type: 'trample', a: c, b: o, aName: label(world, c), bName: label(world, o), dmg, saved, roll, bonus, dc: t.dc });
  Actor.lastFight[o] = now;
  damage(world, o, dmg, c, now, events);
}

// G4a2, rasgo `rodear`: con un compañero (otro enemigo de t) ya al lado de t, la casilla del otro lado de t, si está libre, se
// puede pisar y queda a ≤ TRAITS.rodear.range; si no, null (va derecho).
function flankSpot(world, c, t) {
  if (dist(c, t) > TRAITS.rodear.range) return null;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const o = world.occupancy.get(key(Position.x[t] + dx, Position.y[t] + dy));
    if (o === undefined || o === c || o === t || !canAct(world, o) || !foeOf(world, o, t)) continue;
    const x = Position.x[t] - dx, y = Position.y[t] - dy;
    if (canEnter(world, c, x, y) && !isOccupied(world, x, y)) return { x, y };
  }
  return null;
}
// ---------- G4c (#121): el ettercap, trampero cobarde (rasgos `lanzared` y `cauto`) ----------
// Redes que le quedan hoy a c (componente WebShots: lo agrega la primera vez; al cambiar el día de juego, vuelven a `uses`).
export function netsLeft(world, c, now, set = null) {
  const day = Math.floor(now / DAY_MS);
  if (!hasComponent(world, c, WebShots)) addComponent(world, c, WebShots), WebShots.day[c] = -1;
  if (WebShots.day[c] !== day) [WebShots.left[c], WebShots.day[c]] = [TRAITS.lanzared.uses, day];
  if (set !== null) WebShots.left[c] = set;
  return WebShots.left[c];
}
// ¿t no puede escaparse? (cauto: solo entonces el ettercap baja a morder) Enredado, paralizado, en un foso, derribado, agarrado,
// con un lazo, atrapado o moribundo.
const helpless = (world, t) => [Entangled, Paralyzed, Pitted, Prone, Grappled, Lassoed, Snared, Dying].some((C) => hasComponent(world, t, C));
// Rasgo `cauto` (aiSystem, después de BEHAVIOR: vale suelto, con /spawn y en la guarida): una decisión de atacar a un blanco libre
// se cambia por arrojarle la red (`lanzared`, si le quedan y el blanco es ≤ maxSize), acercarse hasta tenerlo a tiro, huir por las
// copas (sin redes y el blanco a ≤ flee) o esperar lejos. Al indefenso lo ataca como siempre.
function cautious(world, c, d, now, events) {
  const t = d.target ?? -1, info = CREATURES[Creature.kind[c]];
  if (d.act !== 'attack' || t < 0 || !entityExists(world, t) || helpless(world, t)) return d;
  const r = hasTrait(info, 'lanzared') ? webIndex(info) : -1, at = r >= 0 && info.attacks[r];
  if (at && sizeMod(world, t) <= SIZE_MOD[TRAITS.lanzared.maxSize] && netsLeft(world, c, now) > 0) {
    if (dist(c, t) <= at.ranged.max && lineOfSight(c, t)) return { ...d, state: 'lanzar_red', act: 'net' };
    return { ...d, state: 'lanzar_red', act: 'go', x: Position.x[t], y: Position.y[t], near: 2 }; // se acerca hasta tenerlo a tiro
  }
  if (dist(c, t) <= TRAITS.cauto.flee) {
    if (Creature.state[c] !== 'copas') events.push({ type: 'treeFlee', a: c, aName: label(world, c), at: [Position.x[c], Position.y[c]] });
    return { state: 'copas', target: t, mood: 'huye', act: 'treeFlee', sneak: TREES.has(tileAt(Position.x[c], Position.y[c])) };
  }
  return { state: 'cauto', target: t, mood: 'alerta', act: 'stay' };
}
// El árbol libre más cercano a c (a ≤ TRAITS.cauto.tree) que no esté al lado de t (t = −1: cualquiera), o null.
function treeNear(world, c, t) {
  const R = TRAITS.cauto.tree, cx = Position.x[c], cy = Position.y[c];
  let best = null, bd = Infinity;
  for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) {
    const d = Math.max(Math.abs(x - cx), Math.abs(y - cy));
    if (d >= bd || !TREES.has(tileAt(x, y)) || (t >= 0 && Math.max(Math.abs(x - Position.x[t]), Math.abs(y - Position.y[t])) <= 1)) continue;
    if (canEnter(world, c, x, y) && !isOccupied(world, x, y)) [best, bd] = [{ x, y }, d];
  }
  return best;
}
// #14, rasgo `anfibio`: la casilla de agua libre más cercana a c (a ≤ WATER_SEEK), o null.
const WATER_SEEK = 10;
function waterNear(world, c) {
  const cx = Position.x[c], cy = Position.y[c];
  let best = null, bd = Infinity;
  for (let y = cy - WATER_SEEK; y <= cy + WATER_SEEK; y++) for (let x = cx - WATER_SEEK; x <= cx + WATER_SEEK; x++) {
    const d = Math.max(Math.abs(x - cx), Math.abs(y - cy));
    if (d >= bd || WATER[tileAt(x, y)] === undefined) continue;
    if ((x === cx && y === cy) || (canEnter(world, c, x, y) && !isOccupied(world, x, y))) [best, bd] = [{ x, y }, d];
  }
  return best;
}
// Un paso que lo aleje de t (o lo deje igual), prefiriendo las casillas de árbol (se va por las copas). null si no hay.
function canopyStep(world, c, t) {
  const now = dist(c, t);
  let best = null, score = -Infinity;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = Position.x[c] + dx, y = Position.y[c] + dy;
    if ((!dx && !dy) || !canEnter(world, c, x, y) || isOccupied(world, x, y)) continue;
    const d = Math.max(Math.abs(x - Position.x[t]), Math.abs(y - Position.y[t]));
    const sc = (d - now) * 2 + (TREES.has(tileAt(x, y)) ? 3 : 0);
    if (d >= now && sc > score) [best, score] = [[dx, dy], sc];
  }
  return best;
}

// ---------- G4c (#122): la araña tejedora, emboscadora de los árboles (rasgo `colgarse`) ----------
const onTree = (c) => TREES.has(tileAt(Position.x[c], Position.y[c]));
// Filtro después de BEHAVIOR (como `cautious`: vale suelta, con /spawn y en la guarida) sobre una decisión de atacar. En el árbol:
// cae sobre quien pasa al lado (act `drop`), arroja red a quien está a tiro y libre, baja al indefenso o a pelear con quien la
// ataca y al resto lo espera escondida. En el suelo: pelea con quien tiene al lado, el indefenso o quien la ataca; herida (≤ TRAITS.colgarse.hp) o con el blanco lejos,
// vuelve a un árbol (act `climb`), salvo que pueda arrojarle red.
function hanging(world, c, d, now) {
  const t = d.target ?? -1, info = CREATURES[Creature.kind[c]];
  if (d.act !== 'attack' || t < 0 || !entityExists(world, t) || !hasComponent(world, t, Position)) return d;
  const weak = helpless(world, t), r = hasTrait(info, 'lanzared') ? webIndex(info) : -1, at = r >= 0 && info.attacks[r];
  const hit = Creature.lastHitBy[c] === t && now - Creature.lastHit[c] < DEFEND_MS; // a quien la ataca, le pelea
  const net = at && !weak && dist(c, t) > 1 && dist(c, t) <= at.ranged.max && lineOfSight(c, t)
    && sizeMod(world, t) <= SIZE_MOD[TRAITS.lanzared.maxSize] && netsLeft(world, c, now) > 0;
  if (onTree(c)) {
    if (dist(c, t) <= 1) return { ...d, state: 'caer', act: 'drop', sneak: true };
    if (net) return { ...d, state: 'lanzar_red', act: 'net', sneak: true };
    if (weak || hit) return d; // baja a morder al enredado o a pelear con quien la ataca
    return { state: 'colgada', target: t, mood: 'alerta', act: 'stay', sneak: true };
  }
  const low = hpFrac(world, c) <= TRAITS.colgarse.hp;
  if (!low && (dist(c, t) <= 1 || weak || hit)) return d;
  if (!low && net) return { ...d, state: 'lanzar_red', act: 'net' };
  return treeNear(world, c, t) ? { state: 'subir', target: t, mood: low ? 'huye' : 'alerta', act: 'climb', sneak: true } : d;
}
// Casilla de suelo libre al lado de t y de c (donde cae desde el árbol), o null.
function dropSpot(world, c, t) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = Position.x[t] + dx, y = Position.y[t] + dy;
    if ((!dx && !dy) || TREES.has(tileAt(x, y)) || Math.max(Math.abs(x - Position.x[c]), Math.abs(y - Position.y[c])) > 1) continue;
    if (canEnter(world, c, x, y) && !isOccupied(world, x, y)) return { x, y };
  }
  return null;
}
// Dónde tejer la próxima telaraña oculta: una casilla de suelo libre a ≤ webR del árbol de c (sin telaraña, foso, montón ni nadie)
// si alrededor hay menos de `webs`; si no, null.
function weaveSpot(world, c) {
  const { webs, webR } = TRAITS.colgarse, cx = Position.x[c], cy = Position.y[c];
  let n = 0, spot = null;
  for (let y = cy - webR; y <= cy + webR; y++) for (let x = cx - webR; x <= cx + webR; x++) {
    if (x === cx && y === cy) continue;
    if (webAt(world, x, y)) n++;
    else if (!spot && isWalkable(x, y) && !TREES.has(tileAt(x, y)) && WATER[tileAt(x, y)] === undefined && !world.pits?.has(key(x, y))
      && !world.piles.has(key(x, y)) && !isOccupied(world, x, y)) spot = { x, y };
  }
  return n < webs ? spot : null;
}
// G4c (#123), rasgo `salto` (la araña cazadora grande): con la presa a min–max casillas, a la vista y sin haber saltado en los
// últimos `every` asaltos, salta a la casilla libre a su lado más cercana y se abalanza (chargedAt: combatSystem le da el ataque
// completo de `abalanzarse`). Se mueve a mano, como un empujón (vacate/occupy). No cae sobre telarañas ni fosos.
function leap(world, c, t, now, events) {
  const L = TRAITS.salto, d = dist(c, t);
  if (d < L.min || d > L.max || now < Creature.leapAt[c] + L.every * dnd.ROUND_MS || !lineOfSight(c, t)) return false;
  let best = null, bd = Infinity;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = Position.x[t] + dx, y = Position.y[t] + dy, dd = Math.max(Math.abs(x - Position.x[c]), Math.abs(y - Position.y[c]));
    if ((!dx && !dy) || dd >= bd || webAt(world, x, y) || world.pits?.has(key(x, y))) continue;
    if (canEnter(world, c, x, y) && !isOccupied(world, x, y)) [best, bd] = [{ x, y }, dd];
  }
  if (!best) return false;
  const from = [Position.x[c], Position.y[c]];
  removeComponent(world, c, MoveIntent);
  vacate(world, c);
  Position.x[c] = best.x;
  Position.y[c] = best.y;
  occupy(world, c);
  Actor.lastMove[c] = Creature.chargedAt[c] = Creature.leapAt[c] = now;
  world.dirty.add(c);
  events.push({ type: 'leap', a: c, b: t, aName: label(world, c), bName: label(world, t), from, at: [best.x, best.y] });
  return true;
}

// Ejecuta la decisión: atacar o perseguir, huir (acorralada, pelea), ir a un sitio, comer, pastar o deambular.
function act(world, c, d, now, events, seen = []) {
  const t = d.target ?? -1, moving = hasComponent(world, c, MoveIntent);
  if (d.act !== 'attack' && d.act !== 'flee') removeComponent(world, c, AttackIntent);
  switch (d.act) {
    case 'attack': {
      // Vida de los NPC, fase 4: una criatura con ataque a distancia (`ranged` en su ficha) dispara si lo tiene a tiro y a la
      // vista, sin acercarse; al lado, pelea cuerpo a cuerpo con su primer ataque.
      const info = CREATURES[Creature.kind[c]], r = rangedIndex(info), at = r >= 0 && info.attacks[r];
      // G4a2, rasgo `tirador`: con el enemigo al lado se aparta un paso (si puede) y sigue tirando; acorralado, pelea.
      if (at && dist(c, t) <= 1 && hasTrait(info, 'tirador') && !moving
        && step(world, c, Math.sign(Position.x[c] - Position.x[t]), Math.sign(Position.y[c] - Position.y[t]))) {
        removeComponent(world, c, AttackIntent);
        break;
      }
      if (at && dist(c, t) > 1 && dist(c, t) <= at.ranged.max && lineOfSight(c, t)) {
        removeComponent(world, c, AttackIntent);
        // Disparo rápido (`shots`): varias flechas en el mismo asalto, mientras siga en pie.
        for (let i = 0; i < (at.ranged.shots ?? 1) && now >= Actor.nextAttack[c] - (i ? dnd.ROUND_MS : 0) && targetable(world, t); i++) {
          events.push(...rangedAttack(world, c, Position.x[t], Position.y[t], { base: at.ranged.ammo, mode: 'fire', weapon: { name: at.name }, attack: r }, now).events);
        }
        break;
      }
      if (hasTrait(info, 'salto') && dist(c, t) > 1 && leap(world, c, t, now, events)) { // G4c (#123): salta a su lado y se abalanza
        addComponent(world, c, AttackIntent);
        AttackIntent.target[c] = t;
        break;
      }
      if (inReach(world, c, t)) { // A1 (#136): un ogro pega desde 2 casillas
        addComponent(world, c, AttackIntent);
        AttackIntent.target[c] = t;
      } else if (!moving) {
        removeComponent(world, c, AttackIntent);
        const f = hasTrait(info, 'rodear') ? flankSpot(world, c, t) : null; // G4a2: a la casilla del otro lado de un compañero
        const [gx, gy, near] = f ? [f.x, f.y, 0] : [Position.x[t], Position.y[t], 1];
        if (!npcStep(world, c, gx, gy, near)) step(world, c, Math.sign(gx - Position.x[c]), Math.sign(gy - Position.y[c]));
      }
      break;
    }
    case 'net': { // #121, rasgo `lanzared`: le arroja la red (ataque de toque a distancia, sin daño); al lado, antes se aparta un paso
      removeComponent(world, c, AttackIntent);
      if (now < Actor.nextAttack[c] || !targetable(world, t)) break;
      if (dist(c, t) <= 1 && !moving && step(world, c, Math.sign(Position.x[c] - Position.x[t]), Math.sign(Position.y[c] - Position.y[t]))) break;
      const info = CREATURES[Creature.kind[c]], r = webIndex(info), at = info.attacks[r];
      const res = rangedAttack(world, c, Position.x[t], Position.y[t], { base: at.ranged.ammo, mode: 'throw', weapon: { name: at.name, entangle: true }, attack: r }, now);
      events.push(...res.events);
      // game.js (netCast) crea la red: envuelve al enredado (Entangled.item) o cae donde terminó el tiro (decisión del usuario).
      events.push({ type: 'netCast', a: c, b: res.tangled ? res.b : -1, x: res.land.x, y: res.land.y, base: at.ranged.ammo, private: true });
      if (netsLeft(world, c, now, WebShots.left[c] - 1) === 0) events.push({ type: 'webOut', a: c, aName: label(world, c), at: [Position.x[c], Position.y[c]] });
      break;
    }
    case 'treeFlee': { // #121, rasgo `cauto`: sin redes, al árbol más cercano y por las copas, alejándose; acorralado, pelea
      removeComponent(world, c, AttackIntent);
      if (moving) break;
      const tree = !TREES.has(tileAt(Position.x[c], Position.y[c])) && treeNear(world, c, t);
      if (tree && (npcStep(world, c, tree.x, tree.y, 0) || step(world, c, Math.sign(tree.x - Position.x[c]), Math.sign(tree.y - Position.y[c])))) break;
      const s1 = canopyStep(world, c, t);
      if (s1) enqueueMove(world, c, s1[0], s1[1]);
      else if (dist(c, t) <= 1) {
        addComponent(world, c, AttackIntent);
        AttackIntent.target[c] = t;
      }
      break;
    }
    case 'drop': { // G4c (#122), rasgo `colgarse`: cae del árbol a una casilla de suelo junto a t y lo muerde; sigue oculta hasta el
      // golpe (attack() lo deja desprevenido). Sin casilla libre, muerde desde el árbol.
      if (!targetable(world, t)) break;
      const spot = !moving && dropSpot(world, c, t);
      if (spot) {
        enqueueMove(world, c, spot.x - Position.x[c], spot.y - Position.y[c]);
        events.push({ type: 'spiderDrop', a: c, b: t, aName: label(world, c), bName: label(world, t), at: [spot.x, spot.y] });
      }
      addComponent(world, c, AttackIntent);
      AttackIntent.target[c] = t;
      break;
    }
    case 'climb': { // G4c (#122), rasgo `colgarse`: vuelve al árbol más cercano (que no esté al lado de t) y se esconde
      removeComponent(world, c, AttackIntent);
      if (moving || onTree(c)) break;
      const tree = treeNear(world, c, t);
      if (tree && !npcStep(world, c, tree.x, tree.y, 0)) step(world, c, Math.sign(tree.x - Position.x[c]), Math.sign(tree.y - Position.y[c]));
      break;
    }
    case 'weave': { // G4c (#122), rasgo `colgarse`: teje una telaraña oculta en (d.x, d.y) desde su árbol en weaveRounds asaltos;
      // al terminar, game/pits.js la pone (evento `spiderWeave`; quien la ve tejer, `seen`, sabe dónde quedó).
      if (!Creature.weaveAt[c]) {
        Creature.weaveAt[c] = now + TRAITS.colgarse.weaveRounds * dnd.ROUND_MS;
        break;
      }
      if (now < Creature.weaveAt[c]) break;
      Creature.weaveAt[c] = 0;
      const seenBy = query(world, [Player, Position]).filter((p) => perceives(world, p, c)).map((p) => [p, Player.charId[p]]);
      events.push({ type: 'spiderWeave', a: c, aName: label(world, c), x: d.x, y: d.y, at: [d.x, d.y], seen: seenBy.map(([p]) => p), know: seenBy.map(([, cid]) => cid) });
      break;
    }
    case 'steal': { // G4a2, rasgo `ladron`: le roba al dormido lo más valioso que no lleva puesto (game.js: lairSteal lo pasa a su carga)
      if (dist(c, t) > 1 || now < Actor.nextAttack[c] || !isPlayer(world, t)) break;
      const from = Inventory.items[t], best = from.filter((i) => !i.equipped).sort((x, y) => priceOf(y.base) * y.qty - priceOf(x.base) * x.qty)[0];
      const r = steal(world, c, t, now, from, best?.id ?? null);
      events.push(...r.events);
      Creature.stealAt[c] = now + TRAITS.ladron.every;
      if (r.item) events.push({ type: 'lairSteal', a: c, b: t, item: r.item });
      if (r.events.some((e) => e.type === 'steal' && e.noticed)) stopRest(world, t, events); // lo sintió: se despierta
      break;
    }
    case 'arrest': // ciudad, fase 4: el guardia intenta agarrar al buscado (presa enfrentada, una por asalto) y ponerle grilletes
      if (dist(c, t) > 1 || now < Actor.nextAttack[c]) break;
      Actor.nextAttack[c] = now + dnd.ROUND_MS;
      {
        const mine = dnd.d20() + grappleBonus(world, c), theirs = dnd.d20() + grappleBonus(world, t), ok = mine > theirs;
        events.push({ type: 'arrestTry', a: c, b: t, aName: label(world, c), bName: label(world, t), ok, mine, theirs, at: [Position.x[t], Position.y[t]] });
        if (ok) {
          lassoOn(world, c, t, { dc: CUFFS_DC, grip: 0, item: null }, now, events);
          for (const C of [CombatMode, AttackIntent, Running, Sneaking, Hidden, Travel]) removeComponent(world, t, C);
        }
      }
      break;
    case 'lockUp': // ciudad, fase 4: en la entrada de la celda, lo encierra (game.js: jail)
      events.push({ type: 'arrest', a: c, b: t, aName: label(world, c), bName: label(world, t) });
      break;
    case 'release': // ciudad, fase 4: cumplió la condena; el guardia abre la celda y le devuelve sus cosas (game.js: releaseJail)
      events.push({ type: 'release', a: c, b: t, aName: label(world, c), bName: label(world, t) });
      break;
    case 'flee':
      removeComponent(world, c, AttackIntent);
      if (hasTrait(CREATURES[Creature.kind[c]], 'estampida')) trample(world, c, t, now, events);
      if (!moving && !step(world, c, Math.sign(Position.x[c] - Position.x[t]), Math.sign(Position.y[c] - Position.y[t])) && dist(c, t) <= 1) {
        addComponent(world, c, AttackIntent); // acorralada: pelea
        AttackIntent.target[c] = t;
      }
      break;
    case 'go':
      if (!moving && !npcStep(world, c, d.x, d.y, d.near ?? 0)) step(world, c, Math.sign(d.x - Position.x[c]), Math.sign(d.y - Position.y[c]));
      break;
    case 'wrap': // G4c (#110), rasgo `envolver`: envuelve al indefenso de al lado en TRAITS.envolver.rounds asaltos (aiSystem lo corta)
      if (dist(c, t) > 1 || !wrappable(world, t)) { Creature.wrapAt[c] = 0; break; }
      if (!Creature.wrapAt[c]) {
        Creature.wrapAt[c] = now + TRAITS.envolver.rounds * dnd.ROUND_MS;
        events.push({ type: 'wrapStart', a: c, b: t, aName: label(world, c), bName: label(world, t), at: [Position.x[t], Position.y[t]] });
        break;
      }
      if (now < Creature.wrapAt[c]) break;
      Creature.wrapAt[c] = 0;
      cocoon(world, c, t, now, events);
      break;
    case 'haul': // G4c (#110): agarra a su envuelto para arrastrarlo a casa (como el jugador que arrastra a un indefenso)
      if (dist(c, t) > 1 || grabbed(world, c) === t || isDragged(world, t)) break;
      ungrab(world, c);
      addComponent(world, c, Grabbing);
      Grabbing.vehicle[c] = t;
      addComponent(world, t, Dragged);
      Dragged.by[t] = c;
      if (hasComponent(world, t, MoveIntent)) MoveIntent.queue[t].length = 0;
      world.dirty.add(t);
      events.push({ type: 'cocoonDrag', a: c, b: t, aName: label(world, c), bName: label(world, t), at: [Position.x[t], Position.y[t]] });
      break;
    case 'devour': { // G4c (#110): a su hora de comida se come a su envuelto (muerte normal: el cadáver queda)
      if (dist(c, t) > 1 || !hasComponent(world, t, Cocooned) || Cocooned.by[t] !== c || now < Actor.nextAttack[c]) break;
      Actor.nextAttack[c] = now + dnd.ROUND_MS;
      events.push({ type: 'devour', a: c, b: t, aName: label(world, c), bName: label(world, t), at: [Position.x[t], Position.y[t]] });
      Creature.hunger[c] = 0;
      uncocoon(world, t);
      Actor.stats[t].hp = Math.min(Actor.stats[t].hp, isPlayer(world, t) ? -10 : 0);
      kill(world, t, c, events);
      break;
    }
    case 'fleeFrom': // granja silvestre, fase 3: se aleja del espanto de (x, y)
      if (!moving) step(world, c, Math.sign(Position.x[c] - d.x), Math.sign(Position.y[c] - d.y));
      break;
    case 'eat': {
      const r = eatFromPile(world, t, CREATURES[Creature.kind[c]].diet, hasTrait(CREATURES[Creature.kind[c]], 'come_muertos'));
      if (r) {
        Creature.hunger[c] = Math.max(0, Creature.hunger[c] - r.food);
        events.push({ type: 'eat', a: c, aName: label(world, c), pile: t, ...r });
        groundTrust(world, c, seen, r.name, events);
        // G4d1: comida envenenada (un cebo): el animal no lo nota; la dosis se gasta.
        if (r.coat) {
          events.push({ type: 'uncoat', a: c, id: r.itemId, name: r.name, quiet: true });
          poison(world, c, c, now, events, r.coat, 'food');
        }
      }
      break;
    }
    case 'drinkPile': { // G3b2: bebe un trago del alcohol tirado (Fortaleza como el jugador); game.js gasta el trago
      const it = Pile.items[t]?.find((i) => i.id === d.item);
      if (!it) break;
      const L = LIQUIDS[ITEMS[it.base].holds], info = CREATURES[Creature.kind[c]], roll = dnd.d20(), bonus = info.saves.fort;
      const dc = BEER_DC + (L.strong ?? 0) + (hasComponent(world, c, Drunk) ? BEER_STEP * Drunk.level[c] : 0), ok = roll + bonus >= dc;
      if (!ok) {
        const level = Math.min(2, (hasComponent(world, c, Drunk) ? Drunk.level[c] : 0) + 1);
        addComponent(world, c, Drunk);
        Drunk.level[c] = level;
        Drunk.until[c] = now + DRUNK_MS;
        world.dirty.add(c);
      }
      events.push({ type: 'creatureDrink', a: c, aName: label(world, c), pile: t, item: it.id, name: ITEMS[it.base].name, ok, level: hasComponent(world, c, Drunk) ? Drunk.level[c] : 0 });
      break;
    }
    case 'eatFeeder': {
      const r = eatFromFeeder(world, d.x, d.y, CREATURES[Creature.kind[c]].diet);
      if (r) {
        Creature.hunger[c] = Math.max(0, Creature.hunger[c] - r.food);
        events.push({ type: 'eat', a: c, aName: label(world, c), ...r });
        groundTrust(world, c, seen, r.name, events);
      }
      break;
    }
    case 'hoardTake': { // guaridas: levanta del montón lo que guarda (hoardable: G3b2 también comida), hasta su carga (al menos un objeto)
      const cap = carryMax(CREATURES[Creature.kind[c]]), ids = [];
      let lb = 0;
      for (const i of Pile.items[t] ?? []) {
        const it = ITEMS[i.base];
        if (!hoardable(i.base) || (ids.length && lb + it.lb * i.qty > cap)) continue;
        ids.push(i.id);
        lb += it.lb * i.qty;
      }
      if (!ids.length) break;
      Hoarder.load[c] = takeFromPile(world, t, ids);
      world.dirty.add(c);
      events.push({ type: 'hoardTake', a: c, aName: label(world, c), n: ids.length, pile: t, empty: !Pile.items[t].length });
      break;
    }
    case 'hoardStash': { // guaridas: deja la carga en el cofre (game.js la guarda: lairStash; lo que no entra, al suelo)
      const items = Hoarder.load[c], l = gameMap.lairs.find((o) => o.id === Lair.id[c]);
      const spot = l && storeSpot(l, Position.x[c], Position.y[c], items.every((i) => pantryFood(i.base))); // G4c (#109): la comida, a la despensa
      if (!spot) break;
      Hoarder.load[c] = [];
      world.dirty.add(c);
      events.push({ type: 'lairStash', a: c, aName: label(world, c), items, x: spot.x, y: spot.y, fx: Position.x[c], fy: Position.y[c], at: [spot.x, spot.y] });
      break;
    }
    case 'mine': { // guaridas (G2): termina el golpe de pico; game.js deja el mineral a sus pies y, si se agotó, la veta queda en suelo de cueva
      // G4a1: o el hachazo de un leñador (evento lairChop): el árbol cae (su `into`) y los troncos quedan a sus pies.
      const x = Miner.x[c], y = Miner.y[c], w = TILES[tileAt(x, y)]?.work, chop = w?.skill === 'lenador';
      Miner.until[c] = 0;
      if (!w?.vein && !chop) break;
      const ms = w.ms ?? dnd.ROUND_MS;
      events.push({ type: chop ? 'lairChop' : 'lairMine', a: c, aName: label(world, c), x, y, item: Array.isArray(w.item) ? weighted(w.item) : w.item, qty: w.qty,
        spent: Math.random() < 1 / (w.left ?? 1), into: chop ? w.into : ',', fx: Position.x[c], fy: Position.y[c], at: [x, y], noise: MINE_NOISE });
      tire(world, c, ms / 1000 / FATIGUE.workSecs, events); // picar cansa como al jugador
      break;
    }
    case 'fetch': { // traer: toma del montón lo que pueda llevar (primero un cadáver)
      const lb = CARRY_LB[CREATURES[Creature.kind[c]].size] ?? 0;
      const it = Pile.items[t]?.filter((i) => ITEMS[i.base].lb * i.qty <= lb).sort((a, b) => (ITEMS[b.base].cat === 'cadaver') - (ITEMS[a.base].cat === 'cadaver'))[0];
      if (!it) {
        Creature.order[c] = 'seguir';
        Creature.aim[c] = -1;
        events.push({ type: 'fetchFail', a: d.owner ?? -1, b: c, bName: label(world, c), private: true });
        break;
      }
      Creature.carry[c] = takeFromPile(world, t, [it.id])[0];
      events.push({ type: 'fetchTake', a: c, aName: label(world, c), item: it.base, qty: it.qty, pile: t, empty: !Pile.items[t].length });
      break;
    }
    case 'dropFetch': { // traer: lo deja a los pies del dueño (o donde está, si el dueño se fue) y vuelve a seguir
      const at = t >= 0 ? t : c;
      dropCarried(world, c, Position.x[at], Position.y[at], events, d.owner ?? -1, t >= 0);
      Creature.order[c] = 'seguir';
      Creature.aim[c] = -1;
      break;
    }
    case 'graze':
      Creature.hunger[c] = Math.max(0, Creature.hunger[c] - GRASS_FOOD * (THINK_MS / 4000)); // pastar es lento
      break;
    case 'eatCrop': { // animales y cultivos (fase 6): se come lo sembrado donde está; game.js lo borra (evento cropEat)
      const cr = world.crops?.get(key(d.x, d.y));
      if (!cr || cr.eaten || Position.x[c] !== d.x || Position.y[c] !== d.y) break;
      cr.eaten = true;
      Creature.hunger[c] = Math.max(0, Creature.hunger[c] - MEAT_FOOD);
      events.push({ type: 'cropEat', a: c, aName: label(world, c), x: d.x, y: d.y, kind: cr.kind, at: [d.x, d.y] });
      break;
    }
    case 'wander':
      if (!moving && now >= Creature.nextWander[c]) {
        Creature.nextWander[c] = now + 1000 + Math.random() * 3000;
        step(world, c, Math.floor(Math.random() * 3) - 1, Math.floor(Math.random() * 3) - 1);
      }
      break;
  }
}

// G4c (#122), rasgo `temblor` (3.5: sentido del temblor 60 pies): c siente los pasos de o si o se movió en el último asalto a
// ≤ TRAITS.temblor.r (≤ sneakR en sigilo), aunque no lo vea (oculto, de noche) y también desde un árbol. No pisa (no se siente)
// quien va a bordo, nada, va montado (se siente a la montura: sus pasos son los del jinete) o es un fantasma.
function feels(world, c, o, now) {
  const d = dist(c, o);
  if (d > TRAITS.temblor.r || hasComponent(world, o, Ghost) || hasComponent(world, o, Aboard) || hasComponent(world, o, Mounted) || inWater(world, o)) return false;
  const rider = hasComponent(world, o, Creature) ? Creature.rider[o] : -1;
  const last = Math.max(Actor.lastMove[o], rider >= 0 ? Actor.lastMove[rider] : 0);
  return now - last < dnd.ROUND_MS && d <= (hasComponent(world, o, Sneaking) ? TRAITS.temblor.sneakR : TRAITS.temblor.r);
}

export function aiSystem(world, now) {
  const events = [];
  const actors = query(world, [Actor, Position]).filter((e) => targetable(world, e));
  const owners = new Map(query(world, [Player]).map((p) => [Player.charId[p], p])); // id de personaje -> eid (mascotas)
  const creatures = query(world, [Creature, Actor, Position]);
  // Vida de los NPC: guardias que están en la taberna (turnos de la regla `taberna`; se arma antes del bucle, como `owners`).
  const away = new Set(creatures.filter((c) => CREATURES[Creature.kind[c]].guard && AT_TAVERN.has(Creature.state[c])));
  // Guaridas (épica #70): los de cada guarida (id → eids), para la alarma de la regla `guarida` (se arma antes del bucle).
  const lairs = new Map();
  for (const c of query(world, [Lair])) (lairs.get(Lair.id[c]) ?? lairs.set(Lair.id[c], []).get(Lair.id[c])).push(c);
  for (const c of creatures) {
    if (!canAct(world, c) || now < Creature.nextThink[c]) continue;
    const info = { ...CREATURES[Creature.kind[c]], key: Creature.kind[c] };
    // El hambre llega a HUNGRY en hungerMin minutos.
    const dt = now - Creature.lastThink[c], before = Creature.hunger[c];
    // G3b2: en una guarida, al ritmo de sus comidas (LAIR_HUNGER_MS), no al de la fauna.
    Creature.hunger[c] = hasTrait(info, 'no_muerto') ? 0 // G4b1: los no muertos no comen (no cazan ni se distraen con comida)
      : Math.min(100, Creature.hunger[c] + (dt * HUNGRY) / (hasComponent(world, c, Lair) ? LAIR_HUNGER_MS : info.hungerMin * 60_000));
    Creature.lastThink[c] = now;
    const owner = Creature.owner[c] ? owners.get(Creature.owner[c]) ?? -1 : -1;
    if (Creature.owner[c]) petNeeds(world, c, owner, before, dt, events);
    if (Creature.owner[c] || Guardian.pet[c]) petGuardian(world, c); // truco «guardar»: Guardian en su sitio
    if (Creature.rider[c] >= 0) continue; // montura con jinete (fase 4): va donde la lleven
    if (grabbed(world, c) >= 0 && Vehicle.driver[grabbed(world, c)] >= 0) { // tira de una carreta con conductor (vehículos, fase 3): va donde la lleven
      if (hasComponent(world, c, MoveIntent)) MoveIntent.queue[c].length = 0;
      continue;
    }
    if (isDragged(world, c)) { // la arrastran (fase 4): va donde la lleven
      if (hasComponent(world, c, MoveIntent)) MoveIntent.queue[c].length = 0;
      continue;
    }
    Creature.nextThink[c] = now + THINK_MS;
    // Percibe lo que ve (FOV + sigilo) y, con olfato, todo lo que esté a TRAITS.olfato.range aunque no lo vea; con temblor
    // (G4c #122), a quien se movió cerca (`feels`).
    const nose = hasTrait(info, 'olfato') ? TRAITS.olfato.range : -1, tremor = hasTrait(info, 'temblor');
    const sensed = actors.filter((o) => o !== c && (dist(c, o) <= nose || (dist(c, o) <= info.perception && perceives(world, c, o)) || (tremor && feels(world, c, o, now))));
    // G4c (#109, arreglo): para los de `nido`, un envuelto no es blanco de nada (ni defenderse de él, ni la alarma, ni cazarlo): está
    // guardado para comer. Sale de `seen` (así no se quedan quietos mirándolo) y queda en `wrapped` (cocoonStep lo reclama).
    const nest = hasTrait(info, 'nido'), wrapped = nest ? sensed.filter((o) => hasComponent(world, o, Cocooned)) : [];
    const seen = nest ? sensed.filter((o) => !wrapped.includes(o)) : sensed;
    const k = { world, c, info, now, seen, wrapped, events, owner, away, lairs, hunger: Creature.hunger[c], allies: seen.filter((o) => kindOf(world, o) === info.key) };
    let d = null;
    for (const rule of BEHAVIOR) if ((d = rule.decide(k))) break;
    // Granja silvestre, fase 3 (pedido del usuario): el fuego espanta a todo animal salvaje que va hacia algo junto a él
    // (cazar, atacar, ir, comer), no solo al que viene a comer; si ya está lejos del fuego, se queda mirando desde afuera.
    // Defenderse y huir no se tocan (acorralado, pelea igual).
    if (info.type === 'animal' && !Creature.owner[c] && !['defender', 'huir', 'espantado'].includes(d.state)
      && ['attack', 'go', 'eat', 'eatCrop', 'eatFeeder'].includes(d.act)) {
      const to = d.target >= 0 && entityExists(world, d.target) && hasComponent(world, d.target, Position) ? d.target : -1;
      const tx = to >= 0 ? Position.x[to] : d.x, ty = to >= 0 ? Position.y[to] : d.y;
      const fear = tx === undefined ? null : scared(k, tx, ty, true);
      if (fear) d = fear.flee ?? { state: 'espantado', mood: '', act: 'stay' };
    }
    // G4c (#110): quien envuelve no muerde al indefenso (defenderse, cazar): lo envuelve; los de `nido` no atacan a un envuelto.
    if (d.act === 'attack' && hasTrait(info, 'envolver') && !Creature.owner[c] && wrappable(world, d.target)) d = wrapDecision(world, c, d.target);
    if (d.act === 'attack' && hasTrait(info, 'nido') && d.target >= 0 && hasComponent(world, d.target, Cocooned)) d = { state: 'guardar', mood: '', act: 'stay' };
    if (hasTrait(info, 'cauto')) d = cautious(world, c, d, now, events); // #121: el ettercap no se acerca a quien puede moverse
    if (hasTrait(info, 'colgarse')) d = hanging(world, c, d, now); // #122: la tejedora embosca desde los árboles
    if (d.state !== 'tejer') Creature.weaveAt[c] = 0; // la telaraña a medias se pierde si deja de tejer
    if (d.act !== 'wrap' || d.target !== Creature.target[c]) Creature.wrapAt[c] = 0; // #110: el capullo a medias, también
    if (d.state === 'huir' && Creature.state[c] !== 'huir') events.push({ type: 'flee', a: c, aName: label(world, c) });
    Creature.state[c] = d.state;
    Creature.target[c] = d.target ?? -1;
    if (d.mood !== Creature.mood[c]) {
      Creature.mood[c] = d.mood;
      world.dirty.add(c); // el cliente anima la intención (mood)
    }
    // Corre para huir o alcanzar a su objetivo (si no está sin aliento ni cansada).
    // Una mascota que se quedó atrás siguiendo a su dueño también corre.
    const urgent = (d.act === 'flee' || d.act === 'attack') && d.target >= 0 && dist(c, d.target) > 2 || (d.state === 'seguir' && dist(c, d.target) > 5);
    const run = urgent && !d.sneak && now >= Actor.windedUntil[c] && fatigueState(Actor.stats[c]) === 0; // G4a2: en sigilo no corre
    if (run !== hasComponent(world, c, Running)) {
      (run ? addComponent : removeComponent)(world, c, Running);
      world.dirty.add(c);
    }
    // Peces: en agua profunda se esconden, salvo yendo al anzuelo (así el pescador lo ve acercarse).
    if (hasTrait(info, 'acuatico')) d.sneak = d.state !== 'anzuelo' && !hasComponent(world, c, Snared) && DEEP.has(tileAt(Position.x[c], Position.y[c]));
    // G4d2: los que se sumergen (hombres lagarto) van siempre en sigilo por el agua: se acercan sin verse y salen a pegar.
    if (hasTrait(info, 'sumergirse') && d.state !== 'huir' && submerged(world, c)) d.sneak = true;
    if (hasComponent(world, c, ForcedSneak)) d.sneak = true; // /ocultar (arena): sigue en sigilo hasta que lo revelen
    // Emboscada y acecho: sigilo mientras la regla lo pida (stealthSystem la oculta); si no, se muestra.
    if (d.sneak && !hasComponent(world, c, Sneaking)) {
      addComponent(world, c, Sneaking);
      Sneaking.nextCheck[c] = 0;
    } else if (!d.sneak && hasComponent(world, c, Sneaking)) {
      removeComponent(world, c, Sneaking);
      reveal(world, c);
    }
    d.owner = owner; // mascotas: a quién avisar de lo que hace (traer)
    act(world, c, d, now, events, seen);
    // Mascotas: el cliente muestra el hambre (entView.hungry): reenviarla al cruzar HUNGRY (subió al pensar o bajó al comer).
    if (Creature.owner[c] && (before >= HUNGRY) !== (Creature.hunger[c] >= HUNGRY)) world.dirty.add(c);
  }
  return events;
}

// Mascotas: un animal salvaje domesticable que come del suelo mientras alguien lo mira (el jugador más cercano que percibe a
// ≤ TRUST_R) se acostumbra a esa persona: tirada de Trato con animales contra tameDc + GROUND_DC (de la mano es más fácil);
// el éxito suma 10 + el margen a su confianza, hasta GROUND_MAX (el resto, de la mano). Sin gasto ni cansancio: la acción
// fue soltar o arrojar la comida.
function groundTrust(world, c, seen, food, events) {
  const info = CREATURES[Creature.kind[c]];
  if (Creature.owner[c] || !tamable(info) || Creature.tame[c] >= GROUND_MAX) return;
  const p = nearest(world, c, seen.filter((o) => isPlayer(world, o) && dist(c, o) <= TRUST_R));
  if (p < 0) return;
  const dc = tameDc(info, false) + GROUND_DC - (dnd.hasFeat(Actor.stats[p], 'empatia') ? 4 : 0), bonus = dnd.skillBonus(Actor.stats[p], gear(world, p), 'trato_con_animales');
  const roll = dnd.d20(), ok = roll + bonus >= dc;
  trainSkill(world, p, 'trato_con_animales', dnd.rollXp(dc - bonus, ok), events);
  if (ok) Creature.tame[c] = Math.min(GROUND_MAX, Creature.tame[c] + 10 + roll + bonus - dc);
  events.push({
    type: ok ? 'trust' : 'trustFail', a: p, b: c, bName: label(world, c), food, roll, bonus, dc,
    tame: Math.floor(Creature.tame[c]), calm: Creature.tame[c] >= GROUND_MAX, private: true,
  });
}

// Siguiente paso de una criatura que corre (movementSystem): hacia su objetivo, o lejos de él si huye.
function chase(world, c) {
  const t = Creature.target[c];
  if (t < 0 || !entityExists(world, t) || !hasComponent(world, t, Position)) return;
  const away = Creature.state[c] === 'huir' ? -1 : 1;
  if (away > 0 && dist(c, t) <= 1) return;
  step(world, c, away * Math.sign(Position.x[t] - Position.x[c]), away * Math.sign(Position.y[t] - Position.y[c]));
}

// Paso codicioso hacia (dx, dy); si está bloqueado prueba las direcciones vecinas. false si no pudo.
// La gente de la ciudad (`npc`: vendedores y guardias) camina con A* (findPath) en vez del paso codicioso: rodea edificios
// y abre puertas. Los de una guarida (componente Lair, G2) también, sin abrir puertas: no se traban en las galerías. Hasta quedar a `near` casillas de (tx, ty). false si no es npc o no hay camino (entonces, paso codicioso).
// El camino se guarda (componente NpcPath) y se sigue mientras el destino no se mueva más de 3 casillas y el próximo paso esté libre:
// así un guardia vuelve de lejos rodeando el foso hasta el puente sin recalcular cada vez.
function npcStep(world, c, tx, ty, near) {
  if (!townFolk(world, c) && !hasComponent(world, c, Lair)) return false; // G2: los de una guarida, por las galerías de su cueva
  const x = Position.x[c], y = Position.y[c], ok = (px, py) => canEnter(world, c, px, py) && !isOccupied(world, px, py);
  const P = NpcPath, has = hasComponent(world, c, P);
  const keep = has && P.near[c] === near && Math.max(Math.abs(P.tx[c] - tx), Math.abs(P.ty[c] - ty)) <= 3 && P.x[c] === x && P.y[c] === y
    && P.path[c].length && ok(x + P.path[c][0][0], y + P.path[c][0][1]);
  if (!keep) {
    const path = findPath({ x, y }, { x: tx, y: ty }, [near, near], ok, 8000);
    if (!path?.length) { removeComponent(world, c, P); return false; }
    if (!has) addComponent(world, c, P);
    [P.tx[c], P.ty[c], P.near[c], P.path[c]] = [tx, ty, near, path];
  }
  const [dx, dy] = P.path[c].shift();
  [P.x[c], P.y[c]] = [x + dx, y + dy]; // dónde debería estar al próximo paso (si no, recalcula)
  enqueueMove(world, c, dx, dy);
  return true;
}

// Fugarse de la celda (ciudad, fase 4): d20 + lo mejor entre Des y Fue contra JAIL_DC, una vez por asalto. Al salir, lo buscan
// por fuga (game.js, evento jailBreak).
// Si la puerta de la celda está abierta (el guardia sacó a otro preso), sale sin tirada: también es fuga.
function breakOut(world, eid, now, events, nx, ny) {
  const t = TILES[tileAt(nx, ny)], open = t?.door && t.walkable;
  // Cerrajería, fase 3: la reja de su celda con la llave (robada o que le pasaron) o forzada: la abre; el paso siguiente es fuga.
  if (t?.door && !open && t.lock && opensLock(world, eid, nx, ny)) {
    events.push({ type: 'door', a: eid, x: nx, y: ny, into: t.door, private: true });
    return;
  }
  if (open) {
    removeComponent(world, eid, Jailed);
    delete Actor.stats[eid].jailUntil;
    world.dirty.add(eid);
    world.dirtySelf.add(eid);
    events.push({ type: 'jailBreak', a: eid, aName: label(world, eid), ok: true, open: true });
    return;
  }
  if (now < (Jailed.next[eid] ?? 0)) return;
  Jailed.next[eid] = now + dnd.ROUND_MS;
  const bonus = Math.max(dexMod(world, eid), strMod(world, eid)), roll = dnd.d20(), ok = roll + bonus >= JAIL_DC;
  tire(world, eid, FATIGUE.drag, events);
  if (ok) {
    removeComponent(world, eid, Jailed);
    delete Actor.stats[eid].jailUntil;
    world.dirty.add(eid);
    world.dirtySelf.add(eid);
  }
  events.push({ type: 'jailBreak', a: eid, aName: label(world, eid), ok, roll, bonus, dc: JAIL_DC, private: !ok });
}

// ---------- Ciudad, fase 4: cárcel y zona de la guardia ----------
// Casillas de las celdas (puntos `celda` del plano), cacheadas por ciudad.
let cells = null;
export function cellSet() {
  if (!cells || cells.town !== gameMap.town) cells = { town: gameMap.town, set: new Set(townSpots(gameMap.town, 'celda').map((p) => key(p.x, p.y))) };
  return cells.set;
}
// La entrada (punto `entrada_celda`) más cercana a (x, y); su puerta es la `puerta_celda` más cercana (cellDoor de game.js).
export function cellEntrance(x, y) {
  return townSpots(gameMap.town, 'entrada_celda').sort((p, q) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) - Math.max(Math.abs(q.x - x), Math.abs(q.y - y)))[0];
}
// Zona donde la guardia persigue: la ciudad y GUARD_ZONE casillas alrededor.
export const GUARD_ZONE = 20;
// Esa zona como rectángulo {x0, y0, x1, y1} (inclusive), o null sin ciudad. La usan inTownArea y los guardianes de la ciudad.
export function townArea() {
  const t = gameMap.town, ts = t && townSize(t);
  return t ? { x0: t.x - GUARD_ZONE, y0: t.y - GUARD_ZONE, x1: t.x + ts.w + GUARD_ZONE - 1, y1: t.y + ts.h + GUARD_ZONE - 1 } : null;
}
export const inTownArea = (x, y) => {
  const z = townArea();
  return !!z && x >= z.x0 && y >= z.y0 && x <= z.x1 && y <= z.y1;
};

function step(world, eid, dx, dy) {
  const cands = [[dx, dy], [dx, 0], [0, dy]];
  if (!dx) cands.push([1, dy], [-1, dy]);
  if (!dy) cands.push([dx, 1], [dx, -1]);
  for (const [sx, sy] of cands) {
    if (!sx && !sy) continue;
    const nx = Position.x[eid] + sx, ny = Position.y[eid] + sy;
    if (canEnter(world, eid, nx, ny) && !isOccupied(world, nx, ny)) {
      enqueueMove(world, eid, sx, sy);
      return true;
    }
  }
  return false;
}

// ---------- Fauna por bioma (mundo real) ----------
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

// ¿Hay alguno de los tiles `ids` (string de ids) a ≤ r casillas de (x, y)?
export function nearTile(x, y, ids, r) {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (ids.includes(tileAt(x + dx, y + dy))) return true;
  return false;
}
const isCritter = (kind) => !!CREATURES[kind].bait;
const isFish = (kind) => hasTrait(CREATURES[kind], 'acuatico');
// Grupos que aparecen por separado, cada uno con su tabla y su tope por área (chunk): los critters y los peces tienen su propio
// cupo y no le quitan sitio a la fauna. water: aparecen en agua (`waters` de la especie).
const SPAWN_GROUPS = [
  { table: FAUNA, max: FAUNA_MAX, member: (kind) => !isCritter(kind) && !isFish(kind) },
  { table: CRITTERS, max: CRITTER_MAX, member: isCritter },
  { table: FISH, max: FISH_MAX, member: isFish, water: true },
];

// Zonas activas (vida de los NPC, fase 4; decisión del usuario: la fauna no depende de que haya un jugador ni lo cuida): son
// activas las áreas (chunks) a ≤ ACTIVE_R chunks de un jugador o del centro de la ciudad. Cada SPAWN_MS, en cada área activa y
// por grupo (SPAWN_GROUPS), si tiene menos de `max` criaturas de ese grupo, prueba una casilla al azar del área (también a la
// vista, sin zona segura) y hace aparecer un grupo de una especie del bioma de esa casilla (su tabla, con `near` cumplido),
// sorteada según cuántas quedan disponibles en la ecología del área: ⌊n⌋ − las que ya andan vivas de esa área. Una criatura
// que pasa DESPAWN_MS en un área no activa se quita (no se guardan). pop(cx, cy) = área de server/ecology.js (la pasa game.js).
// En la arena biomeAt es null: no aparece nada solo. Devuelve las criaturas a borrar.
export function activeAreas(world) {
  const centers = query(world, [Player, Position]).filter((p) => !hasComponent(world, p, Ghost)).map((p) => [Position.x[p], Position.y[p]]);
  if (gameMap.town) { const ts = townSize(gameMap.town); centers.push([gameMap.town.x + ts.w / 2, gameMap.town.y + ts.h / 2]); }
  const set = new Set();
  for (const [x, y] of centers) {
    const cx = Math.floor(x / CHUNK), cy = Math.floor(y / CHUNK);
    for (let dy = -ACTIVE_R; dy <= ACTIVE_R; dy++) for (let dx = -ACTIVE_R; dx <= ACTIVE_R; dx++) set.add(`${cx + dx},${cy + dy}`);
  }
  return set;
}
export function faunaSystem(world, now, pop) {
  if (now < (world.faunaAt ?? 0)) return [];
  world.faunaAt = now + SPAWN_MS;
  const active = activeAreas(world), gone = [];
  // Ni mascotas, ni la gente de la ciudad, ni el perro del cazador.
  const creatures = query(world, [Creature, Position]).filter((c) => !Creature.owner[c] && !CREATURES[Creature.kind[c]].npc && !world.dogs?.has(c));
  for (const c of creatures) {
    const here = `${Math.floor(Position.x[c] / CHUNK)},${Math.floor(Position.y[c] / CHUNK)}`;
    if (active.has(here) || nearFeederTile(world, c)) Creature.awayFrom[c] = 0; // ganado de corral: no se va
    else if (!Creature.awayFrom[c]) Creature.awayFrom[c] = now;
    else if (now - Creature.awayFrom[c] >= DESPAWN_MS) gone.push(c);
  }
  for (const a of active) {
    const [cx, cy] = a.split(',').map(Number);
    if (!inBounds(cx * CHUNK, cy * CHUNK)) continue;
    for (const g of SPAWN_GROUPS) spawnIn(world, cx, cy, creatures, g, pop);
  }
  return gone;
}

function spawnIn(world, cx, cy, creatures, g, pop) {
  const mine = creatures.filter((c) => Creature.areaX[c] === cx && Creature.areaY[c] === cy);
  if (mine.filter((c) => g.member(Creature.kind[c])).length >= g.max) return;
  const x = cx * CHUNK + Math.floor(Math.random() * CHUNK), y = cy * CHUNK + Math.floor(Math.random() * CHUNK);
  const tile = tileAt(x, y);
  if (!inBounds(x, y) || (g.water ? !TILES[tile]?.fish : !isWalkable(x, y)) || isOccupied(world, x, y) || inTown(x, y) || lairAt(x, y)) return;
  const table = g.table[biomeAt(x, y)];
  if (!table) return;
  const area = pop(cx, cy), live = {};
  for (const c of mine) live[Creature.kind[c]] = (live[Creature.kind[c]] ?? 0) + 1;
  const rows = table
    .filter((row) => (!row.near || nearTile(x, y, row.near, NEAR_R)) && (!g.water || CREATURES[row.kind].waters.includes(tile)))
    .map((row) => ({ ...row, avail: Math.floor(area.n[row.kind] ?? 0) - (live[row.kind] ?? 0) }))
    .filter((row) => row.avail > 0);
  let roll = Math.random() * rows.reduce((t, row) => t + row.avail, 0), pick = null;
  for (const row of rows) if ((roll -= row.avail) < 0) { pick = row; break; }
  if (!pick) return;
  for (let i = Math.min(randInt(...pick.group), pick.avail); i > 0; i--) {
    const pos = spawnSpot(world, pick.kind, x, y, 4);
    if (!pos) break;
    const c = spawnCreature(world, pick.kind, pos.x, pos.y);
    Creature.areaX[c] = cx;
    Creature.areaY[c] = cy;
  }
}

// Moribundos (PG < 0): pierden 1 PG por asalto salvo que se estabilicen (10 %); a −10 mueren.
// Con 0 PG están incapacitados (no se desangran). Con PG > 0 (curación) se recuperan.
export function dyingSystem(world, now) {
  const events = [];
  for (const eid of query(world, [Dying, Actor])) {
    const s = Actor.stats[eid];
    if (s.hp > 0) {
      removeComponent(world, eid, Dying);
      world.dirty.add(eid);
      events.push({ type: 'recover', b: eid, bName: label(world, eid) });
      continue;
    }
    if (s.hp === 0 || Dying.stable[eid] || now < Dying.nextBleed[eid]) continue;
    Dying.nextBleed[eid] = now + dnd.ROUND_MS;
    if (Math.random() < 0.1) {
      Dying.stable[eid] = true;
      events.push({ type: 'stable', b: eid, bName: label(world, eid) });
      continue;
    }
    s.hp--;
    world.dirtySelf.add(eid);
    events.push({ type: 'bleed', b: eid, hp: s.hp, private: true });
    if (s.hp <= -10) kill(world, eid, -1, events);
  }
  return events;
}

// Aliento, una vez por asalto por combatiente. Si corrió en el asalto: +1 asalto corrido; pasados tantos
// asaltos como su Con, tirada de Con contra CD 10 + asaltos de más: si falla, deja de correr y queda sin
// aliento WINDED_ROUNDS asaltos. Sin correr, recupera 1 asalto de aliento por asalto.
// Un jugador solo entrena Correr si corre en peligro (inDanger): RUN_XP por asalto y la XP de la tirada.
export function runSystem(world, now) {
  const events = [];
  for (const eid of [...query(world, [Actor, Position])]) {
    if (now < Actor.nextBreath[eid]) continue;
    Actor.nextBreath[eid] = now + dnd.ROUND_MS;
    const player = isPlayer(world, eid);
    if (hasComponent(world, eid, Sprinting) && now >= Sprinting.until[eid]) { // fin del sprint (dotes, D3)
      removeComponent(world, eid, Sprinting);
      world.dirty.add(eid);
      world.dirtySelf.add(eid);
      events.push({ type: 'sprintEnd', a: eid, private: true });
    }
    if (!hasComponent(world, eid, Running) || now - Actor.lastMove[eid] >= dnd.ROUND_MS) {
      if (Actor.breath[eid] > 0) {
        Actor.breath[eid]--;
        if (player) world.dirtySelf.add(eid);
      }
      continue;
    }
    const s = Actor.stats[eid], extra = ++Actor.breath[eid] - breathMax(world, eid);
    const ridden = hasComponent(world, eid, Mounted) ? Mounted.mount[eid] : drivenAnimal(world, eid); // galopar (fase 4; carreta, vehículos fase 3): cansa a la montura, entrena Montar
    // Correr cansa (solo jugadores); Incansable (dotes, D3) ahorra la mitad al que corre, no a su montura.
    tire(world, ridden >= 0 ? ridden : eid, FATIGUE.run * (ridden >= 0 || !player ? 1 : 1 - Math.min(1, dnd.featSum(s, 'tire', 'run'))), events);
    const danger = player && inDanger(world, eid, now), runSkill = ridden >= 0 ? 'montar' : 'correr';
    if (danger) trainSkill(world, eid, runSkill, RUN_XP, events);
    if (extra <= 0) continue;
    const check = player ? dnd.runCheck(s, extra) : dnd.creatureRunCheck(CREATURES[s.kind], extra);
    if (danger) trainSkill(world, eid, runSkill, dnd.rollXp(check.dc - check.bonus, check.ok), events);
    if (check.ok) continue;
    removeComponent(world, eid, Running);
    Actor.windedUntil[eid] = now + WINDED_ROUNDS * dnd.ROUND_MS;
    world.dirty.add(eid);
    world.dirtySelf.add(eid);
    events.push({ type: 'winded', b: eid, bName: label(world, eid), ...check, secs: WINDED_ROUNDS * dnd.ROUND_MS / 1000 });
  }
  return events;
}
// Sprint (dote Sprint, tecla V; dotes D3): una vez por día de juego, ×10 corriendo durante SPRINT_ROUNDS asaltos. Decide si
// puede (la dote y el día: `stats.sprintAt`, cuándo lo usó) y lo empieza; correr ya lo validó game.js (aliento, cansancio).
// Devuelve el evento `sprint` ({ok, why, left: ms que faltan para el próximo}).
export function startSprint(world, eid, now) {
  const s = Actor.stats[eid], left = (s.sprintAt ?? -Infinity) + DAY_MS - now;
  if (!dnd.featSum(s, 'sprint', 'run')) return [{ type: 'sprint', a: eid, ok: false, why: 'feat', private: true }];
  if (left > 0) return [{ type: 'sprint', a: eid, ok: false, why: 'day', left, private: true }];
  s.sprintAt = now;
  addComponent(world, eid, Sprinting);
  Sprinting.until[eid] = now + SPRINT_ROUNDS * dnd.ROUND_MS;
  if (!hasComponent(world, eid, Running)) addComponent(world, eid, Running);
  if (hasComponent(world, eid, Sneaking)) removeComponent(world, eid, Sneaking); // correr y sigilo se excluyen
  reveal(world, eid);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  const events = [{ type: 'sprint', a: eid, aName: label(world, eid), ok: true, at: [Position.x[eid], Position.y[eid]], private: true }];
  tire(world, eid, FATIGUE.run, events); // arrancar a fondo cansa como un asalto de carrera
  return events;
}

// El animal que tira de la carreta que conduce eid (−1 si no conduce o no hay animal).
function drivenAnimal(world, eid) {
  if (!hasComponent(world, eid, Driving)) return -1;
  const a = Vehicle.by[Driving.vehicle[eid]];
  return a >= 0 && entityExists(world, a) && hasComponent(world, a, Creature) ? a : -1;
}
// En peligro (antigrind de Correr): en combate hace poco o perseguido por una criatura.
const inDanger = (world, eid, now) =>
  now - Actor.lastFight[eid] < dnd.CALM_MS || query(world, [Creature]).some((c) => Creature.target[c] === eid && !friend(world, c, eid)); // tu mascota no cuenta

// Asaltos que se puede correr sin tirar: la Constitución.
export const breathMax = (world, eid) =>
  (hasComponent(world, eid, Creature) ? CREATURES[Actor.stats[eid].kind].abilities.con : Actor.stats[eid].ab.con);

// Curación natural de jugadores fuera de combate: +nivel PG cada REGEN_MS (no a quien se desangra), ×(1 + comodidad) más
// seguido (Actor.comfort, que calcula fatigueSystem) y, descansando (z, Resting), además ×REST_MULT. Devuelve eventos.
export function regenSystem(world, now) {
  const events = [];
  for (const eid of query(world, [Player, Actor])) {
    if (hasComponent(world, eid, Ghost)) continue;
    const s = Actor.stats[eid], max = dnd.hpMax(s);
    // Supervivencia, fase 1: con hambre o sed no se cura (ni descansando; campamento: campSystem come y bebe solo).
    if (needy(s)) continue;
    const every = dnd.REGEN_MS / (1 + (Actor.comfort[eid]?.n ?? 0)) / (hasComponent(world, eid, Resting) ? REST_MULT : 1);
    if (s.hp >= max || now - Actor.lastFight[eid] < dnd.CALM_MS || now - Actor.lastRegen[eid] < every) continue;
    if (hasComponent(world, eid, Dying) && s.hp < 0 && !Dying.stable[eid]) continue;
    Actor.lastRegen[eid] = now;
    s.hp = Math.min(max, s.hp + dnd.level(s));
    world.dirtySelf.add(eid);
  }
  return events;
}

// Recuperación del agotamiento, una vez por segundo: rápida descansando (z, Resting: FATIGUE.rest) y muy lenta quieto, fuera
// de combate, sin trabajar y con carga ligera (FATIGUE.idle); las dos ×(1 + comodidad) (`comfort`: fuego, muebles, refugio).
// La comodidad de cada jugador queda en Actor.comfort (la usan regenSystem y el panel: dirtySelf al cambiar).
export function fatigueSystem(world, now) {
  const events = [];
  if (now < (world.fatigueAt ?? 0)) return events;
  world.fatigueAt = now + 1000;
  for (const eid of query(world, [Creature, Actor])) { // criaturas: descansan fuera de combate (BEHAVIOR)
    const st = Creature.state[eid];
    // Vida de los NPC, fase 1: el vendedor se cansa atendiendo su puesto y el guardia patrullando (la jornada); descansan
    // durmiendo en la taberna.
    const info = CREATURES[Creature.kind[eid]];
    if (((st === 'puesto' || st === 'oficio') && info.vendor) || (st === 'deambular' && info.guard) || (info.hunter && (OUT_HUNTING.has(st) || st === 'vender')) || (info.bard && st === 'bardo') || (info.priest && st === 'templo')) tire(world, eid, FATIGUE.npcWork, events);
    else if (Actor.stats[eid].fatigue && now - Actor.lastFight[eid] >= dnd.CALM_MS && !hasComponent(world, eid, Running)) {
      tire(world, eid, -(st === 'descansar' || st === 'dormir' ? FATIGUE.creatureRest : FATIGUE.creatureRest / 4), events);
    }
  }
  for (const eid of query(world, [Player, Actor])) {
    if (hasComponent(world, eid, Ghost)) continue;
    const c = comfort(world, eid), old = Actor.comfort[eid];
    if (!old || old.n !== c.n || old.why.join() !== c.why.join()) world.dirtySelf.add(eid);
    Actor.comfort[eid] = c;
    if (!Actor.stats[eid].fatigue) continue;
    if (hasComponent(world, eid, Resting)) {
      tire(world, eid, -FATIGUE.rest * (1 + c.n), events);
      continue;
    }
    const calm = now - Actor.lastFight[eid] >= dnd.CALM_MS && now - Actor.lastMove[eid] >= FATIGUE.idleMs;
    if (calm && !hasComponent(world, eid, Working) && gear(world, eid).load === 0) tire(world, eid, -FATIGUE.idle * (1 + c.n), events);
  }
  return events;
}

// Hambre y sed del jugador (supervivencia, fase 1; rules/needs.js): suben cada NEED_TICK con el personaje en el mundo, vivo y
// fuera de la cárcel (a los presos les da de comer la ciudad). Famélico o deshidratado, cada CHECK_MS una tirada de Con
// (dnd.needCheck, CD 10 + las anteriores) o −1 Con (evento `starve`; harmAbility: con la Con a 0, muere).
// Clima (supervivencia y agricultura, fase 4; rules/weather.js): el de (x, y) ahora. `world.weatherForce` ({kind, until, n},
// comando /clima) lo pisa en todo el mundo mientras dure. `weatherKey` cambia con cada período o /clima: game.js lo usa para
// aplicar la lluvia y la helada una vez por clima a cada cultivo y fogata.
export function weatherAt(world, x, y, now) {
  const f = world.weatherForce;
  if (f && now < f.until) return f.kind;
  const c = regionCenter(x, y), b = biomeAt(Math.min(c.x, gameMap.width - 1), Math.min(c.y, gameMap.height - 1));
  return weatherOf(gameMap.seed, x, y, periodOf(now), b == null ? null : String.fromCharCode(b));
}
export const weatherKey = (world, now) => (world.weatherForce && now < world.weatherForce.until ? `f${world.weatherForce.n}` : `p${periodOf(now)}`);

// Clima y jugadores: avisa cuando cambia el clima donde está (evento `weather`, y la barra) y, con frío (nieve o bioma helado,
// sin fuego a REST_R) o calor (desierto), cada EXPOSE_MS tira Fortaleza contra EXPOSE_DC + tiradas anteriores seguidas
// (+2 con SURVIVAL_RANKS rangos de Supervivencia). Fallar: el frío cansa (COLD_FATIGUE), el calor da sed (HEAT_THIRST).
// Evento `expose`. `stats.sky` (último clima visto) y `stats.expose` ({at, n}) no hace falta migrarlos.
export function weatherSystem(world, now) {
  const events = [];
  if (now < (world.weatherAt ?? 0)) return events;
  world.weatherAt = now + 1000;
  for (const eid of query(world, [Player, Actor])) {
    if (hasComponent(world, eid, Ghost) || hasComponent(world, eid, Jailed)) continue;
    const s = Actor.stats[eid], x = Position.x[eid], y = Position.y[eid], w = weatherAt(world, x, y, now);
    if (s.sky !== w) {
      if (s.sky !== undefined) events.push({ type: 'weather', a: eid, kind: w, private: true });
      s.sky = w;
      world.dirtySelf.add(eid);
    }
    const b = biomeAt(x, y), letter = b == null ? '' : String.fromCharCode(b);
    const cold = (w === 'nieve' || (letter && COLD_BIOMES.includes(letter))) && !nearFire(x, y);
    const hot = !cold && w !== 'lluvia' && letter && HOT_BIOMES.includes(letter);
    if (!cold && !hot) {
      s.expose = null;
      continue;
    }
    s.expose ??= { at: now + EXPOSE_MS, n: 0 };
    if (now < s.expose.at) continue;
    const bonus = dnd.saves(s).fort + (dnd.ranks(s, 'supervivencia') >= SURVIVAL_RANKS ? 2 : 0) + (cold ? gear(world, eid).clothes?.cold ?? 0 : 0), // ropa de abrigo (5.3b)
      roll = dnd.d20(), dc = EXPOSE_DC + s.expose.n;
    const ok = roll === 20 || (roll !== 1 && roll + bonus >= dc);
    s.expose = { at: now + EXPOSE_MS, n: s.expose.n + 1 };
    events.push({ type: 'expose', a: eid, cold, roll, bonus, dc, ok, private: true });
    if (!ok && cold) tire(world, eid, COLD_FATIGUE, events);
    else if (!ok) setNeed(world, eid, 'thirst', s.thirst + HEAT_THIRST, events);
  }
  return events;
}

// Clima: `eid` intenta que la lluvia no apague la fogata de (x, y): Supervivencia contra FIRE_DC (entrena, cansa poco).
// Devuelve los eventos; el primero es `rainFire` con `ok` (game.js la apaga si falla).
export function guardFire(world, eid, x, y) {
  const roll = dnd.d20(), bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), 'supervivencia'), ok = roll + bonus >= FIRE_DC;
  const events = [{ type: 'rainFire', a: eid, aName: label(world, eid), roll, bonus, dc: FIRE_DC, ok, at: [x, y] }];
  trainSkill(world, eid, 'supervivencia', dnd.rollXp(FIRE_DC - bonus, ok), events);
  tire(world, eid, FATIGUE.treat, events);
  return events;
}

// Cervecería (supervivencia y agricultura, fase 7): `eid` intenta que el agua del barril de (x, y) fermente en `kind` (BREWS).
// Tirada de Cervecería contra su CD (entrena, cansa); game.js gasta los ingredientes y empieza a fermentar si sale. Eventos;
// el primero es `brew` con `ok`.
// Dotes, D5: `lost` = ingredientes que se pierden al fallar (1; con la dote de aprendiz, la mitad: 0) y `pace` = × al tiempo de
// fermentar (la de experto: ¾).
export function brewCheck(world, eid, kind, x, y) {
  const s = Actor.stats[eid], dc = dnd.GRADE_DC[BREWS[kind].grade], roll = dnd.d20(), bonus = dnd.skillBonus(s, gear(world, eid), 'cerveceria'), ok = roll + bonus >= dc;
  const lost = ok ? 0 : dnd.lostOf(s, 'cerveceria', { x: 1 }).x ?? 0, pace = dnd.featMult(s, 'pace', 'cerveceria');
  const events = [{ type: 'brew', a: eid, aName: label(world, eid), kind, roll, bonus, dc, ok, lost, pace, at: [x, y], private: true }];
  trainSkill(world, eid, 'cerveceria', dnd.rollXp(dc - bonus, ok), events);
  tire(world, eid, FATIGUE.brew, events);
  return events;
}

// Cocina y cerveza (supervivencia y agricultura, fases 5 y 7): `eid` bebe un trago de cerveza o hidromiel (`beer`). Fortaleza
// contra BEER_DC + BEER_STEP por cada trago de las últimas BEER_WINDOW (`stats.mugs`); si falla, sube un nivel de borrachera (1 ebrio, 2 mareado) y dura
// DRUNK_MS desde ahora; `strong` (LIQUIDS: cerveza fuerte, aguardiente) suma a la CD (`stats.drunk` = {level, until}; los efectos están en dnd.js: eff, saves, canRun, ataque). needsSystem
// lo quita al vencer (evento `sober`). Evento `beer`.
export function drinkBeer(world, eid, now, events, strong = 0) {
  const s = Actor.stats[eid];
  s.mugs = (s.mugs ?? []).filter((t) => now - t < BEER_WINDOW);
  const dc = BEER_DC + strong + BEER_STEP * s.mugs.length, bonus = dnd.saves(s).fort, roll = dnd.d20();
  const ok = roll === 20 || (roll !== 1 && roll + bonus >= dc);
  s.mugs.push(now);
  if (!ok) s.drunk = { level: Math.min(2, (s.drunk?.level ?? 0) + 1), until: now + DRUNK_MS };
  events.push({ type: 'beer', a: eid, aName: label(world, eid), roll, bonus, dc, ok, level: s.drunk?.level ?? 0 });
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}

// Los objetos de eid que cumplen `test`; los odres y baldes, los menos llenos primero (se beben y se gastan antes).
export const vesselsOf = (world, eid, test) => Inventory.items[eid].filter(test)
  .sort((a, b) => (ITEMS[a.base].holds ? fillOf(world, a) : 0) - (ITEMS[b.base].holds ? fillOf(world, b) : 0));

// Campamento (fauna, fase 5; supervivencia, fase 1): descansando, con hambre o con sed el personaje come y bebe solo lo que lleva
// (MEALS y DRINKS de hunting.js, en ese orden: lo asado antes que lo crudo, que puede contagiar la fiebre): evento `campEat` con el
// objeto (game.js lo aplica con eatMeal). Sin hambre ni sed el descanso cura más rápido (regenSystem: REST_MULT × comodidad); con
// hambre o sed no cura. Sin qué comer o beber, avisa una vez (`campWarn`; stats.campWarned hasta que se le pase). Cada segundo.
let campAt = 0;
export function campSystem(world, now) {
  if (now < campAt) return [];
  campAt = now + 1000;
  const events = [];
  for (const eid of query(world, [Player, Resting])) {
    // G4d1: lo que sabe envenenado (stats.knownCoats) no se lo come.
    const known = (i) => knowsCoat(world, eid, i.id);
    const s = Actor.stats[eid], first = (list) => list.map((b) => vesselsOf(world, eid, (i) => i.base === b && !known(i))[0]).find(Boolean);
    const food = needState(s.hunger) >= 1 && first(MEALS), drink = needState(s.thirst) >= 1 && first(DRINKS);
    if (food || drink) events.push({ type: 'campEat', a: eid, item: food || drink });
    else if (needy(s) && !s.campWarned) {
      s.campWarned = true;
      events.push({ type: 'campWarn', a: eid, hungry: needState(s.hunger) >= 1, private: true });
    }
    if (!needy(s)) s.campWarned = false;
  }
  return events;
}

export function needsSystem(world, now) {
  const events = [];
  if (now < (world.needsAt ?? 0)) return events;
  world.needsAt = now + NEED_TICK;
  for (const eid of query(world, [Player, Actor])) {
    const s = Actor.stats[eid];
    if (s.drunk && now >= s.drunk.until) { // cerveza (fase 5): se le pasa
      s.drunk = null;
      events.push({ type: 'sober', a: eid, private: true });
      world.dirty.add(eid);
      world.dirtySelf.add(eid);
    }
    if (hasComponent(world, eid, Ghost) || hasComponent(world, eid, Jailed)) continue;
    for (const need of NEEDS) {
      setNeed(world, eid, need, (s[need] ?? 0) + RATE[need] * NEED_TICK, events);
      if (needState(s[need]) < 2) continue;
      const st = (s.starve[need] ??= { at: now + CHECK_MS[need], n: 0 });
      if (now < st.at) continue;
      const check = dnd.needCheck(s, st.n);
      st.n++;
      st.at = now + CHECK_MS[need];
      events.push({ type: 'starve', a: eid, aName: label(world, eid), need, ...check });
      if (!check.ok) harmAbility(world, eid, 'con', 1, -1, now, events);
      if (hasComponent(world, eid, Ghost)) break; // murió de hambre o de sed
    }
  }
  return events;
}
// Fija el hambre o la sed (0–100): la usan needsSystem, comer y beber (game.js) y /hambre y /sed de la arena. Al empeorar de
// etapa avisa (evento `need`); al cambiar de etapa los demás lo ven (entView.starving). Bajo famélico se olvidan sus tiradas.
export function setNeed(world, eid, need, value, events) {
  const s = Actor.stats[eid], before = s[need] ?? 0;
  s[need] = Math.max(0, Math.min(NEED_MAX, value));
  s.starve ??= {};
  if (Math.floor(s[need]) !== Math.floor(before)) world.dirtySelf.add(eid);
  const state = needState(s[need]), prev = needState(before);
  if (state < 2) delete s.starve[need];
  if (state === prev) return;
  world.dirty.add(eid);
  if (state > prev) events.push({ type: 'need', a: eid, need, state, private: true });
}

// ---------- Utilidades para comandos (arena) ----------
export function heal(world, eid) {
  const s = Actor.stats[eid];
  s.hp = hasComponent(world, eid, Creature) ? s.hpMax : dnd.hpMax(s);
  if (hasComponent(world, eid, Dying)) removeComponent(world, eid, Dying);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}

// Fantasma → vivo en una casilla libre cercana (el fantasma atraviesa muros: puede estar dentro de uno), con PG completos.
// weak (muerte y resurrección, fase 1: volver a la vida en un altar): con REVIVE_WEAK de Fue/Des/Con perdido (temporal, se
// recupera como el veneno; nunca baja de 1), la mitad de los PG y fatigado. `/revivir` de un mod, sin castigo.
export const REVIVE_WEAK = 2;
export function revive(world, eid, weak = false, events = []) {
  if (!hasComponent(world, eid, Ghost)) return false;
  const x = Position.x[eid], y = Position.y[eid];
  const pos = isOccupied(world, x, y) || !isWalkable(x, y) ? freeTileNear(world, x, y) : null;
  if (pos) [Position.x[eid], Position.y[eid]] = [pos.x, pos.y];
  removeComponent(world, eid, Ghost);
  addComponent(world, eid, Collider);
  occupy(world, eid);
  const s = Actor.stats[eid];
  s.ghost = false;
  heal(world, eid);
  s.hunger = s.thirst = 0; // supervivencia, fase 1: el cuerpo nuevo no arrastra el hambre ni la sed (ni sus tiradas)
  s.starve = {};
  if (weak) {
    for (const ab of ['fue', 'des', 'con']) dnd.damageAbility(s, ab, Math.min(REVIVE_WEAK, dnd.eff(s, ab) - 1));
    s.hp = Math.max(1, Math.ceil(dnd.hpMax(s) / 2));
    setFatigue(world, eid, Math.max(s.fatigue ?? 0, FATIGUED), events);
  }
  updateVision(world, eid);
  return true;
}

// ---------- Habilidades y sigilo ----------
// Bono de una tirada por clave del bloque de criaturas: las criaturas usan su bloque; los jugadores
// Esconderse para esconderse/moverse sigilosamente y su percepción (Sab + ½ nivel) para avistar/escuchar.
const PLAYER_SKILL = { esconderse: 'esconderse', moverse_sigilosamente: 'esconderse', juego_de_manos: 'robar' };
// G4c (#122): ¿hay una telaraña en (x, y)? La visible (tile con `web`) o la oculta (fila de PITS con `web`).
export const webAt = (world, x, y) => !!TILES[tileAt(x, y)]?.web || !!PITS[world.pits?.get(key(x, y))?.kind]?.web;
function skill(world, eid, key) {
  const s = Actor.stats[eid];
  if (hasComponent(world, eid, Creature)) {
    // G4c (#122), 3.5: las arañas que tejen tienen +8 (`webStealth`) a Esconderse y Moverse sigilosamente sobre su tela.
    const info = CREATURES[s.kind], web = info.webStealth && (key === 'esconderse' || key === 'moverse_sigilosamente') && webAt(world, Position.x[eid], Position.y[eid]);
    return dnd.creatureSkill(info, key) + (web ? info.webStealth : 0);
  }
  return PLAYER_SKILL[key] ? dnd.skillBonus(s, gear(world, eid), PLAYER_SKILL[key]) : dnd.perception(s);
}

// ¿p está en el campo de visión de o? Solo los jugadores tienen FOV calculado: si o es una criatura se usa
// la simetría (p la ve ⇔ o ve a p).
const inView = (world, o, p) =>
  (world.vision.has(o) ? sees(world, o, p) : world.vision.has(p) ? sees(world, p, o) : lineOfSight(o, p));

// Línea de visión entre dos entidades sin visión calculada (criaturas): nada opaco entre ellas, hasta FOV_RADIUS.
// Se traza siempre desde el mismo extremo (el menor por y, x) para que sea simétrica.
export function lineOfSight(a, b) {
  const ax = Position.x[a], ay = Position.y[a], bx = Position.x[b], by = Position.y[b];
  if (Math.max(Math.abs(ax - bx), Math.abs(ay - by)) > FOV_RADIUS) return false;
  const pts = ay < by || (ay === by && ax <= bx) ? line(ax, ay, bx, by) : line(bx, by, ax, ay);
  for (let i = 1; i < pts.length - 1; i++) if (isOpaque(pts[i][0], pts[i][1])) return false;
  return true;
}

// ---------- Día y noche (fase 2; rules/light.js) ----------
// Oscuridad del momento: 0 de día, 1 en el amanecer o el atardecer, 2 de noche (reloj de public/clock.js + /hora).
export function darkness(world, now = Date.now()) {
  const ph = phaseOf(hourOf(now, world.clockShift));
  return ph === 'dia' ? 0 : ph === 'noche' ? 2 : 1;
}
// Oscuridad en la casilla (x, y): la del momento, salvo en un tile `dark` (G2: suelo de cueva), noche cerrada a toda hora.
// Toda pregunta de «¿se ve ahí?» usa esta (visibleAt, darkSpot), no darkness a secas.
export const darknessAt = (world, x, y, now = Date.now()) => (TILES[tileAt(x, y)]?.dark ? 2 : darkness(world, now));
// La luz que empuña un jugador (fase 3: antorcha o lámpara, ranura `light`) o null.
export const heldLight = (world, eid) => (hasComponent(world, eid, Player)
  ? Inventory.items[eid]?.find((i) => i.equipped && ITEMS[i.base]?.cat === 'luz') ?? null : null);
// Luces encendidas (fase 3, decisión del usuario: empuñar no es encender; se enciende con pedernal y se apaga cuando
// se quiere): ids de objeto en world.litItems (en memoria; game.js lo cambia: handler `light`, `lightTick`, equipar).
// Radio de luz que lleva una entidad: los guardias patrullan de noche con antorcha; un jugador, la luz que empuña si está
// encendida y le queda combustible.
export function lightOf(world, eid) {
  if (hasComponent(world, eid, Creature) && CREATURES[Creature.kind[eid]]?.guard && darkness(world)) return GUARD_LIGHT;
  const it = heldLight(world, eid);
  return it && world.litItems?.has(it.id) && fillOf(world, it) > 0 ? ITEMS[it.base].light : 0;
}
// Caché de la luz: se vacía en cada tick (resetLight desde game.js) porque las luces se mueven.
export function resetLight(world) {
  world.light = { cache: new Map(), bearers: null };
}
function bearers(world) {
  const L = (world.light ??= { cache: new Map(), bearers: null });
  if (!L.bearers) {
    L.bearers = [];
    for (const e of query(world, [Actor, Position])) {
      const r = lightOf(world, e);
      if (r) L.bearers.push([Position.x[e], Position.y[e], r]);
    }
  }
  return L.bearers;
}
// ¿Está iluminada (x, y)? Tiles con `light` a ≤ su radio y quienes llevan luz, con la línea libre (`clearLine`: sin contar
// los extremos, así una lámpara de pared alumbra). mult 2 = visión en la
// penumbra (las luces le alcanzan el doble). Es la única fuente de verdad de la luz en el servidor.
export function litAt(world, x, y, mult = 1) {
  const L = (world.light ??= { cache: new Map(), bearers: null }), key = `${x},${y},${mult}`;
  let v = L.cache.get(key);
  if (v !== undefined) return v;
  v = false;
  const R = MAX_LIGHT * mult, now = Date.now();
  for (let dy = -R; dy <= R && !v; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const l = world.lights?.get(`${x + dx},${y + dy}`); // fase 4: luces colocadas encendidas (until = cuándo se apagan)
      const r = TILES[tileAt(x + dx, y + dy)]?.light || (l?.until > now ? ITEMS[l.kind].light : 0);
      if (r && Math.max(Math.abs(dx), Math.abs(dy)) <= r * mult && clearLine(x + dx, y + dy, x, y)) { v = true; break; }
    }
  }
  if (!v) v = bearers(world).some(([sx, sy, r]) => Math.max(Math.abs(sx - x), Math.abs(sy - y)) <= r * mult && clearLine(sx, sy, x, y));
  L.cache.set(key, v);
  return v;
}
const sightOf = (world, r) => (hasComponent(world, r, Creature) ? CREATURES[Creature.kind[r]]?.sight : undefined);
// ¿La luz deja que r vea a p? De día siempre; a oscuras, si p está iluminado, cerca (nightRadius: Percepción o Avistar,
// el doble en la penumbra) o dentro de la visión en la oscuridad de r.
export function visibleAt(world, r, p) {
  const dark = darknessAt(world, Position.x[p], Position.y[p]);
  if (!dark) return true;
  const d = dist(r, p), sight = sightOf(world, r);
  if (typeof sight === 'number' && d <= sight) return true;
  if (d <= nightRadius(skill(world, r, 'avistar'), sight, dark === 1)) return true;
  return litAt(world, Position.x[p], Position.y[p], sight === 'penumbra' ? 2 : 1);
}
// Modificador a Avistar de o contra p por la oscuridad (sigilo y robo): p a oscuras para o → DARK_SPOT (DIM_SPOT al
// amanecer o al atardecer); 0 si hay luz o si o ve en la oscuridad hasta ahí.
function darkSpot(world, o, p) {
  const dark = darknessAt(world, Position.x[p], Position.y[p]);
  if (!dark) return 0;
  const sight = sightOf(world, o);
  if (typeof sight === 'number' && dist(o, p) <= sight) return 0;
  if (litAt(world, Position.x[p], Position.y[p], sight === 'penumbra' ? 2 : 1)) return 0;
  return dark === 2 ? DARK_SPOT : DIM_SPOT;
}

// ¿r percibe a p? Lo tiene a la vista, la luz lo deja ver (de noche) y p no está oculto, o r lo detectó.
export function perceives(world, r, p) {
  if (!inView(world, r, p) || !visibleAt(world, r, p)) return false;
  return !hasComponent(world, p, Hidden) || (world.spotted.get(p)?.has(r) ?? false);
}
const unseenBy = (world, a, b) => hasComponent(world, a, Hidden) && !(world.spotted.get(a)?.has(b) ?? false);

// Quienes podrían ver a eid ahora (combatientes que pueden actuar y lo tienen a la vista).
const observers = (world, eid) =>
  query(world, [Actor, Position]).filter((o) => o !== eid && canAct(world, o) && inView(world, o, eid) && visibleAt(world, o, eid));

// Ocultarse: quien ya lo estaba mirando lo sigue viendo (hay que salir de su vista para perderlo). Con Esconderse a plena
// vista (dotes, D3), nadie: los que miraban tienen que volver a descubrirlo.
function hide(world, eid) {
  addComponent(world, eid, Hidden);
  const plain = isPlayer(world, eid) && dnd.featSum(Actor.stats[eid], 'hide', 'sight');
  world.spotted.set(eid, new Set(plain ? [] : observers(world, eid)));
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}
// Arena (/ocultar): en sigilo (ForcedSneak: la IA no se lo quita) y oculto sin que nadie lo haya visto; desde el asalto
// siguiente, la detección automática (stealthSystem) tira por él como por cualquiera en sigilo. Atacar lo revela (y
// vuelve a ocultarse, como el sigilo). Para probar la Percepción: e, E y el oído automático.
export function conceal(world, eid) {
  addComponent(world, eid, ForcedSneak);
  addComponent(world, eid, Sneaking);
  Sneaking.nextCheck[eid] = 0;
  addComponent(world, eid, Hidden);
  world.spotted.set(eid, new Set());
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}
// Arena (/revelar): lo contrario de conceal, sale del sigilo y queda a la vista (la IA vuelve a decidir si se oculta).
export function unconceal(world, eid) {
  removeComponent(world, eid, ForcedSneak);
  if (hasComponent(world, eid, Sneaking)) removeComponent(world, eid, Sneaking);
  reveal(world, eid);
  world.dirty.add(eid);
}
export function reveal(world, eid) {
  if (!hasComponent(world, eid, Hidden)) return;
  removeComponent(world, eid, Hidden);
  world.spotted.delete(eid);
  world.study.delete(eid);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}

// Pez (acuatico) en agua profunda (DEEP): se esconde ahí (pesca, fase 2). G4d2: y la criatura que se sumerge (rasgo
// `sumergirse`, los hombres lagarto) en cualquier agua.
const submerged = (world, e) => {
  if (!hasComponent(world, e, Creature)) return false;
  const c = CREATURES[Creature.kind[e]], t = tileAt(Position.x[e], Position.y[e]);
  return (hasTrait(c, 'acuatico') && DEEP.has(t)) || (hasTrait(c, 'sumergirse') && WATER[t] !== undefined);
};

// Sin ninguna casilla opaca alrededor no hay donde cubrirse: −10 a Esconderse.
function covered(eid) {
  if (TREES.has(tileAt(Position.x[eid], Position.y[eid]))) return true; // G4c (#122): en la copa de un árbol, las ramas tapan
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if ((dx || dy) && isOpaque(Position.x[eid] + dx, Position.y[eid] + dy)) return true;
  }
  return false;
}

// Tirada de o (observador) para ver a eid (oculto): d20 + Avistar (−1 cada 2 casillas, oscuridad, + bonus) contra
// d20 + Esconderse (−10 sin cobertura, salvo a oscuras). `need` = lo que necesitaba sacar o (XP de Percepción);
// `hide` = lo que necesitaba el que se oculta (XP de Esconderse). Lo usan el sigilo, inspeccionar (e) y leer la zona (E).
function spotRoll(world, o, eid, bonus = 0) {
  const spot = darkSpot(world, o, eid), cov = spot || covered(eid) || submerged(world, eid) ? 0 : -10; // un pez en agua profunda (o un lagarto sumergido) tiene donde esconderse
  const hideBonus = skill(world, eid, 'esconderse');
  const look = skill(world, o, 'avistar') - Math.floor(dist(o, eid) / 2) + spot + bonus;
  return { seen: dnd.d20() + look > dnd.d20() + hideBonus + cov, need: 11 + hideBonus + cov - look, hide: 11 + look - hideBonus - cov };
}
// o descubre a eid (oculto): lo ve desde ahora (world.spotted) y se avisa a los dos. quiet: sin texto para o (leer la
// zona ya lo cuenta).
function spot(world, o, eid, events, quiet = false) {
  if (!world.spotted.has(eid)) world.spotted.set(eid, new Set());
  world.spotted.get(eid).add(o);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  events.push({ type: 'spotted', a: o, b: eid, aName: label(world, o), bName: label(world, eid), quiet, private: true });
}

// Oído automático: si eid (en sigilo) se movió, cada jugador a ≤ HEAR_R que no lo ve tira Percepción (Escuchar −1 cada 2
// casillas) contra su Moverse sigilosamente, como mucho cada HEAR_EVERY por pareja (world.heard: eid → Map jugador → ms).
// Si gana, lo oye (evento `heard`, solo para él) sin descubrirlo: sabe hacia dónde, no quién es. Entrena Percepción.
function hearSneak(world, eid, now, events) {
  const next = world.heard.get(eid) ?? new Map();
  world.heard.set(eid, next);
  for (const p of query(world, [Player, Position])) {
    const d = dist(p, eid);
    if (p === eid || d > HEAR_R * dnd.featMult(Actor.stats[p], 'sense', 'hear') || now < (next.get(p) ?? 0) || !canAct(world, p) || hasComponent(world, p, Ghost)) continue;
    if (inView(world, p, eid) && visibleAt(world, p, eid)) continue; // lo tiene a la vista: ahí tira Avistar y Escuchar
    next.set(p, now + HEAR_EVERY);
    const look = skill(world, p, 'escuchar') - Math.floor(d / 2), sneak = skill(world, eid, 'moverse_sigilosamente');
    const ok = dnd.d20() + look > dnd.d20() + sneak;
    trainSkill(world, p, 'percepcion', dnd.rollXp(11 + sneak - look, ok), events);
    if (ok) events.push({
      type: 'heard', a: p, b: eid, dx: Position.x[eid] - Position.x[p], dy: Position.y[eid] - Position.y[p], d, private: true,
      player: isPlayer(world, eid), size: hasComponent(world, eid, Creature) ? CREATURES[Creature.kind[eid]].size : 'mediano',
    });
  }
}

// Sigilo, una vez por asalto por cada entidad en modo sigilo:
// - si no está oculta, se oculta (los que ya la miraban la siguen viendo);
// - quien la detectó y la pierde de vista, la olvida;
// - cada observador nuevo tira Avistar (−1 cada 2 casillas) contra Esconderse (−10 sin cobertura) y, si se
//   movió en el último asalto, Escuchar contra Esconderse. Si gana alguna, la detecta.
// Si hubo tiradas, el que se oculta entrena Esconderse según el mejor observador (lo que necesitaba sacar).
export function stealthSystem(world, now) {
  const events = [];
  for (const eid of [...query(world, [Sneaking, Actor, Position])]) {
    if (now < Sneaking.nextCheck[eid]) continue;
    Sneaking.nextCheck[eid] = now + dnd.ROUND_MS;
    if (!canAct(world, eid)) continue;
    if (!hasComponent(world, eid, Hidden)) {
      hide(world, eid);
      continue;
    }
    const spotted = world.spotted.get(eid);
    const moved = now - Actor.lastMove[eid] < dnd.ROUND_MS;
    let rolled = false, changed = false, need = -Infinity, found = false;
    for (const o of spotted) {
      if (!entityExists(world, o) || !canAct(world, o) || !inView(world, o, eid) || !visibleAt(world, o, eid)) {
        spotted.delete(o);
        changed = true;
      }
    }
    for (const o of observers(world, eid)) {
      if (spotted.has(o)) continue;
      // Ojo de lince (dotes, D3): un jugador ve sin tirada al oculto que tiene al lado.
      if (dist(o, eid) <= 1 && isPlayer(world, o) && dnd.featSum(Actor.stats[o], 'sense', 'near')) {
        found = changed = true;
        spot(world, o, eid, events);
        continue;
      }
      rolled = true;
      // Día y noche, fase 2: a oscuras para o no hace falta cobertura y o tiene −5 a Avistar (−2 al amanecer o atardecer).
      const r = spotRoll(world, o, eid), far = Math.floor(dist(o, eid) / 2);
      const heard = moved && dnd.d20() + skill(world, o, 'escuchar') - far > dnd.d20() + skill(world, eid, 'moverse_sigilosamente');
      need = Math.max(need, r.hide); // tirada media del observador
      if (isPlayer(world, o)) trainSkill(world, o, 'percepcion', dnd.rollXp(r.need, r.seen || heard), events); // buscar al que se esconde
      if (r.seen || heard) {
        found = true;
        changed = true;
        spot(world, o, eid, events);
      }
    }
    if (moved) hearSneak(world, eid, now, events);
    // Golpe mortal: cuenta los asaltos que lleva viendo a cada objetivo sin que la detecte.
    if (isPlayer(world, eid) && dnd.hasFeat(Actor.stats[eid], 'golpe_mortal')) {
      const before = world.study.get(eid), next = new Map();
      for (const o of observers(world, eid)) if (!spotted.has(o)) next.set(o, (before?.get(o) ?? 0) + 1);
      world.study.set(eid, next);
    }
    if (rolled) trainSkill(world, eid, 'esconderse', dnd.rollXp(need, !found), events);
    if (changed) {
      world.dirty.add(eid);
      world.dirtySelf.add(eid);
    }
  }
  return events;
}

// Sigilo: lo que suma estar oculto a la mano de a, y lo que resta a o para notarlo (si o no lo descubrió).
const sneakHand = (world, a) => (hasComponent(world, a, Hidden) ? SNEAK_HAND : 0);
const unseen = (world, o, a) => (hasComponent(world, a, Hidden) && !world.spotted.get(a)?.has(o) ? SNEAK_NOTICE : 0)
  + (isBusy(world, o) ? BUSY_NOTICE : 0) // fase 3: o está hablando o comerciando con alguien
  - (isPlayer(world, a) ? dnd.featSum(Actor.stats[a], 'hand', 'trace') : 0); // Sin rastro (dotes, D3): −5 a notar su robo o su ganzúa
// ¿El NPC e está ocupado hablando o comerciando con un jugador? (componente Busy: hasta cuándo; lo pone game.js.)
export const isBusy = (world, e) => hasComponent(world, e, Busy) && Busy.until[e] > Date.now();

// Robo de a a b (jugadores adyacentes): se elige al azar un objeto no equipado y Robar tira contra la CD de su grado (grados,
// fase 5.4: itemGrade → GRADE_DC; antes CD 20 fija); si sale, se lo lleva.
// La víctima tira Avistar contra la tirada del ladrón: si la iguala, se da cuenta, el robo falla (decisión del usuario: le
// retiene la mano) y el ladrón queda a la vista. Oculto: +2 a la mano y −5 a notarlo (sneakHand, unseen). Gasta el asalto. No mueve el objeto: devuelve { events, item } y game.js lo pasa de inventario.
// from = de dónde se roba: el inventario de b o, si b es un vendedor de la ciudad (fase 4), lo de su cofre.
// want: el id que eligió el ladrón (Elegir qué robar, dotes D3: solo con la dote y si está en lo que se puede robar; si no, al azar).
export function steal(world, a, b, now, from = Inventory.items[b], want = null) {
  const events = [];
  Actor.nextAttack[a] = now + dnd.ROUND_MS;
  const bonus = skill(world, a, 'juego_de_manos') + sneakHand(world, a), roll = dnd.d20() + bonus;
  const loot = from.filter((i) => !i.equipped);
  // Día y noche, fase 2: a oscuras la víctima tiene −5 a Avistar (−2 al amanecer o atardecer); si es jugador, entrena Percepción.
  const look = skill(world, b, 'avistar') + darkSpot(world, b, a) + unseen(world, b, a) - (hasComponent(world, b, Resting) ? ASLEEP_SPOT : 0); // G4a2: dormido
  const noticed = dnd.d20() + look >= roll;
  const chosen = want !== null && (!isPlayer(world, a) || stealChoices(world, a, from)) ? loot.find((i) => i.id === want) : null; // G4a2: la criatura elige
  const pick = chosen ?? (loot.length ? loot[Math.floor(Math.random() * loot.length)] : null);
  const grade = pick ? itemGrade(pick.base) : 'novato', dc = dnd.GRADE_DC[grade];
  const ok = roll >= dc && !noticed;
  const item = ok ? pick : null;
  trainSkill(world, a, 'robar', dnd.rollXp(dc - bonus, ok), events);
  if (isPlayer(world, b)) trainSkill(world, b, 'percepcion', dnd.rollXp(roll - look, noticed), events);
  // Los demás que lo tienen a la vista (jugadores, testigos con Witness y guardias) tiran Avistar contra la misma tirada, como al
  // forzar (finishPick): los que lo notan van en `seen` (ven el texto; un testigo grita, un guardia lo busca).
  const seen = [];
  for (const o of observers(world, a)) {
    if (o === b || !(isPlayer(world, o) || hasComponent(world, o, Witness) || (hasComponent(world, o, Creature) && CREATURES[Creature.kind[o]]?.guard))) continue;
    const see = skill(world, o, 'avistar') - Math.floor(dist(o, a) / 2) + darkSpot(world, o, a) + unseen(world, o, a);
    const spotted = dnd.d20() + see >= roll;
    if (isPlayer(world, o)) trainSkill(world, o, 'percepcion', dnd.rollXp(roll - see, spotted), events);
    if (spotted) seen.push(o);
  }
  events.push({
    type: 'steal', a, b, aName: label(world, a), bName: label(world, b), ok, noticed, seen, dc, grade, empty: !pick,
    item: item ? itemName(item.base, item.qty) : null, tried: pick && !ok && !noticed ? itemName(pick.base, pick.qty) : null, private: true,
  });
  if (noticed || seen.length) reveal(world, a);
  return { events, item };
}

// Elegir qué robar (dotes, D3): lo que a puede elegir de `from` (lo que no está puesto) o null si no tiene la dote.
export const stealChoices = (world, a, from) => (isPlayer(world, a) && dnd.featSum(Actor.stats[a], 'hand', 'choose') ? from.filter((i) => !i.equipped) : null);

// ---------- Oficios (trabajar tiles) ----------
// Lo que se puede hacer en el tile (x, y): su `work` (world/tiles.js) o undefined.
// Si hay un cadáver en el montón de (x, y), el trabajo es despiezarlo (Supervivencia, con cuchillo; antes Cazador; fauna, fase 5).
// Lo construido por otro (world.builds) no se desmonta: se demuele por ciclos (Demolición, rules/structures.js).
// ¿Lo construido en (x, y) es de los suyos para eid? Sí si no tiene dueño o si es de su cuenta. Única puerta de la
// pertenencia: cuando haya facciones o ciudades, se suman acá (estructuras, fase 2).
// Lo de la ciudad de arranque (inTown) no es de nadie: no se desmonta, solo se asedia (hoja de ruta de la ciudad).
// Cerrajería: ¿eid abre la cerradura de (x, y)? Sin cerradura (world.locks, de game.js), sí; con una, si lleva una llave con
// su código (el código de cada llave va en world.fills, como los tragos de un odre).
// Fase 2: forzada queda destrancada (`loose`) y la abre cualquiera hasta que la tranquen con la llave (handler relock).
export function opensLock(world, eid, x, y) {
  const l = world.locks?.get(key(x, y));
  if (!l || l.loose) return true;
  return (Inventory.items[eid] ?? []).some((i) => ITEMS[i.base]?.key && world.fills.get(i.id) === l.code);
}

export function isMine(world, eid, x, y) {
  if (inTown(x, y)) return false;
  const owner = world.builds.get(key(x, y));
  return owner === undefined || (eid >= 0 && hasComponent(world, eid, Player) && Player.userId[eid] === owner);
}

export function workOf(world, x, y, eid = -1) {
  const pile = pileAt(world, x, y), corpse = pile === undefined ? null : Pile.items[pile].find((i) => ITEMS[i.base].cat === 'cadaver');
  if (!corpse) {
    const w = TILES[tileAt(x, y)]?.work;
    if (inTown(x, y) && !w?.built) return undefined; // en la ciudad no se tala, siega ni pica: solo se asedia lo construido
    if (!w?.built || isMine(world, eid, x, y)) return w;
    return { skill: 'demolicion', verb: 'demoler', dc: STRUCT[w.built].dc, ms: DEMOLISH_MS, built: w.built, siege: true,
      hp: maxHp(TILES[tileAt(x, y)]), into: w.built === 'piedra' ? '%' : 'x' };
  }
  const c = CREATURES[ITEMS[corpse.base].kind], b = BUTCHER[c.size];
  return { skill: 'supervivencia', tool: 'cuchillo', verb: 'despiezar', dc: b.dc, ms: b.ms, corpse, name: ITEMS[corpse.base].name };
}
// Inspeccionar la casilla (x, y) (tecla e, pesca fase 1): un trabajo sin herramienta que tira Supervivencia al terminar (antes Buscar).
const searchOf = () => ({ skill: 'supervivencia', verb: 'inspeccionar', ms: SEARCH_MS, search: true });
// Fabricar la receta `key` (tecla C, industria): un trabajo más, con la habilidad, verbo, herramienta y duración de la receta.
const recipeWork = (key) => {
  const r = RECIPES[key];
  return { skill: r.skill, verb: r.verb ?? 'fabricar', tool: r.tool, dc: r.dc, ms: r.ms ?? dnd.ROUND_MS, recipe: key, name: r.name.toLowerCase() };
};
// Reparar lo construido en (x, y) (estructuras, fase 2): con martillo y el oficio de lo construido; undefined si no es
// algo construido. Lo puede hacer cualquiera (un albañil contratado), no solo el dueño.
const repairOf = (x, y) => {
  const id = tileAt(x, y), t = TILES[id], w = t?.work;
  if (!w?.built) return undefined;
  return { skill: w.skill, tool: 'martillo', verb: 'reparar', dc: REPAIR_DC, ms: REPAIR_MS, repair: true, hp: maxHp(t), ...repairPlan(TILES, id), name: t.name };
};
// Entrenar a una mascota (fase 3): un trabajo de Trato con animales con la CD del truco.
const trainWork = (train) => ({ skill: 'trato_con_animales', verb: 'entrenar', ms: TRAIN_MS, dc: TRICKS[train.trick].dc, train, name: TRICKS[train.trick].name });
// Forzar la cerradura de (x, y) con ganzúa (cerrajería, fase 2): Juego de manos contra la CD de la cerradura; la ganzúa es la
// herramienta (`tool: 'ganzua'`, su toolBonus suma). undefined si ya no hay cerradura ahí.
const pickOf = (world, x, y) => {
  const l = world.locks?.get(key(x, y));
  return l && { skill: 'robar', tool: 'ganzua', verb: 'forzar', dc: LOCKS[l.lvl].dc, ms: PICK_MS, pick: true, name: `${lockName(l.lvl)} (${TILES[tileAt(x, y)].name})` };
};
// El trabajo en curso de eid (entrenar, fabricar, inspeccionar o el oficio de la casilla), o undefined.
const currentWork = (world, eid) => (Working.pick[eid] ? pickOf(world, Working.x[eid], Working.y[eid]) : Working.disarm[eid] ? disarmOf(world, Working.x[eid], Working.y[eid]) : Working.repair[eid] ? repairOf(Working.x[eid], Working.y[eid])
  : Working.train[eid] ? trainWork(Working.train[eid]) : Working.recipe[eid] ? recipeWork(Working.recipe[eid])
  : Working.search[eid] ? searchOf() : workOf(world, Working.x[eid], Working.y[eid], eid));
// Verbo del trabajo en curso (barra de estado del cliente: TALANDO, INSPECCIONANDO…).
export const workVerb = (world, eid) => currentWork(world, eid)?.verb ?? 'trabajar';
// Nombre de lo que se trabaja en (x, y): el tile, o el cadáver.
const workName = (w, x, y) => w.name ?? TILES[tileAt(x, y)].name;

// Empieza a trabajar el tile (x, y): tala, pica… (tecla c), o lo inspecciona si `search` (tecla e). Dura
// dnd.workMs según el rango de la habilidad; moverse o pelear lo interrumpe (stopWork). Devuelve el evento
// `workStart` o un texto de error.
export function startWork(world, eid, x, y, now, search = false) {
  const w = search ? searchOf() : workOf(world, x, y, eid);
  if (!w) return 'Ahí no hay nada que trabajar (árboles, rocas, montaña, vetas, juncos, cadáveres, lo construido).';
  return beginWork(world, eid, x, y, w, now);
}

// Pone a eid a hacer el trabajo `w` con foco en (x, y) (oficio, inspeccionar o receta). Devuelve `workStart` o un error.
function beginWork(world, eid, x, y, w, now) {
  const tool = toolFor(world, eid, w);
  if (!tool) return w.siege ? 'Para demoler esto necesitas un hacha, un pico, una maza o un martillo (contra el metal, mejor maza o pico).' : `Necesitas un ${w.toolName ?? w.tool} para ${w.verb}.`;
  if (hasComponent(world, eid, Running)) return 'Estás corriendo: pulsa R para parar.';
  if (fatigueState(Actor.stats[eid]) === 2) return 'Estás exhausto: no puedes trabajar. Descansa junto a una fogata (z).';
  if (hasComponent(world, eid, MoveIntent)) removeComponent(world, eid, MoveIntent);
  removeComponent(world, eid, Resting); // trabajar deja de descansar
  stopFishing(world, eid, [], null);    // y de pescar
  const ms = Math.round(dnd.skillMs(Actor.stats[eid], w.ms, w.skill) * (tool.toolSlow ?? 1)); // herramienta improvisada: más lento
  addComponent(world, eid, Working);
  Working.x[eid] = x;
  Working.y[eid] = y;
  Working.until[eid] = now + ms;
  Working.search[eid] = !!w.search;
  Working.recipe[eid] = w.recipe ?? null;
  Working.train[eid] = w.train ?? null;
  Working.repair[eid] = !!w.repair;
  Working.pick[eid] = !!w.pick;
  Working.disarm[eid] = !!w.disarm;
  world.dirty.add(eid); // los que lo ven reciben `work` (el tile trabajado parpadea)
  world.dirtySelf.add(eid);
  // Demoler lo de otro no es privado: lo ven los testigos (y destella la casilla); cada golpe además se oye (demolish).
  return { type: 'workStart', a: eid, aName: label(world, eid), verb: w.verb, tile: workName(w, x, y), secs: Math.round(ms / 100) / 10,
    private: !w.siege, siege: !!w.siege, at: [x, y] };
}

// Interrumpe el trabajo (si trabajaba) y la pesca (si pescaba): moverse, pelear, agotarse.
function stopWork(world, eid, events) {
  stopFishing(world, eid, events);
  if (!hasComponent(world, eid, Working)) return;
  removeComponent(world, eid, Working);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  events.push({ type: 'workStop', a: eid, private: true });
}

// Termina los trabajos vencidos: tirada d20 + oficio contra la CD del tile (XP antigrind con rollXp).
// Si sale, devuelve `harvest` y game.js cambia el tile (into, salvo una roca que no se agotó) y deja `qty`
// de `item` a los pies del jugador. Si falla, `workFail` (el tile queda igual: se puede volver a intentar).
export function workSystem(world, now) {
  const events = [];
  for (const eid of [...query(world, [Working, Actor])]) {
    if (now < Working.until[eid]) continue;
    removeComponent(world, eid, Working);
    world.dirty.add(eid);
    world.dirtySelf.add(eid);
    const x = Working.x[eid], y = Working.y[eid], w = currentWork(world, eid), tool = w && toolFor(world, eid, w);
    if (!canAct(world, eid) || !w || !tool) continue;
    if (w.search) { // inspeccionar: la tirada depende de lo que haya (search)
      tire(world, eid, dnd.skillMs(Actor.stats[eid], w.ms, w.skill) / 1000 / FATIGUE.workSecs, events);
      events.push(...search(world, eid, x, y));
      continue;
    }
    if (w.train) { // entrenar a una mascota (fase 3)
      events.push(...finishTraining(world, eid, w.train));
      continue;
    }
    if (w.siege) { // demoler lo de otro (estructuras): un ciclo; sigue solo mientras quede algo en pie
      events.push(...demolishHit(world, eid, x, y, w, tool, now));
      continue;
    }
    if (w.repair) { // reparar (estructuras, fase 2): un ciclo; sigue solo mientras falte y haya material
      events.push(...repairHit(world, eid, x, y, w, tool, now));
      continue;
    }
    if (w.pick) { // forzar una cerradura (cerrajería, fase 2)
      events.push(...finishPick(world, eid, x, y, w, tool, now));
      continue;
    }
    if (w.disarm) { // desarmar un foso (guaridas, G3a)
      events.push(...finishDisarm(world, eid, x, y, w, tool, now));
      continue;
    }
    if (w.recipe) { // fabricar (industria): game.js aplica lo que devuelve (crafted)
      events.push(...finishCraft(world, eid, w.recipe, x, y, tool));
      continue;
    }
    const s = Actor.stats[eid], bonus = dnd.skillBonus(s, gear(world, eid), w.skill) + (tool.toolBonus ?? 0);
    const free = w.dc === 0 && !w.corpse && !w.trap; // recoger lo suelto (LOOSE): sin tirada ni XP, a la mochila (game.js)
    const roll = free ? 0 : dnd.d20(), ok = free || roll + bonus >= w.dc;
    if (!free) trainSkill(world, eid, w.skill, Math.round(dnd.rollXp(w.dc - bonus, ok) * (w.built ? DISMANTLE_XP : 1)), events); // desmantelar: XP reducida
    tire(world, eid, dnd.skillMs(s, w.ms, w.skill) / 1000 / FATIGUE.workSecs, events); // trabajar cansa
    const tile = workName(w, x, y), check = free ? { free } : { roll, bonus, dc: w.dc };
    if (w.corpse) { // despiece: siempre consume el cadáver; si falla, la mitad de la carne y nada de cuero
      const c = CREATURES[ITEMS[w.corpse.base].kind], yields = butcherYields(c, ok, roll + bonus, ITEMS[w.corpse.base].kind);
      const extra = ok && c.meat ? fieldExtra(roll + bonus, w.dc) : 0; // grados, fase 5.2c: botín del campo (más carne)
      if (extra) yields[c.meatItem ?? 'carne'] += extra;
      if (ok && c.meat) yields[c.meatItem ?? 'carne'] += dnd.featSum(s, 'yield', w.skill); // +1 producto (dotes, D5)
      events.push({
        type: 'butcher', a: eid, aName: label(world, eid), tile, ok, ...check, pile: pileAt(world, x, y), corpseId: w.corpse.id,
        px: Position.x[eid], py: Position.y[eid],
        yields, extra, hideDc: HIDE_DC[hideOf(ITEMS[w.corpse.base].kind)] || undefined,
      });
      continue;
    }
    if (!ok && w.web) { // G4c (#108): cortar una telaraña y fallar la rompe, sin seda
      events.push({ type: 'webBreak', a: eid, x, y, into: groundAt(x, y), at: [x, y], cut: true, ...check, private: true });
      continue;
    }
    if (!ok) {
      events.push({ type: 'workFail', a: eid, verb: w.verb, tile, ...check, private: true });
      continue;
    }
    if (w.trap) { // revisar una trampa (pesca, fase 3): game.js calcula lo atrapado (trapHaul) y la levanta
      events.push({ type: 'trapCheck', a: eid, aName: label(world, eid), tile, x, y, at: [x, y], ...check });
      continue;
    }
    const spent = !w.left || Math.random() < 1 / w.left;
    events.push({
      type: 'harvest', a: eid, aName: label(world, eid), verb: w.verb, tile, x, y, ...check, at: [x, y], sealed: !!TILES[tileAt(x, y)]?.sealed,
      // +1 producto (dotes, D5): no al desmontar lo construido (devolvería más de lo que costó) ni a lo suelto.
      // G4c: la telaraña da +1 seda por cada 5 de margen (hasta 3 en total)
      item: Array.isArray(w.item) ? weighted(w.item) : w.item, qty: w.qty + (w.built || free ? 0 : dnd.featSum(s, 'yield', w.skill)) + (w.web ? Math.min(2, fieldExtra(roll + bonus, w.dc)) : 0), into: !spent ? null : w.into === 'suelo' ? groundAt(x, y) : w.into, px: Position.x[eid], py: Position.y[eid],
      ...(spent && w.regrow ? { regrow: { from: tileAt(x, y), ms: w.regrow } } : {}), // rebrote (game.js, regrowth)
    });
    if (spent && TILES[tileAt(x, y)]?.sealed) events.push(...cocoonSurprise(world, eid, x, y)); // G4c (#109)
  }
  return events;
}
// G4c (#109): ¿el capullo de (x, y) es de sorpresa? Los capullos de víctima (punto `capullo`) de una madriguera cuyo hash cae bajo
// COCOON_SURPRISE: siempre los mismos (al repoblarse, la misma sorpresa). Lo lee también la pista de `e` (search).
const surpriseAt = (x, y) => { const l = lairAt(x, y); return !!l && hash2(x, y, 7950) < COCOON_SURPRISE && lairSpots(l, 'capullo').some((p) => p.x === x && p.y === y); };
// Al abrir un capullo de sorpresa sale una araña que dormía adentro (suelta, no es de la guarida) y va por quien lo abrió.
function cocoonSurprise(world, eid, x, y) {
  if (!surpriseAt(x, y)) return [];
  const pos = freeTileNear(world, x, y, 2);
  if (!pos) return [];
  const c = spawnCreature(world, 'arana', pos.x, pos.y);
  Creature.target[c] = eid;
  Creature.nextThink[c] = 0;
  return [{ type: 'cocoonSurprise', a: c, b: eid, aName: label(world, c), bName: label(world, eid), at: [pos.x, pos.y] }];
}

// Cerrajería, fase 2: empieza a forzar la cerradura de (x, y) (vecina) con la mejor ganzúa que lleve. Sin grado mínimo: la
// dificultad la pone la CD (LOCKS). Devuelve `workStart` o un texto de error.
export function startPick(world, eid, x, y, now) {
  const t = TILES[tileAt(x, y)];
  if (!t?.lock || !world.locks?.get(key(x, y))) return 'Ahí no hay ninguna cerradura que forzar.';
  if (t.walkable) return 'La puerta está abierta.';
  if (world.locks.get(key(x, y)).loose) return 'Está destrancada: ya se abre.';
  if (opensLock(world, eid, x, y)) return 'Tienes su llave: no hace falta forzarla.';
  if (!bestTool(Inventory.items[eid], 'ganzua')) return 'Necesitas una ganzúa (de madera o de hueso se improvisan con un cuchillo; C → Cerrajería).';
  return beginWork(world, eid, x, y, pickOf(world, x, y), now);
}
// Termina un intento de forzar: d20 + Juego de manos + ganzúa (+2 oculto) contra la CD. Sale: evento `pick` (game.js abre la
// puerta o el cofre; la cerradura queda). Falla: `pickFail` con la ganzúa usada (de las de mejor bono, la más gastada) y los usos
// que le quedan; game.js los baja y, en 0, la rompe. Entrena (antigrind) y cansa (FATIGUE.pick). Los jugadores y NPC que lo
// tienen a la vista tiran Avistar (−1 cada 2 casillas, noche, −5 si está oculto y no lo descubrieron) contra su tirada: los
// que lo notan van en `seen` (ven el texto; si hay un guardia, es robo) y, si estaba oculto, queda a la vista.
function finishPick(world, eid, x, y, w, tool) {
  const events = [], s = Actor.stats[eid];
  const bonus = dnd.skillBonus(s, gear(world, eid), w.skill) + (tool.toolBonus ?? 0) + sneakHand(world, eid), roll = dnd.d20(), ok = roll + bonus >= w.dc;
  trainSkill(world, eid, w.skill, dnd.rollXp(w.dc - bonus, ok), events);
  tire(world, eid, FATIGUE.pick, events);
  const seen = [];
  for (const o of observers(world, eid)) {
    if (!isPlayer(world, o) && !(hasComponent(world, o, Creature) && CREATURES[Creature.kind[o]]?.npc)) continue;
    const look = skill(world, o, 'avistar') - Math.floor(dist(o, eid) / 2) + darkSpot(world, o, eid) + unseen(world, o, eid);
    const noticed = dnd.d20() + look >= roll + bonus;
    if (isPlayer(world, o)) trainSkill(world, o, 'percepcion', dnd.rollXp(roll + bonus - look, noticed), events);
    if (noticed) seen.push(o);
  }
  if (seen.length) reveal(world, eid);
  const t = TILES[tileAt(x, y)], base = { a: eid, aName: label(world, eid), x, y, at: [x, y], what: t.name, lock: w.name, roll, bonus, dc: w.dc, seen, private: true };
  if (ok) {
    events.unshift({ type: 'pick', ...base, door: t.door ?? null, chest: !!t.chest });
    return events;
  }
  const it = wornest(world, Inventory.items[eid], (i) => toolIs(ITEMS[i.base], 'ganzua') && (ITEMS[i.base].toolBonus ?? 0) === (tool.toolBonus ?? 0));
  const left = it ? fillOf(world, it) - 1 : 0;
  events.unshift({ type: 'pickFail', ...base, id: it?.id ?? null, item: it ? ITEMS[it.base].name : null, left });
  return events;
}

// Un ciclo de demolición (estructuras) de eid sobre (x, y): d20 + Demolición + bono de la herramienta contra la CD del
// material; si sale, resta (dado de la herramienta + Fue) × su multiplicador para ese material (mínimo 1). Entrena y cansa
// siempre. Evento `demolish` (se oye a NOISE_R casillas); game.js guarda la integridad o, a cero, cambia el tile a `into`.
// Si queda en pie y eid puede seguir, vuelve a poner Working (el trabajo se repite solo hasta moverse, pelear o agotarse).
function demolishHit(world, eid, x, y, w, tool, now) {
  const events = [], s = Actor.stats[eid], ms = Math.round(dnd.skillMs(s, w.ms, w.skill) * (tool.toolSlow ?? 1));
  const bonus = dnd.skillBonus(s, gear(world, eid), w.skill) + (tool.toolBonus ?? 0), roll = dnd.d20(), ok = roll + bonus >= w.dc;
  trainSkill(world, eid, w.skill, dnd.rollXp(w.dc - bonus, ok), events);
  tire(world, eid, ms / 1000 / FATIGUE.demolishSecs, events);
  const before = Math.min(world.integrity.get(key(x, y)) ?? w.hp, w.hp);
  const dmg = ok ? Math.max(1, Math.round((dnd.roll(tool.dmg ?? DEMOLISH_DICE) + dnd.mod(s.ab.fue)) * tool.mult) + dnd.featSum(s, 'siege', 'dmg')) : 0; // Golpe demoledor (dotes, D5)
  const hp = Math.max(0, before - dmg);
  events.push({
    type: 'demolish', a: eid, aName: label(world, eid), tile: TILES[tileAt(x, y)].name, x, y, at: [x, y], noise: NOISE_R,
    roll, bonus, dc: w.dc, ok, dmg, hp, max: w.hp, tool: tool.name, into: hp ? null : w.into, px: Position.x[eid], py: Position.y[eid],
  });
  if (hp && canAct(world, eid) && fatigueState(s) < 2) keepWorking(world, eid, x, y, now + ms, false); // sigue golpeando
  return events;
}

// Vuelve a poner a eid a trabajar en (x, y) hasta `until`, sin avisar (demoler y reparar se repiten solos).
function keepWorking(world, eid, x, y, until, repair) {
  addComponent(world, eid, Working);
  Working.x[eid] = x;
  Working.y[eid] = y;
  Working.until[eid] = until;
  Working.search[eid] = false;
  Working.recipe[eid] = null;
  Working.train[eid] = null;
  Working.repair[eid] = repair;
  Working.pick[eid] = false;
  Working.disarm[eid] = false;
}

// Empezar a reparar la casilla (x, y) (handler `repair`, estructuras fase 2). Devuelve `workStart` o un texto de error.
export function startRepair(world, eid, x, y, now) {
  const w = repairOf(x, y);
  if (!w) return 'Ahí no hay nada construido que reparar.';
  if ((world.integrity.get(key(x, y)) ?? w.hp) >= w.hp) return `${cap(w.name)} está entero: no hace falta repararlo.`;
  if (count(nearItems(world, eid), w.need) < 1) return `Para reparar ${w.name} necesitas ${needName(w.need)} (en el inventario o cerca).`;
  return beginWork(world, eid, x, y, w, now);
}

// Un ciclo de reparación (estructuras, fase 2): d20 + oficio + bono del martillo contra REPAIR_DC. Si sale, gasta 1 del
// material (game.js, consumeNear) y devuelve integridad. Entrena y cansa. Sigue solo mientras falte y quede material.
function repairHit(world, eid, x, y, w, tool, now) {
  const events = [], s = Actor.stats[eid], have = count(nearItems(world, eid), w.need);
  const before = Math.min(world.integrity.get(key(x, y)) ?? w.hp, w.hp);
  if (before >= w.hp) return events; // ya está entero (lo reparó otro)
  if (!have) return [{ type: 'repairStop', a: eid, tile: w.name, need: needName(w.need), private: true }];
  const ms = Math.round(dnd.skillMs(s, w.ms, w.skill) * (tool.toolSlow ?? 1));
  const bonus = dnd.skillBonus(s, gear(world, eid), w.skill) + (tool.toolBonus ?? 0), roll = dnd.d20(), ok = roll + bonus >= w.dc;
  trainSkill(world, eid, w.skill, dnd.rollXp(w.dc - bonus, ok), events);
  tire(world, eid, ms / 1000 / FATIGUE.workSecs, events);
  const heal = ok ? repairHp(w.hp, w.units, dnd.ranks(s, w.skill)) : 0, hp = Math.min(w.hp, before + heal);
  events.push({ type: 'repair', a: eid, aName: label(world, eid), tile: w.name, x, y, at: [x, y], roll, bonus, dc: w.dc, ok, heal: hp - before, hp, max: w.hp,
    spend: ok ? { [w.need]: 1 } : {} });
  if (hp < w.hp && canAct(world, eid) && fatigueState(s) < 2) {
    if (have - (ok ? 1 : 0) > 0) keepWorking(world, eid, x, y, now + ms, true);
    else events.push({ type: 'repairStop', a: eid, tile: w.name, need: needName(w.need), private: true });
  }
  return events;
}

// ---------- Pesca, fase 1: inspeccionar, atrapar critters y leer la zona ----------
// Sortea de una lista [[valor, peso]] (rules/fishing.js).
function weighted(list) {
  let roll = Math.random() * list.reduce((t, [, w]) => t + w, 0);
  for (const [v, w] of list) if ((roll -= w) < 0) return v;
  return null;
}

// Inspección terminada de (x, y): busca a quien esté oculto ahí o al lado (Percepción + SEARCH_SPOT contra Esconderse) y carnada. Sale un critter de su lista
// (forageList: por tile u orilla) o nada; si sale, d20 + Supervivencia contra su CD (XP antigrind). Lo encontrado lo da
// game.js (evento `forage` con `item`; `at` = casilla del destello).
function search(world, eid, x, y) {
  const events = [], tile = TILES[tileAt(x, y)].name, at = [x, y];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const o = world.occupancy.get(key(x + dx, y + dy));
    if (o === undefined || o === eid || !unseenBy(world, o, eid)) continue;
    const r = spotRoll(world, eid, o, SEARCH_SPOT);
    trainSkill(world, eid, 'percepcion', dnd.rollXp(r.need, r.seen), events);
    if (r.seen) spot(world, eid, o, events);
  }
  if (world.pits.size) pitsAround(world, eid, x, y, 1, SEARCH_SPOT, events); // guaridas, G3a: un foso oculto ahí o al lado
  if (TILES[tileAt(x, y)].sealed) { // G4c (#109): un capullo: qué se adivina adentro a través de la seda (Percepción)
    const list = world.chests.get(key(x, y)) ?? [], dc = COCOON_HINT_DC;
    const bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), 'percepcion'), roll = dnd.d20(), ok = roll + bonus >= dc;
    trainSkill(world, eid, 'percepcion', dnd.rollXp(dc - bonus, ok), events);
    events.unshift({ type: 'cocoonHint', a: eid, tile, empty: !list.length, hints: ok ? cocoonHints(list.map((i) => i.base), surpriseAt(x, y)) : null,
      roll, bonus, dc, at, private: true });
    return events;
  }
  let pick = weighted(forageList(tileAt, x, y));
  if (NIGHT_FINDS.has(pick) && phaseOf(hourOf(Date.now(), world.clockShift)) !== 'noche') pick = null; // grados, 5.2b: la flor de luna, solo de noche
  if (!pick) {
    events.unshift({ type: 'forage', a: eid, tile, item: null, at, private: true });
    return events;
  }
  const dc = BAIT[pick]?.dc ?? FIND[pick], bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), 'supervivencia'), roll = dnd.d20(), ok = roll + bonus >= dc;
  trainSkill(world, eid, 'supervivencia', dnd.rollXp(dc - bonus, ok), events);
  const qty = ok ? 1 + fieldExtra(roll + bonus, dc) : 0; // grados, fase 5.2c: botín del campo
  events.unshift({ type: 'forage', a: eid, tile, item: ok ? pick : null, qty, missed: ok ? null : pick, live: !!BAIT[pick], roll, bonus, dc, at, private: true });
  return events;
}

// Atrapar con las manos el critter de la casilla vecina (x, y) (chocando contra él sin modo combate, ver bump):
// d20 + Supervivencia contra su CA de toque. Gasta el asalto y cansa. Si sale, evento `catch` (game.js lo quita del mundo y
// da su carnada); si no, huye. Devuelve los eventos o un texto de error.
function catchCritter(world, eid, x, y, now) {
  const c = world.occupancy.get(key(x, y)), info = c !== undefined && hasComponent(world, c, Creature) ? CREATURES[Creature.kind[c]] : null;
  if (!info?.bait || !targetable(world, c) || !perceives(world, eid, c)) return 'Ahí no hay ningún bicho que atrapar (ranas, cangrejos, mariposas, moscas…).';
  if (hasComponent(world, eid, Running)) return 'Estás corriendo: pulsa R para parar.';
  if (now < Actor.nextAttack[eid]) return 'Todavía te estás recuperando de tu última acción.';
  Actor.nextAttack[eid] = now + dnd.ROUND_MS;
  const events = [];
  stopWork(world, eid, events);
  reveal(world, eid);
  const dc = info.ac.touch, bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), 'supervivencia');
  const roll = dnd.d20(), ok = roll + bonus >= dc;
  trainSkill(world, eid, 'supervivencia', dnd.rollXp(dc - bonus, ok), events);
  tire(world, eid, FATIGUE.catch, events);
  events.unshift({ type: ok ? 'catch' : 'catchFail', a: eid, b: c, aName: label(world, eid), bName: label(world, c), item: info.bait, roll, bonus, dc });
  if (!ok) { // se asusta: huye de quien quiso atraparlo (regla huir de BEHAVIOR)
    Creature.lastHit[c] = now;
    Creature.lastHitBy[c] = eid;
    Creature.nextThink[c] = 0;
  }
  return events;
}

// ---------- Mascotas (rules/pets.js) ----------
// Las mascotas de un personaje (id de personaje) que están en el mundo.
export const petsOf = (world, charId) => query(world, [Creature]).filter((c) => Creature.owner[c] === charId);

// ¿Le cabe a eid una mascota más como c (límite por rango de Trato con animales)?
function fitsPet(world, eid, info) {
  const lim = petLimit(dnd.ranks(Actor.stats[eid], 'trato_con_animales'), dnd.featSum(Actor.stats[eid], 'pet', 'extra')), mine = petsOf(world, Player.charId[eid]);
  return mine.length < lim.count && mine.reduce((t, c) => t + hdOf(CREATURES[Creature.kind[c]]), 0) + hdOf(info) <= lim.hd;
}

// Alimentar con el objeto itemId del inventario al animal de la casilla vecina (dx, dy) (acción de la ficha de la comida
// o mirar → Enter): d20 + Trato con animales contra tameDc. Un éxito le quita hambre y suma 10 + el margen a su
// domesticación; al llegar a LOYAL_MAX (y si te cabe) pasa a ser tuyo: `adopted` en el evento `tame` (game.js lo guarda). Si falla, un
// animal salvaje se asusta (huye) o se enfada (ataca), salvo los defensivos. Gasta el asalto y cansa; la comida solo se gasta
// si la acepta (game.js, `itemId` del evento `tame`). Devuelve los eventos o un texto de error.
export function feedAnimal(world, eid, dx, dy, itemId, now) {
  const c = world.occupancy.get(key(Position.x[eid] + dx, Position.y[eid] + dy));
  const info = c !== undefined && hasComponent(world, c, Creature) ? CREATURES[Creature.kind[c]] : null;
  if (!info || !targetable(world, c) || !perceives(world, eid, c)) return 'Ahí no hay ningún animal.';
  if (!tamable(info)) return `No se puede domesticar ${info.article === 'el' ? 'al' : 'a la'} ${info.name}.`;
  const it = Inventory.items[eid].find((i) => i.id === itemId);
  if (!it) return 'No llevas eso.';
  if (!feeds(it.base, info.diet)) return `${cap(label(world, c))} no come eso (los carnívoros, carne o pescado; los herbívoros, forraje: siega pasto con un cuchillo).`;
  const mine = Creature.owner[c] === Player.charId[eid];
  if (Creature.owner[c] && !mine) return `${cap(label(world, c))} ya tiene dueño.`;
  if (hasComponent(world, eid, Running)) return 'Estás corriendo: pulsa R para parar.';
  if (now < Actor.nextAttack[eid]) return 'Todavía te estás recuperando de tu última acción.';
  Actor.nextAttack[eid] = now + dnd.ROUND_MS;
  const events = [];
  stopWork(world, eid, events);
  reveal(world, eid);
  const dc = tameDc(info, mine) - (!mine && dnd.hasFeat(Actor.stats[eid], 'empatia') ? 4 : 0); // dote Empatía salvaje (fase 4)
  const bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), 'trato_con_animales');
  const roll = dnd.d20(), ok = roll + bonus >= dc;
  trainSkill(world, eid, 'trato_con_animales', dnd.rollXp(dc - bonus, ok), events);
  tire(world, eid, FATIGUE.tame, events);
  const ev = { type: ok ? 'tame' : 'tameFail', a: eid, b: c, aName: label(world, eid), bName: label(world, c), item: it.base, itemId: it.id, roll, bonus, dc, mine, grade: tameGrade(info) };
  if (ok) {
    Creature.hunger[c] = Math.max(0, Creature.hunger[c] - FED_FOOD);
    world.dirty.add(c); // ya no pide comida (entView.hungry)
    Creature.tame[c] = Math.min(LOYAL_MAX, Creature.tame[c] + 10 + roll + bonus - dc);
    if (!mine && Creature.tame[c] >= LOYAL_MAX) {
      if (fitsPet(world, eid, info)) {
        adopt(world, eid, c);
        ev.adopted = true;
      } else ev.full = true;
    }
    ev.tame = Math.floor(Creature.tame[c]);
    if (mine) world.dirtySelf.add(eid);
  } else if (!mine && info.temper !== 'defensivo') { // se asusta (huir) o se enfada (defender/territorio)
    Creature.lastHit[c] = now;
    Creature.lastHitBy[c] = eid;
    Creature.nextThink[c] = 0;
  }
  events.unshift(ev);
  return events;
}

// Pasa a ser de eid: lo sigue, con toda la lealtad. game.js le da su fila en `pets` (evento `tame` con `adopted`).
function adopt(world, eid, c) {
  Creature.owner[c] = Player.charId[eid];
  Creature.ownerName[c] = Player.name[eid];
  Creature.order[c] = 'seguir';
  Creature.aim[c] = -1;
  Creature.tame[c] = LOYAL_MAX;
  Creature.lastHitBy[c] = -1;
  Creature.target[c] = -1;
  Creature.nextThink[c] = 0;
  world.dirty.add(c);
  world.dirtySelf.add(eid);
}

// Deja de ser mascota (lealtad agotada o liberada): vuelve a ser salvaje donde está. o = dueño conectado (o −1).
// game.js borra su fila (petId del evento).
function goWild(world, c, events, o, freed = false) {
  if (Creature.rider[c] >= 0) dismount(world, Creature.rider[c], events, true); // tira al jinete
  ungrab(world, c); // y se suelta del vehículo (vehículos, fase 2)
  dropCarried(world, c, Position.x[c], Position.y[c], events, o);
  // untied: estaba atada (la correa vuelve a quien la libera; si se asilvestra sola, la rompe).
  events.push({ type: freed ? 'release' : 'wild', a: o, b: c, bName: label(world, c), petId: Creature.petId[c], untied: freed && Creature.order[c] === 'atar', private: true });
  Creature.owner[c] = Creature.tame[c] = Creature.petId[c] = Creature.bond[c] = 0;
  Creature.ownerName[c] = Creature.order[c] = '';
  Creature.aim[c] = -1;
  Creature.awayFrom[c] = 0; // vuelve a contar para faunaSystem desde ahora
  Creature.homeX[c] = Position.x[c];
  Creature.homeY[c] = Position.y[c];
  world.dirty.add(c);
  if (o >= 0) world.dirtySelf.add(o);
}

// Hambre y lealtad de una mascota que está en el mundo (aiSystem; o = dueño conectado o −1). Con hambre pierde LOYAL_LOSS de su
// grado de lealtad por LOYAL_DECAY_MS, también con el dueño desconectado (fase 2: para eso están los comederos), y a 0 se
// asilvestra, salvo que ya esté domesticada (grados, fase 5.2b: se queda con lealtad 0). Sin hambre y con lealtad ≥ OBEY_FREE
// suma vínculo (`Creature.bond`, días) hasta BOND_DAYS; al cambiar de etapa avisa (`bond`). Avisa al dueño conectado cuando le
// entra hambre.
function petNeeds(world, c, o, before, dt, events) {
  if (o >= 0 && before < HUNGRY && Creature.hunger[c] >= HUNGRY) events.push({ type: 'petHungry', a: o, b: c, bName: label(world, c), private: true });
  const info = CREATURES[Creature.kind[c]], grade = tameGrade(info);
  if (Creature.hunger[c] < HUNGRY) {
    if (Creature.tame[c] < OBEY_FREE || Creature.bond[c] >= BOND_DAYS[grade]) return;
    const stage = bondStage(info, Creature.bond[c]);
    Creature.bond[c] = Math.min(BOND_DAYS[grade], Creature.bond[c] + dt / DAY_MS);
    const now = bondStage(info, Creature.bond[c]);
    if (now !== stage) {
      events.push({ type: 'bond', a: o, b: c, bName: label(world, c), stage: now, petId: Creature.petId[c], private: true });
      world.dirty.add(c);
      if (o >= 0) world.dirtySelf.add(o);
    }
    return;
  }
  const prev = Math.ceil(Creature.tame[c]);
  if (o >= 0) Creature.keep[c] = dnd.featMult(Actor.stats[o], 'pet', 'keep'); // Lealtad (dotes, D4): la del dueño, aunque luego se vaya
  Creature.tame[c] -= (dt / LOYAL_DECAY_MS) * LOYAL_LOSS[grade] * Creature.keep[c];
  if (Math.ceil(Creature.tame[c]) !== prev) world.dirtySelf.add(o);
  if (Creature.tame[c] > 0) return;
  if (domesticated(info, Creature.bond[c])) Creature.tame[c] = 0; // domesticada: deja de obedecer sin tirada, pero no se va
  else goWild(world, c, events, o);
}

// Orden del dueño eid a su mascota c (ORDERS; t = objetivo de `atacar`). Con lealtad ≥ OBEY_FREE obedece sin tirada; si
// no, d20 + Trato con animales contra OBEY_DC. Tiene que percibir a su dueño. Gasta el asalto y cansa un poco; liberar no
// tira. Devuelve los eventos o un texto de error.
// at = {x, y} (vehículos, fase 4): atarla a ese punto (un árbol, una cerca, un muro, una estación: un tile sólido que no sea agua)
// en vez de a su casilla; tú, al lado del punto, y ella a ≤ 2 casillas de él (se acerca: no puede alejarse más que TIE_R).
export function orderPet(world, eid, c, order, t, now, at = null) {
  if (!hasComponent(world, c, Creature) || Creature.owner[c] !== Player.charId[eid] || !targetable(world, c)) return 'Esa no es tu mascota.';
  if (!Object.hasOwn(ORDERS, order)) return 'No sabe hacer eso.';
  if (Creature.rider[c] >= 0) return `Vas montado en ${label(world, c)}: desmonta primero (M en el menú m).`;
  if (at && order === 'atar') {
    if (!inBounds(at.x, at.y) || isWalkable(at.x, at.y) || WATER[tileAt(at.x, at.y)] !== undefined) return 'Átala a algo firme: un árbol, una cerca, un muro o una estación.';
    if (Math.max(Math.abs(Position.x[eid] - at.x), Math.abs(Position.y[eid] - at.y)) > 1) return 'Tienes que estar al lado de donde la atas.';
    if (Math.max(Math.abs(Position.x[c] - at.x), Math.abs(Position.y[c] - at.y)) > 2) return `${cap(label(world, c))} está lejos de ese sitio: tráela a 2 casillas o menos (G la arrastra).`;
    if (hasComponent(world, c, Grabbing)) return `${cap(label(world, c))} está enganchada a un vehículo: desengánchala primero.`;
  }
  const events = [];
  const tied = Creature.order[c] === 'atar', near = dist(eid, c) <= 1 || (at && order === 'atar');
  // Atar y desatar (cualquier orden a una atada) se hace a su lado y sin tirada; atar gasta una correa (game.js), desatar la devuelve.
  if (order === 'atar' && tied) return `${cap(label(world, c))} ya está atada.`;
  if ((order === 'atar' || tied) && !near) return order === 'atar' ? 'Para atarla tienes que estar a su lado.' : `${cap(label(world, c))} está atada: acércate para desatarla.`;
  if (order === 'atar' && !Inventory.items[eid].some((i) => i.base === 'correa')) return 'Necesitas una correa (Curtidor: correas de cuero curtido).';
  if (order === 'desatar' && !tied) return `${cap(label(world, c))} no está atada.`;
  if (order === 'liberar') {
    goWild(world, c, events, eid, true);
    return events;
  }
  if (!perceives(world, c, eid)) return `${cap(label(world, c))} no te ve: acércate.`;
  // Fase 3: las órdenes con truco exigen haberlo aprendido.
  const info = CREATURES[Creature.kind[c]], trick = ORDERS[order].trick;
  if (trick && !knows(Creature.tricks[c], trick)) return `${cap(label(world, c))} no sabe ${TRICKS[trick].name}: entrénala (E en el menú m).`;
  if (order === 'traer') { // t = montón a la vista con algo que pueda llevar
    if (t < 0 || !hasComponent(world, t, Pile) || !perceives(world, eid, t)) return 'Elige un montón de cosas que veas.';
    if (!Pile.items[t].some((i) => ITEMS[i.base].lb * i.qty <= (CARRY_LB[info.size] ?? 0))) return `${cap(label(world, c))} no puede llevar nada de eso: pesa demasiado.`;
  }
  let track = -1; // rastrear: el animal salvaje más cercano a TRACK_R (lo huele: sin línea de visión)
  if (order === 'rastrear') {
    track = nearest(world, c, query(world, [Creature, Position]).filter((e) => e !== c && !Creature.owner[e] && targetable(world, e)
      && !CREATURES[Creature.kind[e]].bait && !hasTrait(CREATURES[Creature.kind[e]], 'acuatico') && dist(c, e) <= TRACK_R));
    if (track < 0) return `${cap(label(world, c))} olfatea, pero no encuentra ningún rastro cerca.`;
  }
  if (order === 'atacar' && (t < 0 || t === c || t === eid || !targetable(world, t) || !perceives(world, eid, t) || friend(world, c, t))) {
    return 'Elige un objetivo que veas (ni tú ni tus animales).';
  }
  if (now < Actor.nextAttack[eid]) return 'Todavía te estás recuperando de tu última acción.';
  Actor.nextAttack[eid] = now + dnd.ROUND_MS;
  const free = Creature.tame[c] >= OBEY_FREE || order === 'atar' || tied, bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), 'trato_con_animales');
  const roll = dnd.d20(), ok = free || roll + bonus >= OBEY_DC;
  trainSkill(world, eid, 'trato_con_animales', free ? 0 : dnd.rollXp(OBEY_DC - bonus, ok), events);
  tire(world, eid, FATIGUE.order, events);
  if (ok) {
    Creature.order[c] = order === 'desatar' ? 'quedarse' : order; // desatada, se queda donde está
    Creature.aim[c] = order === 'atacar' || order === 'traer' ? t : order === 'rastrear' ? track : -1;
    if (order === 'quedarse' || order === 'atar' || order === 'guardar' || order === 'desatar') {
      Creature.homeX[c] = at && order === 'atar' ? at.x : Position.x[c]; // atada a un punto: la correa sale de ahí
      Creature.homeY[c] = at && order === 'atar' ? at.y : Position.y[c];
    }
    Creature.nextThink[c] = 0;
    world.dirtySelf.add(eid);
    world.dirty.add(c); // atada o no (entView.tied)
  }
  events.unshift({
    type: ok ? 'obey' : 'disobey', a: eid, b: c, aName: label(world, eid), bName: label(world, c), order,
    tName: order === 'atacar' || order === 'traer' ? label(world, t) : null, free, roll, bonus, dc: OBEY_DC, private: true,
    tie: ok && order === 'atar', untied: ok && tied, // game.js gasta o devuelve la correa
    ...(ok && track >= 0 ? { track: label(world, track), dx: Position.x[track] - Position.x[eid], dy: Position.y[track] - Position.y[eid] } : {}),
  });
  return events;
}

// Fija la confianza de un animal salvaje o la lealtad de una mascota (comandos /confianza y /domar de la arena). A 100, un
// salvaje domesticable pasa a ser de eid (sin mirar el límite); a 0, una mascota se asilvestra. Evento `tameSet` (game.js
// guarda o crea la fila) o `wild`. Devuelve los eventos o un texto de error.
export function setTame(world, eid, c, value) {
  const events = [], info = CREATURES[Creature.kind[c]];
  if (Creature.owner[c]) {
    Creature.tame[c] = value;
    const o = query(world, [Player]).find((p) => Player.charId[p] === Creature.owner[c]) ?? -1;
    // Grados, fase 5.2b: una domesticada se queda a 0 (como con el hambre) y no se asilvestra; para soltarla, liberarla.
    if (value <= 0 && !domesticated(info, Creature.bond[c])) goWild(world, c, events, o);
    else events.push({ type: 'tameSet', a: o, b: c, private: true });
    if (o >= 0) world.dirtySelf.add(o);
    return events;
  }
  if (value >= LOYAL_MAX && !tamable(info)) return `No se puede domesticar ${label(world, c)}.`;
  Creature.tame[c] = value;
  if (value >= LOYAL_MAX) {
    adopt(world, eid, c);
    events.push({ type: 'tameSet', a: eid, b: c, adopted: true, private: true });
  }
  return events;
}

// ¿Puede eid entrenar ahora a su mascota c en el truco `trick`? Texto de error o null.
function trainCheck(world, eid, c, trick) {
  const info = hasComponent(world, c, Creature) ? CREATURES[Creature.kind[c]] : null;
  if (!info || Creature.owner[c] !== Player.charId[eid] || !targetable(world, c)) return 'Esa no es tu mascota.';
  const t = TRICKS[trick];
  if (!t) return 'Ese truco no existe.';
  if (!t.who(info)) return `A ${label(world, c)} no se le puede enseñar a ${t.name}.`;
  if (knows(Creature.tricks[c], trick)) return `${cap(label(world, c))} ya sabe ${t.name}.`;
  if (dist(eid, c) > 1) return `Para entrenar a ${label(world, c)} tienes que estar a su lado.`;
  return null;
}

// Entrenar (fase 3, handler `train`, E en el menú m): un trabajo de TRAIN_MS (lo acorta el rango) con la mascota al lado. Al
// terminar, finishTraining tira. Moverse o pelear lo corta. Devuelve `workStart` o un texto de error.
export function startTraining(world, eid, c, trick, now) {
  const why = trainCheck(world, eid, c, trick);
  if (why) return why;
  return beginWork(world, eid, Position.x[c], Position.y[c], trainWork({ pet: c, trick }), now);
}

// Termina una sesión: d20 + Trato con animales contra la CD del truco; si sale, una sesión más (lo aprende al llegar a
// `sessions`). Entrena y cansa por lo que duró. Evento `train`/`trainFail` (game.js guarda la fila) o `trainStop`.
function finishTraining(world, eid, { pet: c, trick }) {
  const why = trainCheck(world, eid, c, trick), events = [];
  if (why) return [{ type: 'trainStop', a: eid, text: why, private: true }];
  const t = TRICKS[trick], s = Actor.stats[eid], bonus = dnd.skillBonus(s, gear(world, eid), 'trato_con_animales');
  const roll = dnd.d20(), ok = roll + bonus >= t.dc;
  trainSkill(world, eid, 'trato_con_animales', dnd.rollXp(t.dc - bonus, ok), events);
  tire(world, eid, dnd.skillMs(s, TRAIN_MS, 'trato_con_animales') / 1000 / FATIGUE.workSecs, events);
  if (ok) Creature.tricks[c] = { ...Creature.tricks[c], [trick]: Math.min(t.sessions, (Creature.tricks[c][trick] ?? 0) + dnd.featMult(s, 'pet', 'train')) }; // Amansar (dotes, D4): ×2
  const n = Creature.tricks[c][trick] ?? 0;
  events.unshift({ type: ok ? 'train' : 'trainFail', a: eid, b: c, bName: label(world, c), trick, n, of: t.sessions, learned: n >= t.sessions, roll, bonus, dc: t.dc, private: true });
  world.dirtySelf.add(eid);
  return events;
}

// Arena (/diasmascota, dotes D4): pasa `days` días de juego de hambre y lealtad (o vínculo) a la mascota c de o, de una vez,
// con su hambre de ahora (petNeeds), para probar la lealtad sin esperar. Devuelve los eventos.
export function petDays(world, o, c, days) {
  const events = [];
  petNeeds(world, c, o, Creature.hunger[c], days * DAY_MS, events);
  world.dirty.add(c);
  world.dirtySelf.add(o);
  return events;
}

// Enseña o borra trucos al instante (comando /truco de la arena): `trick` o todos los que puede aprender (all).
export function setTricks(world, c, trick, learned) {
  const info = CREATURES[Creature.kind[c]], keys = trick === 'todos' ? Object.keys(TRICKS).filter((k) => TRICKS[k].who(info)) : [trick];
  const tricks = { ...Creature.tricks[c] };
  for (const k of keys) tricks[k] = learned ? TRICKS[k].sessions : 0;
  Creature.tricks[c] = tricks;
  return keys;
}

// ---------- Mascotas, fase 4: montar, equipo, granja y productos ----------
// ¿Es una mascota adulta de eid, viva y a su lado? Texto de error o null.
function ownPetNear(world, eid, c) {
  if (!hasComponent(world, c, Creature) || Creature.owner[c] !== Player.charId[eid] || !targetable(world, c)) return 'Esa no es tu mascota.';
  if (dist(eid, c) > 1) return `Tienes que estar al lado de ${label(world, c)}.`;
  return null;
}

// Vehículos, fase 2: enganchar tu mascota c (adulta, Grande, no montada ni atada) al vehículo con `draft` (el carro) que tenga al
// lado; tú, al lado de ella o del vehículo. Trato con animales contra HITCH_DC (falla = pierdes el asalto); entrena y cansa. Si ya
// estaba enganchada, la desengancha (sin tirada). Después el vehículo la sigue detrás (cartStep). Eventos o texto de error.
export function hitchPet(world, eid, c, now) {
  if (!hasComponent(world, c, Creature) || Creature.owner[c] !== Player.charId[eid] || !targetable(world, c)) return 'Esa no es tu mascota.';
  const near = (e) => dist(eid, e) <= 1;
  const had = grabbed(world, c);
  if (had >= 0) {
    if (!near(c) && !near(had)) return `Tienes que estar al lado de ${label(world, c)} o del ${Look.name[had]}.`;
    ungrab(world, c);
    world.dirtySelf.add(eid);
    return [{ type: 'unhitch', a: eid, b: c, bName: label(world, c), what: Look.name[had], art: VEHICLES[Vehicle.kind[had]].art }];
  }
  const info = CREATURES[Creature.kind[c]];
  if (!mountable(info) || Creature.born[c]) return `${cap(label(world, c))} no puede tirar de un vehículo (hace falta un animal adulto Grande: caballo, bisonte, camello…).`;
  if (Creature.rider[c] >= 0) return `${cap(label(world, c))} lleva jinete: bájate primero.`;
  if (Creature.order[c] === 'atar') return `${cap(label(world, c))} está atada: desátala primero.`;
  // El vehículo libre (carro o carreta, por su pieza de adelante) a ≤ HITCH_R de ella; primero el que tienes al lado.
  const free = query(world, [Vehicle]).filter((o) => Vehicle.head[o] < 0 && VEHICLES[Vehicle.kind[o]].draft && dist(c, o) <= HITCH_R
    && !(Vehicle.by[o] >= 0 && entityExists(world, Vehicle.by[o])));
  const v = free.sort((a, b) => dist(eid, a) - dist(eid, b) || dist(c, a) - dist(c, b))[0] ?? -1;
  if (v < 0) return `${cap(label(world, c))} no tiene cerca (a ${HITCH_R} casillas o menos) ningún carro ni carreta libre.`;
  if (!near(c) && !near(v)) return `Tienes que estar al lado de ${label(world, c)} o del ${Look.name[v]}.`;
  // Si no está al lado del vehículo, se arrima (ir y hacer: llega siguiéndote); a la carreta, junto al pescante.
  const spot = dist(c, v) <= 1 ? null : freeTileNear(world, Position.x[v], Position.y[v], 1, (x, y) => isWalkable(x, y) && canEnter(world, c, x, y));
  if (dist(c, v) > 1 && !spot) return `No hay sitio libre junto ${Vehicle.kind[v] === 'carro' ? 'al carro' : 'a la carreta'} para ${label(world, c)}.`;
  if (now < Actor.nextAttack[eid]) return 'Todavía te estás recuperando de tu última acción.';
  Actor.nextAttack[eid] = now + dnd.ROUND_MS;
  const events = [], { roll, bonus, ok, take10 } = skillCheck(world, eid, 'trato_con_animales', HITCH_DC, now);
  stopWork(world, eid, events);
  trainSkill(world, eid, 'trato_con_animales', dnd.rollXp(HITCH_DC - bonus, ok), events);
  tire(world, eid, FATIGUE.hitch, events);
  const ev = { type: ok ? 'hitch' : 'hitchFail', a: eid, b: c, bName: label(world, c), what: Look.name[v], art: VEHICLES[Vehicle.kind[v]].art, roll, bonus, dc: HITCH_DC, take10,
    heavy: !canPull(pullCap(world, c), haulLb(world, v)), private: true };
  events.unshift(ev);
  if (!ok) return events;
  if (isDragged(world, c)) ungrab(world, Dragged.by[c]); // la llevabas del cabestro: ahora tira
  if (spot) { // se arrima al vehículo
    vacate(world, c);
    Position.x[c] = spot.x;
    Position.y[c] = spot.y;
    occupy(world, c);
  }
  addComponent(world, c, Grabbing);
  Grabbing.vehicle[c] = v;
  Vehicle.by[v] = c;
  world.dirty.add(v);
  world.dirty.add(c);
  world.dirtySelf.add(eid);
  return events;
}

// Subir a la mascota c (adulta, Grande, ensillada, a tu lado): tirada de Montar contra MOUNT_DC (falla = pierdes el asalto).
// La montura deja de ocupar casilla y va bajo el jinete; él va a su velocidad. Devuelve los eventos o un texto de error.
export function mountPet(world, eid, c, now) {
  const why = ownPetNear(world, eid, c);
  if (why) return why;
  const info = CREATURES[Creature.kind[c]];
  if (hasComponent(world, eid, Mounted)) return 'Ya vas montado.';
  if (hasComponent(world, eid, Grabbing)) return 'Suelta primero lo que empujas (G).';
  if (hasComponent(world, eid, Driving)) return 'Vas en el pescante: bájate primero (G).';
  if (hasComponent(world, c, Grabbing)) return `${cap(label(world, c))} está enganchada a un vehículo: desengánchala primero.`;
  if (!mountable(info) || Creature.born[c]) return `${cap(label(world, c))} no se puede montar (hace falta un animal adulto Grande: caballo, camello, bisonte, oso…).`;
  if (!Creature.gear[c].silla) return `${cap(label(world, c))} no tiene silla: pónsela (Enter en el menú m).`;
  if (Creature.order[c] === 'atar') return `${cap(label(world, c))} está atada: desátala primero.`;
  if (hasComponent(world, eid, Running)) return 'Estás corriendo: pulsa R para parar.';
  if (now < Actor.nextAttack[eid]) return 'Todavía te estás recuperando de tu última acción.';
  Actor.nextAttack[eid] = now + dnd.ROUND_MS;
  const events = [], { roll, bonus, ok, take10 } = skillCheck(world, eid, 'montar', MOUNT_DC, now, rideOf(c)); // fuera de peligro, toma 10
  stopWork(world, eid, events);
  trainSkill(world, eid, 'montar', dnd.rollXp(MOUNT_DC - bonus, ok), events);
  events.unshift({ type: ok ? 'mount' : 'mountFail', a: eid, b: c, aName: label(world, eid), bName: label(world, c), roll, bonus, dc: MOUNT_DC, take10 });
  if (!ok) return events;
  seatRider(world, eid, c);
  return events;
}
// Sube a eid a la montura c (sin tirada): ella deja de ocupar casilla y va bajo él. La usan mountPet y joinPlayer (volver a entrar
// montado si se salió montado).
export function seatRider(world, eid, c) {
  vacate(world, c);
  removeComponent(world, c, Collider);
  removeComponent(world, c, MoveIntent);
  removeComponent(world, c, AttackIntent);
  Position.x[c] = Position.x[eid];
  Position.y[c] = Position.y[eid];
  Creature.rider[c] = eid;
  Creature.order[c] = 'seguir';
  addComponent(world, eid, Mounted);
  Mounted.mount[eid] = c;
  Mounted.parry[eid] = 0;
  world.dirty.add(c);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}

// Bajar (o caerse: fall) de la montura: vuelve a ocupar una casilla libre al lado del jinete. Cayéndose, el jinete queda derribado.
export function dismount(world, eid, events, fall = false) {
  const c = Mounted.mount[eid];
  removeComponent(world, eid, Mounted);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  if (c === undefined || !entityExists(world, c) || !hasComponent(world, c, Creature)) return;
  Creature.rider[c] = -1;
  const spot = freeTileNear(world, Position.x[eid], Position.y[eid], 4, (x, y) => canEnter(world, c, x, y)) ?? { x: Position.x[eid], y: Position.y[eid] };
  Position.x[c] = spot.x;
  Position.y[c] = spot.y;
  addComponent(world, c, Collider);
  occupy(world, c);
  Creature.homeX[c] = spot.x;
  Creature.homeY[c] = spot.y;
  world.dirty.add(c);
  if (fall && hasComponent(world, eid, Actor) && !hasComponent(world, eid, Ghost)) {
    addComponent(world, eid, Prone);
    Prone.until[eid] = Date.now() + dnd.ROUND_MS;
  }
  events.push({ type: 'dismount', a: eid, b: c, aName: label(world, eid), bName: label(world, c), fall });
}

// Grados, fase 5.3b: la silla que lleva una montura (`Creature.gear.silla` guarda su clave; un `true` viejo es la común) y lo
// que suma a Montar (`ride`: la de depredador, +2).
export const saddleOf = (g) => (g?.silla === true ? 'silla_de_montar' : g?.silla || null);
const rideOf = (c) => ITEMS[saddleOf(Creature.gear[c])]?.ride ?? 0;
// Montado y herido: tirada de Montar contra STAY_DC; si falla, se cae (derribado).
function stayMounted(world, eid, now, events) {
  const ride = hasComponent(world, eid, Mounted) ? rideOf(Mounted.mount[eid]) : 0;
  const bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), 'montar') + ride, roll = dnd.d20(), ok = roll + bonus >= STAY_DC;
  trainSkill(world, eid, 'montar', dnd.rollXp(STAY_DC - bonus, ok), events);
  if (!ok && hasComponent(world, eid, Mounted)) dismount(world, eid, events, true);
  else if (!ok) undrive(world, eid, events, true); // del pescante (vehículos, fase 3)
}

// Poner o quitar (on) la silla de montar o las alforjas (`what`) a la mascota c, a tu lado. No tira: game.js gasta o devuelve el
// objeto (evento `petGear`). Quitar las alforjas exige que estén vacías; la silla, que nadie la monte.
export function petGear(world, eid, c, what, on, base = null) {
  const why = ownPetNear(world, eid, c);
  if (why) return why;
  if (!['silla', 'alforjas'].includes(what)) return 'Eso no se le pone.';
  const info = CREATURES[Creature.kind[c]], g = Creature.gear[c];
  // La silla: al poner, la mejor que lleve (más `ride`); al quitar, la que tiene puesta.
  const saddles = Inventory.items[eid].filter((i) => ITEMS[i.base]?.saddle).map((i) => i.base).sort((a, b) => (ITEMS[b].ride ?? 0) - (ITEMS[a].ride ?? 0));
  const item = what === 'alforjas' ? 'alforjas' : on ? (saddles.includes(base) ? base : saddles[0] ?? 'silla_de_montar') : saddleOf(g) ?? 'silla_de_montar';
  if (on) {
    if (g[what]) return `${cap(label(world, c))} ya lleva ${ITEMS[item].name}.`;
    if (what === 'silla' && !mountable(info)) return `${cap(label(world, c))} es demasiado chico para montarlo.`;
    if (what === 'alforjas' && !packLb(info)) return `${cap(label(world, c))} es demasiado chico para llevar alforjas.`;
    if (!Inventory.items[eid].some((i) => i.base === item)) return `No llevas ${ITEMS[item].name} (las cose un curtidor).`;
  } else {
    if (!g[what]) return `${cap(label(world, c))} no lleva ${ITEMS[item].name}.`;
    if (what === 'silla' && Creature.rider[c] >= 0) return 'Alguien la va montando.';
    if (what === 'alforjas' && Creature.bag[c].length) return 'Vacía las alforjas primero (o).';
  }
  Creature.gear[c] = { ...g, [what]: on && (what === 'silla' ? item : true) };
  world.dirtySelf.add(eid);
  world.dirty.add(c);
  return [{ type: 'petGear', a: eid, b: c, aName: label(world, eid), bName: label(world, c), what, item, on, private: true }];
}

// Ordeñar, esquilar o desplumar (`what` de PRODUCTS, sin `auto`) a la mascota c, a tu lado: tirada de Trato con animales contra
// la CD del producto; gasta el asalto y cansa. Si sale, `produce` (game.js gasta `needs` y da `item`); cada uno cada productDays.
export function petProduce(world, eid, c, what, now) {
  const why = ownPetNear(world, eid, c);
  if (why) return why;
  const p = PRODUCTS[what], info = CREATURES[Creature.kind[c]];
  if (!p || p.auto) return 'Eso no se saca así.';
  if (!p.who(info, Creature.kind[c]) || (p.female && Creature.sex[c] !== 'h')) return `De ${label(world, c)} no se saca ${p.name}.`;
  if (Creature.born[c]) return `${cap(label(world, c))} todavía es una cría.`;
  const wait = (Creature.prod[c][what] ?? 0) + productDays(what, Creature.kind[c]) * DAY_MS - now;
  if (wait > 0) return `Todavía no: ${label(world, c)} da ${p.name} cada ${productDays(what, Creature.kind[c])} día(s) de juego (faltan ${Math.ceil(wait / 60_000)} min).`;
  if (p.female && Creature.hunger[c] >= HUNGRY) return `${cap(label(world, c))} tiene hambre: así no da leche.`;
  if (p.tool && !bestTool(Inventory.items[eid], p.tool)) return `Necesitas un ${p.tool} para ${p.verb}.`;
  if (p.needs && !Inventory.items[eid].some((i) => i.base === p.needs)) return `Necesitas un ${ITEMS[p.needs].name} vacío (lo cose un curtidor).`;
  if (now < Actor.nextAttack[eid]) return 'Todavía te estás recuperando de tu última acción.';
  Actor.nextAttack[eid] = now + dnd.ROUND_MS;
  const events = [], bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), 'trato_con_animales'), roll = dnd.d20(), ok = roll + bonus >= p.dc;
  stopWork(world, eid, events);
  trainSkill(world, eid, 'trato_con_animales', dnd.rollXp(p.dc - bonus, ok), events);
  tire(world, eid, FATIGUE.produce, events);
  if (ok) Creature.prod[c] = { ...Creature.prod[c], [what]: now };
  events.unshift({ type: ok ? 'produce' : 'produceFail', a: eid, b: c, aName: label(world, eid), bName: label(world, c), what, verb: p.verb, item: p.item, qty: p.qty, needs: p.needs ?? null, roll, bonus, dc: p.dc, at: [Position.x[c], Position.y[c]] });
  return events;
}

// ¿Hay un comedero a ≤ FEEDER_R de c (tenga o no comida)? Así se reconoce un corral (granja).
function nearFeederTile(world, c) {
  for (const k of world.chests.keys()) {
    const [x, y] = k.split(',').map(Number);
    if (Math.max(Math.abs(x - Position.x[c]), Math.abs(y - Position.y[c])) <= FEEDER_R && TILES[tileAt(x, y)]?.feeder) return true;
  }
  return false;
}

// Granja (fase 4), cada FARM_MS: las crías crecen, las hembras ponen huevos (`lay`, a sus pies) y las parejas bien cuidadas en su
// corral tienen crías (`birth`). Vale para mascotas (quietas o atadas, con lealtad) y para animales que no lo son pero viven junto
// a un comedero (ganado de corral); la cría es del dueño de la madre (o salvaje, ya acostumbrada a la gente: CALM_TAME). No toca
// la DB: game.js crea los objetos y las filas.
export function farmSystem(world, now) {
  const events = [];
  if (now < (world.farmAt ?? 0)) return events;
  world.farmAt = now + FARM_MS;
  const owners = new Map(query(world, [Player]).map((p) => [Player.charId[p], p]));
  const pets = query(world, [Creature, Position]).filter((c) => targetable(world, c) && (Creature.owner[c] || Creature.born[c] || nearFeederTile(world, c)));
  for (const c of pets) {
    const info = CREATURES[Creature.kind[c]], kind = Creature.kind[c], o = owners.get(Creature.owner[c]) ?? -1;
    if (Creature.born[c] && now - Creature.born[c] >= GROW_MS) { // crece
      Creature.born[c] = 0;
      Actor.stats[c].hpMax = Math.max(Actor.stats[c].hpMax, dnd.newCreature(kind, info).hpMax);
      Actor.stats[c].hp = Actor.stats[c].hpMax;
      events.push({ type: 'grown', a: o, b: c, bName: label(world, c), private: true });
      world.dirty.add(c);
    }
    if (Creature.born[c] || Creature.sex[c] !== 'h' || Creature.hunger[c] >= HUNGRY || Creature.rider[c] >= 0) continue;
    if (!Creature.owner[c] && !nearFeederTile(world, c)) continue; // salvaje fuera de un corral: de eso se encarga la ecología
    if (PRODUCTS.huevo.who(info, kind) && now - (Creature.prod[c].huevo ?? 0) >= productDays('huevo', kind) * DAY_MS) { // pone un huevo
      Creature.prod[c] = { ...Creature.prod[c], huevo: now };
      events.push({ type: 'lay', a: o, b: c, bName: label(world, c), item: 'huevo', x: Position.x[c], y: Position.y[c], at: [Position.x[c], Position.y[c]], private: o >= 0 });
    }
    const days = BREED_DAYS[info.size] ?? 3;
    const settled = Creature.owner[c] ? Creature.tame[c] >= BREED_TAME && STAYS.includes(Creature.order[c]) : true; // mascota: quieta y leal
    if (!settled || now - Creature.bred[c] < days * DAY_MS || !feederNear(world, c, info.diet)) continue;
    const male = pets.some((m) => Creature.kind[m] === kind && Creature.sex[m] === 'm' && !Creature.born[m] && Creature.owner[m] === Creature.owner[c]
      && Creature.hunger[m] < HUNGRY && dist(c, m) <= BREED_R);
    if (!male || Math.random() >= FARM_MS / (days * DAY_MS)) continue;
    const spot = spawnSpot(world, kind, Position.x[c], Position.y[c], 2);
    if (!spot) continue;
    Creature.bred[c] = now;
    const kid = spawnCreature(world, kind, spot.x, spot.y);
    Creature.owner[kid] = Creature.owner[c];
    Creature.ownerName[kid] = Creature.ownerName[c];
    Creature.tame[kid] = Creature.owner[c] ? LOYAL_MAX : CALM_TAME; // la de un animal de corral sin dueño nace acostumbrada a la gente
    Creature.bond[kid] = Creature.owner[c] ? BOND_DAYS[tameGrade(CREATURES[kind])] : 0; // grados, fase 5.2b: la cría de una mascota nace domesticada
    Creature.order[kid] = Creature.owner[c] ? 'quedarse' : '';
    Creature.homeX[kid] = Position.x[c];
    Creature.homeY[kid] = Position.y[c];
    Creature.born[kid] = now;
    Creature.hunger[kid] = 0;
    Actor.stats[kid].hpMax = Actor.stats[kid].hp = Math.max(1, Math.floor(Actor.stats[kid].hpMax / 2));
    events.push({ type: 'birth', a: o, b: kid, bName: label(world, kid), mother: label(world, c), wild: !Creature.owner[c], private: o >= 0 }); // sin dueño: lo ve quien esté cerca
  }
  return events;
}

// Arrear (mascotas, fase 2, menú m): activa o desactiva Herding. Devuelve el evento.
export function toggleHerd(world, eid) {
  const on = !hasComponent(world, eid, Herding);
  if (on) {
    addComponent(world, eid, Herding);
    Herding.ok[eid] = true; // así la primera tirada fallida avisa
    Herding.next[eid] = 0;
  } else removeComponent(world, eid, Herding);
  world.dirtySelf.add(eid);
  return { type: 'herd', a: eid, on, private: true };
}

// Arrear: una vez por asalto, si tiene mascotas (no atadas) a ≤ HERD_R, tira Trato con animales contra HERD_DC (+1 por cada
// mascota más): si sale, el rebaño se aparta de él ese asalto (regla `arreado`); si no, se queda quieto (avisa al pasar de
// obedecer a no hacerlo). Entrena y cansa (FATIGUE.herd) solo mientras hay rebaño que mover.
export function herdSystem(world, now) {
  const events = [];
  for (const p of [...query(world, [Herding, Player])]) {
    if (now < Herding.next[p]) continue;
    Herding.next[p] = now + dnd.ROUND_MS;
    const herd = petsOf(world, Player.charId[p]).filter((c) => Creature.order[c] !== 'atar' && dist(c, p) <= HERD_R);
    if (!herd.length || hasComponent(world, p, Ghost) || hasComponent(world, p, Dying)) {
      Herding.ok[p] = true; // sin rebaño no hay nada que mover (ni tirada); la regla `arreado` no encuentra a nadie
      continue;
    }
    const dc = HERD_DC + herd.length - 1, bonus = dnd.skillBonus(Actor.stats[p], gear(world, p), 'trato_con_animales');
    const roll = dnd.d20(), ok = roll + bonus >= dc;
    trainSkill(world, p, 'trato_con_animales', dnd.rollXp(dc - bonus, ok), events);
    tire(world, p, FATIGUE.herd, events);
    if (!ok && Herding.ok[p] !== false) events.push({ type: 'herdFail', a: p, roll, bonus, dc, private: true });
    Herding.ok[p] = ok;
    if (ok) for (const c of herd) Creature.nextThink[c] = 0; // que se muevan ya
  }
  return events;
}

// Leer la zona (tecla E): bioma y agua cercana siempre; con Supervivencia contra SURVEY_DC, además cuánto queda de
// cada especie del bioma (ecología del área: pop(cx, cy), la pasa game.js) y qué carnada se encuentra aquí. Gasta
// el asalto y cansa un poco. Devuelve los eventos o un texto de error.
// Percepción, a ≤ SURVEY_R: lo que ve (`seen`, sin tirada), lo oculto a la vista que descubre (`found`: spotRoll) y
// lo que oye fuera de la vista (`heard`: d20 + Escuchar − ⌊dist/2⌋ contra HEAR_DC, sin revelarlo). Cada tirada entrena Percepción.
export function survey(world, eid, pop, now) {
  if (hasComponent(world, eid, Running)) return 'Estás corriendo: pulsa R para parar.';
  if (now < Actor.nextAttack[eid]) return 'Todavía te estás recuperando de tu última acción.';
  Actor.nextAttack[eid] = now + dnd.ROUND_MS;
  const x = Position.x[eid], y = Position.y[eid], events = [], waters = new Set(), ids = new Set(), wetBiomes = new Set();
  for (let dy = -SURVEY_R; dy <= SURVEY_R; dy++) {
    for (let dx = -SURVEY_R; dx <= SURVEY_R; dx++) {
      const t = tileAt(x + dx, y + dy);
      if (!TILES[t]?.fish) continue;
      waters.add(TILES[t].name);
      ids.add(t);
      wetBiomes.add(biomeAt(x + dx, y + dy)); // los peces del lago o del mar salen del bioma de su agua
    }
  }
  const b = biomeAt(x, y), bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), 'supervivencia');
  const roll = dnd.d20(), ok = roll + bonus >= SURVEY_DC;
  trainSkill(world, eid, 'supervivencia', dnd.rollXp(SURVEY_DC - bonus, ok), events);
  tire(world, eid, FATIGUE.survey, events);
  const seen = [], found = [], heard = [];
  for (const o of query(world, [Actor, Position])) {
    const d = dist(eid, o);
    if (o === eid || d > SURVEY_R || hasComponent(world, o, Ghost)) continue;
    const where = { dx: Position.x[o] - x, dy: Position.y[o] - y, d };
    if (inView(world, eid, o) && visibleAt(world, eid, o)) {
      if (!unseenBy(world, o, eid)) { seen.push({ ...where, name: label(world, o), player: isPlayer(world, o) }); continue; }
      const r = spotRoll(world, eid, o, SURVEY_SPOT);
      trainSkill(world, eid, 'percepcion', dnd.rollXp(r.need, r.seen), events);
      if (r.seen) {
        spot(world, eid, o, events, true);
        found.push({ ...where, name: label(world, o) });
      }
      continue;
    }
    const dc = HEAR_DC + (hasComponent(world, o, Sneaking) ? skill(world, o, 'moverse_sigilosamente') : 0);
    const hear = skill(world, eid, 'escuchar') - Math.floor(d / 2) + SURVEY_SPOT, heardIt = dnd.d20() + hear >= dc;
    trainSkill(world, eid, 'percepcion', dnd.rollXp(dc - hear, heardIt), events);
    if (heardIt) heard.push({ ...where, player: isPlayer(world, o), size: hasComponent(world, o, Creature) ? CREATURES[Creature.kind[o]].size : 'mediano' });
  }
  let life = [], bait = [];
  if (ok) {
    const a = b == null ? null : pop(Math.floor(x / CHUNK), Math.floor(y / CHUNK));
    const fish = [...wetBiomes].flatMap((wb) => FISH[wb] ?? []).filter((r) => CREATURES[r.kind].waters.some((t) => ids.has(t)));
    const rows = [...(FAUNA[b] ?? []), ...(CRITTERS[b] ?? []), ...fish].filter((r) => !r.near || nearTile(x, y, r.near, SURVEY_R));
    life = [...new Set(rows.map((r) => r.kind))].filter((k) => a?.K[k])
      .map((k) => [CREATURES[k].name, abundance(a.n[k] / a.K[k])]);
    bait = [...new Set(forageList(tileAt, x, y).map(([k]) => k).filter((k) => BAIT[k]))].map((k) => BAIT[k].plural);
  }
  // Grados, fase 5.2c: huellas de lo que no ves a ≤ TRACKS_R[grado], con la misma tirada (total contra trackDc de cada una).
  const tracks = trackList(world, eid, roll + bonus, now);
  if (world.pits.size) pitsAround(world, eid, x, y, SURVEY_R, SURVEY_SPOT, events); // guaridas, G3a: fosos ocultos a la vista
  events.unshift({
    type: 'survey', a: eid, biome: b == null ? null : BIOME_NAMES[b], waters: [...waters], ok, roll, bonus, dc: SURVEY_DC, life, bait, seen, found, heard, tracks, private: true,
    weather: weatherAt(world, Position.x[eid], Position.y[eid], now), // clima, fase 4
  });
  return events;
}

// ---------- Grados, fase 5.2c: huellas (Supervivencia) ----------
// Pisada de eid en (x, y): las últimas TRAIL_KEEP casillas que dejó, con la hora (componente Trail; el arreglo se crea nuevo al
// agregarlo, así un eid reciclado no hereda huellas ajenas).
function footprint(world, eid, x, y, now) {
  if (!hasComponent(world, eid, Trail)) {
    addComponent(world, eid, Trail);
    Trail.steps[eid] = [];
  }
  const steps = Trail.steps[eid];
  steps.push([x, y, now]);
  if (steps.length > TRAIL_KEEP) steps.shift();
}
const trackRange = (world, eid) => TRACKS_R[dnd.gradeOf(dnd.ranks(Actor.stats[eid], 'supervivencia'))];
// ¿Deja huellas o (actor vivo, en tierra, que no es un bicho de carnada ni un pez ni un fantasma)?
function leavesTracks(world, o) {
  if (!hasComponent(world, o, Actor) || hasComponent(world, o, Ghost) || !targetable(world, o)) return false;
  if (WATER[tileAt(Position.x[o], Position.y[o])] !== undefined || hasComponent(world, o, Aboard)) return false;
  const info = hasComponent(world, o, Creature) ? CREATURES[Creature.kind[o]] : null;
  return !info || (!info.bait && !hasTrait(info, 'acuatico') && !info.dummy && !hasTrait(info, 'inmovil'));
}
// CD de leer las huellas de o desde eid: suelo donde pisa + tamaño + ⌊distancia / TRACK_PER⌋ (dote Rastrear, D&D 3.5).
function trackDc(world, eid, o) {
  const size = hasComponent(world, o, Creature) ? CREATURES[Creature.kind[o]].size : 'mediano';
  return trackGround(tileAt(Position.x[o], Position.y[o])) + (TRACK_SIZE[size] ?? 0) + Math.floor(dist(eid, o) / TRACK_PER);
}
// Las huellas que eid lee con `total` (las que no ve), las TRACK_SHOW más cercanas: {name, dx, dy, d, danger, player, size,
// trail: [[x, y, edad en ms]…]} (las últimas TRAIL_LEN[grado] pisadas de `Trail` en tierra y de menos de TRAIL_MS: el cliente
// las dibuja en el mapa como comillas que se apagan con la edad).
function trackList(world, eid, total, now) {
  const r = trackRange(world, eid), len = TRAIL_LEN[dnd.gradeOf(dnd.ranks(Actor.stats[eid], 'supervivencia'))], out = [];
  for (const o of query(world, [Actor, Position])) {
    if (o === eid || dist(eid, o) > r || !leavesTracks(world, o) || perceives(world, eid, o) || total < trackDc(world, eid, o)) continue;
    const info = hasComponent(world, o, Creature) ? CREATURES[Creature.kind[o]] : null;
    const trail = (hasComponent(world, o, Trail) ? Trail.steps[o] : []).filter(([x, y, t]) => now - t <= TRAIL_MS && WATER[tileAt(x, y)] === undefined)
      .slice(-len).map(([x, y, t]) => [x, y, now - t]);
    const person = !info || !!info.npc; // jugadores y gente de la ciudad: «de qué», nunca «de quién» (decisión del usuario)
    out.push({ name: person ? 'una persona' : info.name, player: person, size: info?.size ?? 'mediano', dx: Position.x[o] - Position.x[eid], dy: Position.y[o] - Position.y[eid], d: dist(eid, o),
      danger: !!info && (info.temper === 'hostil' || info.temper === 'depredador' || !!info.huntsPeople), trail });
  }
  return out.sort((a, b) => a.d - b.d).slice(0, TRACK_SHOW);
}
// Fantasmas: sentir el altar más cercano (E, leer la zona, en vez de `survey`). Altares = el de cada ermita y el del templo
// de la ciudad (su punto `sacerdote`, al lado). d20 + Percepción contra SENSE_DC + ⌊distancia / SENSE_PER⌋: si sale, el
// rumbo (dx, dy) y, ganando por SENSE_FAR, también la distancia (`d`). Gasta el asalto, entrena Percepción y cansa.
// `at` = una casilla a 3 pasos hacia el altar (destello). Devuelve los eventos o un texto de error.
export function senseAltar(world, eid, now) {
  if (now < Actor.nextAttack[eid]) return 'Todavía te estás recuperando de tu última acción.';
  const x = Position.x[eid], y = Position.y[eid];
  const altars = [...gameMap.hermits.map((h) => ({ x: h.x + HERMIT_ALTAR.x, y: h.y + HERMIT_ALTAR.y })), ...townSpots(gameMap.town, 'sacerdote')];
  if (!altars.length) return 'No sientes ningún altar en este mundo.';
  const far = (a) => Math.hypot(a.x - x, a.y - y), alt = altars.reduce((a, b) => (far(b) < far(a) ? b : a));
  Actor.nextAttack[eid] = now + dnd.ROUND_MS;
  const events = [], d = Math.round(far(alt)), dx = alt.x - x, dy = alt.y - y;
  const bonus = skill(world, eid, 'avistar'), dc = SENSE_DC + Math.floor(d / SENSE_PER), roll = dnd.d20(), ok = roll + bonus >= dc;
  trainSkill(world, eid, 'percepcion', dnd.rollXp(dc - bonus, ok), events);
  tire(world, eid, FATIGUE.sense, events);
  const k = 3 / Math.max(1, Math.abs(dx), Math.abs(dy));
  events.unshift({
    type: 'sense', a: eid, ok, roll, bonus, dc, private: true, here: d <= 2,
    dx, dy, d: ok && roll + bonus >= dc + SENSE_FAR ? d : null, at: ok && d > 2 ? [x + Math.round(dx * Math.min(1, k)), y + Math.round(dy * Math.min(1, k))] : null,
  });
  return events;
}

// ---------- Pesca, fase 2: caña, anzuelo y peces ----------
// Lanzar el anzuelo a (x, y) con la carnada `itemId` del inventario (tecla p): hace falta llevar caña (`tool: 'cana'`),
// agua con `fish`, a ≤ su `cast` casillas y a la vista. Pone `Fishing` (el anzuelo parpadea: `hook` en entView); moverse,
// pelear o agotarse lo corta (stopWork). Devuelve el evento `cast` o un texto de error.
export function startFishing(world, eid, x, y, itemId, now) {
  const items = Inventory.items[eid], rod = bestTool(items, 'cana'), cast = rod?.cast ?? CAST_TILES;
  if (!rod) return 'Necesitas una caña de pescar (fabrícala con C: 1 tronco y 2 fibras de juncos).';
  const bait = items.find((i) => i.id === itemId && ITEMS[i.base].cat === 'carnada');
  if (!bait) return 'Elige una carnada que lleves (gusanos, ranas, camarones…: inspecciona con e o atrapa bichos).';
  if (!TILES[tileAt(x, y)]?.fish) return 'El anzuelo tiene que caer en el agua (mar, lago, río, arroyo o charco).';
  if (Math.max(Math.abs(x - Position.x[eid]), Math.abs(y - Position.y[eid])) > cast) return `Está demasiado lejos (la caña llega a ${cast} casillas).`;
  if (!world.vision.get(eid)?.has(y * gameMap.width + x)) return 'No ves ese lugar.';
  if (hasComponent(world, eid, Running)) return 'Estás corriendo: pulsa R para parar.';
  if (fatigueState(Actor.stats[eid]) === 2) return 'Estás exhausto: no puedes pescar. Descansa junto a una fogata (z).';
  if (hasComponent(world, eid, MoveIntent)) removeComponent(world, eid, MoveIntent);
  removeComponent(world, eid, Resting);
  stopWork(world, eid, []); // deja lo que hacía (y un anzuelo anterior)
  addComponent(world, eid, Fishing);
  Fishing.x[eid] = x;
  Fishing.y[eid] = y;
  Fishing.bait[eid] = bait.base;
  Fishing.since[eid] = now;
  Fishing.fish[eid] = -1;
  Fishing.next[eid] = now + LURE_MS;
  Fishing.lured[eid] = 0;
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  return { type: 'cast', a: eid, aName: label(world, eid), bait: bait.base, at: [x, y] };
}

// Recoge el sedal (si pescaba): suelta al pez que venía y cansa por el rato pescando. ev = evento a emitir (null: nada).
function stopFishing(world, eid, events, ev = { type: 'reelIn', a: eid, private: true }) {
  if (!hasComponent(world, eid, Fishing)) return;
  const f = Fishing.fish[eid], secs = (Date.now() - Fishing.since[eid]) / 1000;
  if (f >= 0 && world.hooks?.get(f) === eid) world.hooks.delete(f);
  removeComponent(world, eid, Fishing); // antes de cansar: agotarse vuelve a llamar a stopWork
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  if (ev) events.push(ev);
  tire(world, eid, secs / FATIGUE.fishSecs, events);
}
export const fishingBait = (world, eid) => (hasComponent(world, eid, Fishing) ? Fishing.bait[eid] : null);

// ¿Le gusta a la especie `kind` la carnada `bait` y vive en el tile `tile`?
const likes = (kind, bait, tile) => isFish(kind) && CREATURES[kind].eats.includes(bait) && CREATURES[kind].waters.includes(tile);

// Busca un pez para el anzuelo de (hx, hy): el más cercano (≤ LURE_R) libre al que le guste la carnada; si no hay, con
// BITE_CHANCE × abundancia aparece uno de la ecología del área del anzuelo, a SPAWN_R casillas en su agua. eid o −1.
function lure(world, hx, hy, bait, pop) {
  const tile = tileAt(hx, hy), near = (c) => Math.max(Math.abs(Position.x[c] - hx), Math.abs(Position.y[c] - hy));
  let best = -1;
  for (const c of query(world, [Creature, Position])) {
    if (!likes(Creature.kind[c], bait, tile) || world.hooks.has(c) || !canAct(world, c) || Creature.state[c] === 'huir') continue;
    if (near(c) <= LURE_R && (best < 0 || near(c) < near(best))) best = c;
  }
  if (best >= 0) return best;
  const rows = (FISH[biomeAt(hx, hy)] ?? []).filter((r) => likes(r.kind, bait, tile));
  if (!rows.length) return -1;
  const cx = Math.floor(hx / CHUNK), cy = Math.floor(hy / CHUNK), area = pop(cx, cy), live = {};
  for (const c of query(world, [Creature])) if (Creature.areaX[c] === cx && Creature.areaY[c] === cy) live[Creature.kind[c]] = (live[Creature.kind[c]] ?? 0) + 1;
  const avail = rows.map((r) => [r.kind, Math.floor(area.n[r.kind] ?? 0) - (live[r.kind] ?? 0)]).filter(([, n]) => n > 0);
  const n = rows.reduce((t, r) => t + (area.n[r.kind] ?? 0), 0), K = rows.reduce((t, r) => t + (area.K[r.kind] ?? 0), 0);
  if (!avail.length || Math.random() >= BITE_CHANCE * (K ? n / K : 0)) return -1; // sobrepescado: pican menos
  const kind = weighted(avail);
  for (let i = 0; i < 10; i++) {
    const ang = Math.random() * 2 * Math.PI, r = SPAWN_R[0] + Math.random() * (SPAWN_R[1] - SPAWN_R[0]);
    const x = Math.round(hx + r * Math.cos(ang)), y = Math.round(hy + r * Math.sin(ang));
    if (!CREATURES[kind].waters.includes(tileAt(x, y)) || isOccupied(world, x, y)) continue;
    const c = spawnCreature(world, kind, x, y);
    Creature.areaX[c] = cx;
    Creature.areaY[c] = cy;
    return c;
  }
  return -1;
}

// Pica: d20 + Supervivencia + bono de la caña contra el fishDc del pez (XP antigrind). La carnada se gasta salga o no (game.js
// la descuenta). Si sale, `fishCatch` (game.js quita el pez y da su cadáver, el pez entero); si no, `fishLost` y huye.
function bite(world, eid, f, now) {
  const events = [], info = CREATURES[Creature.kind[f]], rod = bestTool(Inventory.items[eid], 'cana') ?? {};
  const bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), 'supervivencia') + (rod.toolBonus ?? 0);
  const roll = dnd.d20(), ok = roll + bonus >= info.fishDc, bait = Fishing.bait[eid];
  trainSkill(world, eid, 'supervivencia', dnd.rollXp(info.fishDc - bonus, ok), events);
  stopFishing(world, eid, events, null);
  events.unshift({
    type: ok ? 'fishCatch' : 'fishLost', a: eid, b: f, aName: label(world, eid), bName: label(world, f), bait,
    item: `cadaver_${Creature.kind[f]}`, roll, bonus, dc: info.fishDc, grade: info.grade,
  });
  if (!ok) { // se suelta y huye (regla huir de BEHAVIOR)
    Creature.lastHit[f] = now;
    Creature.lastHitBy[f] = eid;
    Creature.nextThink[f] = 0;
  }
  return events;
}

// Cada tick: a cada pescador le busca pez (cada LURE_MS), suelta al que no llega en SWIM_WAIT, corta sin picada a los
// FISH_WAIT (`noBite`, conserva la carnada) y, con el pez junto al anzuelo, pica (bite). pop(cx, cy) = área de la
// ecología (como faunaSystem). Devuelve eventos.
export function fishingSystem(world, now, pop) {
  const events = [];
  world.hooks ??= new Map();
  for (const eid of [...query(world, [Fishing, Actor])]) {
    if (!canAct(world, eid)) {
      stopFishing(world, eid, events, null);
      continue;
    }
    const hx = Fishing.x[eid], hy = Fishing.y[eid];
    let f = Fishing.fish[eid];
    if (f >= 0 && (!entityExists(world, f) || !hasComponent(world, f, Creature) || !canAct(world, f) || now - Fishing.lured[eid] > SWIM_WAIT)) {
      world.hooks.delete(f);
      f = Fishing.fish[eid] = -1;
    }
    if (f < 0) {
      if (now - Fishing.since[eid] >= FISH_WAIT) {
        stopFishing(world, eid, events, { type: 'noBite', a: eid, private: true });
        continue;
      }
      if (now < Fishing.next[eid]) continue;
      Fishing.next[eid] = now + LURE_MS;
      f = lure(world, hx, hy, Fishing.bait[eid], pop);
      if (f < 0) continue;
      Fishing.fish[eid] = f;
      Fishing.lured[eid] = now;
      world.hooks.set(f, eid);
      Creature.nextThink[f] = 0; // aiSystem lo saca de su escondite y lo manda al anzuelo
      world.dirtySelf.add(eid);
      events.push({ type: 'lure', a: eid, b: f, bName: label(world, f), private: true });
      continue;
    }
    if (Math.max(Math.abs(Position.x[f] - hx), Math.abs(Position.y[f] - hy)) <= 1) events.push(...bite(world, eid, f, now));
  }
  return events;
}

// Lo que atrapó por tiempo la trampa `kind` (TRAPS) tendida `minutes` minutos en (x, y) sobre el agua `under`: cada
// `everyMin` minutos (hasta `max`) cae un bicho de carnada de su agua con `chance` (solo la nasa). No toca la DB: devuelve
// { got: {objeto: cantidad}, kills: [], cx, cy } y game.js da los objetos. La presa viva (Snared) la busca `trapPrey`.
// ---------- Grados, fase 5.2b: trampas que atrapan de verdad (componente Snared) ----------
// La presa viva de la trampa de (x, y), o -1.
export function trapPrey(world, x, y) {
  for (const e of query(world, [Snared])) if (Snared.x[e] === x && Snared.y[e] === y) return e;
  return -1;
}
// La criatura c pisó (Position) una casilla: si hay una trampa libre que le toca (`fitsTrap`) y es salvaje, tira Reflejos
// contra su `dc`; si falla, queda presa (Snared, evento `snared`), y si sale, la esquiva (`snareDodge`).
function trapStep(world, c, now, events) {
  const x = Position.x[c], y = Position.y[c], tr = world.traps?.get(key(x, y)), info = CREATURES[Creature.kind[c]];
  if (!tr || Creature.owner[c] || info.npc || hasComponent(world, c, Snared) || !fitsTrap(info, TRAPS[tr.kind]) || trapPrey(world, x, y) >= 0) return;
  const t = TRAPS[tr.kind], roll = dnd.d20(), bonus = refOf(world, c), ok = roll + bonus >= t.dc;
  const ev = { type: ok ? 'snareDodge' : 'snared', a: c, aName: label(world, c), trap: t.item, roll, bonus, dc: t.dc, at: [x, y] };
  events.push(ev);
  if (ok) return;
  addComponent(world, c, Snared);
  Snared.x[c] = x;
  Snared.y[c] = y;
  Snared.next[c] = now + SNARE_ESCAPE_MS;
  world.dirty.add(c);
}
// ---------- Guaridas, G3a (#73): fosos (capa `pits` de game.js: "x,y" → {kind, owner, lair, dc, open, known}) ----------
// El foso no es un tile: el cliente solo recibe los que conoce cada jugador. Los sistemas lo leen; lo escribe game/pits.js.
// ¿eid sabe que ahí hay un foso? Abierto (ya disparado), todos; un jugador, si es suyo o lo descubrió; una criatura, si es de
// su guarida o la mascota de su dueño.
export function knowsPit(world, eid, p) {
  if (p.open) return true;
  if (isPlayer(world, eid)) return p.owner === Player.charId[eid] || p.known.has(Player.charId[eid]);
  if (!hasComponent(world, eid, Creature)) return false;
  if (p.lair && hasComponent(world, eid, Lair) && Lair.id[eid] === p.lair) return true;
  return p.owner > 0 && Creature.owner[eid] === p.owner;
}
// eid pisó su casilla: si hay un foso armado que no conoce, Reflejos contra el de su fila; falla → cae (fallInPit), sale →
// `pitDodge`. Las dos dejan el foso abierto (game.js, `open` del evento). Montado, a bordo o en el pescante no cae (va encima de otro).
function pitStep(world, eid, now, events) {
  const x = Position.x[eid], y = Position.y[eid], p = world.pits.get(key(x, y));
  if (!p || knowsPit(world, eid, p) || hasComponent(world, eid, Ghost) || hasComponent(world, eid, Pitted)) return;
  if (hasComponent(world, eid, Mounted) || hasComponent(world, eid, Aboard) || hasComponent(world, eid, Driving)) return;
  if (PITS[p.kind].entangle) return snareHidden(world, eid, p, x, y, now, events);
  const t = PITS[p.kind], roll = dnd.d20(), bonus = refOf(world, eid), check = { roll, bonus, dc: t.ref };
  if (roll + bonus >= t.ref) return void events.push({ type: 'pitDodge', a: eid, aName: label(world, eid), what: t.name, x, y, at: [x, y], open: true, ...check });
  fallInPit(world, eid, p, now, events, check);
}
// G4c: eid pisó una trampa oculta que enreda (fila con `entangle`): Reflejos. Telaraña (#108, `web`): con las sinergias; las dos
// salidas la dejan a la vista (evento con `web`: game.js quita la capa y pone el tile); si falla, queda enredado en ella y, si es
// de una guarida, la tela tiembla y sus dueños saben dónde está (alarma); los tejedores la cruzan sin dispararla. Trampa de red
// (#111, `net`): la trampa se va; si falla, game.js crea la red y lo envuelve (`netTrap`, como la arrojada: Entangled.item); si
// sale, la red queda en el suelo (`pitDodge` con `net`).
function snareHidden(world, eid, p, x, y, now, events) {
  const t = PITS[p.kind];
  if (t.web && weaves(world, eid)) return;
  const { bonus, syn } = t.web ? webRef(world, eid) : { bonus: refOf(world, eid), syn: 0 }, roll = dnd.d20(), check = { roll, bonus, dc: t.ref, syn };
  const base = { a: eid, aName: label(world, eid), what: t.name, fem: !!t.fem, x, y, at: [x, y], web: !!t.web, net: t.net ?? null, ...check };
  if (roll + bonus >= t.ref) return void events.push({ type: 'pitDodge', ...base });
  entangle(world, eid, now, events, t.web ? key(x, y) : null);
  events.push({ type: t.web ? 'webHidden' : 'netTrap', ...base });
  if (t.web && p.lair && webAlarm(world, p.lair, eid, now)) events.push({ type: 'webAlarm', a: eid, at: [x, y], private: true });
}
// eid cae en el foso p de su casilla: queda dentro (Pitted) y recibe el daño de su fila (la caída y las estacas).
function fallInPit(world, eid, p, now, events, check) {
  const x = Position.x[eid], y = Position.y[eid], t = PITS[p.kind], dmg = pitDmg(p.kind, dnd.roll);
  addComponent(world, eid, Pitted);
  Pitted.x[eid] = x;
  Pitted.y[eid] = y;
  Pitted.next[eid] = now + PIT_CLIMB_MS;
  if (hasComponent(world, eid, MoveIntent)) removeComponent(world, eid, MoveIntent);
  if (hasComponent(world, eid, Running)) removeComponent(world, eid, Running);
  stopWork(world, eid, events);
  stopRest(world, eid, events);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  events.push({ type: 'pitFall', a: eid, aName: label(world, eid), what: t.name, stakes: !!t.stakes, dmg, x, y, at: [x, y], open: true, ...(check ?? {}) });
  damage(world, eid, dmg, -1, now, events);
}
function unpit(world, eid) {
  removeComponent(world, eid, Pitted);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}
const climbBonus = (world, e) => (hasComponent(world, e, Creature) ? dnd.creatureSkill(CREATURES[Creature.kind[e]], 'trepar') : dnd.skillBonus(Actor.stats[e], gear(world, e), 'trepar'));
// Un intento de salir del foso (uno por PIT_CLIMB_MS): Trepar contra la CD de su fila. Cansa y, a un jugador, lo entrena.
function climbOut(world, eid, now, events) {
  if (now < Pitted.next[eid] || !canAct(world, eid)) return;
  Pitted.next[eid] = now + PIT_CLIMB_MS;
  const x = Pitted.x[eid], y = Pitted.y[eid], p = world.pits.get(key(x, y));
  if (!p) return unpit(world, eid);
  const dc = PITS[p.kind].climb, bonus = climbBonus(world, eid), roll = dnd.d20(), ok = roll + bonus >= dc;
  if (isPlayer(world, eid)) trainSkill(world, eid, 'trepar', dnd.rollXp(dc - bonus, ok), events);
  tire(world, eid, FATIGUE.climbOut, events);
  if (ok) unpit(world, eid);
  events.push({ type: ok ? 'pitOut' : 'pitStuck', a: eid, aName: label(world, eid), what: PITS[p.kind].name, roll, bonus, dc, at: [x, y], private: !ok });
}
// Tirada para ver el foso p de (x, y): d20 + la mejor de Supervivencia o Percepción (+ extra: buscar, leer la zona) contra su
// CD. Entrena la que usó; si sale, evento privado `pitSpot` (game.js lo agrega a los que sabe ese personaje).
function pitRoll(world, eid, x, y, p, extra, events) {
  const s = Actor.stats[eid], g = gear(world, eid), sur = dnd.skillBonus(s, g, 'supervivencia'), per = dnd.skillBonus(s, g, 'percepcion');
  // G4c (#108): una telaraña se ve mejor con luz o al amanecer (el rocío la delata).
  const dew = PITS[p.kind].web && (litAt(world, x, y) || phaseOf(hourOf(Date.now(), world.clockShift)) === 'amanecer') ? WEB_LIGHT : 0;
  const sk = sur >= per ? 'supervivencia' : 'percepcion', bonus = Math.max(sur, per) + extra + dew, roll = dnd.d20(), ok = roll + bonus >= p.dc;
  trainSkill(world, eid, sk, dnd.rollXp(p.dc - bonus, ok), events);
  if (ok) events.push({ type: 'pitSpot', a: eid, charId: Player.charId[eid], x, y, what: PITS[p.kind].name, fem: !!PITS[p.kind].fem, web: !!PITS[p.kind].web, dew, roll, bonus, dc: p.dc, at: [x, y], private: true });
  return ok;
}
// Los fosos que eid no conoce a ≤ r de (cx, cy) y que tiene a la vista: una tirada por cada uno (buscar, leer la zona).
function pitsAround(world, eid, cx, cy, r, extra, events) {
  const vis = world.vision.get(eid);
  for (const [k, p] of world.pits) {
    const [x, y] = k.split(',').map(Number);
    if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) > r || knowsPit(world, eid, p) || !vis?.has(y * gameMap.width + x)) continue;
    pitRoll(world, eid, x, y, p, extra, events);
  }
}
// Al moverse, una tirada automática (sin bono) por cada foso desconocido a ≤ NOTICE_R, cada NOTICE_EVERY por personaje y foso
// (`world.pitTried`: "charId|x,y" → cuándo puede volver a tirar; por personaje, no por eid: sobrevive a reciclarse).
function pitNotice(world, eid, now, events) {
  const x = Position.x[eid], y = Position.y[eid], cid = Player.charId[eid], vis = world.vision.get(eid);
  if (world.pitTried.size > 5000) world.pitTried.clear();
  for (let dy = -NOTICE_R; dy <= NOTICE_R; dy++) {
    for (let dx = -NOTICE_R; dx <= NOTICE_R; dx++) {
      const k = key(x + dx, y + dy), p = world.pits.get(k), tk = `${cid}|${k}`;
      if (!p || knowsPit(world, eid, p) || !vis?.has((y + dy) * gameMap.width + x + dx) || (world.pitTried.get(tk) ?? 0) > now) continue;
      world.pitTried.set(tk, now + NOTICE_EVERY);
      pitRoll(world, eid, x + dx, y + dy, p, 0, events);
    }
  }
}
// Desarmar el foso de (x, y) (handler `disarm`, mirar → Enter): Juego de manos + el desarmador contra la CD del foso. Es un
// trabajo (Working.disarm, finishDisarm). Devuelve `workStart` o un texto de error.
const disarmOf = (world, x, y) => {
  const p = world.pits.get(key(x, y));
  return p && { skill: 'robar', tool: 'desarmar', verb: 'desarmar', dc: p.dc, ms: DISARM_MS, disarm: true, name: PITS[p.kind].name };
};
export function startDisarm(world, eid, x, y, now) {
  const p = world.pits.get(key(x, y));
  if (!p || !knowsPit(world, eid, p)) return 'Ahí no hay ningún foso que conozcas.';
  if (p.owner && p.owner === Player.charId[eid]) return 'Es tu foso: tápalo (mirar → Enter).';
  if (world.occupancy.get(key(x, y)) !== undefined) return 'Hay alguien dentro del foso.';
  if (!bestTool(Inventory.items[eid], 'desarmar')) return 'Necesitas un desarmador (de madera o de hueso se tallan con un cuchillo; C → Cerrajería).';
  return beginWork(world, eid, x, y, disarmOf(world, x, y), now);
}
// Termina un intento: cada intento gasta un uso del desarmador (de los de mejor bono, el más gastado). Sale: `pitDisarm` (game.js
// quita el foso). Falla: `pitDisarmFail`; por PIT_FALL_BY o más, la tierra cede y cae dentro (si la casilla está libre).
function finishDisarm(world, eid, x, y, w, tool, now) {
  const events = [], s = Actor.stats[eid], p = world.pits.get(key(x, y));
  const bonus = dnd.skillBonus(s, gear(world, eid), 'robar') + (tool.toolBonus ?? 0), roll = dnd.d20(), ok = roll + bonus >= w.dc;
  trainSkill(world, eid, 'robar', dnd.rollXp(w.dc - bonus, ok), events);
  tire(world, eid, FATIGUE.disarm, events);
  const it = wornest(world, Inventory.items[eid], (i) => toolIs(ITEMS[i.base], 'desarmar') && (ITEMS[i.base].toolBonus ?? 0) === (tool.toolBonus ?? 0));
  const free = world.occupancy.get(key(x, y)) === undefined && hasComponent(world, eid, Collider) && !hasComponent(world, eid, Grabbing) && !hasComponent(world, eid, Mounted);
  const fall = !ok && w.dc - roll - bonus >= PIT_FALL_BY && free && !PITS[p?.kind]?.entangle; // una telaraña no se abre bajo los pies
  events.unshift({ type: ok ? 'pitDisarm' : 'pitDisarmFail', a: eid, aName: label(world, eid), x, y, at: [x, y], what: w.name, fem: !!PITS[p?.kind]?.fem, roll, bonus, dc: w.dc,
    id: it?.id ?? null, item: it ? ITEMS[it.base].name : null, left: it ? fillOf(world, it) - 1 : 0, fall, private: true });
  if (fall) { // la tierra cede: va a la casilla del foso y cae
    vacate(world, eid);
    Position.x[eid] = x;
    Position.y[eid] = y;
    occupy(world, eid);
    fallInPit(world, eid, p, now, events, null);
  }
  return events;
}
// Tapar tu propio foso (handler `cover`): sin tirada; el de estacas devuelve lo que diga su fila (`back`). Gasta el asalto y cansa.
export function coverPit(world, eid, x, y, now) {
  const p = world.pits.get(key(x, y));
  if (!p || !p.owner || p.owner !== Player.charId[eid]) return 'Ahí no hay ningún foso tuyo.';
  if (world.occupancy.get(key(x, y)) !== undefined) return 'Hay alguien dentro del foso.';
  if (now < Actor.nextAttack[eid]) return 'Todavía te estás recuperando de tu última acción.';
  Actor.nextAttack[eid] = now + dnd.ROUND_MS;
  const events = [];
  tire(world, eid, FATIGUE.cover, events);
  events.unshift({ type: 'pitCover', a: eid, x, y, at: [x, y], what: PITS[p.kind].name, back: PITS[p.kind].back, private: true });
  return events;
}

// La trampa libre más cercana a ≤ TRAP_LURE_R en la que podría caer c: [x, y] o null.
function trapNear(world, c, info) {
  let best = null, bd = Infinity;
  for (const [k, tr] of world.traps) {
    const [x, y] = k.split(',').map(Number), d = Math.max(Math.abs(x - Position.x[c]), Math.abs(y - Position.y[c]));
    if (d > TRAP_LURE_R || d >= bd || !fitsTrap(info, TRAPS[tr.kind]) || trapPrey(world, x, y) >= 0) continue;
    best = [x, y];
    bd = d;
  }
  return best;
}

export function trapHaul(kind, under, x, y, minutes, pop) {
  const t = TRAPS[kind], cx = Math.floor(x / CHUNK), cy = Math.floor(y / CHUNK), got = {}, kills = [];
  // Solo los bichos de carnada de la nasa caen por tiempo (sea/fresh); los peces y la caza caen de verdad (trapStep, Snared).
  const rows = SEA.has(under) ? t.sea : t.fresh;
  for (let i = t.everyMin ? Math.min(t.max, Math.floor(minutes / t.everyMin)) : 0; i > 0; i--) {
    if (Math.random() >= t.chance) continue;
    const k = rows?.length ? weighted(rows) : null;
    if (k) got[k] = (got[k] ?? 0) + 1;
  }
  return { got, kills, cx, cy };
}

// ---------- Supervivencia: fabricar y descansar ----------
// Descanso: la comodidad de donde está eid, en puntos; cada punto acelera recuperar el cansancio y curarse (×(1 + puntos),
// fatigueSystem y regenSystem). Dentro de la luz de un fuego (tile con `fire`, radio `light`) +COMFORT.fire; sobre un
// mueble con `rest` (silla, saco, cama: tiles.js; los que tienen `lie` solo acostado, con z) sus puntos, y un asiento
// junto al fuego +COMFORT.seatFire más; refugio (dentro de un espacio cerrado: `sheltered`) +COMFORT.shelter.
// Devuelve {n, why} (why: lo que suma, para el panel).
export function comfort(world, eid) {
  const x = Position.x[eid], y = Position.y[eid], on = TILES[tileAt(x, y)], why = [];
  let n = 0;
  const fire = byFire(x, y);
  if (fire) {
    n += COMFORT.fire;
    why.push('fuego');
  }
  if (on?.rest && (!on.lie || hasComponent(world, eid, Resting))) {
    n += on.rest + (fire && !on.lie ? COMFORT.seatFire : 0);
    why.push(on.name);
  }
  if (sheltered(x, y)) {
    n += COMFORT.shelter;
    why.push('refugio');
  }
  return { n, why };
}

// Pared de un refugio: lo que no se pisa y tapa la vista salvo los árboles (muros, columnas, montaña, vetas), las puertas
// que cerradas tapan la vista (abiertas también cierran; la tranquera no) y las rejas (metal construido que no se pisa).
const isWall = (t) => !!t && ((!t.walkable && t.opaque && t.work?.skill !== 'lenador') || (t.door && (t.opaque || TILES[t.door]?.opaque))
  || (!t.walkable && t.work?.built === 'metal'));

// ¿(x, y) está dentro de un espacio cerrado? Relleno por inundación (8 vecinas: se camina en diagonal) que no cruza paredes
// (`isWall`); si recorre más de SHELTER_MAX casillas es aire libre. Como mucho SHELTER_MAX casillas por jugador y segundo.
function sheltered(x, y) {
  const W = gameMap.width, seen = new Set([y * W + x]), todo = [x, y];
  let n = 1; // casillas de adentro (las paredes vistas no cuentan)
  while (todo.length) {
    const cy = todo.pop(), cx = todo.pop();
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy, k = ny * W + nx;
        if (seen.has(k)) continue;
        if (!inBounds(nx, ny)) return false;
        seen.add(k);
        if (isWall(TILES[tileAt(nx, ny)])) continue;
        if (++n > SHELTER_MAX) return false;
        todo.push(nx, ny);
      }
    }
  }
  return true;
}

// ¿(x, y) está dentro de la luz de un fuego encendido (fogata, hogar)?
function byFire(x, y) {
  for (let dy = -FIRE_LIGHT; dy <= FIRE_LIGHT; dy++) {
    for (let dx = -FIRE_LIGHT; dx <= FIRE_LIGHT; dx++) {
      const t = TILES[tileAt(x + dx, y + dy)];
      if (t?.fire && dx * dx + dy * dy <= (t.light ?? 0) ** 2) return true;
    }
  }
  return false;
}

// ¿Hay fuego encendido (tile con `fire`: fogata F u hogar de la ciudad) a ≤ REST_R casillas de (x, y)? (cocinar)
export function nearFire(x, y) {
  for (let dy = -REST_R; dy <= REST_R; dy++) {
    for (let dx = -REST_R; dx <= REST_R; dx++) if (TILES[tileAt(x + dx, y + dy)]?.fire) return true;
  }
  return false;
}

// Descansar (tecla z), en cualquier lado: recupera el cansancio a FATIGUE.rest y cura REST_MULT veces más seguido, todo
// ×(1 + comodidad) (`comfort`: el fuego, la silla, el saco, la cama y el refugio). Devuelve `restStart`/`restStop` o un texto.
export function toggleRest(world, eid) {
  if (hasComponent(world, eid, Resting)) {
    const events = [];
    stopRest(world, eid, events);
    return events[0];
  }
  if (hasComponent(world, eid, Running)) return 'Estás corriendo: pulsa R para parar.';
  if (hasComponent(world, eid, MoveIntent)) removeComponent(world, eid, MoveIntent);
  removeComponent(world, eid, Working);
  addComponent(world, eid, Resting);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  return { type: 'restStart', a: eid, aName: label(world, eid) };
}

function stopRest(world, eid, events) {
  if (!hasComponent(world, eid, Resting)) return;
  removeComponent(world, eid, Resting);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  events.push({ type: 'restStop', a: eid, private: true });
}

// Cuántas unidades de `need` hay en una lista de objetos (el objeto o los de su grupo: matches).
const count = (items, need) => items.reduce((n, i) => n + (matches(i.base, need) ? i.qty : 0), 0);

// De dónde se fabrica (industria, fase 4, como CDDA): el inventario primero y después los montones y cofres a ≤ CRAFT_R
// casillas que el jugador ve. [{items, pile?, chest?, x, y}]; game.js gasta en ese orden (consumeNear).
export function craftSources(world, eid) {
  const out = [{ items: Inventory.items[eid] }], px = Position.x[eid], py = Position.y[eid], vis = world.vision.get(eid);
  for (let y = py - CRAFT_R; y <= py + CRAFT_R; y++) {
    for (let x = px - CRAFT_R; x <= px + CRAFT_R; x++) {
      if (!inBounds(x, y) || !vis?.has(y * gameMap.width + x)) continue;
      const pile = world.piles.get(key(x, y)), chest = world.chests.get(key(x, y));
      if (pile !== undefined) out.push({ items: Pile.items[pile], pile, x, y });
      if (chest?.length && !TILES[tileAt(x, y)]?.sealed && opensLock(world, eid, x, y)) out.push({ items: chest, chest: key(x, y), x, y }); // cerrajería: no el cerrado con llave
    }
  }
  return out;
}
const nearItems = (world, eid) => craftSources(world, eid).flatMap((src) => src.items);
// La herramienta para el trabajo w: la del inventario (oficios) o también la que haya cerca (fabricar); {} si no pide.
const toolFor = (world, eid, w) => (w.siege ? demolishTool(ITEMS, Inventory.items[eid], w.built)
  : !w.tool ? {} : w.tool === 'filo' ? bladeOf(Inventory.items[eid] ?? []) // G4c (#109): cuchillo o arma cortante
  : bestTool(w.recipe ? nearItems(world, eid) : Inventory.items[eid], w.tool));

// La casilla de una estación de `ids` (tiles) a ≤ 1 de (x, y), o null.
function stationNear(x, y, ids) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) if (ids.includes(tileAt(x + dx, y + dy))) return { x: x + dx, y: y + dy };
  }
  return null;
}

// ¿Puede eid hacer la receta r con (x, y) como casilla donde colocar? Texto de error o null. Se mira al empezar y al terminar
// (pudo soltar materiales, alguien pudo pisar la casilla o desmontarse la estación).
function craftCheck(world, eid, r, x, y) {
  const items = nearItems(world, eid), px = Position.x[eid], py = Position.y[eid];
  const missing = Object.entries(r.needs).filter(([base, n]) => count(items, base) < n);
  if (missing.length) return `Te falta: ${missing.map(([base, n]) => needName(base, n - count(items, base))).join(', ')}.`;
  const dry = Object.entries(r.liquid ?? {}).filter(([l, n]) => tragosIn(world, Inventory.items[eid], l) < n); // fase 7: el agua del pan
  if (dry.length) return `Te falta: ${dry.map(([l, n]) => `${tragos(n)} de ${LIQUIDS[l].name}`).join(', ')} (en un odre o un balde que lleves).`;
  if (r.fire && !nearFire(px, py)) return `Necesitas una fogata encendida a ${REST_R} casillas o menos para ${r.name.toLowerCase()}.`;
  if (r.station && !stationNear(px, py, r.station)) return `Necesitas estar junto a: ${r.station.map((id) => TILES[id].name).join(' o ')}.`;
  if (r.copyKey && !Inventory.items[eid].some((i) => ITEMS[i.base].key)) return 'Necesitas llevar la llave que quieres copiar.'; // cerrajería
  if (r.pit && (world.pits.has(key(x, y)) || world.traps?.has(key(x, y)))) return 'Ahí ya hay una trampa.'; // guaridas, G3a: un foso por casilla
  if (r.place || r.pit) {
    if (inTown(x, y)) return 'Dentro de la ciudad o de una ermita no se construye.';
    const t = tileAt(x, y);
    const ok = r.pit ? r.on.includes(t) && !isOccupied(world, x, y) && pileAt(world, x, y) === undefined
      : r.on ? r.on.includes(t) && !isOccupied(world, x, y)
      : (isWalkable(x, y) || t === 'e') && !isOccupied(world, x, y) && pileAt(world, x, y) === undefined;
    if (!ok) return r.on ? `Ahí no hay nada que ${r.name.toLowerCase()}.` : 'Ahí no cabe: elige una casilla libre, sin objetos.';
  }
  return null;
}

// Fabricar la receta `key` (RECIPES); (x, y) = casilla vecina donde colocar si la receta tiene `place`. Es un trabajo
// (Working con `recipe`) que dura la `ms` de la receta acortada por el rango: el foco es la estación, la casilla donde se
// coloca o la propia. Devuelve el evento `workStart` o un texto de error; al terminar, workSystem llama a finishCraft.
export function craft(world, eid, key, x, y, now) {
  const r = RECIPES[key], why = craftCheck(world, eid, r, x, y);
  if (why) return why;
  const st = r.station ? stationNear(Position.x[eid], Position.y[eid], r.station) : null;
  const at = r.place || r.pit ? { x, y } : st ?? { x: Position.x[eid], y: Position.y[eid] };
  return beginWork(world, eid, at.x, at.y, recipeWork(key), now);
}

// Termina de fabricar: vuelve a comprobar, tira d20 + habilidad (+ herramienta) contra la CD (XP antigrind con rollXp) y
// cansa por lo que duró. No toca la DB ni el inventario: el evento `craft`/`craftFail` lleva `spend` (lo que se gasta),
// `item`/`qty` y `place` ({x, y, id}) y game.js lo aplica (crafted). Si ya no se puede, `craftStop`.
function finishCraft(world, eid, key, x, y, tool) {
  const r = RECIPES[key], why = craftCheck(world, eid, r, x, y), events = [];
  if (why) return [{ type: 'craftStop', a: eid, text: why, private: true }];
  const s = Actor.stats[eid], bonus = dnd.skillBonus(s, gear(world, eid), r.skill) + (tool.toolBonus ?? 0);
  const roll = dnd.d20(), ok = roll + bonus >= r.dc;
  trainSkill(world, eid, r.skill, dnd.rollXp(r.dc - bonus, ok), events);
  tire(world, eid, dnd.skillMs(s, r.ms ?? dnd.ROUND_MS, r.skill) / 1000 / FATIGUE.workSecs, events); // fabricar cansa
  const check = { roll, bonus, dc: r.dc, key, name: r.name, at: [x, y] };
  if (!ok) {
    // Dotes, D5: con la dote de aprendiz del oficio, al fallar se pierde la mitad (lostOf: hacia abajo).
    const lost = dnd.lostOf(s, r.skill, r.lose), wet = r.loseLiquid ? dnd.lostOf(s, r.skill, r.loseLiquid) : null;
    events.unshift({ type: 'craftFail', a: eid, ...check, lost: r.lose ? lost : null, spend: lost, liquid: wet && Object.keys(wet).length ? wet : null, private: true });
    return events;
  }
  // +1 producto (dotes, D5); no a las monedas (solo nacen al acuñar) ni a las llaves (llevan su código).
  const made = r.item ? r.qty ?? ITEMS[r.item].stack ?? 1 : 0;
  const qty = r.item && !ITEMS[r.item].coin && !ITEMS[r.item].key ? dnd.craftYield(s, r.skill, made) : made;
  events.unshift({
    type: 'craft', a: eid, aName: label(world, eid), ...check, spend: r.needs, liquid: r.liquid ?? null,
    item: r.item ?? null, qty,
    vehicle: r.vehicle ?? null, vehicleName: r.vehicle ? VEHICLES[r.vehicle].name : null, vehicleIndef: r.vehicle ? VEHICLES[r.vehicle].indef : null, // vehículos: game.js lo crea a su lado
    place: r.place ? { x, y, id: r.place } : null, placed: r.place ? TILES[r.place].name : r.pit ? PITS[r.pit].name : null, art: r.pit ? 'un' : TILES[r.place]?.art ?? 'una', trap: !!TILES[r.place]?.trap, fire: !!TILES[r.place]?.fireOut, verb: r.verb ?? 'fabricar',
    // Guaridas, G3a: el foso va a la capa `pits` (game.js), oculto; la tirada sube la CD para verlo. Nadie más ve el texto.
    pit: r.pit ? { x, y, kind: r.pit, dc: pitDc(r.pit, roll + bonus - r.dc) } : null,
  });
  return events;
}

// ---------- Visión ----------
// world.vision guarda por eid el Set de casillas visibles (clave y*width+x). Solo se calcula para
// jugadores, al moverse o entrar (las criaturas usan la simetría: sees(jugador, criatura)).
export function updateVision(world, eid) {
  const visible = new Set(), w = gameMap.width;
  let seen = world.explored.get(eid); // autoexplorar: lo visto en la sesión (como el gris del cliente)
  if (!seen) world.explored.set(eid, seen = { chunks: new Map(), noted: new Set() });
  computeFov(Position.x[eid], Position.y[eid], FOV_RADIUS, isOpaque, (x, y) => {
    if (!inBounds(x, y)) return;
    visible.add(y * w + x);
    markExplored(seen, x, y);
  });
  world.vision.set(eid, visible);
  forgetFar(seen, Position.x[eid], Position.y[eid]);
}

// ¿a ve a b? (el FOV es simétrico: equivale a que b vea a a).
export function sees(world, a, b) {
  if (Math.max(Math.abs(Position.x[a] - Position.x[b]), Math.abs(Position.y[a] - Position.y[b])) > FOV_RADIUS) return false;
  return world.vision.get(a)?.has(Position.y[b] * gameMap.width + Position.x[b]) ?? false;
}
