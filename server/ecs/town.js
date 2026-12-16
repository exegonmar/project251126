// Sistemas de la ciudad (arquitectura, fase 3, #38): las decisiones que antes tomaba game.js. Como todo sistema, leen el mundo,
// cambian componentes y devuelven eventos {type, …}; nunca escriben en la DB ni envían (game.js aplica: cofres, cerraduras, tiles).
// Estado que leen (lo escribe game.js): world.vendors (clave del puesto → eid del vendedor), world.chests, world.locks,
// world.wanted (id de personaje → {crime, death}), world.openCells ("x,y" de una puerta de celda abierta → {p, char}) y
// world.hits (`${a}>${b}` → ms del último ataque de a a b: legítima defensa; lo escribe crimeOf).
import { query, hasComponent, addComponent, entityExists } from 'bitecs';
import { Position, Player, Creature, Actor, Dying, Ghost, Jailed, Hunter, NpcJob, Witness } from './components.js';
import { label, perceives, isMine, isBusy, isOccupied, inTownArea, cellSet } from './systems.js';
import { townSpots, townSize } from '../world/town.js';
import { world as gameMap, tileAt } from '../world/map.js';
import { TILES } from '../world/tiles.js';
import { ITEMS, matches, weightOf } from '../rules/items.js';
import { RECIPES } from '../rules/recipes.js';
import { CREATURES } from '../rules/creatures.js';
import { packLb } from '../rules/pets.js';
import { ROUND_MS } from '../rules/dnd.js';
import { buys, buyPrice, TARGETS, MAKER, PRODUCER, HUNT_SELL, HUNT_WANT } from '../rules/shops.js';
import { lockName } from '../rules/locks.js';

// ---------- Quién es quién ----------
export const isGuard = (world, e) => e >= 0 && entityExists(world, e) && hasComponent(world, e, Creature) && !!CREATURES[Creature.kind[e]].guard;
export const npcOf = (world, e) => hasComponent(world, e, Creature) && CREATURES[Creature.kind[e]].npc;
export const isAlive = (world, e) => e >= 0 && entityExists(world, e) && hasComponent(world, e, Actor) && Actor.stats[e].hp > 0 && !hasComponent(world, e, Dying);
const far = (e, x, y) => Math.max(Math.abs(Position.x[e] - x), Math.abs(Position.y[e] - y));

// ---------- Cofres (solo lectura: los cambia game.js) ----------
export const CHEST_MAX = 30; // filas (objetos o pilas) por cofre
// El cofre de un vendedor: {x, y, list} o null (el cofre cayó: la reparación diaria lo vuelve a poner).
export function vendorChest(world, kind) {
  const [at] = townSpots(gameMap.town, `cofre_${kind}`);
  return at && TILES[tileAt(at.x, at.y)]?.chest ? { x: at.x, y: at.y, list: world.chests.get(`${at.x},${at.y}`) ?? [] } : null;
}
// Cuántos hay de `need` (grupos con `matches`); ¿cabe `base` (pila existente o fila libre)?; monedas que suma (en pc).
export const countIn = (list, need) => list.reduce((t, i) => t + (matches(i.base, need) ? i.qty : 0), 0);
export const room = (world, ch, base, n = 1) => (ITEMS[base].stack && !ITEMS[base].rotMin && ch.list.some((i) => i.base === base && !world.fills.has(i.id)))
  || ch.list.length + (ITEMS[base].stack ? 1 : n) <= CHEST_MAX;
export const chestPurse = (list) => list.reduce((t, i) => t + (ITEMS[i.base].coin ?? 0) * i.qty, 0);

// ---------- Cerraduras de la ciudad (cerrajería, fase 3) ----------
// Decisión del usuario: escalonadas por grado. Punto del plano → nivel; el dueño (quien lleva la llave y la tranca): el vendedor
// de su cofre; el alguacil, su cofre, el depósito y las celdas.
const TOWN_LOCKS = { cofre_tabernero: 3, cofre_herrero: 3, cofre_carpintero: 3, cofre_curtidor: 3, cofre_alguacil: 4, deposito: 4, puerta_celda: 4 };
const lockOwnerKind = (spot) => (spot.startsWith('cofre_') ? spot.slice(6) : 'alguacil');
// Las cerraduras de la ciudad: [{k: "x,y", x, y, lvl, kind}] (solo las casillas cuyo tile lleva cerradura).
export const townLockSpots = () => (!gameMap.town ? [] : Object.entries(TOWN_LOCKS).flatMap(([spot, lvl]) => townSpots(gameMap.town, spot)
  .filter((p) => TILES[tileAt(p.x, p.y)]?.lock).map((p) => ({ k: `${p.x},${p.y}`, x: p.x, y: p.y, lvl, kind: lockOwnerKind(spot) }))));
// El dueño tranca su cerradura forzada si está vivo, a ≤ RELOCK_R de ella y no está ocupado. Una vez por segundo.
// Evento `relock` con `npc` (game.js aplica setLock).
const RELOCK_R = 3;
let relockAt = 0;
export function relockSystem(world, now) {
  if (now < relockAt) return [];
  relockAt = now + 1000;
  const events = [];
  for (const p of townLockSpots()) {
    const l = world.locks.get(p.k), e = world.vendors.get(p.kind);
    if (!l?.loose || e === undefined || !isAlive(world, e) || Creature.kind[e] !== p.kind || isBusy(world, e)) continue;
    if (far(e, p.x, p.y) > RELOCK_R) continue;
    events.push({ type: 'relock', a: e, aName: label(world, e), npc: true, what: TILES[tileAt(p.x, p.y)].name, lock: lockName(l.lvl), at: [p.x, p.y] });
  }
  return events;
}

// ---------- Cárcel (ciudad, fase 4) ----------
// Cada segundo: el que cumplió queda marcado (Jailed.releasedAt, evento `jailDone`) para que un guardia venga a soltarlo (regla
// `justicia`); si en RELEASE_WAIT nadie vino, o no hay guardias vivos, sale solo a la calle del portón (`jailOut`). Una celda que
// abrió un guardia se cierra (`cellClose`) cuando su liberado ya no está en la celda ni en la puerta (issue #41: antes se cerraba
// a los 30 s aunque siguiera adentro, y miraba «hacia el sur», que no vale en la ciudad rotada).
const RELEASE_WAIT = 60_000;
let jailAt = 0;
export function jailSystem(world, now) {
  if (now < jailAt) return [];
  jailAt = now + 1000;
  const events = [];
  const guardsAlive = query(world, [Creature]).some((g) => isGuard(world, g) && isAlive(world, g));
  for (const p of query(world, [Player, Jailed])) {
    if (now < Jailed.until[p]) continue;
    if (!Jailed.releasedAt[p]) {
      Jailed.releasedAt[p] = now;
      events.push({ type: 'jailDone', a: p, private: true });
    }
    if (!guardsAlive || now - Jailed.releasedAt[p] > RELEASE_WAIT) events.push({ type: 'jailOut', a: p, aName: label(world, p) });
  }
  const cells = cellSet();
  for (const [k, { p, char }] of world.openCells) {
    const [x, y] = k.split(',').map(Number);
    const here = entityExists(world, p) && hasComponent(world, p, Player) && Player.charId[p] === char;
    const inside = here && (cells.has(`${Position.x[p]},${Position.y[p]}`) || (Position.x[p] === x && Position.y[p] === y));
    if (inside || isOccupied(world, x, y) || !TILES[tileAt(x, y)]?.door) continue;
    events.push({ type: 'cellClose', x, y });
  }
  return events;
}

// ---------- Economía de los NPC (vida de los NPC, fases 3 y 4) ----------
// Cada NPC_PLAN_MS: qué hace cada vendedor para tener su stock (TARGETS de shops.js) y el plan del cazador. Recorre lo que le
// falta; si lo fabrica él, baja por la receta hasta un paso que pueda hacer con lo que hay en su cofre (`stepFor`) y le pone el
// trabajo (componente NpcJob) para la regla `oficio`; si lo fabrica otro NPC, se lo compra (evento `npcBuy`: game.js lo aplica de
// cofre a cofre, a `buyPrice`, revalidando lo que haya). Sin trabajo = nada que hacer (o le falta materia prima: espera).
const NPC_PLAN_MS = 5000;
let planAt = 0;
export function npcEconomySystem(world, now) {
  if (now < planAt || !gameMap.town) return [];
  planAt = now + NPC_PLAN_MS;
  const events = [];
  for (const [id, c] of world.vendors) {
    if (!TARGETS[id] || !entityExists(world, c) || !hasComponent(world, c, Creature) || Creature.kind[c] !== id) continue;
    if (hasComponent(world, c, NpcJob) || Creature.state[c] !== 'puesto' || hasComponent(world, c, Dying)) continue;
    const job = npcPlan(world, id, c, events);
    if (!job) continue;
    addComponent(world, c, NpcJob);
    [NpcJob.recipe[c], NpcJob.x[c], NpcJob.y[c], NpcJob.near[c], NpcJob.ms[c], NpcJob.until[c]] = [job.recipe, job.x, job.y, job.near, job.ms, 0];
  }
  for (const c of query(world, [Hunter])) if (!Hunter.corpse[c] && !Hunter.plan[c]?.sell && !hasComponent(world, c, Dying)) hunterPlan(world, c);
  return events;
}
function npcPlan(world, kind, c, events) {
  const ch = vendorChest(world, kind);
  if (!ch) return null;
  for (const [base, want] of TARGETS[kind]) {
    if (countIn(ch.list, base) >= want) continue;
    const job = stepFor(world, kind, c, ch, base, 1, 0, events);
    if (job) return job;
  }
  return null;
}
function stepFor(world, kind, c, ch, base, n, depth, events) {
  const key = MAKER[kind]?.[base];
  if (!key) return (npcBuy(world, kind, ch, base, n, events), null); // lo hace otro: se lo compra (si puede) y sigue con lo demás
  const r = RECIPES[key];
  if (!room(world, ch, base, r.qty ?? 1)) return null; // cofre lleno
  for (const [need, k] of Object.entries(r.needs)) {
    const have = countIn(ch.list, need);
    if (have >= k) continue;
    return depth < 4 ? stepFor(world, kind, c, ch, need, k - have, depth + 1, events) : null; // primero el material (lo hace él o lo compra)
  }
  const at = stationFor(r, Creature.homeX[c], Creature.homeY[c]);
  if (!at) return null; // sin la estación en la ciudad (no debería pasar)
  return { recipe: key, x: at.x, y: at.y, near: at.near, ms: r.ms ?? ROUND_MS * 2 };
}
// El vendedor `kind` le compra a quien lo fabrica n de `base` (lo que haya, si le alcanza la bolsa y le cabe).
function npcBuy(world, kind, ch, base, n, events) {
  const p = PRODUCER[base], from = p && vendorChest(world, p), price = buyPrice(base);
  if (!from || !price) return;
  n = Math.min(n, countIn(from.list, base), Math.floor(chestPurse(ch.list) / price));
  if (n <= 0 || !room(world, ch, base, n)) return;
  events.push({ type: 'npcBuy', kind, from: p, base, n, price });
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
// Planificación del cazador c (componente Hunter): sale a cazar si la taberna tiene menos de HUNT_WANT de comida (o con /cazar);
// vuelve a vender cuando las alforjas están casi llenas o lo que trae ya alcanza, parando en cada vendedor de HUNT_SELL que le
// compre algo y tenga monedas. Sin perro no caza (no tiene dónde llevar la carga). También la llama /cazar (game.js).
export function hunterPlan(world, c) {
  if (Hunter.dog[c] >= 0 && world.dogs?.get(Hunter.dog[c]) !== c) Hunter.dog[c] = -1;
  const bag = Hunter.bag[c], sold = Hunter.sold[c];
  const inn = vendorChest(world, 'tabernero'), cap = Hunter.dog[c] >= 0 ? packLb(CREATURES.perro) * 0.8 : 0, lb = weightOf(bag);
  const food = inn ? inn.list.reduce((t, i) => t + (ITEMS[i.base].food && !ITEMS[i.base].holds ? i.qty : 0), 0) : HUNT_WANT; // los odres de bebida no son platos
  const meat = bag.reduce((t, i) => t + (buys('tabernero', i.base) ? i.qty : 0), 0);
  const enough = food + meat >= HUNT_WANT && !Hunter.force[c];
  if (bag.length && (lb >= cap || enough)) {
    const to = HUNT_SELL.find((v) => {
      const ch = !sold.has(v) && vendorChest(world, v);
      return ch && chestPurse(ch.list) > 0 && bag.some((i) => buys(v, i.base));
    });
    const [post] = to ? townSpots(gameMap.town, to) : [];
    if (post) return (Hunter.plan[c] = { sell: to, x: post.x, y: post.y });
  }
  sold.clear();
  if (lb >= cap) Hunter.force[c] = false;
  Hunter.plan[c] = !enough && lb < cap ? 'hunt' : null;
}

// ---------- Justicia (ciudad, fase 4) ----------
// Qué evento es un crimen y si alguien lo vio. game.js aplica el resultado (`applyCrime`: buscado, grito, auxilio). Atacar a un
// buscado o a quien te atacó hace poco (legítima defensa) no es crimen.
export const SELF_DEFENSE_MS = 60_000;
function seenByGuard(world, culprit) {
  return query(world, [Creature, Position]).some((g) => isGuard(world, g) && isAlive(world, g)
    && far(g, Position.x[culprit], Position.y[culprit]) <= CREATURES.guardia.perception && perceives(world, g, culprit));
}
// ¿Está protegido b de a? Un jugador no buscado, un NPC de la ciudad o la mascota de otro (no buscado); no si b atacó a a hace
// poco (legítima defensa).
export function protectedFrom(world, a, b) {
  if (a === b || b < 0 || !entityExists(world, b)) return false;
  if (Date.now() - (world.hits.get(`${b}>${a}`) ?? 0) < SELF_DEFENSE_MS) return false;
  if (hasComponent(world, b, Player)) return !world.wanted.has(Player.charId[b]);
  if (!hasComponent(world, b, Creature)) return false;
  if (npcOf(world, b)) return true;
  return Creature.owner[b] > 0 && Creature.owner[b] !== Player.charId[a] && !world.wanted.has(Creature.owner[b]);
}
// La víctima que puede pedir auxilio o gritar: el jugador, el dueño de la mascota (si está conectado) o el NPC.
const victimOf = (world, b) => (hasComponent(world, b, Creature) && Creature.owner[b]
  ? query(world, [Player]).find((p) => Player.charId[p] === Creature.owner[b]) ?? -1 : b);
// culprit (jugador) cometió `kind` contra victim (o −1): {culprit, kind, victim, crier, wanted} o null (no es un jugador vivo).
// crier: el testigo (componente Witness) que grita y llama a la guardia, o −1: la víctima si lo ve; si no, uno de los que lo
// notaron (seen: el evento ya tiró Avistar, como robar y forzar) o, sin tirada, cualquiera que lo vea a su `perception` y no esté
// ocupado (Busy). wanted: alguien gritó o lo notó la guardia (de `seen`, o cualquier guardia que lo perciba).
export function judge(world, culprit, kind, victim = -1, seen = null) {
  if (!hasComponent(world, culprit, Player) || hasComponent(world, culprit, Ghost)) return null;
  const calls = (e) => e >= 0 && entityExists(world, e) && hasComponent(world, e, Witness) && isAlive(world, e) && perceives(world, e, culprit);
  const x = Position.x[culprit], y = Position.y[culprit];
  const crier = calls(victim) ? victim : seen ? seen.find(calls) ?? -1
    : query(world, [Witness, Creature, Position]).find((w) => w !== victim && !isBusy(world, w) && far(w, x, y) <= CREATURES[Creature.kind[w]].perception && calls(w)) ?? -1;
  const wanted = crier >= 0 || (seen ? seen.some((g) => isGuard(world, g) && isAlive(world, g)) : seenByGuard(world, culprit));
  return { culprit, kind, victim, crier, wanted };
}
// El crimen que hay en un evento (handleEvents lo pregunta antes de aplicar su efecto) o null.
export function crimeOf(world, ev) {
  const player = (e) => e >= 0 && entityExists(world, e) && hasComponent(world, e, Player);
  if (ev.type === 'attack' && player(ev.a)) {
    if (world.hits.size > 2000) for (const [k, t] of world.hits) if (Date.now() - t > SELF_DEFENSE_MS) world.hits.delete(k);
    const guilty = protectedFrom(world, ev.a, ev.b); // antes de anotar el golpe
    world.hits.set(`${ev.a}>${ev.b}`, Date.now());
    return guilty ? judge(world, ev.a, 'agresion', victimOf(world, ev.b)) : null;
  }
  if (ev.type === 'death' && player(ev.a) && protectedFrom(world, ev.a, ev.b)) {
    return judge(world, ev.a, hasComponent(world, ev.b, Creature) && Creature.owner[ev.b] ? 'agresion' : 'asesinato', victimOf(world, ev.b));
  }
  if (ev.type === 'demolish' && player(ev.a) && !isMine(world, ev.a, ev.x, ev.y)) return judge(world, ev.a, 'vandalismo');
  if ((ev.type === 'pick' || ev.type === 'pickFail') && player(ev.a) && inTownArea(ev.x, ev.y) && !isMine(world, ev.a, ev.x, ev.y)) {
    return judge(world, ev.a, 'robo', -1, ev.seen ?? []); // cerrajería, fase 2: forzar lo ajeno (solo si lo notó un guardia)
  }
  // Guaridas, G3a: cavar un foso en la zona de la guardia (fuera de la muralla; adentro no se construye) es agresión: cárcel.
  if (ev.type === 'craft' && ev.pit && player(ev.a) && inTownArea(ev.pit.x, ev.pit.y)) return judge(world, ev.a, 'agresion');
  if (ev.type === 'steal' && player(ev.a)) return judge(world, ev.a, 'robo', ev.noticed ? ev.b : -1, ev.seen ?? []); // la víctima solo grita o pide auxilio si lo notó; los demás, si ganaron Avistar
  if (ev.type === 'cartGrab' && player(ev.a) && player(ev.b) && protectedFrom(world, ev.a, ev.b)) return judge(world, ev.a, 'agresion', victimOf(world, ev.b)); // vehículos, fase 4: arrastrar a alguien
  return null;
}
