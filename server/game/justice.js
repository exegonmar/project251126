// Efectos de la justicia: buscados, crímenes juzgados (applyCrime), cárcel, arresto, devolver lo robado y confiscar.
// Arquitectura, fase 4 (#39): código movido tal cual desde game.js.
import { addComponent, entityExists, hasComponent, removeComponent } from 'bitecs';
import * as db from '../db.js';
import { Actor, AttackIntent, CombatMode, Creature, Ghost, Hidden, Inventory, Jailed, Look, Pile, Player, Position, Sneaking } from '../ecs/components.js';
import { addToPile, cellEntrance, freeLasso, isOccupied, label, pileAt, takeFromPile, updatePileLook } from '../ecs/systems.js';
import { isGuard as isGuardOf, judge } from '../ecs/town.js';
import { changeTile, charEid, chests, cuffed, despawn, handleEvents, log, teleport } from '../game.js';
import { ITEMS } from '../rules/items.js';
import { SHOPS } from '../rules/shops.js';
import { DAY_MS } from '../rules/time.js';
import { tileAt, world as gameMap } from '../world/map.js';
import { TILES } from '../world/tiles.js';
import { townSpots } from '../world/town.js';
import { vendors } from './city.js';
import { addToInventory, chestAt, locks, names, setLock } from './items.js';
import { world } from './state.js';

// ---------- Ciudad, fase 4: guardia y justicia ----------
// world.wanted: id de personaje → {crime, death} (buscados, en memoria; los guardias van por ellos con la regla `justicia`).
// Un crimen cuenta si lo ve un guardia (perceives, a su `perception`) o si la víctima es un NPC de la ciudad que lo ve (grita
// pidiendo auxilio solo); un jugador víctima puede pedir auxilio (tecla A) hasta AUXILIO_MS después. Robo y agresión: arresto
// (1 día de cárcel, JAIL_MS); asesinato y vandalismo (asedio de lo ajeno o de la ciudad): pena capital, y lo que llevaba va al
// cofre del garito (lo vende el alguacil). Atacar a un buscado o a quien te atacó hace poco (legítima defensa) no es crimen.
export const CRIMES = { robo: false, agresion: false, fuga: false, asesinato: true, vandalismo: true }; // true = pena capital
export const JAIL_MS = DAY_MS, AUXILIO_MS = 60_000;
export const lastCrime = new Map(); // id de personaje de la víctima → {culprit (id de personaje), crime, at}
export const stolen = new Map();    // id de objeto robado → {char} (de un jugador) o {x, y} (de un cofre): vuelve al apresar al ladrón
world.wanted = new Map();
world.hits = new Map(); // `${a}>${b}` → ms del último ataque de a a b (legítima defensa; lo escribe crimeOf de town.js; se poda solo)
export const isGuard = (e) => isGuardOf(world, e);
// Lo buscan por `crime` (si no lo buscaban ya por lo mismo o algo peor). true si cambió.
export function wantFor(culprit, crime) {
  const charId = Player.charId[culprit], w = world.wanted.get(charId), death = CRIMES[crime];
  if (w && (w.death || !death)) return false;
  world.wanted.set(charId, { crime, death });
  world.dirty.add(culprit);
  world.dirtySelf.add(culprit);
  handleEvents([{ type: 'wanted', a: culprit, aName: Look.name[culprit], crime, death }]);
  return true;
}
// Aplica un crimen ya juzgado (judge/crimeOf de town.js): la víctima jugador lo recuerda (auxilio), el testigo que lo notó (Witness:
// la víctima o alguien que miraba) grita y, si lo vieron, pasa a buscado. `crime` = juzgar y aplicar (lo usan los handlers que saben que algo es robo: cofres, barriles).
export function applyCrime(j) {
  if (!j) return;
  const { culprit, kind, victim } = j;
  if (victim >= 0 && hasComponent(world, victim, Player)) lastCrime.set(Player.charId[victim], { culprit: Player.charId[culprit], crime: kind, at: Date.now() });
  if (j.crier >= 0) handleEvents([{ type: 'cry', a: j.crier, aName: label(world, j.crier) }]);
  if (j.wanted) wantFor(culprit, kind);
}
export const crime = (culprit, kind, victim = -1, seen = null) => applyCrime(judge(world, culprit, kind, victim, seen));
// Vendedor (eid vivo) cuyo cofre está en (x, y), o −1.
export function vendorOfChest(x, y) {
  for (const kind of Object.keys(SHOPS)) {
    const [at] = townSpots(gameMap.town, `cofre_${kind}`), e = vendors.get(kind);
    if (at && at.x === x && at.y === y && e !== undefined && entityExists(world, e) && Creature.kind[e] === kind) return e;
  }
  return -1;
}
// Cárcel: a una celda libre por `ms` (se cierra su puerta); queda en stats.jailUntil (vuelve a la celda al reconectar). Las armas,
// la munición y las herramientas van al cofre de depósito de la casa de la guardia (stats.held: sus ids) para que no pueda pelear
// ni demoler la puerta; se devuelven al cumplir (releaseJail). false si no hay celda.
export const CONFISCATED = new Set(['arma', 'municion', 'herramienta']);
// La puerta de la celda de (x, y): la `puerta_celda` más cercana a su entrada (ciudad costera: la ciudad rota).
export const cellDoor = (x, y) => {
  const e = cellEntrance(x, y), d = (p) => Math.max(Math.abs(p.x - e.x), Math.abs(p.y - e.y));
  return e && townSpots(gameMap.town, 'puerta_celda').sort((p, q) => d(p) - d(q))[0];
};
export function jail(eid, ms) {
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
  Jailed.releasedAt[eid] = 0;
  db.saveStats(Player.charId[eid], Actor.stats[eid]);
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  return true;
}
// Devuelve lo del depósito que sigue ahí (stats.held).
export function giveBackHeld(eid) {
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
// de la celda y la cierra cuando salió (world.openCells: "x,y" de la puerta → {p: eid que sale, char: su personaje}; la cierra
// jailSystem con `cellClose`); mientras está abierta, otro preso de esa celda puede escaparse (fuga).
world.openCells = new Map();
export function releaseJail(eid, toGate = false) {
  if (!hasComponent(world, eid, Jailed)) return false;
  removeComponent(world, eid, Jailed);
  delete Actor.stats[eid].jailUntil;
  giveBackHeld(eid);
  db.saveStats(Player.charId[eid], Actor.stats[eid]);
  const door = cellDoor(Position.x[eid], Position.y[eid]);
  if (toGate) {
    const [at] = townSpots(gameMap.town, 'aparicion');
    if (at) teleport(eid, at.x, at.y);
  } else if (door && TILES[tileAt(door.x, door.y)]?.door) {
    if (!TILES[tileAt(door.x, door.y)].walkable) changeTile(door.x, door.y, TILES[tileAt(door.x, door.y)].door);
    world.openCells.set(`${door.x},${door.y}`, { p: eid, char: Player.charId[eid] });
  }
  world.dirty.add(eid);
  world.dirtySelf.add(eid);
  return true;
}
// /liberar: también le quita los grilletes si un guardia lo lleva (si no, el guardia lo seguía llevando a la celda).
export function freeJail(eid) {
  const cuffs = cuffed(eid);
  if (cuffs) freeLasso(world, eid, []);
  return releaseJail(eid, true) || cuffs;
}
// Un guardia apresó a eid: deja de ser buscado, devuelve lo robado que lleve encima y va a la cárcel.
export function arrest(ev) {
  const eid = ev.b;
  if (!isGuard(ev.a) || !entityExists(world, eid) || !hasComponent(world, eid, Player) || hasComponent(world, eid, Ghost)) return;
  world.wanted.delete(Player.charId[eid]);
  returnStolen(eid);
  jail(eid, JAIL_MS);
}
export function returnStolen(eid) {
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
export function confiscate(ev) {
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
