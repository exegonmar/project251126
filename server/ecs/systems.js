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
import { query, addEntity, removeEntity, addComponent, removeComponent, hasComponent, entityExists } from 'bitecs';
import {
  Position, Player, MoveIntent, Collider, Net, Look, Actor, Inventory, CombatMode,
  Creature, AttackIntent, Dying, Ghost, Pile, Sneaking, Hidden, Running, Working, Resting,
} from './components.js';
import { world as gameMap, isWalkable, isOpaque, inBounds, tileAt } from '../world/map.js';
import { TILES } from '../world/tiles.js';
import { computeFov, line } from '../../public/fov.js';
import { ITEMS, equipped, itemName, hasTool, weightOf } from '../rules/items.js';
import { loadOf, FATIGUE, fatigueState, conFactor } from '../rules/load.js';
import { CREATURES } from '../rules/creatures.js';
import * as dnd from '../rules/dnd.js';
import { SNEAK_RANGE, STUDY_ROUNDS, WINDED_ROUNDS, RUN_XP } from '../rules/progression.js';
import { RECIPES, REST_R, REST_MULT } from '../rules/recipes.js';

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

// Casilla caminable y libre más cercana a (x, y) (anillos crecientes), o null.
export function freeTileNear(world, x, y, maxR = 12) {
  for (let r = 0; r <= maxR; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (isWalkable(x + dx, y + dy) && !isOccupied(world, x + dx, y + dy)) return { x: x + dx, y: y + dy };
      }
    }
  }
  return null;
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
  occupy(world, eid);
  return eid;
}

// Jugador: stats de dnd.js, items del inventario. Un fantasma no ocupa casilla.
export function spawnPlayer(world, user, x, y, stats, items) {
  const eid = spawnEntity(world, x, y, { glyph: '@', color: '#fff', name: user.username });
  addComponent(world, eid, Player);
  Player.userId[eid] = user.id;
  Player.name[eid] = user.username;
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
function updatePileLook(world, eid) {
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
export function profile(world, eid) {
  const s = Actor.stats[eid];
  return hasComponent(world, eid, Creature)
    ? dnd.creatureProfile(CREATURES[s.kind])
    : dnd.characterProfile(s, gear(world, eid));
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
  const s = Actor.stats[eid], title = dnd.title(s), feats = dnd.featsOf(s);
  fn();
  const after = dnd.featsOf(s);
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

// Agotamiento de un jugador (la única entrada, como trainSkill): amount > 0 cansa (× factor de Con), < 0
// recupera. Al cambiar de estado avisa (`fatigue`) y aplica sus efectos: fatigado no corre; exhausto no trabaja.
export function tire(world, eid, amount, events) {
  if (!isPlayer(world, eid) || hasComponent(world, eid, Ghost) || !amount) return;
  const s = Actor.stats[eid];
  setFatigue(world, eid, (s.fatigue ?? 0) + (amount > 0 ? amount * conFactor(dnd.mod(s.ab.con)) : amount), events);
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
function trainCompetence(world, eid, key, events) {
  if (!key) return;
  if (dnd.practiceCompetence(Actor.stats[eid], key)) events.push({ type: 'competence', a: eid, key, private: true });
  world.dirtySelf.add(eid);
}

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
  for (const C of [Collider, Dying, AttackIntent, MoveIntent, CombatMode, Sneaking, Running, Working, Resting]) removeComponent(world, eid, C);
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
  const atk = p.atk + (unseen ? 2 : 0), ac = flat ? q.flat : q.ac;
  const roll = dnd.d20(), total = roll + atk;
  const hit = roll === 20 || (roll !== 1 && total >= ac); // 20 natural siempre impacta, 1 siempre falla
  let crit = false, dmg = 0;
  if (hit) {
    crit = roll >= p.crit[0] && dnd.d20() + atk >= ac; // amenaza + tirada de confirmación
    for (let i = 0; i < (crit ? p.crit[1] : 1); i++) dmg += Math.max(1, dnd.roll(p.dmg));
  }
  // Ataque furtivo: jugador contra un objetivo desprevenido o flanqueado (a distancia, cerca y sin flanqueo).
  // Los dados extra no se multiplican por crítico (D&D 3.5).
  const ranged = !!extra.ranged, sa = Actor.stats[a];
  const sneakOk = isPlayer(world, a) && (flat || (!ranged && flanked(world, a, b))) && (!ranged || dist(a, b) <= SNEAK_RANGE);
  const sneak = hit && sneakOk ? dnd.sneakDice(sa) : 0;
  const sneakDmg = sneak ? dnd.roll(`${sneak}d6`) : 0;
  dmg += sneakDmg;
  const deadly = hit && !ranged && unseen && studied && isPlayer(world, a) && dnd.hasFeat(sa, 'golpe_mortal');
  Actor.nextAttack[a] = now + dnd.ROUND_MS;
  Actor.lastFight[a] = Actor.lastFight[b] = now;
  tire(world, a, FATIGUE.attack, events); // pelear cansa: atacar y, la mitad, defenderse
  tire(world, b, FATIGUE.defend, events);
  if (hasComponent(world, b, Creature) && Creature.target[b] < 0) Creature.target[b] = a; // se defiende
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
    trainCompetence(world, b, q.missing.armor, events);   // recibir ataques entrena armadura y escudo
    trainCompetence(world, b, q.missing.shield, events);
  }
  if (hit) damage(world, b, dmg, a, now, events, sneak ? 'apunalar' : p.skill);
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
  const fx = { ranged: shot.mode, path, glyph: look.glyph, color: look.color };
  Actor.nextAttack[a] = now + dnd.ROUND_MS;
  if (b < 0) {
    events.push({ type: 'missile', a, weapon: shot.weapon.name, ...fx });
    return { events, land, broke: false };
  }
  const p = dnd.rangedProfile(Actor.stats[a], gear(world, a), shot.weapon, shot.mode, dist(a, b));
  // Disparar a alguien trabado en cuerpo a cuerpo con otro: −4 (D&D 3.5).
  const engaged = [...world.occupancy.values()].some((o) => o !== a && o !== b && targetable(world, o) && dist(o, b) <= 1);
  if (engaged) p.atk -= 4;
  const ev = attack(world, a, b, now, events, p, fx);
  // Al impactar, la munición disparada se rompe la mitad de las veces; lo arrojado se conserva.
  return { events, land, broke: ev.hit && shot.mode === 'fire' && Math.random() < 0.5 };
}

// Choque: si corresponde, convierte el movimiento en ataque.
function bump(world, a, b, events) {
  if (!hasComponent(world, b, Actor)) return;
  if (hasComponent(world, a, Creature)) {
    if (Creature.target[a] !== b) return;
  } else if (!hasComponent(world, a, CombatMode) || hasComponent(world, a, Running)) {
    events.push({ type: 'peaceful', a, running: hasComponent(world, a, Running), private: true }); // corriendo no se ataca
    return;
  }
  if (!hasComponent(world, a, AttackIntent)) {
    addComponent(world, a, AttackIntent);
    AttackIntent.target[a] = b;
  }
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
  if (hasComponent(world, eid, Dying) || !isWalkable(nx, ny)) return false;
  const blocker = world.occupancy.get(key(nx, ny));
  if (!hasComponent(world, eid, Ghost) && blocker !== undefined && blocker !== eid) {
    if (actor) bump(world, eid, blocker, events);
    return false;
  }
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
    const ms = msPerStep(world, eid);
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
    if (now < Actor.nextAttack[a]) continue; // queda en cola hasta el próximo asalto
    removeComponent(world, a, AttackIntent);
    ready.push({ a, b, init: dnd.d20() + profile(world, a).init });
  }
  ready.sort((x, y) => y.init - x.init);
  for (const { a, b } of ready) {
    if (canAct(world, a) && targetable(world, b)) attack(world, a, b, now, events); // pudo caer en este tick
  }
  return events;
}

// IA de criaturas: persigue al jugador más cercano que la ve (FOV simétrico: si el jugador la ve,
// ella lo ve), ataca si está adyacente y si no, deambula.
export function aiSystem(world, now) {
  const players = query(world, [Player, Actor]);
  for (const c of query(world, [Creature, Actor, Position])) {
    if (!canAct(world, c)) continue;
    const info = CREATURES[Creature.kind[c]];
    const valid = (p) => isPlayer(world, p) && targetable(world, p) && dist(c, p) <= info.perception && perceives(world, c, p);
    let t = Creature.target[c];
    if (t >= 0 && !(entityExists(world, t) && valid(t))) t = -1;
    if (t < 0 && info.aggressive) {
      let best = Infinity;
      for (const p of players) if (dist(c, p) < best && valid(p)) [t, best] = [p, dist(c, p)];
    }
    Creature.target[c] = t;
    // Corre si su presa corre y está a más de 2 casillas (y le queda aliento); si no, camina.
    const run = t >= 0 && hasComponent(world, t, Running) && dist(c, t) > 2 && now >= Actor.windedUntil[c];
    if (run !== hasComponent(world, c, Running)) {
      (run ? addComponent : removeComponent)(world, c, Running);
      world.dirty.add(c);
    }
    if (hasComponent(world, c, MoveIntent) || hasComponent(world, c, AttackIntent)) continue;
    if (t >= 0) {
      if (dist(c, t) <= 1) {
        addComponent(world, c, AttackIntent);
        AttackIntent.target[c] = t;
      } else {
        chase(world, c);
      }
    } else if (now >= Creature.nextWander[c]) {
      Creature.nextWander[c] = now + 1000 + Math.random() * 3000;
      step(world, c, Math.floor(Math.random() * 3) - 1, Math.floor(Math.random() * 3) - 1);
    }
  }
}

// Paso de persecución hacia el objetivo de la criatura (si sigue lejos).
function chase(world, c) {
  const t = Creature.target[c];
  if (t < 0 || !entityExists(world, t) || dist(c, t) <= 1) return;
  step(world, c, Math.sign(Position.x[t] - Position.x[c]), Math.sign(Position.y[t] - Position.y[c]));
}

// Paso codicioso hacia (dx, dy); si está bloqueado prueba las direcciones vecinas.
function step(world, eid, dx, dy) {
  const cands = [[dx, dy], [dx, 0], [0, dy]];
  if (!dx) cands.push([1, dy], [-1, dy]);
  if (!dy) cands.push([dx, 1], [dx, -1]);
  for (const [sx, sy] of cands) {
    if (!sx && !sy) continue;
    const nx = Position.x[eid] + sx, ny = Position.y[eid] + sy;
    if (isWalkable(nx, ny) && !isOccupied(world, nx, ny)) {
      enqueueMove(world, eid, sx, sy);
      return;
    }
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
    if (resting && !nearFire(Position.x[eid], Position.y[eid])) { // la fogata se apagó
      removeComponent(world, eid, Resting);
      world.dirty.add(eid);
      world.dirtySelf.add(eid);
      events.push({ type: 'restStop', a: eid, fireOut: true, private: true });
    }
    const every = hasComponent(world, eid, Resting) ? dnd.REGEN_MS / REST_MULT : dnd.REGEN_MS;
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
const inView = (world, o, p) => (world.vision.has(o) ? sees(world, o, p) : sees(world, p, o));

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
    const cover = covered(eid) ? 0 : -10;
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
const workOf = (x, y) => TILES[tileAt(x, y)]?.work;

// Empieza a trabajar el tile adyacente (x, y): tala, pica… (tecla c). Dura dnd.workMs según el rango del
// oficio; moverse o pelear lo interrumpe (stopWork). Devuelve el evento `workStart` o un texto de error.
export function startWork(world, eid, x, y, now) {
  const w = workOf(x, y);
  if (!w) return 'Ahí no hay nada que trabajar (árboles, rocas, montaña).';
  if (!hasTool(Inventory.items[eid], w.tool)) return `Necesitas un ${w.tool} para ${w.verb}.`;
  if (hasComponent(world, eid, Running)) return 'Estás corriendo: pulsa R para parar.';
  if (fatigueState(Actor.stats[eid]) === 2) return 'Estás exhausto: no puedes trabajar. Descansa junto a una fogata (z).';
  if (hasComponent(world, eid, MoveIntent)) removeComponent(world, eid, MoveIntent);
  removeComponent(world, eid, Resting); // trabajar deja de descansar
  const ms = dnd.workMs(w.ms, dnd.ranks(Actor.stats[eid], w.skill));
  addComponent(world, eid, Working);
  Working.x[eid] = x;
  Working.y[eid] = y;
  Working.until[eid] = now + ms;
  world.dirty.add(eid); // los que lo ven reciben `work` (el tile trabajado parpadea)
  world.dirtySelf.add(eid);
  return { type: 'workStart', a: eid, verb: w.verb, tile: TILES[tileAt(x, y)].name, secs: Math.round(ms / 100) / 10, private: true };
}

// Interrumpe el trabajo (si trabajaba).
function stopWork(world, eid, events) {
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
    const x = Working.x[eid], y = Working.y[eid], w = workOf(x, y);
    if (!canAct(world, eid) || !w || !hasTool(Inventory.items[eid], w.tool)) continue;
    const s = Actor.stats[eid], bonus = dnd.skillBonus(s, gear(world, eid), w.skill);
    const roll = dnd.d20(), ok = roll + bonus >= w.dc;
    trainSkill(world, eid, w.skill, dnd.rollXp(w.dc - bonus, ok), events);
    tire(world, eid, dnd.workMs(w.ms, dnd.ranks(s, w.skill)) / 1000 / FATIGUE.workSecs, events); // trabajar cansa
    const tile = TILES[tileAt(x, y)].name, check = { roll, bonus, dc: w.dc };
    if (!ok) {
      events.push({ type: 'workFail', a: eid, verb: w.verb, tile, ...check, private: true });
      continue;
    }
    const spent = !w.left || Math.random() < 1 / w.left;
    events.push({
      type: 'harvest', a: eid, aName: label(world, eid), verb: w.verb, tile, x, y, ...check,
      item: w.item, qty: w.qty, into: spent ? w.into : null, px: Position.x[eid], py: Position.y[eid],
    });
  }
  return events;
}

// ---------- Supervivencia: fabricar y descansar ----------
// ¿Hay una fogata encendida (tile F) a ≤ REST_R casillas de (x, y)?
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
  if (!nearFire(Position.x[eid], Position.y[eid])) return `Necesitas una fogata encendida a ${REST_R} casillas o menos para descansar.`;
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

// Cuántas unidades de `base` lleva en el inventario.
const count = (items, base) => items.reduce((n, i) => n + (i.base === base ? i.qty : 0), 0);

// Fabricar la receta `key` (RECIPES); (x, y) = casilla vecina donde colocar si la receta tiene `place`.
// Tira d20 + habilidad contra la CD (XP antigrind con rollXp) y gasta 1 asalto. No toca la DB ni el
// inventario: devuelve { events, spend: {objeto: cantidad}, item?, place?: {x, y, id} } y game.js lo aplica.
// Si no se puede, devuelve un texto de error.
export function craft(world, eid, key, x, y, now) {
  const r = RECIPES[key], items = Inventory.items[eid];
  const missing = Object.entries(r.needs).filter(([base, n]) => count(items, base) < n);
  if (missing.length) return `Te falta: ${missing.map(([base, n]) => itemName(base, n - count(items, base))).join(', ')}.`;
  if (now < Actor.nextAttack[eid]) return 'Todavía te estás recuperando de tu última acción.';
  if (hasComponent(world, eid, Running)) return 'Estás corriendo: pulsa R para parar.';
  if (r.place) {
    const t = tileAt(x, y);
    const ok = r.on ? r.on.includes(t)
      : (isWalkable(x, y) || t === 'e') && !isOccupied(world, x, y) && pileAt(world, x, y) === undefined;
    if (!ok) return r.on ? `Ahí no hay nada que ${r.name.toLowerCase()}.` : 'Ahí no cabe: elige una casilla libre, sin objetos.';
  }
  Actor.nextAttack[eid] = now + dnd.ROUND_MS;
  const s = Actor.stats[eid], bonus = dnd.skillBonus(s, gear(world, eid), r.skill);
  const roll = dnd.d20(), ok = roll + bonus >= r.dc, events = [];
  trainSkill(world, eid, r.skill, dnd.rollXp(r.dc - bonus, ok), events);
  const check = { roll, bonus, dc: r.dc, key, name: r.name };
  if (!ok) {
    events.unshift({ type: 'craftFail', a: eid, ...check, lost: r.lose ?? null, private: true });
    return { events, spend: r.lose ?? {} };
  }
  events.unshift({ type: 'craft', a: eid, aName: label(world, eid), ...check, item: r.item ?? null, placed: r.place ? TILES[r.place].name : null });
  return { events, spend: r.needs, item: r.item, place: r.place ? { x, y, id: r.place } : null };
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
