// Efectos de la ciudad: reparación diaria, cerraduras y llaves de la ciudad, vendedores, bardo, cazador, sueldo, cofres de
// los vendedores, tienda y monedas. Las decisiones están en ecs/town.js.
// Arquitectura, fase 4 (#39): código movido tal cual desde game.js.
import { addComponent, entityExists, hasComponent, query, removeComponent } from 'bitecs';
import * as db from '../db.js';
import * as ecology from '../ecology.js';
import { Busy, Creature, Hunter, Inventory, Look, Pile, Player, Position, Purse, Robbed } from '../ecs/components.js';
import { addToPile, isOccupied, label, pileAt, setNick, spawnCreature, spawnSpot, takeFromPile } from '../ecs/systems.js';
import { chestPurse, countIn, room as roomIn, townLockSpots } from '../ecs/town.js';
import { despawn, log, send, sockets } from '../game.js';
import { CREATURES } from '../rules/creatures.js';
import { butcherYields } from '../rules/hunting.js';
import { ITEMS, coinsFor, matches, weightOf } from '../rules/items.js';
import { newCode } from '../rules/locks.js';
import { dogFor, personFor } from '../rules/names.js';
import { packLb } from '../rules/pets.js';
import { RECIPES } from '../rules/recipes.js';
import { RUMOR, RUMOR_DAYS, SONGS, hint, pick } from '../rules/rumors.js';
import { NEEDS, PURSE_PC, SHOPS, STARTING, START_TOOLS, buyPrice, buys, isTool, salary, salePrice } from '../rules/shops.js';
import { DAY_MS, WEEK_MS } from '../rules/time.js';
import { HERMIT_H, HERMIT_W, hermitTile } from '../world/hermitage.js';
import { CHUNK, inBounds, tileAt, world as gameMap } from '../world/map.js';
import { TILES } from '../world/tiles.js';
import { townSize, townSpots, townTile } from '../world/town.js';
import { addToInventory, chestAt, locks, place, plain, setIntegrity, setLock } from './items.js';
import { arrest, crime, stolen } from './justice.js';
import { world } from './state.js';

// Ciudad de arranque (hoja de ruta de la ciudad): una vez por día de juego (y al arrancar) se repara sola. Lo dañado
// vuelve a estar entero y lo demolido o cambiado vuelve a ser lo del plano (world/town.js) con place(), que maneja los
// cofres y la integridad; una puerta abierta o cerrada se respeta. Lo que no se pisa espera si hay alguien o un montón
// encima (al día siguiente). Las ermitas (world/hermitage.js, muerte y resurrección, fase 2) se reparan igual. Devuelve
// cuántas casillas arregló (comando /reparar_ciudad).
export let townRepairAt = 0;
export function repairTown(now, force = false) {
  if (!force && now < townRepairAt) return 0;
  townRepairAt = now + DAY_MS;
  const plans = gameMap.hermits.map((h) => [h, HERMIT_W, HERMIT_H, hermitTile]);
  if (gameMap.town) { const { w, h } = townSize(gameMap.town); plans.push([gameMap.town, w, h, townTile]); }
  let fixed = 0;
  for (const [o, w, h, tileOf] of plans) fixed += repairPlan(o, w, h, tileOf);
  townLocks(); // cerrajería, fase 3: `place` borra la cerradura de lo que repuso
  return fixed;
}
// Pone las que faltan (mundos ya generados, o repuestas por repairTown); relock: además tranca las forzadas y cambia las que
// perdieron su llave (world.keysStolen: la robaron; la llave robada deja de servir). Una vez por día (townDay).
export function townLocks(relock = false) {
  for (const p of townLockSpots()) {
    const l = locks.get(p.k), stolen = world.keysStolen.has(p.k);
    if (!l) setLock(p.x, p.y, { lvl: p.lvl, code: newCode() });
    else if (relock && (stolen || l.loose)) setLock(p.x, p.y, { lvl: l.lvl, code: stolen ? newCode() : l.code });
  }
  if (relock) {
    world.keysStolen.clear();
    for (const e of [...query(world, [Robbed])]) removeComponent(world, e, Robbed); // cada NPC vuelve a llevar sus llaves (las nuevas)
  }
}
// Lo que lleva encima el NPC e (lo que se le puede robar, decisión del usuario): objetos {id, base, qty}. Hoy, sus llaves (id = la
// casilla "x,y" de su cerradura): todas las de su tipo menos las que le robaron hoy. Punto de extensión: lo que lleve otro NPC
// (una bolsa, herramientas) se suma aquí, y `steal` (game.js) decide qué recibe el ladrón por su `base`.
export const npcCarry = (e) => {
  const kind = Creature.kind[e], taken = hasComponent(world, e, Robbed) ? Robbed.keys[e] : null;
  return townLockSpots().filter((p) => p.kind === kind && !taken?.has(p.k)).map((p) => ({ id: p.k, base: 'llave', qty: 1 }));
};
export function repairPlan(o, w, h, tileOf) {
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
export const vendors = (world.vendors = new Map()); // también lo leen los sistemas de la ciudad (town.js)
// Vida de los NPC, fase 2: cuántas veces murió cada puesto (en memoria). Su nombre sale del puesto y de esto (`personFor`): el
// mismo herrero tras reiniciar el servidor; si muere, el que aparece al día siguiente es otra persona.
export const deaths = new Map();
export let vendorDayAt = 0;
export function townDay(now, force = false) {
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
        if (CREATURES[kind].bard || CREATURES[kind].priest) { // fase 6: la bolsa del bardo (en memoria); y la del sacerdote
          addComponent(world, c, Purse);
          Purse.pc[c] = PURSE_PC / 5;
        }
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
export const rumors = [];
export function rumorOf(ev) {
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
export const DIRS = ['este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste', 'norte', 'noreste'];
export function worldHint(now) {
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
export function bardLine(now) {
  const fresh = rumors.filter((r) => now - r.at < RUMOR_DAYS * DAY_MS), roll = Math.random();
  if (fresh.length && roll < 0.5) return pick(fresh).text;
  return (roll < 0.8 && worldHint(now)) || pick(SONGS);
}

// Vida de los NPC, fase 4: el cazador y su perro (con las alforjas) aparecen en la taberna si faltan. Sin puesto ni cofre: su
// estado es el componente Hunter (perro, alforjas, bolsa, cadáver, plan…: ver components.js); world.dogs es el índice perro →
// cazador. No se guardan: al reiniciar vuelven con la bolsa inicial (PURSE_PC / 5).
export function townHunter(town) {
  const [at] = townSpots(town, 'tabernero');
  if (!at) return 0;
  world.dogs ??= new Map();
  const alive = (id, kind, has) => {
    const e = vendors.get(id);
    return e !== undefined && entityExists(world, e) && hasComponent(world, e, Creature) && Creature.kind[e] === kind && has(e) ? e : -1;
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
  let made = 0, c = alive('cazador', 'cazador', (e) => hasComponent(world, e, Hunter)), d = alive('perro_cazador', 'perro', (e) => world.dogs.has(e));
  if (c < 0 && (c = born('cazador', 'cazador')) >= 0) {
    const who = personFor(`cazador:${deaths.get('cazador') ?? 0}`);
    Creature.sex[c] = who.sex;
    setNick(world, c, who.name);
    addComponent(world, c, Hunter);
    [Hunter.dog[c], Hunter.bag[c], Hunter.purse[c], Hunter.corpse[c], Hunter.until[c]] = [-1, [], PURSE_PC / 5, null, 0];
    [Hunter.plan[c], Hunter.sold[c], Hunter.spot[c], Hunter.spotAt[c], Hunter.force[c]] = [null, new Set(), null, 0, false];
    made++;
  }
  if (c < 0) return made;
  if (d < 0 && (d = born('perro_cazador', 'perro')) >= 0) {
    setNick(world, d, dogFor(`perro:${deaths.get('perro_cazador') ?? 0}`));
    made++;
  }
  if (d >= 0) {
    world.dogs.set(d, c);
    Hunter.dog[c] = d;
  }
  return made;
}
// Terminó de despiezar: el cadáver se va y lo obtenido va a las alforjas mientras quepa (lo demás queda en el suelo).
export function hunterButcher(ev) {
  const c = ev.a, cp = hasComponent(world, c, Hunter) ? Hunter.corpse[c] : null;
  if (!cp) return (ev.failed = true);
  Hunter.corpse[c] = null;
  const pile = pileAt(world, cp.x, cp.y);
  if (pile === undefined || !Pile.items[pile]?.some((i) => i.id === cp.id)) return (ev.failed = true); // se lo llevaron
  takeFromPile(world, pile, [cp.id]);
  if (!Pile.items[pile].length) despawn(pile);
  db.deleteItem(cp.id);
  const bag = Hunter.bag[c], cap = Hunter.dog[c] >= 0 ? packLb(CREATURES.perro) : 0, left = [];
  ev.got = [];
  for (const [base, qty] of Object.entries(butcherYields(CREATURES[cp.kind]))) {
    if (qty <= 0) continue;
    if (weightOf([...bag, { base, qty }]) > cap) left.push({ id: db.createItem(null, base, { x: cp.x, y: cp.y, qty }), base, qty });
    else {
      const same = bag.find((i) => i.base === base);
      if (same) same.qty += qty;
      else bag.push({ base, qty });
      ev.got.push([base, qty]);
    }
  }
  if (left.length) addToPile(world, cp.x, cp.y, left);
}
// En el puesto de `ev.to`: le vende todo lo que le compre, a buyPrice, mientras le alcancen las monedas (de su cofre a la bolsa).
export function hunterSell(ev) {
  const c = ev.a;
  if (!hasComponent(world, c, Hunter)) return;
  const ch = vendorChest(ev.to), bag = Hunter.bag[c];
  Hunter.sold[c].add(ev.to);
  ev.sold = [];
  ev.pc = 0;
  if (!ch) return;
  for (const it of [...bag]) {
    const price = buyPrice(it.base);
    if (!buys(ev.to, it.base) || !price) continue;
    const n = Math.min(it.qty, Math.floor(chestPurse(ch.list) / price));
    if (n <= 0 || !room(ch, it.base, n)) continue;
    takeCoins(ch.list, ch.x, ch.y, n * price);
    putIn(ch, it.base, n);
    Hunter.purse[c] += n * price;
    ev.pc += n * price;
    ev.sold.push([it.base, n]);
    if (!(it.qty -= n)) bag.splice(bag.indexOf(it), 1);
  }
  const v = vendors.get(ev.to);
  ev.bName = v !== undefined && entityExists(world, v) && hasComponent(world, v, Creature) ? label(world, v) : `el ${ev.to}`;
}
// Murió el cazador (su bolsa y lo de las alforjas caen donde cayó) o su perro (las alforjas caen ahí).
export function hunterDeath(ev) {
  const b = ev.b, owner = world.dogs?.get(b);
  const h = hasComponent(world, b, Hunter), hd = owner !== undefined && entityExists(world, owner) && hasComponent(world, owner, Hunter);
  const load = h ? { bag: Hunter.bag[b], pc: Hunter.purse[b] } : hd ? { bag: Hunter.bag[owner], pc: 0 } : null;
  if (!load) return;
  const x = Position.x[b], y = Position.y[b];
  const got = [...load.bag.map(({ base, qty }) => [base, qty]), ...coinsFor(load.pc)]
    .map(([base, qty]) => ({ id: db.createItem(null, base, { x, y, qty }), base, qty }));
  if (got.length) addToPile(world, x, y, got);
  if (h) [Hunter.bag[b], Hunter.purse[b]] = [[], 0];
  if (hd) [Hunter.bag[owner], Hunter.dog[owner]] = [[], -1];
}
// Vida de los NPC: sueldo semanal del ayuntamiento (rules/shops.js: `salary`; crea las monedas, excepción del usuario). Una vez
// por WEEK_MS; la última paga queda en el record `sueldo_at` (sobrevive a los reinicios). Cobran los vendedores menos el
// tabernero y, por cada puesto de guardia, el cofre del garito. Devuelve el total pagado (comando /sueldo).
export let payAt = null; // cuándo toca la próxima paga (se lee de la DB una sola vez)
export function payroll(now, force = false) {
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
  for (const c of query(world, [Purse])) { // vida de los NPC, fase 6: el bardo cobra en su bolsa
    Purse.pc[c] += pay;
    total += pay;
  }
  return total;
}
// El cofre de un vendedor: {x, y, list} o null (el cofre cayó: la reparación diaria lo vuelve a poner).
export function vendorChest(kind) {
  const [at] = townSpots(gameMap.town, `cofre_${kind}`);
  return at && TILES[tileAt(at.x, at.y)]?.chest ? { x: at.x, y: at.y, list: chestAt(at.x, at.y) } : null;
}
// Contenido de un cofre (vida de los NPC, fase 3): sacar n (borra o ajusta las filas) y poner n de `base` (se junta con su pila si
// se apila y no se pudre). Contar (`countIn`), ¿cabe? (`room`) y monedas (`chestPurse`) están en town.js (los usan los sistemas).
export function takeFrom(list, need, n) {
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
export function putIn(ch, base, n) {
  const it = ITEMS[base], same = it.stack && !it.rotMin && ch.list.find((i) => i.base === base && plain(i));
  if (same) {
    same.qty += n;
    db.setQty(same.id, same.qty);
  } else if (it.stack) ch.list.push({ id: db.createItem(null, base, { x: ch.x, y: ch.y, qty: n }), base, qty: n });
  else for (let k = 0; k < n; k++) ch.list.push({ id: db.createItem(null, base, { x: ch.x, y: ch.y }), base, qty: 1 });
}
export const room = (ch, base, n = 1) => roomIn(world, ch, base, n);
// Una vez por mundo, el cofre de cada vendedor recibe su bolsa (fase 5, records `bolsa_<vendedor>`) y su material inicial
// (vida de los NPC, fase 3: STARTING, records `stock_<vendedor>`). Ya no se repone nada de la nada (decisión del usuario):
// lo fabrican ellos (`npcPlan`). Excepción temporal: la comida de la taberna se repone cada día hasta que el cazador (fase 4)
// la traiga.
export function restock(kind) {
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
  if (!db.getRecord(`herramientas_${kind}`)) { // inicio rápido (#115): una vez por mundo, también en los mundos que ya existían
    stockTools(kind);
    db.setRecord(`herramientas_${kind}`, 1);
  }
}
// Inicio rápido (#115): pone en el cofre hasta START_TOOLS de cada herramienta que vende, de a una por vuelta mientras haya
// filas libres (las herramientas no se apilan: el cofre del herrero no alcanza para todas). Devuelve cuántas puso (/surtir).
export function stockTools(kind) {
  const ch = vendorChest(kind), tools = (SHOPS[kind] ?? []).filter(isTool);
  let n = 0;
  if (ch) for (let k = 0; k < START_TOOLS; k++) for (const b of tools) if (room(ch, b)) putIn(ch, b, 1), n++;
  return n;
}

// Vida de los NPC, fase 3: evento `npcBuy` (npcEconomySystem de town.js): el vendedor `kind` le compra a `from` n de `base` a `price`.
// Revalida (lo que haya, si le alcanza la bolsa y le cabe: otra compra del mismo plan pudo gastar antes) y mueve de cofre a cofre.
export function npcBuy({ kind, from: p, base, n, price }) {
  const ch = vendorChest(kind), from = vendorChest(p);
  if (!ch || !from) return;
  n = Math.min(n, countIn(from.list, base), Math.floor(chestPurse(ch.list) / price));
  if (n <= 0 || !room(ch, base, n)) return;
  takeFrom(from.list, base, n);
  putIn(ch, base, n);
  takeCoins(ch.list, ch.x, ch.y, n * price);
  addCoins(from.list, from.x, from.y, n * price);
}
// Evento `npcCraft` (regla `oficio`): terminó la receta. Revalida (el cofre pudo cambiar mientras caminaba), gasta y guarda el
// producto en su cofre. Completa el evento con `item`/`qty` (o `failed`).
export function npcCraft(ev) {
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
export function npcEat(ev) {
  const c = ev.a, kind = Creature.kind[c], chest = (k) => {
    const [at] = townSpots(gameMap.town, `cofre_${k}`);
    return at && TILES[tileAt(at.x, at.y)]?.chest ? { ...at, list: chestAt(at.x, at.y) } : null;
  };
  const inn = chest('tabernero');
  const it = inn?.list.filter((i) => ITEMS[i.base].food && !ITEMS[i.base].holds && salePrice(i.base)).sort((a, b) => salePrice(a.base) - salePrice(b.base))[0];
  const wait = (why) => { ev.why = why; Creature.state[c] = 'esperar_comida'; };
  if (!it) return wait('comida');
  const price = salePrice(it.base);
  if (hasComponent(world, c, Hunter)) { // vida de los NPC, fase 4: el cazador paga de su bolsa (no tiene cofre)
    if (Hunter.purse[c] < price) return wait('bolsa');
    Hunter.purse[c] -= price;
    addCoins(inn.list, inn.x, inn.y, price);
    ev.price = price;
  } else if (hasComponent(world, c, Purse)) { // fase 6: el bardo, de la suya (propinas y sueldo)
    if (Purse.pc[c] < price) return wait('bolsa');
    Purse.pc[c] -= price;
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
export function vendorAt(eid, msg) {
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
export const BUSY_MS = 10_000;
export const busyWith = (e) => {
  addComponent(world, e, Busy);
  Busy.until[e] = Date.now() + BUSY_MS;
};
world.keysStolen = new Set(); // "x,y" de las cerraduras de la ciudad con una llave robada (townLocks las cambia al día siguiente)
// Vida de los NPC, fase 3: la materia prima con la que trabaja (NEEDS) no está a la venta, salvo que también la venda (SHOPS).
export const forSale = (kind, base) => SHOPS[kind].includes(base) || ![...(NEEDS[kind] ?? [])].some((n) => matches(base, n));
// Lo que vende (su cofre, sin las monedas), lo que te compraría de tu inventario (fase 5) y su bolsa.
export function sendShop(eid, s) {
  const items = s.list.filter((i) => forSale(s.kind, i.base)).map((i) => ({ id: i.id, base: i.base, qty: i.qty, price: salePrice(i.base) })).filter((i) => i.price);
  const wants = Inventory.items[eid].filter((i) => !i.equipped && buys(s.kind, i.base)).map((i) => ({ id: i.id, base: i.base, qty: i.qty, price: buyPrice(i.base) }));
  send(sockets.get(eid), { t: 'shop', dx: s.dx, dy: s.dy, name: Look.name[s.v], items, buys: wants, purse: chestPurse(s.list) });
}
// Monedas de un cofre (la bolsa de un vendedor, fase 5): cuánto suman, agregar (en las menos monedas, juntando pilas) y sacar
// (se juntan todas y vuelve el resto: como pay). Nunca crean ni destruyen valor salvo la bolsa inicial.
export function addCoins(list, x, y, pc) {
  for (const [base, n] of coinsFor(pc)) {
    const same = list.find((i) => i.base === base);
    if (same) {
      same.qty += n;
      db.setQty(same.id, same.qty);
    } else list.push({ id: db.createItem(null, base, { x, y, qty: n }), base, qty: n });
  }
}
export function takeCoins(list, x, y, pc) {
  const have = chestPurse(list);
  for (const i of list.filter((it) => ITEMS[it.base].coin)) {
    db.deleteItem(i.id);
    list.splice(list.indexOf(i), 1);
  }
  addCoins(list, x, y, have - pc);
}
// Monedas que lleva (en pc) y pagar `pc`: se juntan todas y vuelve el cambio en las menos monedas posibles (coinsFor).
// Lo pagado va al cofre del vendedor (`to`). false si no alcanza.
export const purse = (eid) => Inventory.items[eid].reduce((t, i) => t + (ITEMS[i.base].coin ?? 0) * i.qty, 0);
// to = {list, x, y}: el cofre del vendedor que cobra (fase 5: lo pagado va a su bolsa).
export function pay(eid, pc, to = null) {
  const have = purse(eid);
  if (have < pc) return false;
  if (to) addCoins(to.list, to.x, to.y, pc);
  for (const i of Inventory.items[eid].filter((it) => ITEMS[it.base].coin)) db.deleteItem(i.id);
  Inventory.items[eid] = Inventory.items[eid].filter((it) => !ITEMS[it.base].coin);
  const change = coinsFor(have - pc).map(([base, qty]) => ({ id: db.createItem(Player.charId[eid], base, { qty }), base, qty }));
  addToInventory(eid, change);
  return true;
}
