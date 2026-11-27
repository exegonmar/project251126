// Sistemas ECS: toda la lógica de juego. Los sistemas no envían nada por red ni escriben en la DB:
// devuelven eventos con datos ({type, a, b, …}) que game.js reparte (texto en messages.js) y persiste.
//
// Estado extra del mundo (createWorld en game.js):
//   occupancy  Map "x,y" → eid con Collider        vision  Map eid → Set de casillas visibles
//   piles      Map "x,y" → eid del montón          nextNetId  contador de Net.id
//   dirty      Set de eids cuyo aspecto cambió (se reenvían a quien los ve)
//   dirtySelf  Set de jugadores cuya hoja/inventario cambió (se les manda `self`)
import { query, addEntity, removeEntity, addComponent, removeComponent, hasComponent, entityExists } from 'bitecs';
import {
  Position, Player, MoveIntent, Collider, Net, Look, Actor, Inventory, CombatMode,
  Creature, AttackIntent, Dying, Ghost, Pile,
} from './components.js';
import { world as gameMap, isWalkable, isOpaque, inBounds } from '../world/map.js';
import { computeFov } from '../../public/fov.js';
import { ITEMS, equipped } from '../rules/items.js';
import { CREATURES } from '../rules/creatures.js';
import * as dnd from '../rules/dnd.js';
import { titleOf } from '../rules/titles.js';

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
  world.dirty.delete(eid);
  world.dirtySelf.delete(eid);
  removeEntity(world, eid);
}

function addActor(world, eid, stats) {
  addComponent(world, eid, Actor);
  Actor.stats[eid] = stats;
  Actor.nextMove[eid] = Actor.nextAttack[eid] = Actor.lastFight[eid] = 0;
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
  const items = Pile.items[eid], top = ITEMS[items[items.length - 1].base];
  Look.glyph[eid] = top.glyph;
  Look.color[eid] = items.length > 1 ? '#fff' : top.color; // blanco = varios objetos
  Look.name[eid] = items.length > 1 ? `${items.length} objetos` : top.name;
  world.dirty.add(eid);
}

export const pileAt = (world, x, y) => world.piles.get(key(x, y));

// Agrega objetos [{id, base}] al montón de (x, y) (lo crea si no hay).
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
    : dnd.characterProfile(s, equipped(Inventory.items[eid]));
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
  world.dirty.add(eid);
}

// Ejecuta fn y, si cambió el título del jugador (característica más alta o tramo de 5 niveles), lo avisa.
function watchTitle(eid, events, fn) {
  const s = Actor.stats[eid], before = titleOf(s, dnd.level(s));
  fn();
  const after = titleOf(s, dnd.level(s));
  if (after !== before) events.push({ type: 'title', a: eid, title: after, private: true });
}

// Práctica de una característica (solo jugadores).
function train(world, eid, ab, events) {
  watchTitle(eid, events, () => {
    const v = dnd.practice(Actor.stats[eid], ab);
    if (v) events.push({ type: 'practice', a: eid, ab, value: v, private: true });
  });
  world.dirtySelf.add(eid);
}

// Práctica de una competencia que le falta (usar equipo sin competencia). Solo jugadores.
function trainCompetence(world, eid, key, events) {
  if (!key) return;
  if (dnd.practiceCompetence(Actor.stats[eid], key)) events.push({ type: 'competence', a: eid, key, private: true });
  world.dirtySelf.add(eid);
}

// Suma XP y emite las subidas de nivel.
export function grantXp(world, eid, xp, events) {
  if (xp <= 0) return;
  events.push({ type: 'xp', a: eid, xp, private: true });
  watchTitle(eid, events, () => {
    for (const up of dnd.gainXp(Actor.stats[eid], xp)) events.push({ type: 'level', a: eid, ...up, private: true });
  });
  world.dirtySelf.add(eid);
}

// Jugador muerto → fantasma: suelta todo en el suelo y deja de ocupar casilla.
function makeGhost(world, eid, ev) {
  const items = Inventory.items[eid];
  Inventory.items[eid] = [];
  ev.dropped = items.map((i) => i.id);
  ev.x = Position.x[eid];
  ev.y = Position.y[eid];
  addToPile(world, ev.x, ev.y, items.map(({ id, base }) => ({ id, base })));
  vacate(world, eid);
  for (const C of [Collider, Dying, AttackIntent, MoveIntent, CombatMode]) removeComponent(world, eid, C);
  addComponent(world, eid, Ghost);
  Actor.stats[eid].ghost = true;
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
}

// killer = eid del que dio el golpe final o -1 (se desangró).
function kill(world, b, killer, events) {
  const creature = hasComponent(world, b, Creature);
  const ev = { type: 'death', a: killer, b, aName: killer >= 0 ? label(world, killer) : null, bName: label(world, b), creature };
  events.push(ev);
  if (!creature) makeGhost(world, b, ev); // las criaturas las borra game.js (avisa a los clientes)
  if (killer >= 0 && entityExists(world, killer) && isPlayer(world, killer) && !hasComponent(world, killer, Ghost)) {
    const s = Actor.stats[b];
    const cr = creature ? CREATURES[s.kind].cr : dnd.level(s);
    grantXp(world, killer, dnd.xpForKill(dnd.level(Actor.stats[killer]), cr), events);
  }
}

function damage(world, b, dmg, killer, now, events) {
  const s = Actor.stats[b];
  s.hp -= dmg;
  if (isPlayer(world, b)) world.dirtySelf.add(b);
  if (hasComponent(world, b, Creature)) {
    if (s.hp <= 0) kill(world, b, killer, events);
    return;
  }
  if (s.hp <= -10) return kill(world, b, killer, events);
  if (s.hp > 0) return;
  if (hasComponent(world, b, Dying)) {
    Dying.stable[b] = false; // un golpe a un estabilizado lo vuelve a desangrar
  } else {
    setDying(world, b, now);
    events.push({ type: 'down', b, bName: label(world, b), hp: s.hp });
  }
}

function attack(world, a, b, now, events) {
  const p = profile(world, a), q = profile(world, b);
  const roll = dnd.d20(), total = roll + p.atk;
  const hit = roll === 20 || (roll !== 1 && total >= q.ac); // 20 natural siempre impacta, 1 siempre falla
  let crit = false, dmg = 0;
  if (hit) {
    crit = roll >= p.crit[0] && dnd.d20() + p.atk >= q.ac; // amenaza + tirada de confirmación
    for (let i = 0; i < (crit ? p.crit[1] : 1); i++) dmg += Math.max(1, dnd.roll(p.dmg));
  }
  Actor.nextAttack[a] = now + dnd.ROUND_MS;
  Actor.lastFight[a] = Actor.lastFight[b] = now;
  if (hasComponent(world, b, Creature) && Creature.target[b] < 0) Creature.target[b] = a; // se defiende
  const ev = {
    type: 'attack', a, b, aName: label(world, a), bName: label(world, b), weapon: p.weapon, verb: p.verb,
    roll, bonus: p.atk, total, ac: q.ac, hit, crit, dmg,
  };
  events.push(ev);
  if (isPlayer(world, a)) {
    if (hit) train(world, a, 'fue', events);
    trainCompetence(world, a, p.missing.weapon, events);  // atacar entrena el arma
  }
  if (isPlayer(world, b)) {
    train(world, b, hit ? 'con' : 'des', events);
    trainCompetence(world, b, q.missing.armor, events);   // recibir ataques entrena armadura y escudo
    trainCompetence(world, b, q.missing.shield, events);
  }
  if (hit) damage(world, b, dmg, a, now, events);
  ev.hp = Actor.stats[b].hp;
  ev.hpMax = hasComponent(world, b, Creature) ? Actor.stats[b].hpMax : dnd.hpMax(Actor.stats[b]);
}

// Choque: si corresponde, convierte el movimiento en ataque.
function bump(world, a, b, events) {
  if (!hasComponent(world, b, Actor)) return;
  if (hasComponent(world, a, Creature)) {
    if (Creature.target[a] !== b) return;
  } else if (!hasComponent(world, a, CombatMode)) {
    events.push({ type: 'peaceful', a, private: true });
    return;
  }
  if (!hasComponent(world, a, AttackIntent)) {
    addComponent(world, a, AttackIntent);
    AttackIntent.target[a] = b;
  }
}

// ---------- Sistemas ----------
// Aplica intenciones de movimiento respetando la velocidad (Actor.nextMove) y las colisiones.
// Una intención que todavía no puede ejecutarse queda en cola (1 como máximo).
// Devuelve { moved: eids que se movieron, events }.
export function movementSystem(world, now) {
  const moved = [], events = [];
  for (const eid of query(world, [Position, MoveIntent])) {
    const actor = hasComponent(world, eid, Actor);
    if (actor && now < Actor.nextMove[eid]) continue;
    const nx = Position.x[eid] + MoveIntent.dx[eid];
    const ny = Position.y[eid] + MoveIntent.dy[eid];
    removeComponent(world, eid, MoveIntent);
    if (hasComponent(world, eid, Dying) || !isWalkable(nx, ny)) continue;

    const ghost = hasComponent(world, eid, Ghost);
    const blocker = world.occupancy.get(key(nx, ny));
    if (!ghost && blocker !== undefined && blocker !== eid) {
      if (actor) bump(world, eid, blocker, events);
      continue;
    }
    const solid = hasComponent(world, eid, Collider);
    if (solid) vacate(world, eid);
    Position.x[eid] = nx;
    Position.y[eid] = ny;
    if (solid) occupy(world, eid);
    if (actor) Actor.nextMove[eid] = now + dnd.msPerTile(profile(world, eid).speed);
    moved.push(eid);
  }
  return { moved, events };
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
    const valid = (p) => isPlayer(world, p) && targetable(world, p) && dist(c, p) <= info.perception && sees(world, p, c);
    let t = Creature.target[c];
    if (t >= 0 && !(entityExists(world, t) && valid(t))) t = -1;
    if (t < 0 && info.aggressive) {
      let best = Infinity;
      for (const p of players) if (dist(c, p) < best && valid(p)) [t, best] = [p, dist(c, p)];
    }
    Creature.target[c] = t;
    if (hasComponent(world, c, MoveIntent) || hasComponent(world, c, AttackIntent)) continue;
    if (t >= 0) {
      if (dist(c, t) <= 1) {
        addComponent(world, c, AttackIntent);
        AttackIntent.target[c] = t;
      } else {
        step(world, c, Math.sign(Position.x[t] - Position.x[c]), Math.sign(Position.y[t] - Position.y[c]));
      }
    } else if (now >= Creature.nextWander[c]) {
      Creature.nextWander[c] = now + 1000 + Math.random() * 3000;
      step(world, c, Math.floor(Math.random() * 3) - 1, Math.floor(Math.random() * 3) - 1);
    }
  }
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
      addComponent(world, eid, MoveIntent);
      MoveIntent.dx[eid] = sx;
      MoveIntent.dy[eid] = sy;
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

// Curación natural de jugadores fuera de combate: +nivel PG cada REGEN_MS (no a quien se desangra).
export function regenSystem(world, now) {
  for (const eid of query(world, [Player, Actor])) {
    if (hasComponent(world, eid, Ghost)) continue;
    const s = Actor.stats[eid], max = dnd.hpMax(s);
    if (s.hp >= max || now - Actor.lastFight[eid] < dnd.CALM_MS || now - Actor.lastRegen[eid] < dnd.REGEN_MS) continue;
    if (hasComponent(world, eid, Dying) && s.hp < 0 && !Dying.stable[eid]) continue;
    Actor.lastRegen[eid] = now;
    s.hp = Math.min(max, s.hp + dnd.level(s));
    world.dirtySelf.add(eid);
  }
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
