// Efectos de los objetos: inventario, colocar, cerraduras y llaves, cofres, objetos con usos, podredumbre, comer, líquidos y trampas.
// Arquitectura, fase 4 (#39): código movido tal cual desde game.js.
import { entityExists, hasComponent, query } from 'bitecs';
import * as db from '../db.js';
import * as ecology from '../ecology.js';
import { Actor, Creature, Entangled, Ghost, Inventory, Look, Pile, Player, Position, Resting, Vehicle } from '../ecs/components.js';
import {
  addToPile, catchDisease, craft, craftSources, lbOf, drinkBeer, fillOf, opensLock, petsOf, setNeed, takeFromPile, trapHaul, trapPrey,
  updatePileLook, vehicleIn, vesselsOf, tasteCheck, poison, knowsCoat, learnCoat,
} from '../ecs/systems.js';
import { CHEST_MAX } from '../ecs/town.js';
import { INVENTORY_MAX, changeTile, chests, despawn, handleEvents, here, log, rotting, send, since, sockets, traps, views } from '../game.js';
import { CREATURES } from '../rules/creatures.js';
import { TRAPS } from '../rules/fishing.js';
import { ITEMS, LIQUIDS, TRAGO_LB, equipped, filled, itemName, matches, quiverable } from '../rules/items.js';
import { limits } from '../rules/load.js';
import { newCode } from '../rules/locks.js';
import { packLb } from '../rules/pets.js';
import { POISONS, ANTIDOTE_MS } from '../rules/poisons.js';
import { RECIPES } from '../rules/recipes.js';
import { maxHp, stage } from '../rules/structures.js';
import { VEHICLES } from '../rules/vehicles.js';
import { CHUNK, tileAt } from '../world/map.js';
import { TILES } from '../world/tiles.js';
import { room } from './city.js';
import { lightFire, litItems } from './lights.js';
import { setPit } from './pits.js';
import { world } from './state.js';
import { cargoChanged, newVehicle } from './vehicles.js';

// Ids de objetos pedidos: enteros, sin repetir, como mucho INVENTORY_MAX.
export const itemIds = (v) => (Array.isArray(v) ? [...new Set(v.filter(Number.isInteger))].slice(0, INVENTORY_MAX) : []);
export const names = (items) => items.map((i) => itemName(i.base, i.qty)).join(', ');
// ¿Puede cargar `extra` lb más sin pasar de su carga pesada máxima (D&D 3.5, por Fuerza)?
export const fits = (eid, extra) => lbOf(world, Inventory.items[eid]) + extra <= limits(Actor.stats[eid].ab.fue).heavy;

// Suma objetos al inventario: los apilables (munición) se juntan con la pila del mismo tipo que ya tenga
// (la fila recogida se borra); el resto se agrega tal cual. items = [{id, base, qty}] que ya son suyos o del suelo.
export function addToInventory(eid, items) {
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
export function autoQuiver(eid, items) {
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
export function launchOne(eid, it, { x, y }, broke, on = -1) {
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

// G4c (#121): la red que arrojó una criatura (evento `netCast` de la regla `lanzared`: el ettercap) es un objeto nuevo que envuelve
// al enredado (Entangled.item: freeNet la deja a sus pies al soltarse), o queda en el suelo donde terminó el tiro si falló
// (decisión del usuario: «si la red queda, que quede»).
export function netCast(ev) {
  const it = { id: db.createItem(null, ev.base, { x: ev.x, y: ev.y }), base: ev.base, qty: 1 };
  if (ev.b >= 0 && entityExists(world, ev.b) && hasComponent(world, ev.b, Entangled) && !Entangled.item[ev.b]) Entangled.item[ev.b] = it;
  else addToPile(world, ev.x, ev.y, [it]);
}

// Gasta materiales del inventario: needs = {objeto: cantidad} (ya se comprobó que alcanzan). Baja la cantidad
// de las pilas o borra la fila cuando se acaba. Un grupo (`tronco`) gasta primero el objeto exacto y luego los de su grupo.
export function consume(eid, needs) {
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
export function giveOrDrop(eid, base, qty) {
  // Supervivencia, fase 7: los odres y baldes llenos no se apilan (cada uno lleva sus tragos); día y noche: las luces (su combustible);
  // dotes, D5: lo que no se apila (el +1 producto de un arma o un mueble) va suelto, uno por uno.
  if ((ITEMS[base].holds || ITEMS[base].cat === 'luz' || !ITEMS[base].stack) && qty > 1) {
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
export function consumeNear(eid, needs) {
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
export function crafted(ev) {
  if (!entityExists(world, ev.a) || !hasComponent(world, ev.a, Player)) return;
  const copy = ev.type === 'craft' && RECIPES[ev.key]?.copyKey && keyToCopy(ev.a); // cerrajería: el código, antes de gastar
  // Grados, fase 5.3a: colocar un contenedor llevable usa ese objeto (con lo que tiene dentro), no uno cualquiera.
  const carry = ev.type === 'craft' && ev.place && TILES[ev.place.id]?.chest && Object.keys(ev.spend ?? {}).find((b) => ITEMS[b]?.carry);
  const box = carry ? takeContainer(ev.a, carry) : null;
  if (box) ev.spend = { ...ev.spend, [carry]: ev.spend[carry] - 1 };
  consumeNear(ev.a, ev.spend);
  for (const [l, n] of Object.entries(ev.liquid ?? {})) spendLiquid(ev.a, l, n); // fase 7: el agua del pan (de los odres y baldes); al fallar, `loseLiquid`
  if (ev.type !== 'craft') return;
  if (RECIPES[ev.key]?.copyKey) { if (copy) giveKey(ev.a, copy); } // la copia lleva el código de la original
  else if (ev.item) giveOrDrop(ev.a, ev.item, ev.qty);
  if (ev.vehicle && !newVehicle(ev.vehicle, ...here(ev.a), Player.charId[ev.a])) log(ev.a, 'warn', 'No hay sitio libre a tu lado para dejarlo: no se hizo.');
  if (ev.place) place(ev.place.x, ev.place.y, ev.place.id, Player.userId[ev.a]);
  if (ev.pit) setPit(ev.pit.x, ev.pit.y, ev.pit.kind, Player.charId[ev.a], 0, ev.pit.dc); // guaridas, G3a: el foso es de su personaje
  if (box) {
    unpackChest(box.id, ev.place.x, ev.place.y);
    db.deleteItem(box.id);
  }
  // El cofre de madera oscura trae cerradura excelente (`locked`): la primera vez que se coloca, con su llave para quien lo pone.
  const lvl = carry && ITEMS[carry].locked;
  if (lvl && !locks.has(`${ev.place.x},${ev.place.y}`)) lockUp(ev.a, ev.place.x, ev.place.y, lvl);
}
// Cerrajería: el código de la llave que eid va a copiar (la que eligió en su ficha, si aún la lleva; si no, la primera).
export const copyFrom = new Map(); // eid → id del objeto llave (se borra al terminar y en leavePlayer)
export function keyToCopy(eid) {
  const want = copyFrom.get(eid), keys = Inventory.items[eid].filter((i) => ITEMS[i.base].key);
  copyFrom.delete(eid);
  const k = keys.find((i) => i.id === want) ?? keys[0];
  return k ? fills.get(k.id) : null;
}

// Coloca el tile `id` en (x, y) por la vía que le toca: la fogata se enciende (tabla fires), una trampa se tiende (tabla
// traps, recuerda el agua de debajo) y el resto cambia sin más. La usan fabricar (place) y el comando /colocar.
// owner = id de usuario de quien lo construye (fabricar, y /colocar: quien lo usa).
export function place(x, y, id, owner = null) {
  const here = tileAt(x, y);
  if (TILES[id].fireOut && (here === id || here === TILES[id].fireOut)) return lightFire(x, y, id); // avivar: conserva dueño, daño y cerradura
  if (!TILES[id].chest) spillChest(x, y, x, y); // /colocar encima de un cofre: lo que tenía queda en el suelo
  else chestAt(x, y);
  setOwner(x, y, TILES[id].work?.built || TILES[id].field ? owner : null); // el surco (agricultura) también es de quien lo ara
  setIntegrity(x, y, null); // lo recién colocado está entero
  setLock(x, y, null); // y sin cerradura (fabricar la pone después: crafted)
  if (TILES[id].fireOut) lightFire(x, y, id); // fogata y hogar rústico (inicio rápido #118)
  else if (TILES[id].trap) setTrap(x, y, id);
  else changeTile(x, y, id);
}

// Dueño de lo construido en (x, y) (world.builds + tabla `builds`); null = de nadie.
export function setOwner(x, y, owner) {
  const k = `${x},${y}`;
  if (owner === null) {
    if (world.builds.delete(k)) db.deleteBuild(x, y);
    return;
  }
  world.builds.set(k, owner);
  db.setBuild(x, y, owner);
}

// Integridad de lo construido en (x, y) (world.integrity + tabla `integrity`); null = intacto (sin entrada).
export function setIntegrity(x, y, hp) {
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
export const locks = (world.locks = new Map());
export function setLock(x, y, v) {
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
export function locksIn(cx, cy) {
  const out = [];
  for (const [k, l] of locks) {
    const [x, y] = k.split(',').map(Number);
    if (Math.floor(x / CHUNK) === cx && Math.floor(y / CHUNK) === cy) out.push([x, y, l.lvl, l.code, l.loose ? 1 : 0]);
  }
  return out;
}
// ¿eid lleva la llave de la cerradura l? (Trancar y cambiarla piden la llave aunque esté destrancada.)
export const hasKeyFor = (eid, l) => Inventory.items[eid].some((i) => ITEMS[i.base].key && fills.get(i.id) === l.code);
// Pone una cerradura de nivel lvl en (x, y) con un código nuevo y le da a eid su llave (las llaves viejas dejan de servir).
export function lockUp(eid, x, y, lvl) {
  const code = newCode();
  setLock(x, y, { lvl, code });
  giveKey(eid, code);
}
// Cerrajería: el jugador conectado dueño de lo construido en (x, y) (su cuenta) a ≤ OWNER_R casillas, o −1.
export const OWNER_R = 5;
export function ownerNear(x, y) {
  const owner = world.builds.get(`${x},${y}`);
  if (owner === undefined) return -1;
  for (const p of query(world, [Player])) {
    if (Player.userId[p] === owner && !hasComponent(world, p, Ghost) && Math.max(Math.abs(Position.x[p] - x), Math.abs(Position.y[p] - y)) <= OWNER_R) return p;
  }
  return -1;
}
// Da a eid una llave con el código `code` (o la deja a sus pies).
export function giveKey(eid, code) {
  const id = giveOrDrop(eid, 'llave', 1);
  setFill({ id }, code);
  world.dirtySelf.add(eid);
}

// ---------- Grados, fase 5.3a: contenedores que se llevan con lo de adentro ----------
// world.inner: id del objeto (cofre, armario, estante desmontado) → {items, lock}. Solo lo escriben packChest y unpackChest; en la
// DB, items.inside (lo guardado) e items.seal (la cerradura). Lo de adentro no se abre ni se pudre mientras viaja.
export const inner = (world.inner = new Map());
export const placeFrom = new Map(); // eid → id del contenedor elegido en su ficha para colocar (como copyFrom)
// El contenido y la cerradura del cofre de (x, y) pasan al objeto `id` (al desmontarlo).
export function packChest(x, y, id) {
  const k = `${x},${y}`, items = chests.get(k) ?? [], lock = locks.get(k);
  chests.delete(k);
  if (lock) setLock(x, y, null);
  if (!items.length && !lock) return;
  const seal = lock ? { lvl: lock.lvl, code: lock.code } : null; // forzada o no, viaja trancada
  inner.set(id, { items, lock: seal });
  db.setInside(items.map((i) => i.id), id);
  db.setSeal(id, seal);
}
// Lo que llevaba el objeto `id` vuelve al cofre colocado en (x, y), con su cerradura.
export function unpackChest(id, x, y) {
  const box = inner.get(id);
  if (!box) return;
  inner.delete(id);
  if (box.items.length) {
    chestAt(x, y).push(...box.items);
    db.groundItems(box.items.map((i) => i.id), x, y);
  }
  if (box.lock) setLock(x, y, box.lock);
  db.setSeal(id, null);
}
// Da a eid un objeto ya creado (fila de la DB) o, si no le cabe (con lo que lleve dentro), lo deja a sus pies.
export function giveOrDropItem(eid, it) {
  if (Inventory.items[eid].length < INVENTORY_MAX && fits(eid, lbOf(world, [it]))) return addToInventory(eid, [it]);
  const [x, y] = here(eid);
  db.groundItems([it.id], x, y);
  addToPile(world, x, y, [it]);
  log(eid, 'warn', `No te cabe: ${itemName(it.base, it.qty)} queda a tus pies.`);
}
// Saca de lo cercano (craftSources) el contenedor `base` que eid va a colocar: el elegido en su ficha si sigue ahí, si no el
// primero. No borra la fila (crafted la vacía con unpackChest y después la borra). Devuelve el objeto o null.
function takeContainer(eid, base) {
  const want = placeFrom.get(eid);
  placeFrom.delete(eid);
  let got = null;
  for (const src of craftSources(world, eid)) {
    for (const it of src.items) if (it.base === base && it.qty > 0 && (!got || it.id === want)) got = { src, it };
  }
  if (!got) return null;
  const { src, it } = got;
  if (src.pile !== undefined) {
    takeFromPile(world, src.pile, [it.id]);
    if (!Pile.items[src.pile].length) despawn(src.pile);
    else updatePileLook(world, src.pile);
  } else src.items.splice(src.items.indexOf(it), 1);
  world.dirtySelf.add(eid);
  return it;
}

// Contenido del cofre de (x, y) (lo crea vacío si no existía).
export function chestAt(x, y) {
  const k = `${x},${y}`;
  if (!chests.has(k)) chests.set(k, []);
  return chests.get(k);
}

// Si había un cofre en (x, y), su contenido pasa a un montón en (tx, ty) y el cofre deja de existir.
export function spillChest(x, y, tx, ty) {
  const list = chests.get(`${x},${y}`);
  if (!list) return;
  chests.delete(`${x},${y}`);
  if (!list.length) return;
  db.groundItems(list.map((i) => i.id), tx, ty);
  addToPile(world, tx, ty, list);
}

// Cerrajería, fase 2: forzó la cerradura de (x, y). Queda **destrancada** (decisión del usuario: cualquiera abre hasta que quien
// tiene la llave la tranque, handler relock); la puerta (cerrada) se abre y el cofre abre su ventana. La cerradura no se rompe.
export function picked(ev) {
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
export const pickWorn = (ev) => wearItem(ev.a, ev.id, ev.left);
// Objeto con usos (`uses` + `cap` en ITEMS; genérico: ganzúas, y la durabilidad de herramientas cuando llegue): deja al objeto
// `id` de eid con `left` usos (world.fills) o, en 0, lo rompe. Los enteros se apilan (`plain`): si era de una pila, sale de ella
// uno suelto con sus usos (o se rompe uno de la pila). Para elegir cuál gastar: `wornest` (systems.js), el más gastado.
export function wearItem(eid, id, left) {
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
export function sendChest(eid, box) {
  send(sockets.get(eid), { t: 'chest', dx: box.dx, dy: box.dy, name: box.name, items: box.list.map(({ id, base, qty }) => withFill({ id, base, qty }, eid)), max: box.max ?? CHEST_MAX, maxLb: box.maxLb ?? null });
}

// Contenedor de la casilla vecina {dx, dy} de un mensaje (o la propia): las alforjas de una mascota tuya que esté ahí (fase 4,
// también la que montas) o un cofre/comedero. {dx, dy, name, list, maxLb?, store(ids)} o null (con aviso).
export function chestDir(eid, msg) {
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
  if (TILES[tileAt(x, y)].sealed) return log(eid, 'warn', 'Está envuelto en seda: ábrelo con un cuchillo o un arma cortante (c, o mirar → Enter).'), null; // G4c (#109): el capullo
  if (!opensLock(world, eid, x, y)) return handleEvents([{ type: 'locked', a: eid, x, y, what: TILES[tileAt(x, y)].name, at: [x, y], private: true }]), null; // cerrajería
  return { dx, dy, x, y, name: TILES[tileAt(x, y)].name, list: chestAt(x, y), max: TILES[tileAt(x, y)].chestMax ?? CHEST_MAX, store: (ids) => db.groundItems(ids, x, y) }; // grados, fase 5.3a: el armario guarda más (chestMax)
}

// Tiende la trampa `kind` (tile N/H) en (x, y): guarda el agua que tapa para devolverla al revisarla.
export function setTrap(x, y, kind) {
  const under = TILES[tileAt(x, y)].trap ? traps.get(`${x},${y}`)?.under ?? 'l' : tileAt(x, y), since = Date.now();
  traps.set(`${x},${y}`, { kind, under, since });
  db.setTrap(x, y, kind, under, since);
  changeTile(x, y, kind);
}

// Revisar una trampa (evento trapCheck de workSystem): lo atrapado (trapHaul) y la trampa van al jugador, los peces se
// descuentan de la ecología y el agua de debajo vuelve.
export function checkTrap(ev, now) {
  const k = `${ev.x},${ev.y}`, t = traps.get(k);
  if (!t) return;
  traps.delete(k);
  db.deleteTrap(ev.x, ev.y);
  changeTile(ev.x, ev.y, t.under);
  const haul = trapHaul(t.kind, t.under, ev.x, ev.y, (now - t.since) / 60_000, (cx, cy) => ecology.area(cx, cy, now));
  for (const kind of haul.kills) ecology.kill(haul.cx, haul.cy, kind, now);
  // Grados, fase 5.2b: la presa viva (Snared) sale muerta de la trampa: uno menos en la ecología y su cadáver al que la revisa.
  const prey = trapPrey(world, ev.x, ev.y);
  if (prey >= 0) {
    const kind = Creature.kind[prey];
    if (Creature.areaX[prey] >= 0) ecology.kill(Creature.areaX[prey], Creature.areaY[prey], kind, now);
    despawn(prey);
    haul.got[`cadaver_${kind}`] = (haul.got[`cadaver_${kind}`] ?? 0) + 1;
  }
  if (!entityExists(world, ev.a) || !hasComponent(world, ev.a, Player)) return;
  for (const [base, qty] of Object.entries(haul.got)) giveOrDrop(ev.a, base, qty);
  giveOrDrop(ev.a, TRAPS[t.kind].item, 1);
  handleEvents([{ type: 'trapHaul', a: ev.a, trap: TRAPS[t.kind].item, got: haul.got, mins: Math.round((now - t.since) / 60_000), private: true }]);
}

// Lo perecedero (`rotMin` en ITEMS: carne, cadáveres) se pudre a los rotMin minutos de creado (`items.born`), en el
// suelo y en el inventario: cada 10 s se revisan montones e inventarios. `rotting` cachea la edad (id → born).
export let rotAt = 0;
export const rushRot = () => { rotAt = 0; }; // /pudrir: el próximo tick los pudre (los imports no se reasignan)
export function bornOf(id, now) {
  if (!rotting.has(id)) {
    let born = db.getBorn(id);
    if (born === null) db.setBorn(id, (born = now)); // objeto viejo sin fecha: cuenta desde ahora
    rotting.set(id, born);
  }
  return rotting.get(id);
}
export const rotten = (it, now) => ITEMS[it.base]?.rotMin && now - bornOf(it.id, now) >= ITEMS[it.base].rotMin * 60_000;
export function rot(now) {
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

// Come o bebe una ración del objeto `item` de su inventario (`food`/`water` de items.js): baja el hambre y la sed (setNeed); de
// un odre o balde bebe un trago (sip) y lo crudo puede contagiar la fiebre. La usan el campamento (campSystem: evento `campEat`) y la acción
// comer/beber de la ficha.
export function eatMeal(eid, item, now, events) {
  // G4d1: comida o bebida envenenada. Si ya sabe que lo está, no la toca; si no, tirada (tasteCheck): notarlo o envenenarse.
  if (!item.bar && coats.has(item.id)) {
    if (knowsCoat(world, eid, item.id)) return log(eid, 'warn', `${itemName(item.base)} está envenenado: no lo tocas.`), false;
    if (tasteCheck(world, eid, item, now, events) === 'spotted') {
      learnCoat(world, eid, item.id);
      world.dirtySelf.add(eid);
      return false;
    }
  }
  const s = Actor.stats[eid], base = item.base, it = ITEMS[base], left = it.holds && !item.bar ? fillOf(world, item) - 1 : null;
  if (item.bar) {} // fase 7: un trago servido en la taberna (no sale de un recipiente tuyo)
  else if (it.holds) sip(eid, item);
  else consume(eid, { [base]: 1 });
  if (it.food) setNeed(world, eid, 'hunger', s.hunger - it.food, events);
  if (it.water) setNeed(world, eid, 'thirst', s.thirst - it.water, events);
  const ev = { type: 'meal', a: eid, base, sip: it.holds ? LIQUIDS[it.holds].name : null, left, bar: !!item.bar, drink: !!it.drink, hunger: Math.floor(s.hunger), thirst: Math.floor(s.thirst), raw: !!it.raw, resting: hasComponent(world, eid, Resting), private: true };
  events.push(ev);
  if (it.raw) ev.sick = catchDisease(world, eid, 'fiebre', now, events);
  if (it.beer) drinkBeer(world, eid, now, events, LIQUIDS[it.holds]?.strong ?? 0); // cocina y cerveza (fase 5): Fortaleza o ebrio
  if (it.poison) poison(world, eid, eid, now, events, it.poison, 'drink'); // G4d1 (decisión del usuario): el veneno se bebe y envenena
  if (it.antidote) { // G4d1: antídoto: +5 a la Fortaleza contra venenos una hora de juego
    s.antidote = now + ANTIDOTE_MS;
    events.push({ type: 'antidote', a: eid, private: true });
  }
  world.dirtySelf.add(eid);
}

// Líquidos (supervivencia y agricultura, fase 7; LIQUIDS y VESSELS de rules/items.js): cada odre o balde lleno lleva los tragos
// que le quedan en world.fills (id → n; columna items.fill; sin entrada = lleno: fillOf de systems.js). No se apilan; al
// vaciarse vuelven a ser el recipiente vacío (que sí se apila).
export const fills = (world.fills = new Map());
export function noteFill(r) {
  if (r.fill !== null && r.fill !== undefined) fills.set(r.id, r.fill);
  if (r.coat) coats.set(r.id, r.coat); // G4d1: lo untado con veneno
}
// G4d1 (#101): el veneno untado en un objeto (arma, pila de munición, comida o bebida): world.coats (id → clave de POISONS;
// columna items.coat). Solo esta capa lo escribe (setCoat; los sistemas emiten `uncoat` al gastarse). Lo untado no se apila.
export const coats = (world.coats = new Map());
export function setCoat(id, kind) {
  if (kind) coats.set(id, kind);
  else coats.delete(id);
  db.setCoat(id, kind ?? null);
}
// Grados, fase 5.3a: un contenedor llevable dice cuántas cosas lleva, cuánto pesan y si va trancado (nivel de la cerradura).
const withBox = (i) => { const b = inner.get(i.id); return b ? { ...i, inner: b.items.length, innerLb: Math.round(lbOf(world, b.items)), locked: b.lock?.lvl ?? 0 } : i; };
// G4d1: la ficha y la lista dicen con qué está untado.
// En comida y bebida, solo para quien sabe (knowsCoat de systems.js: quien la untó o lo notó; `who` = su eid); en un arma o
// munición se ve siempre.
const coatView = (i, who) => (coats.has(i.id) && (ITEMS[i.base]?.cat !== 'comida' || (who !== null && knowsCoat(world, who, i.id))) ? { ...i, coat: POISONS[coats.get(i.id)]?.name ?? 'veneno' } : i);
export const withFill = (i, who = null) => withBox(coatView(fillView(i), who));
const fillView = (i) => (ITEMS[i.base]?.holds || ITEMS[i.base]?.uses ? { ...i, fill: fillOf(world, i) } : ITEMS[i.base]?.key ? { ...i, fill: fills.get(i.id) ?? null } : ITEMS[i.base]?.cat === 'luz' ? { ...i, fill: fillOf(world, i), lit: litItems.has(i.id) } : i); // para el cliente (luces: minutos de combustible y si está encendida)
// Cerrajería, fase 2: ¿el objeto está entero (sin entrada en world.fills)? Solo los enteros se apilan: una ganzúa gastada va
// suelta (pickWorn la separa de su pila) y no se junta con las nuevas.
export const plain = (i) => !fills.has(i.id) && !coats.has(i.id); // G4d1: lo untado tampoco se junta
export function setFill(it, n) {
  fills.set(it.id, n);
  db.setFill(it.id, n);
}
// Los objetos de eid que cumplen `test`; los odres y baldes, los menos llenos primero (se beben y se gastan antes).
export const vessels = (eid, test) => vesselsOf(world, eid, test);
// Saca n tragos (los que tenga, como mucho) del odre o balde `it` de eid; si se vacía, queda el recipiente vacío.
export function sip(eid, it, n = 1) {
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
// G3b2 (evento `creatureDrink`): una criatura bebe un trago del odre o balde `itemId` del montón `pile`; vacío, queda el
// recipiente vacío en el mismo montón.
export function pileSip(pile, itemId) {
  const it = Pile.items[pile]?.find((i) => i.id === itemId);
  if (!it) return;
  const left = fillOf(world, it) - 1;
  if (left > 0) return setFill(it, left);
  const x = Position.x[pile], y = Position.y[pile], empty = ITEMS[it.base].empty;
  if (empty) addToPile(world, x, y, [{ id: db.createItem(null, empty, { x, y }), base: empty, qty: 1 }]);
  takeFromPile(world, pile, [it.id]);
  fills.delete(it.id);
  db.deleteItem(it.id);
  if (!Pile.items[pile].length) despawn(pile);
}
// Gasta n tragos de `liquid` de los odres y baldes de eid (ya se comprobó que alcanzan: tragosIn).
export function spendLiquid(eid, liquid, n) {
  for (const it of vessels(eid, (i) => ITEMS[i.base].holds === liquid)) {
    if (n <= 0) break;
    const take = Math.min(n, fillOf(world, it));
    sip(eid, it, take);
    n -= take;
  }
}

// Llena de `liquid` los odres y baldes de eid: primero los que ya tienen ese líquido a medias, después los vacíos; como mucho
// `max` tragos y lo que pueda cargar (TRAGO_LB lb por trago). Devuelve {n: tragos, k: recipientes, of: los que había}.
export function fillVessels(eid, liquid, max) {
  const inv = Inventory.items[eid];
  let room = limits(Actor.stats[eid].ab.fue).heavy - lbOf(world, inv), n = 0, k = 0, of = 0;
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
