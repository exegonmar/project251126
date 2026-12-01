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
//   hooks      Map eid del pez → eid del pescador cuyo anzuelo persigue (pesca, fase 2; lo crea fishingSystem)
import { query, addEntity, removeEntity, addComponent, removeComponent, hasComponent, entityExists } from 'bitecs';
import {
  Position, Player, MoveIntent, Collider, Net, Look, Actor, Inventory, CombatMode,
  Creature, AttackIntent, Dying, Ghost, Pile, Sneaking, Hidden, Running, Working, Resting, Prone, Grappled, Underwater, Fishing, Entangled,
} from './components.js';
import { world as gameMap, isWalkable, isOpaque, inBounds, tileAt, biomeAt, CHUNK } from '../world/map.js';
import { TILES, SIEGE } from '../world/tiles.js';
import { computeFov, line } from '../../public/fov.js';
import { ITEMS, equipped, itemName, bestTool, weightOf, matches, needName } from '../rules/items.js';
import { BUTCHER, CORPSE_FOOD } from '../rules/hunting.js';
import { loadOf, FATIGUE, fatigueState, conFactor, FATIGUE_PENALTY } from '../rules/load.js';
import { CREATURES } from '../rules/creatures.js';
import * as dnd from '../rules/dnd.js';
import { SNEAK_RANGE, STUDY_ROUNDS, WINDED_ROUNDS, RUN_XP, SKILLS } from '../rules/progression.js';
import { RECIPES, REST_R, REST_MULT, CRAFT_R } from '../rules/recipes.js';
import { TRAITS, hasTrait, DAY_MS, ABILITY_HEAL_FIRE, WATER, DEEP, TREES, CLIMB_DC, SINK_BY, SWIM_SLOW, SIZE_MOD } from '../rules/traits.js';
import { FAUNA, FAUNA_MAX, FAUNA_R, SPAWN_MIN, SPAWN_MAX, SPAWN_MS, DESPAWN_R, DESPAWN_MS, SAFE_R, CRITTERS, CRITTER_MAX, NEAR_R, FISH, FISH_MAX } from '../rules/fauna.js';
import {
  BAIT, FIND, forageList, SEARCH_MS, SURVEY_R, SURVEY_DC, abundance, SEA, TRAPS, NET, CAST_TILES, LURE_R, LURE_MS, BITE_CHANCE, SPAWN_R, FISH_WAIT, SWIM_WAIT,
} from '../rules/fishing.js';
import { BIOME_NAMES } from '../world/generate.js';

export const FOV_RADIUS = 20; // metros (tiles)

const key = (x, y) => `${x},${y}`;
const dist = (a, b) => Math.max(Math.abs(Position.x[a] - Position.x[b]), Math.abs(Position.y[a] - Position.y[b]));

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
  world.spotted.delete(eid);
  world.study.delete(eid);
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
  Creature.chargedAt[eid] = 0;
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

// Nombre para los mensajes: "el perro salvaje" o el nombre del jugador.
function label(world, eid) {
  if (!hasComponent(world, eid, Creature)) return Look.name[eid];
  const c = CREATURES[Creature.kind[eid]];
  return `${c.article} ${c.name}`;
}

// ---------- Montones de objetos en el suelo ----------
export function updatePileLook(world, eid) {
  const items = Pile.items[eid], last = items[items.length - 1], top = ITEMS[last.base];
  Look.glyph[eid] = top.glyph;
  Look.color[eid] = items.length > 1 ? '#fff' : top.color; // blanco = varios objetos
  Look.name[eid] = items.length > 1 ? `${items.length} objetos` : itemName(last.base, last.qty);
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

// ---------- Combate: utilidades ----------
export function profile(world, eid, i = 0) {
  const s = Actor.stats[eid];
  if (!hasComponent(world, eid, Creature)) return dnd.characterProfile(s, gear(world, eid));
  // Criatura cansada: −1 / −3 al ataque y a la CA (como −2 / −6 de Fue y Des); exhausta, media velocidad.
  // i = cuál de sus ataques (el ataque completo los usa todos).
  const p = dnd.creatureProfile(CREATURES[s.kind], i), st = fatigueState(s), pen = FATIGUE_PENALTY[st] / 2;
  return st ? { ...p, atk: p.atk - pen, ac: p.ac - pen, flat: p.flat - pen, speed: st === 2 ? p.speed / 2 : p.speed } : p;
}

// Equipo de un jugador para las reglas: lo equipado ({weapon, armor, shield}) + el peso que lleva (lb) y su
// carga (índice de LOADS). Usar esto, no equipped(), en todo lo que pase por dnd.js.
export function gear(world, eid) {
  const items = Inventory.items[eid], lb = weightOf(items);
  return { ...equipped(items), lb, load: loadOf(Actor.stats[eid], lb) };
}

// Se le puede atacar: existe, es combatiente, no es fantasma ni criatura ya muerta (los moribundos sí).
const targetable = (world, e) =>
  e >= 0 && entityExists(world, e) && hasComponent(world, e, Actor) && !hasComponent(world, e, Ghost) && Actor.stats[e].hp > (hasComponent(world, e, Creature) ? 0 : -10);
// Puede actuar (moverse por su cuenta o atacar).
const canAct = (world, e) => targetable(world, e) && !hasComponent(world, e, Dying);
const isPlayer = (world, e) => hasComponent(world, e, Player);

function setDying(world, eid, now) {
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
  if (dnd.title(s) !== title) events.push({ type: 'title', a: eid, title: dnd.title(s), private: true });
}

// XP para una habilidad de un jugador (la única fuente de progreso). Avisa de los rangos que suben o bajan
// (tope total), de las subidas de nivel, dotes y título.
export function trainSkill(world, eid, key, xp, events) {
  if (!isPlayer(world, eid) || xp <= 0) return;
  watch(eid, events, () => {
    const r = dnd.gainSkill(Actor.stats[eid], key, xp, Date.now());
    if (r.up) events.push({ type: 'skill', a: eid, key, value: r.up, private: true });
    for (const d of r.down) events.push({ type: 'skillDown', a: eid, key: d.key, value: d.value, private: true });
    if (r.capped) events.push({ type: 'skillCap', a: eid, key, private: true });
    for (const up of r.levels) events.push({ type: 'level', a: eid, ...up, private: true });
  });
  world.dirtySelf.add(eid);
}

// Agotamiento de un jugador o una criatura (la única entrada, como trainSkill): amount > 0 cansa (× factor de Con), < 0
// recupera. Al cambiar de estado avisa (`fatigue`) y aplica sus efectos: fatigado no corre; exhausto no trabaja.
export function tire(world, eid, amount, events) {
  if (!hasComponent(world, eid, Actor) || hasComponent(world, eid, Ghost) || !amount) return;
  const s = Actor.stats[eid];
  const con = hasComponent(world, eid, Creature) ? CREATURES[s.kind].abilities.con : s.ab.con;
  setFatigue(world, eid, (s.fatigue ?? 0) + (amount > 0 ? amount * conFactor(dnd.mod(con)) : amount), events);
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
  if (xp > 0) return trainSkill(world, eid, key, xp, events);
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

// Bloquea/desbloquea una habilidad. Devuelve si quedó bloqueada.
export function toggleLock(world, eid, key) {
  world.dirtySelf.add(eid);
  return dnd.toggleLock(Actor.stats[eid], key);
}

// Jugador muerto → fantasma: suelta todo en el suelo y deja de ocupar casilla.
function makeGhost(world, eid, ev) {
  const items = Inventory.items[eid];
  Inventory.items[eid] = [];
  ev.dropped = items.map((i) => i.id);
  ev.x = Position.x[eid];
  ev.y = Position.y[eid];
  addToPile(world, ev.x, ev.y, items.map(({ id, base, qty }) => ({ id, base, qty })));
  vacate(world, eid);
  reveal(world, eid);
  for (const C of [Collider, Dying, AttackIntent, MoveIntent, CombatMode, Sneaking, Running, Working, Resting, Prone, Grappled, Underwater, Fishing, Entangled]) removeComponent(world, eid, C);
  addComponent(world, eid, Ghost);
  Actor.stats[eid].ghost = true;
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}

// killer = eid del que dio el golpe final o -1 (se desangró); skill = habilidad con la que lo dio (recibe la
// XP por la víctima, según su VD o su nivel).
function kill(world, b, killer, events, skill) {
  const creature = hasComponent(world, b, Creature);
  const ev = { type: 'death', a: killer, b, aName: killer >= 0 ? label(world, killer) : null, bName: label(world, b), creature };
  events.push(ev);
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
  const flat = unseen || hasComponent(world, b, Running);
  stopWork(world, a, events); // pelear interrumpe el trabajo (oficios) y el descanso
  stopWork(world, b, events);
  stopRest(world, a, events);
  stopRest(world, b, events);
  // Derribado: +4 a los ataques cuerpo a cuerpo contra él (3.5). Enredado (red): −2 al ataque y a la CA.
  // La red arrojada (extra.net) es un ataque de toque: contra la CA sin armadura ni escudo, y no hace daño.
  const net = !!extra.net;
  const atk = p.atk + (unseen ? 2 : 0) + (hasComponent(world, a, Entangled) ? NET.atk : 0);
  const ac = (net ? touchAc(world, b, q) : flat ? q.flat : q.ac) - (hasComponent(world, b, Prone) && !extra.ranged ? 4 : 0)
    + (hasComponent(world, b, Entangled) ? NET.ac : 0);
  const roll = dnd.d20(), total = roll + atk;
  const hit = roll === 20 || (roll !== 1 && total >= ac); // 20 natural siempre impacta, 1 siempre falla
  let crit = false, dmg = 0;
  if (hit && !net) {
    crit = roll >= p.crit[0] && dnd.d20() + atk >= ac; // amenaza + tirada de confirmación
    for (let i = 0; i < (crit ? p.crit[1] : 1); i++) dmg += Math.max(1, dnd.roll(p.dmg));
  }
  // Ataque furtivo: jugador contra un objetivo desprevenido o flanqueado (a distancia, cerca y sin flanqueo).
  // Los dados extra no se multiplican por crítico (D&D 3.5).
  const ranged = !!extra.ranged, sa = Actor.stats[a];
  const sneakOk = isPlayer(world, a) && (flat || (!ranged && flanked(world, a, b))) && (!ranged || dist(a, b) <= SNEAK_RANGE);
  const sneak = hit && sneakOk && !net ? dnd.sneakDice(sa) : 0;
  const sneakDmg = sneak ? dnd.roll(`${sneak}d6`) : 0;
  dmg += sneakDmg;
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
    roll, bonus: atk, total, ac, hit, crit, dmg, unseen, flat, sneak, sneakDmg, ...extra,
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
  if (hit && net) entangle(world, b, now, events);
  else if (hit) damage(world, b, dmg, a, now, events, sneak ? 'apunalar' : p.skill);
  if (hit && !ranged && hasComponent(world, a, Creature) && targetable(world, b)) onHit(world, a, b, now, events); // veneno, derribo, agarrón…
  if (deadly && targetable(world, b)) deathAttack(world, a, b, now, events);
  ev.hp = Actor.stats[b].hp;
  ev.hpMax = hasComponent(world, b, Creature) ? Actor.stats[b].hpMax : dnd.hpMax(Actor.stats[b]);
  return ev;
}

// ¿b está flanqueado respecto de a? Otro enemigo de b (criatura que lo persigue o jugador en modo combate)
// en la casilla opuesta a la de a.
function flanked(world, a, b) {
  if (dist(a, b) !== 1) return false;
  const o = world.occupancy.get(key(2 * Position.x[b] - Position.x[a], 2 * Position.y[b] - Position.y[a]));
  if (o === undefined || o === a || !canAct(world, o)) return false;
  return hasComponent(world, o, Creature) ? Creature.target[o] === b : hasComponent(world, o, CombatMode);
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
export function rangedAttack(world, a, tx, ty, shot, now) {
  const events = [], path = [];
  let land = { x: Position.x[a], y: Position.y[a] }, b = -1;
  for (const [x, y] of line(land.x, land.y, tx, ty).slice(1)) {
    if (isOpaque(x, y)) break;
    path.push([x, y]);
    if (isWalkable(x, y)) land = { x, y };
    const o = world.occupancy.get(key(x, y));
    if (o !== undefined && targetable(world, o)) { b = o; break; }
  }
  const look = ITEMS[shot.base];
  const fx = { ranged: shot.mode, path, glyph: look.glyph, color: look.color, ...(shot.weapon.entangle ? { net: true } : {}) };
  Actor.nextAttack[a] = now + dnd.ROUND_MS;
  if (b < 0) {
    events.push({ type: 'missile', a, weapon: shot.weapon.name, ...fx });
    return { events, land, broke: false };
  }
  const p = dnd.rangedProfile(Actor.stats[a], gear(world, a), shot.weapon, shot.mode, dist(a, b), shot.mode === 'fire' ? look : null);
  // Disparar a alguien trabado en cuerpo a cuerpo con otro: −4 (D&D 3.5).
  const engaged = [...world.occupancy.values()].some((o) => o !== a && o !== b && targetable(world, o) && dist(o, b) <= 1);
  if (engaged) p.atk -= 4;
  const ev = attack(world, a, b, now, events, p, fx);
  // Al impactar, la munición disparada se rompe la mitad de las veces; lo arrojado se conserva.
  return { events, land, broke: ev.hit && shot.mode === 'fire' && Math.random() < 0.5 };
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
    if (Creature.target[a] !== b) return;
  } else if (!hasComponent(world, a, CombatMode) || hasComponent(world, a, Running) || inWater(world, a)) {
    // corriendo o nadando no se ataca
    events.push({ type: 'peaceful', a, running: hasComponent(world, a, Running), swimming: inWater(world, a), private: true });
    return;
  }
  if (!hasComponent(world, a, AttackIntent)) {
    addComponent(world, a, AttackIntent);
    AttackIntent.target[a] = b;
  }
}

// ---------- Rasgos (fauna, fase 4; datos en rules/traits.js) ----------
const traitsOf = (world, e) => (hasComponent(world, e, Creature) ? CREATURES[Creature.kind[e]] : null);
const inWater = (world, e) => WATER[tileAt(Position.x[e], Position.y[e])] !== undefined;
export const inTree = (world, e) => TREES.has(tileAt(Position.x[e], Position.y[e]));
const sizeMod = (world, e) => SIZE_MOD[traitsOf(world, e)?.size ?? 'mediano'] ?? 0;
const strMod = (world, e) => (hasComponent(world, e, Creature) ? dnd.mod(traitsOf(world, e).abilities.fue) : dnd.mod(dnd.eff(Actor.stats[e], 'fue')));
const dexMod = (world, e) => (hasComponent(world, e, Creature) ? dnd.mod(traitsOf(world, e).abilities.des) : dnd.mod(dnd.eff(Actor.stats[e], 'des')));
// Bono de presa: el `grapple` del bloque de la criatura; un jugador, Cuerpo a cuerpo + Fue (sin BAB por nivel).
const grappleBonus = (world, e) => (hasComponent(world, e, Creature) ? traitsOf(world, e).grapple : dnd.ranks(Actor.stats[e], 'cuerpo_a_cuerpo') + strMod(world, e));
const fortOf = (world, e) => (hasComponent(world, e, Creature) ? traitsOf(world, e).saves.fort : dnd.saves(Actor.stats[e]).fort);
const refOf = (world, e) => (hasComponent(world, e, Creature) ? traitsOf(world, e).saves.ref : dnd.saves(Actor.stats[e]).ref);

// ¿Puede eid pisar (x, y)? Los peces (acuatico), solo el agua de su `waters`. Lo transitable, todos. El agua: las criaturas que nadan y los jugadores (con tirada).
// Los árboles: las criaturas que trepan y los jugadores (con tirada). Los fantasmas, solo lo transitable.
export function canEnter(world, eid, x, y) {
  const fish = traitsOf(world, eid);
  if (fish && hasTrait(fish, 'acuatico')) return fish.waters.includes(tileAt(x, y)); // peces: solo su agua
  if (isWalkable(x, y)) return true;
  if (hasComponent(world, eid, Ghost)) return false;
  const t = tileAt(x, y), c = traitsOf(world, eid);
  if (WATER[t] !== undefined) return c ? hasTrait(c, 'nadar') : isPlayer(world, eid);
  if (TREES.has(t)) return c ? hasTrait(c, 'trepar') : isPlayer(world, eid);
  return false;
}

// Tirada de Nadar (agua: CD del tile; bajo el agua, para salir) o de Trepar (subir a un árbol, CD 15) de un
// jugador que da un paso. Devuelve el multiplicador del tiempo del paso (1 = normal, SWIM_SLOW nadando o trepando)
// o 0 si no avanzó: fallar por SINK_BY o más hunde (estando en el agua) o tira del árbol (1d6).
function moveCheck(world, eid, nx, ny, now, events) {
  const here = tileAt(Position.x[eid], Position.y[eid]), there = tileAt(nx, ny), under = hasComponent(world, eid, Underwater);
  const swim = under || WATER[there] !== undefined, climb = !swim && TREES.has(there);
  if (!swim && !climb) return 1;
  const key = swim ? 'nadar' : 'trepar', dc = swim ? WATER[there] ?? WATER[here] ?? 10 : CLIMB_DC;
  const bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), key), roll = dnd.d20(), total = roll + bonus;
  trainSkill(world, eid, key, dnd.rollXp(dc - bonus, total >= dc), events);
  if (swim) tire(world, eid, FATIGUE.swim, events); // nadar cansa mucho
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
    Underwater.air[eid] = Math.max(1, 2 * dnd.eff(Actor.stats[eid], 'con')); // Con × 2 asaltos de aire
    Underwater.extra[eid] = 0;
    Underwater.next[eid] = now + dnd.ROUND_MS;
    world.dirty.add(eid);
    world.dirtySelf.add(eid);
    events.push({ type: 'sink', a: eid, aName: label(world, eid), air: Underwater.air[eid], ...check });
  } else if (climb && by >= SINK_BY) {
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
  removeComponent(world, eid, Grappled);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  if (why) events.push({ type: why, a: eid, b: by, aName: label(world, eid), bName: entityExists(world, by) ? label(world, by) : '' });
}

// Red (pesca, fase 3): b queda enredado (no se mueve, −2 al ataque y a la CA) hasta que se suelte (escapeNet).
function entangle(world, b, now, events) {
  if (hasComponent(world, b, Entangled)) return;
  addComponent(world, b, Entangled);
  Entangled.nextEscape[b] = now + dnd.ROUND_MS;
  if (hasComponent(world, b, Running)) removeComponent(world, b, Running);
  if (hasComponent(world, b, MoveIntent)) removeComponent(world, b, MoveIntent);
  stopWork(world, b, events);
  world.dirty.add(b);
  world.dirtySelf.add(b);
}
// Soltarse de la red al intentar moverse, una vez por asalto: Escapismo (d20 + Des) contra NET.escapeDc o romperla
// (d20 + Fue + tamaño) contra NET.burstDc, la que le convenga más.
function escapeNet(world, eid, now, events) {
  if (now < Entangled.nextEscape[eid]) return;
  Entangled.nextEscape[eid] = now + dnd.ROUND_MS;
  const des = dexMod(world, eid), fue = strMod(world, eid) + sizeMod(world, eid);
  const burst = fue - NET.burstDc > des - NET.escapeDc, bonus = burst ? fue : des, dc = burst ? NET.burstDc : NET.escapeDc;
  const roll = dnd.d20(), ok = roll + bonus >= dc;
  if (ok) {
    removeComponent(world, eid, Entangled);
    world.dirty.add(eid);
    world.dirtySelf.add(eid);
  }
  events.push({ type: ok ? 'netFree' : 'netFail', a: eid, aName: label(world, eid), burst, roll, bonus, dc, private: !ok });
}
// CA de toque (red): las criaturas, la de su bloque; un jugador, su CA sin armadura ni escudo.
function touchAc(world, b, q) {
  if (hasComponent(world, b, Creature)) return CREATURES[Creature.kind[b]].ac.touch;
  const eq = equipped(Inventory.items[b]);
  return q.ac - (eq.armor?.ac ?? 0) - (eq.shield?.ac ?? 0);
}

// Lo que hacen los rasgos de una criatura al impactar cuerpo a cuerpo (a criatura, b objetivo vivo).
function onHit(world, a, b, now, events) {
  const c = traitsOf(world, a), aName = label(world, a), bName = label(world, b);
  if (hasTrait(c, 'veneno')) poison(world, a, b, now, events);
  if (hasTrait(c, 'fiebre')) infect(world, a, b, now, events);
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
  if (hasTrait(c, 'agarron') && !hasComponent(world, b, Grappled)) {
    if (dnd.d20() + grappleBonus(world, a) > dnd.d20() + grappleBonus(world, b)) {
      addComponent(world, b, Grappled);
      Grappled.by[b] = a;
      Grappled.nextCrush[b] = now + dnd.ROUND_MS;
      Grappled.nextEscape[b] = 0;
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
function poison(world, a, b, now, events) {
  const t = TRAITS.veneno, roll = dnd.d20(), bonus = fortOf(world, b), saved = roll + bonus >= t.dc;
  const ev = { type: 'poison', a, b, aName: label(world, a), bName: label(world, b), roll, bonus, dc: t.dc, saved, ab: t.ab, dmg: 0 };
  events.push(ev);
  if (!saved) ev.dmg = harmAbility(world, b, t.ab, dnd.roll(t.dmg), a, now, events);
  if (isPlayer(world, b)) Actor.stats[b].poison = { at: now + t.secondaryMs, dc: t.dc, ab: t.ab, dmg: t.dmg };
}
// Fiebre de la mugre (3.5): Fortaleza o se contagia (incuba unos días). Las criaturas solo pierden PG.
function infect(world, a, b, now, events) {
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
    const dmg = Math.max(1, dnd.roll(profile(world, by).dmg));
    Actor.lastFight[e] = Actor.lastFight[by] = now;
    events.push({ type: 'crush', a: by, b: e, aName: label(world, by), bName: label(world, e), dmg });
    damage(world, e, dmg, by, now, events);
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
    const roll = dnd.d20(), bonus = dnd.mod(dnd.eff(Actor.stats[e], 'con')), dc = 10 + Underwater.extra[e]++;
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
  for (const e of query(world, [Player, Actor])) {
    if (hasComponent(world, e, Ghost)) continue;
    const s = Actor.stats[e];
    if (s.poison && now >= s.poison.at) {
      const p = s.poison, roll = dnd.d20(), bonus = fortOf(world, e), saved = roll + bonus >= p.dc;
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
  let ms = dnd.msPerTile(profile(world, eid).speed);
  if (hasComponent(world, eid, Sneaking)) ms *= 2;
  if (hasComponent(world, eid, Running)) {
    ms /= hasComponent(world, eid, Creature) ? 4 : dnd.runMultiplier(Actor.stats[eid], gear(world, eid));
  }
  return ms;
}

// Un paso: false si no se pudo (bloqueado, ocupado → choque, moribundo).
function tryStep(world, eid, dx, dy, now, events) {
  const actor = hasComponent(world, eid, Actor);
  const nx = Position.x[eid] + dx, ny = Position.y[eid] + dy;
  // Puerta cerrada (industria, fase 2): un jugador que choca contra ella la abre (game.js cambia el tile); las criaturas no.
  const door = TILES[tileAt(nx, ny)];
  if (door?.door && !door.walkable && isPlayer(world, eid) && canAct(world, eid) && !hasComponent(world, eid, Prone)
    && !hasComponent(world, eid, Grappled) && !hasComponent(world, eid, Entangled)) {
    events.push({ type: 'door', a: eid, x: nx, y: ny, into: door.door, private: true }); // sin cerradura: cualquiera la abre
    Actor.nextMove[eid] = now + msPerStep(world, eid);
    return false;
  }
  if (hasComponent(world, eid, Dying) || hasComponent(world, eid, Prone) || !canEnter(world, eid, nx, ny)) return false;
  if (hasComponent(world, eid, Grappled)) return escape(world, eid, now, events), false; // moverse = intentar soltarse
  if (hasComponent(world, eid, Entangled)) return escapeNet(world, eid, now, events), false; // enredado: intentar soltarse de la red
  const blocker = world.occupancy.get(key(nx, ny));
  if (!hasComponent(world, eid, Ghost) && blocker !== undefined && blocker !== eid) {
    if (actor) bump(world, eid, blocker, now, events);
    return false;
  }
  // Jugadores: entrar o moverse por el agua (o salir de debajo) tira Nadar; subir a un árbol, Trepar.
  const slow = isPlayer(world, eid) && !hasComponent(world, eid, Ghost) ? moveCheck(world, eid, nx, ny, now, events) : 1;
  if (!slow) return false;
  const solid = hasComponent(world, eid, Collider);
  if (solid) vacate(world, eid);
  Position.x[eid] = nx;
  Position.y[eid] = ny;
  if (solid) occupy(world, eid);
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
    if (isPlayer(world, eid)) tire(world, eid, FATIGUE.carry[gear(world, eid).load], events); // cargar peso cansa
  }
  return true;
}

// ---------- Sistemas ----------
// Ejecuta los pasos encolados que ya tocan (varios por tick si la velocidad lo pide), respetando las
// colisiones. Una criatura que corre pide el siguiente paso de persecución mientras le sobre tiempo.
// Devuelve { moved: eids que se movieron, events }.
export function movementSystem(world, now) {
  const moved = new Set(), events = [];
  for (const eid of [...query(world, [Position, MoveIntent])]) {
    const actor = hasComponent(world, eid, Actor);
    const q = MoveIntent.queue[eid];
    for (let n = 0; n < MAX_STEPS && q.length; n++) {
      if (actor && now < Actor.nextMove[eid]) break;
      const [dx, dy] = q.shift();
      if (!tryStep(world, eid, dx, dy, now, events)) {
        q.length = 0;
        break;
      }
      moved.add(eid);
      if (!q.length && hasComponent(world, eid, Creature) && hasComponent(world, eid, Running)) chase(world, eid);
    }
    if (!q.length) removeComponent(world, eid, MoveIntent);
  }
  return { moved: [...moved], events };
}

// Resuelve los ataques listos (1 por asalto y entidad), en orden de iniciativa (d20 + Des).
export function combatSystem(world, now) {
  const events = [], ready = [];
  for (const a of query(world, [AttackIntent])) {
    const b = AttackIntent.target[a];
    if (!canAct(world, a) || !targetable(world, b) || dist(a, b) > 1) {
      removeComponent(world, a, AttackIntent);
      continue;
    }
    if (now < Actor.nextAttack[a] || hasComponent(world, a, Prone)) continue; // queda en cola (derribado no ataca)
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
    const full = c && c.attacks.length > 1 && (pounce || now - Actor.lastMove[a] >= dnd.ROUND_MS);
    if (pounce) events.push({ type: 'pounce', a, b, aName: label(world, a), bName: label(world, b) });
    for (let i = 0; i < (full ? c.attacks.length : 1) && targetable(world, b); i++) attack(world, a, b, now, events, profile(world, a, i));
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
const nearest = (world, c, list) => {
  let best = -1, d = Infinity;
  for (const o of list) if (dist(c, o) < d) [best, d] = [o, dist(c, o)];
  return best;
};
const homeDist = (c, e) => Math.max(Math.abs(Position.x[e] - Creature.homeX[c]), Math.abs(Position.y[e] - Creature.homeY[c]));
// Quien la atacó hace poco y sigue a la vista (o -1).
function attacker(k) {
  const a = Creature.lastHitBy[k.c];
  return a >= 0 && k.now - Creature.lastHit[k.c] < DEFEND_MS && k.seen.includes(a) ? a : -1;
}
// ¿Caza ahora? Con hambre (y come carne) o, si es un monstruo hostil, siempre.
const hungryHunter = (k) => k.info.temper === 'hostil' || (k.hunger >= HUNGRY && EATS_MEAT.has(k.info.diet));
// ¿o es presa para la criatura de k? Su especie está en `prey`; una persona, si es hostil o caza personas y está
// herida (< ½ PG), en el suelo o la manada es de 3 o más.
function isPrey(k, o) {
  const { world, info } = k, kind = kindOf(world, o);
  if (kind) return info.prey.includes(kind);
  return info.temper === 'hostil' || (!!info.huntsPeople && (hpFrac(world, o) < 0.5 || hasComponent(world, o, Dying) || k.allies.length >= 2));
}
// ¿o caza a c? (o es una criatura que tiene a la especie de c entre sus presas)
const huntsMe = (world, o, c) => !!kindOf(world, o) && CREATURES[kindOf(world, o)].prey.includes(Creature.kind[c]);

// k = { world, c, info, now, seen (actores que percibe), allies (de su especie, a la vista), events }.
// Cada regla devuelve { state, target?, x?, y?, mood, act } o null. act: attack | flee | go | stay | eat | graze | wander.
const BEHAVIOR = [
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
        || (info.temper === 'asustadizo' && isPlayer(world, o) && dist(c, o) <= info.wary));
      const t = nearest(world, c, scary);
      return t < 0 ? null : { state: 'huir', target: t, mood: 'huye', act: 'flee' };
    },
  },
  { // Defenderse: a quien la atacó, si su temperamento pelea (las asustadizas ya huyeron).
    name: 'defender',
    decide(k) {
      const a = attacker(k);
      return a < 0 || !FIGHTERS.has(k.info.temper) ? null : { state: 'defender', target: a, mood: 'hostil', act: 'attack' };
    },
  },
  { // Territorio: avisa (gruñido) al que entra en su zona y, si no se va en WARN_MS, ataca. Lo persigue
    // hasta 1,5 veces el radio de su sitio.
    name: 'territorio',
    decide(k) {
      const { world, c, info, now } = k;
      if (info.temper !== 'territorial') return null;
      const cur = Creature.target[c];
      const keep = cur >= 0 && k.seen.includes(cur) && homeDist(c, cur) <= info.territory * 1.5
        && ['avisar', 'territorio'].includes(Creature.state[c]);
      const t = keep ? cur : nearest(world, c, k.seen.filter((o) => kindOf(world, o) !== info.key && homeDist(c, o) <= info.territory));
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
      const t = ['cazar', 'acechar'].includes(Creature.state[c]) && k.seen.includes(cur) ? cur : nearest(world, c, k.seen.filter((o) => isPrey(k, o)));
      return t < 0 ? null : { state: 'cazar', target: t, mood: 'hostil', act: 'attack', sneak: hasTrait(info, 'emboscada') && hasComponent(world, c, Hidden) };
    },
  },
  { // Oportunismo: los carroñeros (y los depredadores con algo de hambre) van por lo que está en el suelo.
    name: 'rematar',
    decide(k) {
      const { world, c, info } = k;
      if (info.diet !== 'carronero' && !(info.temper === 'depredador' && k.hunger >= PECKISH)) return null;
      const t = nearest(world, c, k.seen.filter((o) => hasComponent(world, o, Dying)));
      return t < 0 ? null : { state: 'rematar', target: t, mood: 'hostil', act: 'attack' };
    },
  },
  { // Comer: carne del suelo (si come carne) o pasto bajo sus pies (si pasta).
    name: 'comer',
    decide(k) {
      const { world, c, info } = k;
      if (k.hunger < PECKISH) return null;
      if (EATS_MEAT.has(info.diet)) {
        const piles = query(world, [Pile, Position]).filter((p) => dist(c, p) <= info.perception
          && Pile.items[p].some((i) => i.base === 'carne' || ITEMS[i.base].cat === 'cadaver') && lineOfSight(c, p));
        const p = nearest(world, c, piles);
        if (p >= 0) return dist(c, p) === 0
          ? { state: 'comer', target: p, mood: '', act: 'eat' }
          : { state: 'comer', x: Position.x[p], y: Position.y[p], mood: '', act: 'go' };
      }
      if ((info.diet === 'herbivoro' || info.diet === 'omnivoro') && GRAZE.has(tileAt(Position.x[c], Position.y[c]))) {
        return { state: 'pastar', mood: '', act: 'graze' };
      }
      return null;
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
  { // Acecho: sin otra cosa que hacer, espera quieta y oculta (cocodrilo, víbora).
    name: 'esperar',
    decide: (k) => (hasTrait(k.info, 'acecho') && !fatigueState(Actor.stats[k.c]) ? { state: 'esperar', mood: '', act: 'stay', sneak: true } : null),
  },
  { // Descansar si está cansada.
    name: 'descansar',
    decide: (k) => (fatigueState(Actor.stats[k.c]) ? { state: 'descansar', mood: '', act: 'stay' } : null),
  },
  { // Deambular cerca de su sitio.
    name: 'deambular',
    decide(k) {
      const { c, info } = k;
      if (homeDist(c, c) > (info.territory ?? HOME_R)) return { state: 'deambular', x: Creature.homeX[c], y: Creature.homeY[c], mood: '', act: 'go' };
      return { state: 'deambular', mood: '', act: 'wander' };
    },
  },
];

// Come del montón: un cadáver entero (CORPSE_FOOD de hambre) o un trozo de carne (MEAT_FOOD). Baja la cantidad
// en el mundo y devuelve lo que game.js persiste.
function eatFromPile(world, pile) {
  const it = Pile.items[pile].find((i) => ITEMS[i.base].cat === 'cadaver') ?? Pile.items[pile].find((i) => i.base === 'carne');
  if (!it) return null;
  const food = ITEMS[it.base].cat === 'cadaver' ? CORPSE_FOOD : MEAT_FOOD, name = ITEMS[it.base].name;
  it.qty--;
  if (!it.qty) Pile.items[pile] = Pile.items[pile].filter((i) => i !== it);
  if (Pile.items[pile].length) updatePileLook(world, pile);
  else world.dirty.add(pile);
  return { itemId: it.id, left: it.qty, empty: !Pile.items[pile].length, food, name };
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

// Ejecuta la decisión: atacar o perseguir, huir (acorralada, pelea), ir a un sitio, comer, pastar o deambular.
function act(world, c, d, now, events) {
  const t = d.target ?? -1, moving = hasComponent(world, c, MoveIntent);
  if (d.act !== 'attack' && d.act !== 'flee') removeComponent(world, c, AttackIntent);
  switch (d.act) {
    case 'attack':
      if (dist(c, t) <= 1) {
        addComponent(world, c, AttackIntent);
        AttackIntent.target[c] = t;
      } else if (!moving) {
        removeComponent(world, c, AttackIntent);
        step(world, c, Math.sign(Position.x[t] - Position.x[c]), Math.sign(Position.y[t] - Position.y[c]));
      }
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
      if (!moving) step(world, c, Math.sign(d.x - Position.x[c]), Math.sign(d.y - Position.y[c]));
      break;
    case 'eat': {
      const r = eatFromPile(world, t);
      if (r) {
        Creature.hunger[c] = Math.max(0, Creature.hunger[c] - r.food);
        events.push({ type: 'eat', a: c, aName: label(world, c), pile: t, ...r });
      }
      break;
    }
    case 'graze':
      Creature.hunger[c] = Math.max(0, Creature.hunger[c] - GRASS_FOOD * (THINK_MS / 4000)); // pastar es lento
      break;
    case 'wander':
      if (!moving && now >= Creature.nextWander[c]) {
        Creature.nextWander[c] = now + 1000 + Math.random() * 3000;
        step(world, c, Math.floor(Math.random() * 3) - 1, Math.floor(Math.random() * 3) - 1);
      }
      break;
  }
}

export function aiSystem(world, now) {
  const events = [];
  const actors = query(world, [Actor, Position]).filter((e) => targetable(world, e));
  for (const c of query(world, [Creature, Actor, Position])) {
    if (!canAct(world, c) || now < Creature.nextThink[c]) continue;
    const info = { ...CREATURES[Creature.kind[c]], key: Creature.kind[c] };
    // El hambre llega a HUNGRY en hungerMin minutos.
    Creature.hunger[c] = Math.min(100, Creature.hunger[c] + ((now - Creature.lastThink[c]) * HUNGRY) / (info.hungerMin * 60_000));
    Creature.lastThink[c] = now;
    Creature.nextThink[c] = now + THINK_MS;
    // Percibe lo que ve (FOV + sigilo) y, con olfato, todo lo que esté a TRAITS.olfato.range aunque no lo vea.
    const nose = hasTrait(info, 'olfato') ? TRAITS.olfato.range : -1;
    const seen = actors.filter((o) => o !== c && (dist(c, o) <= nose || (dist(c, o) <= info.perception && perceives(world, c, o))));
    const k = { world, c, info, now, seen, events, hunger: Creature.hunger[c], allies: seen.filter((o) => kindOf(world, o) === info.key) };
    let d = null;
    for (const rule of BEHAVIOR) if ((d = rule.decide(k))) break;
    if (d.state === 'huir' && Creature.state[c] !== 'huir') events.push({ type: 'flee', a: c, aName: label(world, c) });
    Creature.state[c] = d.state;
    Creature.target[c] = d.target ?? -1;
    if (d.mood !== Creature.mood[c]) {
      Creature.mood[c] = d.mood;
      world.dirty.add(c); // el cliente anima la intención (mood)
    }
    // Corre para huir o alcanzar a su objetivo (si no está sin aliento ni cansada).
    const urgent = (d.act === 'flee' || d.act === 'attack') && d.target >= 0 && dist(c, d.target) > 2;
    const run = urgent && now >= Actor.windedUntil[c] && fatigueState(Actor.stats[c]) === 0;
    if (run !== hasComponent(world, c, Running)) {
      (run ? addComponent : removeComponent)(world, c, Running);
      world.dirty.add(c);
    }
    // Peces: en agua profunda se esconden, salvo yendo al anzuelo (así el pescador lo ve acercarse).
    if (hasTrait(info, 'acuatico')) d.sneak = d.state !== 'anzuelo' && DEEP.has(tileAt(Position.x[c], Position.y[c]));
    // Emboscada y acecho: sigilo mientras la regla lo pida (stealthSystem la oculta); si no, se muestra.
    if (d.sneak && !hasComponent(world, c, Sneaking)) {
      addComponent(world, c, Sneaking);
      Sneaking.nextCheck[c] = 0;
    } else if (!d.sneak && hasComponent(world, c, Sneaking)) {
      removeComponent(world, c, Sneaking);
      reveal(world, c);
    }
    act(world, c, d, now, events);
  }
  return events;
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
// Peligrosa = ni asustadiza ni herbívora: no aparece en la zona segura del inicio (SAFE_R).
const dangerous = (kind) => CREATURES[kind].temper !== 'asustadizo' && CREATURES[kind].diet !== 'herbivoro';
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

// ¿Hay alguno de los tiles `ids` (string de ids) a ≤ r casillas de (x, y)?
export function nearTile(x, y, ids, r) {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (ids.includes(tileAt(x + dx, y + dy))) return true;
  return false;
}
const isCritter = (kind) => !!CREATURES[kind].bait;
const isFish = (kind) => hasTrait(CREATURES[kind], 'acuatico');
// Grupos que aparecen por separado, cada uno con su tabla y su tope a FAUNA_R de cada jugador (pesca: los critters y
// los peces tienen su propio cupo y no le quitan sitio a la fauna). water: aparecen en agua (`waters` de la especie).
const SPAWN_GROUPS = [
  { table: FAUNA, max: FAUNA_MAX, member: (kind) => !isCritter(kind) && !isFish(kind) },
  { table: CRITTERS, max: CRITTER_MAX, member: isCritter },
  { table: FISH, max: FISH_MAX, member: isFish, water: true },
];

// Puebla alrededor de los jugadores y quita lo que quedó lejos de todos. Cada SPAWN_MS por jugador vivo y por grupo
// (SPAWN_GROUPS), si tiene menos de `max` criaturas del grupo a FAUNA_R, prueba una casilla del anillo
// SPAWN_MIN–SPAWN_MAX que nadie vea y hace aparecer un grupo de una especie del bioma de esa casilla (su tabla, con
// `near` cumplido), sorteada según cuántas quedan disponibles en la ecología del área: ⌊n⌋ − las que ya andan vivas
// de esa área. pop(cx, cy) = área de server/ecology.js (la pasa game.js). En la arena biomeAt es null: no aparece
// nada solo. Devuelve las criaturas a borrar.
export function faunaSystem(world, now, pop) {
  const players = query(world, [Player, Position]), creatures = query(world, [Creature, Position]), gone = [];
  for (const c of creatures) {
    if (players.some((p) => dist(c, p) <= DESPAWN_R)) Creature.awayFrom[c] = 0;
    else if (!Creature.awayFrom[c]) Creature.awayFrom[c] = now;
    else if (now - Creature.awayFrom[c] >= DESPAWN_MS) gone.push(c);
  }
  world.faunaAt ??= new Map(); // eid del jugador -> próximo intento
  for (const p of players) {
    if (hasComponent(world, p, Ghost) || now < (world.faunaAt.get(p) ?? 0)) continue;
    world.faunaAt.set(p, now + SPAWN_MS);
    for (const g of SPAWN_GROUPS) spawnNear(world, p, players, creatures, g, pop);
  }
  return gone;
}

function spawnNear(world, p, players, creatures, g, pop) {
  if (creatures.filter((c) => g.member(Creature.kind[c]) && dist(c, p) <= FAUNA_R).length >= g.max) return;
  const ang = Math.random() * 2 * Math.PI, r = SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN);
  const x = Math.round(Position.x[p] + r * Math.cos(ang)), y = Math.round(Position.y[p] + r * Math.sin(ang));
  const tile = tileAt(x, y);
  if ((g.water ? !TILES[tile]?.fish : !isWalkable(x, y)) || isOccupied(world, x, y)) return;
  if (players.some((q) => world.vision.get(q)?.has(y * gameMap.width + x))) return; // que no aparezca a la vista
  const table = g.table[biomeAt(x, y)];
  if (!table) return;
  const safe = Math.max(Math.abs(x - gameMap.spawn.x), Math.abs(y - gameMap.spawn.y)) <= SAFE_R;
  const cx = Math.floor(x / CHUNK), cy = Math.floor(y / CHUNK), area = pop(cx, cy);
  const live = {};
  for (const c of creatures) if (Creature.areaX[c] === cx && Creature.areaY[c] === cy) live[Creature.kind[c]] = (live[Creature.kind[c]] ?? 0) + 1;
  const rows = table
    .filter((row) => (!safe || !dangerous(row.kind)) && (!row.near || nearTile(x, y, row.near, NEAR_R))
      && (!g.water || CREATURES[row.kind].waters.includes(tile)))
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
    if (!hasComponent(world, eid, Running) || now - Actor.lastMove[eid] >= dnd.ROUND_MS) {
      if (Actor.breath[eid] > 0) {
        Actor.breath[eid]--;
        if (player) world.dirtySelf.add(eid);
      }
      continue;
    }
    const s = Actor.stats[eid], extra = ++Actor.breath[eid] - breathMax(world, eid);
    tire(world, eid, FATIGUE.run, events); // correr cansa (solo jugadores)
    const danger = player && inDanger(world, eid, now);
    if (danger) trainSkill(world, eid, 'correr', RUN_XP, events);
    if (extra <= 0) continue;
    const check = player ? dnd.runCheck(s, extra) : dnd.creatureRunCheck(CREATURES[s.kind], extra);
    if (danger) trainSkill(world, eid, 'correr', dnd.rollXp(check.dc - check.bonus, check.ok), events);
    if (check.ok) continue;
    removeComponent(world, eid, Running);
    Actor.windedUntil[eid] = now + WINDED_ROUNDS * dnd.ROUND_MS;
    world.dirty.add(eid);
    world.dirtySelf.add(eid);
    events.push({ type: 'winded', b: eid, bName: label(world, eid), ...check, secs: WINDED_ROUNDS * dnd.ROUND_MS / 1000 });
  }
  return events;
}
// En peligro (antigrind de Correr): en combate hace poco o perseguido por una criatura.
const inDanger = (world, eid, now) =>
  now - Actor.lastFight[eid] < dnd.CALM_MS || query(world, [Creature]).some((c) => Creature.target[c] === eid);

// Asaltos que se puede correr sin tirar: la Constitución.
export const breathMax = (world, eid) =>
  (hasComponent(world, eid, Creature) ? CREATURES[Actor.stats[eid].kind].abilities.con : Actor.stats[eid].ab.con);

// Curación natural de jugadores fuera de combate: +nivel PG cada REGEN_MS (no a quien se desangra);
// descansando junto a una fogata (Resting), REST_MULT veces más seguido. Devuelve eventos (restStop).
export function regenSystem(world, now) {
  const events = [];
  for (const eid of query(world, [Player, Actor])) {
    if (hasComponent(world, eid, Ghost)) continue;
    const s = Actor.stats[eid], max = dnd.hpMax(s);
    const resting = hasComponent(world, eid, Resting);
    if (resting && !nearRest(Position.x[eid], Position.y[eid])) { // la fogata se apagó (o desmontaron la cama)
      removeComponent(world, eid, Resting);
      world.dirty.add(eid);
      world.dirtySelf.add(eid);
      events.push({ type: 'restStop', a: eid, fireOut: true, private: true });
    }
    // Campamento: descansando junto al fuego y con comida en el cuerpo (stats.fedUntil, game.js camp) cura REST_MULT veces más seguido.
    const every = hasComponent(world, eid, Resting) && (s.fedUntil ?? 0) > now ? dnd.REGEN_MS / REST_MULT : dnd.REGEN_MS;
    if (s.hp >= max || now - Actor.lastFight[eid] < dnd.CALM_MS || now - Actor.lastRegen[eid] < every) continue;
    if (hasComponent(world, eid, Dying) && s.hp < 0 && !Dying.stable[eid]) continue;
    Actor.lastRegen[eid] = now;
    s.hp = Math.min(max, s.hp + dnd.level(s));
    world.dirtySelf.add(eid);
  }
  return events;
}

// Recuperación del agotamiento, una vez por segundo: rápida descansando junto a la fogata (Resting, que ya
// exige fuego cerca) y muy lenta quieto, fuera de combate, sin trabajar y con carga ligera.
export function fatigueSystem(world, now) {
  const events = [];
  if (now < (world.fatigueAt ?? 0)) return events;
  world.fatigueAt = now + 1000;
  for (const eid of query(world, [Creature, Actor])) { // criaturas: descansan fuera de combate (BEHAVIOR)
    if (Actor.stats[eid].fatigue && now - Actor.lastFight[eid] >= dnd.CALM_MS && !hasComponent(world, eid, Running)) {
      tire(world, eid, -(Creature.state[eid] === 'descansar' ? FATIGUE.creatureRest : FATIGUE.creatureRest / 4), events);
    }
  }
  for (const eid of query(world, [Player, Actor])) {
    if (hasComponent(world, eid, Ghost) || !Actor.stats[eid].fatigue) continue;
    if (hasComponent(world, eid, Resting)) {
      tire(world, eid, -FATIGUE.fire, events);
      continue;
    }
    const calm = now - Actor.lastFight[eid] >= dnd.CALM_MS && now - Actor.lastMove[eid] >= FATIGUE.idleMs;
    if (calm && !hasComponent(world, eid, Working) && gear(world, eid).load === 0) tire(world, eid, -FATIGUE.idle, events);
  }
  return events;
}

// ---------- Utilidades para comandos (arena) ----------
export function heal(world, eid) {
  const s = Actor.stats[eid];
  s.hp = hasComponent(world, eid, Creature) ? s.hpMax : dnd.hpMax(s);
  if (hasComponent(world, eid, Dying)) removeComponent(world, eid, Dying);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}

// Fantasma → vivo en una casilla libre cercana, con PG completos.
export function revive(world, eid) {
  if (!hasComponent(world, eid, Ghost)) return false;
  const pos = isOccupied(world, Position.x[eid], Position.y[eid]) ? freeTileNear(world, Position.x[eid], Position.y[eid]) : null;
  if (pos) [Position.x[eid], Position.y[eid]] = [pos.x, pos.y];
  removeComponent(world, eid, Ghost);
  addComponent(world, eid, Collider);
  occupy(world, eid);
  Actor.stats[eid].ghost = false;
  heal(world, eid);
  updateVision(world, eid);
  return true;
}

// ---------- Habilidades y sigilo ----------
// Bono de una tirada por clave del bloque de criaturas: las criaturas usan su bloque; los jugadores
// Esconderse para esconderse/moverse sigilosamente y su percepción (Sab + ½ nivel) para avistar/escuchar.
const PLAYER_SKILL = { esconderse: 'esconderse', moverse_sigilosamente: 'esconderse', juego_de_manos: 'robar' };
function skill(world, eid, key) {
  const s = Actor.stats[eid];
  if (hasComponent(world, eid, Creature)) return dnd.creatureSkill(CREATURES[s.kind], key);
  return PLAYER_SKILL[key] ? dnd.skillBonus(s, gear(world, eid), PLAYER_SKILL[key]) : dnd.perception(s);
}

// ¿p está en el campo de visión de o? Solo los jugadores tienen FOV calculado: si o es una criatura se usa
// la simetría (p la ve ⇔ o ve a p).
const inView = (world, o, p) =>
  (world.vision.has(o) ? sees(world, o, p) : world.vision.has(p) ? sees(world, p, o) : lineOfSight(o, p));

// Línea de visión entre dos entidades sin visión calculada (criaturas): nada opaco entre ellas, hasta FOV_RADIUS.
// Se traza siempre desde el mismo extremo (el menor por y, x) para que sea simétrica.
function lineOfSight(a, b) {
  const ax = Position.x[a], ay = Position.y[a], bx = Position.x[b], by = Position.y[b];
  if (Math.max(Math.abs(ax - bx), Math.abs(ay - by)) > FOV_RADIUS) return false;
  const pts = ay < by || (ay === by && ax <= bx) ? line(ax, ay, bx, by) : line(bx, by, ax, ay);
  for (let i = 1; i < pts.length - 1; i++) if (isOpaque(pts[i][0], pts[i][1])) return false;
  return true;
}

// ¿r percibe a p? Lo tiene a la vista y p no está oculto, o r lo detectó.
export function perceives(world, r, p) {
  if (!inView(world, r, p)) return false;
  return !hasComponent(world, p, Hidden) || (world.spotted.get(p)?.has(r) ?? false);
}
const unseenBy = (world, a, b) => hasComponent(world, a, Hidden) && !(world.spotted.get(a)?.has(b) ?? false);

// Quienes podrían ver a eid ahora (combatientes que pueden actuar y lo tienen a la vista).
const observers = (world, eid) =>
  query(world, [Actor, Position]).filter((o) => o !== eid && canAct(world, o) && inView(world, o, eid));

// Ocultarse: quien ya lo estaba mirando lo sigue viendo (hay que salir de su vista para perderlo).
function hide(world, eid) {
  addComponent(world, eid, Hidden);
  world.spotted.set(eid, new Set(observers(world, eid)));
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}
export function reveal(world, eid) {
  if (!hasComponent(world, eid, Hidden)) return;
  removeComponent(world, eid, Hidden);
  world.spotted.delete(eid);
  world.study.delete(eid);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}

// Pez (acuatico) en agua profunda (DEEP): se esconde ahí (pesca, fase 2).
const deepFish = (world, e) => hasComponent(world, e, Creature) && hasTrait(CREATURES[Creature.kind[e]], 'acuatico')
  && DEEP.has(tileAt(Position.x[e], Position.y[e]));

// Sin ninguna casilla opaca alrededor no hay donde cubrirse: −10 a Esconderse.
function covered(eid) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if ((dx || dy) && isOpaque(Position.x[eid] + dx, Position.y[eid] + dy)) return true;
  }
  return false;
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
    const cover = covered(eid) || deepFish(world, eid) ? 0 : -10; // un pez en agua profunda tiene donde esconderse
    let rolled = false, changed = false, need = -Infinity, found = false;
    for (const o of spotted) {
      if (!entityExists(world, o) || !canAct(world, o) || !inView(world, o, eid)) {
        spotted.delete(o);
        changed = true;
      }
    }
    for (const o of observers(world, eid)) {
      if (spotted.has(o)) continue;
      rolled = true;
      const far = Math.floor(dist(o, eid) / 2), hideBonus = skill(world, eid, 'esconderse');
      const seen = dnd.d20() + skill(world, o, 'avistar') - far > dnd.d20() + hideBonus + cover;
      const heard = moved && dnd.d20() + skill(world, o, 'escuchar') - far > dnd.d20() + skill(world, eid, 'moverse_sigilosamente');
      need = Math.max(need, 11 + skill(world, o, 'avistar') - far - hideBonus - cover); // tirada media del observador
      if (seen || heard) {
        found = true;
        spotted.add(o);
        changed = true;
        events.push({ type: 'spotted', a: o, b: eid, aName: label(world, o), bName: label(world, eid), private: true });
      }
    }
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

// Robo de a a b (jugadores adyacentes): Robar contra CD 20 se lleva un objeto no equipado al azar.
// La víctima tira Avistar contra la tirada del ladrón: si la iguala, se da cuenta y el ladrón queda a la
// vista. Gasta el asalto. No mueve el objeto: devuelve { events, item } y game.js lo pasa de inventario.
export function steal(world, a, b, now) {
  const events = [];
  Actor.nextAttack[a] = now + dnd.ROUND_MS;
  const bonus = skill(world, a, 'juego_de_manos'), roll = dnd.d20() + bonus;
  const loot = Inventory.items[b].filter((i) => !i.equipped);
  const ok = roll >= 20;
  const item = ok && loot.length ? loot[Math.floor(Math.random() * loot.length)] : null;
  const noticed = dnd.d20() + skill(world, b, 'avistar') >= roll;
  trainSkill(world, a, 'robar', dnd.rollXp(20 - bonus, ok && !noticed), events);
  events.push({
    type: 'steal', a, b, aName: label(world, a), bName: label(world, b), ok, noticed,
    item: item ? itemName(item.base, item.qty) : null, private: true,
  });
  if (noticed) reveal(world, a);
  return { events, item };
}

// ---------- Oficios (trabajar tiles) ----------
// Lo que se puede hacer en el tile (x, y): su `work` (world/tiles.js) o undefined.
// Si hay un cadáver en el montón de (x, y), el trabajo es despiezarlo (Cazador, con cuchillo; fauna, fase 5).
// Lo construido por otro (world.builds) no se desmonta: se derriba (SIEGE de tiles.js, sin devolver nada).
export function workOf(world, x, y, eid = -1) {
  const pile = pileAt(world, x, y), corpse = pile === undefined ? null : Pile.items[pile].find((i) => ITEMS[i.base].cat === 'cadaver');
  if (!corpse) {
    const w = TILES[tileAt(x, y)]?.work, owner = world.builds.get(key(x, y));
    if (!w?.built || owner === undefined || (eid >= 0 && Player.userId[eid] === owner)) return w;
    return { ...w, ...SIEGE[w.built], verb: 'derribar', item: null, qty: 0, siege: true };
  }
  const c = CREATURES[ITEMS[corpse.base].kind], b = BUTCHER[c.size];
  return { skill: 'cazador', tool: 'cuchillo', verb: 'despiezar', dc: b.dc, ms: b.ms, corpse, name: ITEMS[corpse.base].name };
}
// Inspeccionar la casilla (x, y) (tecla e, pesca fase 1): un trabajo sin herramienta que tira Buscar al terminar.
const searchOf = () => ({ skill: 'buscar', verb: 'inspeccionar', ms: SEARCH_MS, search: true });
// Fabricar la receta `key` (tecla C, industria): un trabajo más, con la habilidad, verbo, herramienta y duración de la receta.
const recipeWork = (key) => {
  const r = RECIPES[key];
  return { skill: r.skill, verb: r.verb ?? 'fabricar', tool: r.tool, dc: r.dc, ms: r.ms ?? dnd.ROUND_MS, recipe: key, name: r.name.toLowerCase() };
};
// El trabajo en curso de eid (fabricar, inspeccionar o el oficio de la casilla), o undefined.
const currentWork = (world, eid) => (Working.recipe[eid] ? recipeWork(Working.recipe[eid])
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
  if (!tool) return `Necesitas un ${w.tool} para ${w.verb}.`;
  if (hasComponent(world, eid, Running)) return 'Estás corriendo: pulsa R para parar.';
  if (fatigueState(Actor.stats[eid]) === 2) return 'Estás exhausto: no puedes trabajar. Descansa junto a una fogata (z).';
  if (hasComponent(world, eid, MoveIntent)) removeComponent(world, eid, MoveIntent);
  removeComponent(world, eid, Resting); // trabajar deja de descansar
  stopFishing(world, eid, [], null);    // y de pescar
  const ms = Math.round(dnd.workMs(w.ms, dnd.ranks(Actor.stats[eid], w.skill)) * (tool.toolSlow ?? 1)); // herramienta improvisada: más lento
  addComponent(world, eid, Working);
  Working.x[eid] = x;
  Working.y[eid] = y;
  Working.until[eid] = now + ms;
  Working.search[eid] = !!w.search;
  Working.recipe[eid] = w.recipe ?? null;
  world.dirty.add(eid); // los que lo ven reciben `work` (el tile trabajado parpadea)
  world.dirtySelf.add(eid);
  // Derribar lo de otro hace ruido: lo oyen los testigos (y destella la casilla).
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
      tire(world, eid, dnd.workMs(w.ms, dnd.ranks(Actor.stats[eid], w.skill)) / 1000 / FATIGUE.workSecs, events);
      events.push(...search(world, eid, x, y));
      continue;
    }
    if (w.recipe) { // fabricar (industria): game.js aplica lo que devuelve (crafted)
      events.push(...finishCraft(world, eid, w.recipe, x, y, tool));
      continue;
    }
    const s = Actor.stats[eid], bonus = dnd.skillBonus(s, gear(world, eid), w.skill) + (tool.toolBonus ?? 0);
    const roll = dnd.d20(), ok = roll + bonus >= w.dc;
    trainSkill(world, eid, w.skill, dnd.rollXp(w.dc - bonus, ok), events);
    tire(world, eid, dnd.workMs(w.ms, dnd.ranks(s, w.skill)) / 1000 / FATIGUE.workSecs, events); // trabajar cansa
    const tile = workName(w, x, y), check = { roll, bonus, dc: w.dc };
    if (w.corpse) { // despiece: siempre consume el cadáver; si falla, la mitad de la carne y nada de cuero
      const c = CREATURES[ITEMS[w.corpse.base].kind], b = BUTCHER[c.size];
      events.push({
        type: 'butcher', a: eid, aName: label(world, eid), tile, ok, ...check, pile: pileAt(world, x, y), corpseId: w.corpse.id,
        px: Position.x[eid], py: Position.y[eid],
        yields: { [c.meatItem ?? 'carne']: ok ? c.meat : Math.floor(c.meat / 2), piel: ok ? (c.hide ?? b.hide) : 0, hueso: c.bone ?? b.bone, pluma: c.feathers ?? 0 },
      });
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
      type: 'harvest', a: eid, aName: label(world, eid), verb: w.verb, tile, x, y, ...check, siege: !!w.siege, at: [x, y],
      item: Array.isArray(w.item) ? weighted(w.item) : w.item, qty: w.qty, into: spent ? w.into : null, px: Position.x[eid], py: Position.y[eid],
      ...(spent && w.regrow && !w.siege ? { regrow: { from: tileAt(x, y), ms: w.regrow } } : {}), // rebrote (game.js, regrowth)
    });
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

// Inspección terminada de (x, y): descubre a quien esté oculto ahí y busca carnada. Sale un critter de su lista
// (forageList: por tile u orilla) o nada; si sale, d20 + Buscar contra su CD (XP antigrind). Lo encontrado lo da
// game.js (evento `forage` con `item`; `at` = casilla del destello).
function search(world, eid, x, y) {
  const events = [], tile = TILES[tileAt(x, y)].name, at = [x, y];
  const o = world.occupancy.get(key(x, y));
  if (o !== undefined && o !== eid && hasComponent(world, o, Hidden) && !world.spotted.get(o)?.has(eid)) {
    world.spotted.get(o)?.add(eid);
    world.dirty.add(o);
    world.dirtySelf.add(o);
    events.push({ type: 'spotted', a: eid, b: o, aName: label(world, eid), bName: label(world, o), private: true });
  }
  const pick = weighted(forageList(tileAt, x, y));
  if (!pick) {
    events.unshift({ type: 'forage', a: eid, tile, item: null, at, private: true });
    return events;
  }
  const dc = BAIT[pick]?.dc ?? FIND[pick], bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), 'buscar'), roll = dnd.d20(), ok = roll + bonus >= dc;
  trainSkill(world, eid, 'buscar', dnd.rollXp(dc - bonus, ok), events);
  events.unshift({ type: 'forage', a: eid, tile, item: ok ? pick : null, missed: ok ? null : pick, live: !!BAIT[pick], roll, bonus, dc, at, private: true });
  return events;
}

// Atrapar con las manos el critter de la casilla vecina (x, y) (chocando contra él sin modo combate, ver bump):
// d20 + Pesca contra su CA de toque. Gasta el asalto y cansa. Si sale, evento `catch` (game.js lo quita del mundo y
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
  const dc = info.ac.touch, bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), 'pescador');
  const roll = dnd.d20(), ok = roll + bonus >= dc;
  trainSkill(world, eid, 'pescador', dnd.rollXp(dc - bonus, ok), events);
  tire(world, eid, FATIGUE.catch, events);
  events.unshift({ type: ok ? 'catch' : 'catchFail', a: eid, b: c, aName: label(world, eid), bName: label(world, c), item: info.bait, roll, bonus, dc });
  if (!ok) { // se asusta: huye de quien quiso atraparlo (regla huir de BEHAVIOR)
    Creature.lastHit[c] = now;
    Creature.lastHitBy[c] = eid;
    Creature.nextThink[c] = 0;
  }
  return events;
}

// Leer la zona (tecla X): bioma y agua cercana siempre; con Supervivencia contra SURVEY_DC, además cuánto queda de
// cada especie del bioma (ecología del área: pop(cx, cy), la pasa game.js) y qué carnada se encuentra aquí. Gasta
// el asalto y cansa un poco. Devuelve los eventos o un texto de error.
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
  let life = [], bait = [];
  if (ok) {
    const a = b == null ? null : pop(Math.floor(x / CHUNK), Math.floor(y / CHUNK));
    const fish = [...wetBiomes].flatMap((wb) => FISH[wb] ?? []).filter((r) => CREATURES[r.kind].waters.some((t) => ids.has(t)));
    const rows = [...(FAUNA[b] ?? []), ...(CRITTERS[b] ?? []), ...fish].filter((r) => !r.near || nearTile(x, y, r.near, SURVEY_R));
    life = [...new Set(rows.map((r) => r.kind))].filter((k) => a?.K[k])
      .map((k) => [CREATURES[k].name, abundance(a.n[k] / a.K[k])]);
    bait = [...new Set(forageList(tileAt, x, y).map(([k]) => k).filter((k) => BAIT[k]))].map((k) => BAIT[k].plural);
  }
  events.unshift({
    type: 'survey', a: eid, biome: b == null ? null : BIOME_NAMES[b], waters: [...waters], ok, roll, bonus, dc: SURVEY_DC, life, bait, private: true,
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

// Pica: d20 + Pesca + bono de la caña contra el fishDc del pez (XP antigrind). La carnada se gasta salga o no (game.js
// la descuenta). Si sale, `fishCatch` (game.js quita el pez y da su cadáver, el pez entero); si no, `fishLost` y huye.
function bite(world, eid, f, now) {
  const events = [], info = CREATURES[Creature.kind[f]], rod = bestTool(Inventory.items[eid], 'cana') ?? {};
  const bonus = dnd.skillBonus(Actor.stats[eid], gear(world, eid), 'pescador') + (rod.toolBonus ?? 0);
  const roll = dnd.d20(), ok = roll + bonus >= info.fishDc, bait = Fishing.bait[eid];
  trainSkill(world, eid, 'pescador', dnd.rollXp(info.fishDc - bonus, ok), events);
  stopFishing(world, eid, events, null);
  events.unshift({
    type: ok ? 'fishCatch' : 'fishLost', a: eid, b: f, aName: label(world, eid), bName: label(world, f), bait,
    item: `cadaver_${Creature.kind[f]}`, roll, bonus, dc: info.fishDc,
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

// Lo que atrapó la trampa `kind` (tile N/H, TRAPS) tendida `minutes` minutos en (x, y) sobre el agua `under`: cada
// `everyMin` minutos (hasta `max`) cae algo con `chance`. La nasa, bichos de su agua; la red, peces del bioma que viven
// en esa agua, sacados de la ecología del área (pop, como faunaSystem): no más de los que hay. No toca la DB: devuelve
// { got: {objeto: cantidad}, kills: [especies], cx, cy } y game.js da los objetos y descuenta los peces.
export function trapHaul(kind, under, x, y, minutes, pop) {
  const t = TRAPS[kind], cx = Math.floor(x / CHUNK), cy = Math.floor(y / CHUNK), got = {}, kills = [];
  let rows = SEA.has(under) ? t.sea : t.fresh, left = null;
  if (t.fish) {
    const area = pop(cx, cy);
    left = Object.fromEntries((FISH[biomeAt(x, y)] ?? []).filter((r) => CREATURES[r.kind].waters.includes(under))
      .map((r) => [r.kind, Math.floor(area.n[r.kind] ?? 0)]));
  }
  for (let i = Math.min(t.max, Math.floor(minutes / t.everyMin)); i > 0; i--) {
    if (Math.random() >= t.chance) continue;
    if (left) rows = Object.entries(left).filter(([, n]) => n > 0); // sorteo por cuántos quedan de cada especie
    const k = rows?.length ? weighted(rows) : null;
    if (!k) continue;
    const base = left ? `cadaver_${k}` : k;
    if (left) {
      left[k]--;
      kills.push(k);
    }
    got[base] = (got[base] ?? 0) + 1;
  }
  return { got, kills, cx, cy };
}

// ---------- Supervivencia: fabricar y descansar ----------
// ¿Hay donde descansar (tile con `rest`: fogata encendida o cama) a ≤ REST_R casillas de (x, y)?
export function nearRest(x, y) {
  for (let dy = -REST_R; dy <= REST_R; dy++) {
    for (let dx = -REST_R; dx <= REST_R; dx++) if (TILES[tileAt(x + dx, y + dy)]?.rest) return true;
  }
  return false;
}

// ¿Hay una fogata encendida (tile F) a ≤ REST_R casillas de (x, y)? (cocinar)
export function nearFire(x, y) {
  for (let dy = -REST_R; dy <= REST_R; dy++) {
    for (let dx = -REST_R; dx <= REST_R; dx++) if (tileAt(x + dx, y + dy) === 'F') return true;
  }
  return false;
}

// Descansar junto a una fogata (tecla z): la curación natural va REST_MULT veces más rápido (regenSystem).
// Devuelve el evento `restStart`/`restStop` o un texto de error.
export function toggleRest(world, eid) {
  if (hasComponent(world, eid, Resting)) {
    const events = [];
    stopRest(world, eid, events);
    return events[0];
  }
  if (hasComponent(world, eid, Running)) return 'Estás corriendo: pulsa R para parar.';
  if (!nearRest(Position.x[eid], Position.y[eid])) return `Necesitas una fogata encendida o una cama a ${REST_R} casillas o menos para descansar.`;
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
      if (chest?.length) out.push({ items: chest, chest: key(x, y), x, y });
    }
  }
  return out;
}
const nearItems = (world, eid) => craftSources(world, eid).flatMap((src) => src.items);
// La herramienta para el trabajo w: la del inventario (oficios) o también la que haya cerca (fabricar); {} si no pide.
const toolFor = (world, eid, w) => (!w.tool ? {} : bestTool(w.recipe ? nearItems(world, eid) : Inventory.items[eid], w.tool));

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
  if (r.rank && dnd.ranks(Actor.stats[eid], r.skill) < r.rank) return `Necesitas ${SKILLS[r.skill].name} ${r.rank} para ${r.name.toLowerCase()}.`;
  const missing = Object.entries(r.needs).filter(([base, n]) => count(items, base) < n);
  if (missing.length) return `Te falta: ${missing.map(([base, n]) => needName(base, n - count(items, base))).join(', ')}.`;
  if (r.fire && !nearFire(px, py)) return `Necesitas una fogata encendida a ${REST_R} casillas o menos para ${r.name.toLowerCase()}.`;
  if (r.station && !stationNear(px, py, r.station)) return `Necesitas estar junto a: ${r.station.map((id) => TILES[id].name).join(' o ')}.`;
  if (r.place) {
    const t = tileAt(x, y);
    const ok = r.on ? r.on.includes(t) && !isOccupied(world, x, y)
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
  const at = r.place ? { x, y } : st ?? { x: Position.x[eid], y: Position.y[eid] };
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
  tire(world, eid, dnd.workMs(r.ms ?? dnd.ROUND_MS, dnd.ranks(s, r.skill)) / 1000 / FATIGUE.workSecs, events); // fabricar cansa
  const check = { roll, bonus, dc: r.dc, key, name: r.name, at: [x, y] };
  if (!ok) {
    events.unshift({ type: 'craftFail', a: eid, ...check, lost: r.lose ?? null, spend: r.lose ?? {}, private: true });
    return events;
  }
  events.unshift({
    type: 'craft', a: eid, aName: label(world, eid), ...check, spend: r.needs,
    item: r.item ?? null, qty: r.item ? r.qty ?? ITEMS[r.item].stack ?? 1 : 0,
    place: r.place ? { x, y, id: r.place } : null, placed: r.place ? TILES[r.place].name : null, art: TILES[r.place]?.art ?? 'una', trap: !!TILES[r.place]?.trap, fire: r.place === 'F', verb: r.verb ?? 'fabricar',
  });
  return events;
}

// ---------- Visión ----------
// world.vision guarda por eid el Set de casillas visibles (clave y*width+x). Solo se calcula para
// jugadores, al moverse o entrar (las criaturas usan la simetría: sees(jugador, criatura)).
export function updateVision(world, eid) {
  const visible = new Set(), w = gameMap.width;
  computeFov(Position.x[eid], Position.y[eid], FOV_RADIUS, isOpaque, (x, y) => {
    if (inBounds(x, y)) visible.add(y * w + x);
  });
  world.vision.set(eid, visible);
}

// ¿a ve a b? (el FOV es simétrico: equivale a que b vea a a).
export function sees(world, a, b) {
  if (Math.max(Math.abs(Position.x[a] - Position.x[b]), Math.abs(Position.y[a] - Position.y[b])) > FOV_RADIUS) return false;
  return world.vision.get(a)?.has(Position.y[b] * gameMap.width + Position.x[b]) ?? false;
}
