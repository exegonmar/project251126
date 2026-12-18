// Guaridas de monstruos (épica #70, G1): efectos. El estado de cada guarida vive en world.lairState (Map id → {dead: Set de
// puestos muertos, cleared: ms en que quedó vacía o 0, stocked: el cofre ya se llenó desde que se pobló}) y en la tabla
// `lairs`; solo este módulo lo escribe. Las decisiones (quién aparece, cuándo se repuebla, la conducta) están en lairSystem y
// en la regla `guarida` de systems.js; los planos en world/lairs.js y las reglas puras en rules/lairs.js.
import { hasComponent } from 'bitecs';
import * as db from '../db.js';
import { Creature, Hoarder, Inventory, Lair, Leader, Position } from '../ecs/components.js';
import { addToPile } from '../ecs/systems.js';
import { CHEST_MAX } from '../ecs/town.js';
import { CREATURES } from '../rules/creatures.js';
import { ITEMS } from '../rules/items.js';
import { LAIR_LOCK, LAIR_FOOD, LAIR_PIT_DC, LAIR_LAMP, LAIR_STASH, LAIR_POISON, VICTIMS, LAIR_LARDER, TRAP_REARM_MS, bandOf, rollLoot, pantryFood } from '../rules/lairs.js';
import { hash2 } from '../world/noise.js';
import { poisonOfTier } from '../rules/poisons.js';
import { newCode } from '../rules/locks.js';
import { LAIRS, lairPits, lairSlots, lairSpots, lairTile, lairVeinSpots, stores, structureOf } from '../world/lairs.js';
import { PITS } from '../rules/traps.js';
import { HANG_WALLS } from '../rules/light.js';
import { isWalkable, tileAt, groundAt, world as gameMap } from '../world/map.js';
import { TILES } from '../world/tiles.js';
import { repairPlan } from './city.js';
import { saveBarrel } from './farm.js';
import { chestAt, locks, place, setFill, setLock } from './items.js';
import { changeTile } from '../game.js';
import { GAME_MIN, lights, saveLight } from './lights.js';
import { pits, setPit } from './pits.js';
import { world } from './state.js';

export const lairState = (world.lairState = new Map());
const lairOf = (id) => gameMap.lairs.find((l) => l.id === id);
const save = (id) => {
  const l = lairOf(id), st = lairState.get(id);
  db.setLair(id, l.kind, JSON.stringify([...st.dead]), st.cleared, st.stocked ? 1 : 0);
};

// Al arrancar: el estado guardado de cada guarida del mundo (las que no tienen fila empiezan pobladas). El tipo guardado pisa
// el del generador (pudo cambiar al repoblarse).
export function loadLairs() {
  const rows = new Map(db.loadLairs().map((r) => [r.id, r]));
  for (const l of gameMap.lairs) {
    const r = rows.get(l.id);
    if (r && LAIRS[r.kind]) l.kind = r.kind;
    lairState.set(l.id, { dead: new Set(r ? JSON.parse(r.dead) : []), cleared: r?.cleared_at ?? 0, stocked: !!r?.stocked });
    if (!r) save(l.id);
  }
}

// Lo que un monstruo lleva encima (`loot` de su ficha) cae donde murió. Cualquier criatura con `loot`.
export function dropLoot(eid) {
  const loot = CREATURES[Creature.kind[eid]]?.loot;
  if (!loot?.length) return;
  const x = Position.x[eid], y = Position.y[eid], got = [];
  for (const [base, n] of loot) {
    if (!ITEMS[base]) continue;
    if (ITEMS[base].stack) got.push({ id: db.createItem(null, base, { x, y, qty: n }), base, qty: n });
    else for (let i = 0; i < n; i++) got.push({ id: db.createItem(null, base, { x, y }), base, qty: 1 });
  }
  if (got.length) addToPile(world, x, y, got);
}

// Murió un habitante de una guarida (evento `death`, antes de borrarlo): su puesto queda muerto; el jefe suelta la llave del
// cofre. Si era el último, la guarida queda vacía: devuelve el evento `lairClear` (o null).
export function lairDeath(ev) {
  const eid = ev.b;
  if (!hasComponent(world, eid, Lair)) return null;
  const l = lairOf(Lair.id[eid]), st = l && lairState.get(l.id);
  if (!st) return null;
  st.dead.add(Lair.slot[eid]);
  if (hasComponent(world, eid, Leader)) {
    const [chest] = lairSpots(l, 'cofre'), lock = chest && locks.get(`${chest.x},${chest.y}`);
    if (lock) {
      const x = Position.x[eid], y = Position.y[eid], id = db.createItem(null, 'llave', { x, y });
      setFill({ id }, lock.code);
      addToPile(world, x, y, [{ id, base: 'llave', qty: 1 }]);
    }
  }
  const done = lairSlots(l).every((p) => st.dead.has(p.slot));
  if (done) st.cleared = Date.now();
  save(l.id);
  return done ? { type: 'lairClear', a: ev.a, lair: LAIRS[l.kind].name, art: LAIRS[l.kind].art, at: [Position.x[eid], Position.y[eid]] } : null;
}

// Se pobló (lairSystem, evento `lairStock`): el cofre del jefe recibe su tesoro (LAIR_LOOT de la tanda, sin monedas) y una
// cerradura nueva cuya llave lleva el jefe. Si ya no hay cofre (lo desmontaron), no hay tesoro hasta que se repueble.
export function lairStock(ev) {
  const l = lairOf(ev.id), st = lairState.get(ev.id);
  if (!st || st.stocked) return;
  st.stocked = true;
  save(l.id);
  // G4d2: el barril de la guarida (punto `barril`, la aldea lagarto) se llena con el veneno de su anillo.
  for (const b of lairSpots(l, 'barril')) if (tileAt(b.x, b.y) === '}') saveBarrel(b.x, b.y, { liquid: poisonOfTier(l.tier), n: LAIR_POISON, brew: null, until: 0 });
  // G4c (#109): la madriguera. Cada capullo de víctima guarda a alguien que cayó ahí (un perfil de VICTIMS, siempre el mismo por
  // su lugar) y cada capullo de la despensa, una presa (LAIR_LARDER).
  for (const p of lairSpots(l, 'capullo')) stockChest(p, rollLoot(0, Math.random, { 0: VICTIMS[Math.floor(hash2(p.x, p.y, 7960) * VICTIMS.length)].items }));
  for (const p of lairSpots(l, 'despensa')) {
    let r = Math.random(), kind = LAIR_LARDER[0][0];
    for (const [k, w] of LAIR_LARDER) if ((r -= w) < 0) { kind = k; break; }
    stockChest(p, [[kind, 1]]);
  }
  const [chest] = lairSpots(l, 'cofre');
  if (!chest || !TILES[tileAt(chest.x, chest.y)]?.chest) return;
  // G3b2: y la despensa (G4b1: la cripta, sin despensa; G4c: la madriguera la tiene en sus capullos); G4a2: y lo de la banda
  // (LAIR_STASH); G4c: `treasure: false`, sin el tesoro de la tanda.
  const k = LAIRS[l.kind], food = k.pantry === false || lairSpots(l, 'despensa').length ? [] : rollLoot(l.tier, Math.random, LAIR_FOOD);
  stockChest(chest, [...(k.treasure === false ? [] : rollLoot(l.tier)), ...food, ...rollLoot(bandOf(l.kind), Math.random, LAIR_STASH)]);
  if (TILES[tileAt(chest.x, chest.y)].lock) setLock(chest.x, chest.y, { lvl: LAIR_LOCK[l.tier] ?? 1, code: newCode() }); // el capullo, sin cerradura (ni llave)
}
// Mete lo de `loot` ([[clave, n]]) en el contenedor del punto p (si sigue ahí: lo pudieron abrir o desmontar).
function stockChest(p, loot) {
  if (!TILES[tileAt(p.x, p.y)]?.chest) return;
  const list = chestAt(p.x, p.y), { x, y } = p;
  for (const [base, n] of loot) {
    if (!ITEMS[base]) continue;
    const same = ITEMS[base].stack && list.find((i) => i.base === base);
    if (same) { same.qty += n; db.setQty(same.id, same.qty); }
    else if (ITEMS[base].stack) list.push({ id: db.createItem(null, base, { x, y, qty: n }), base, qty: n });
    else for (let i = 0; i < n; i++) list.push({ id: db.createItem(null, base, { x, y }), base, qty: 1 });
  }
}

// Los muertos se levantan (G4b1, evento `lairRise` de lairSystem, o /levantar): los puestos muertos que no son del jefe vuelven a
// estar libres y lairSystem pone otra vez a sus habitantes en su punto (las tumbas). Fija riseAt (una vez por noche). Devuelve
// cuántos se levantan.
export function lairRise(ev) {
  const l = lairOf(ev.id), st = lairState.get(ev.id);
  if (!st) return 0;
  st.riseAt = ev.next;
  let n = 0;
  for (const p of lairSlots(l)) if (!p.leader && st.dead.delete(p.slot)) n++;
  if (n) save(l.id);
  return n;
}

// /levantar (arena): los muertos se levantan ya, como de noche: solo si vive el jefe (si cayó, -1; lo mismo que mira lairSystem).
export function riseNow(id) {
  const l = lairOf(id), st = lairState.get(id);
  if (!st || lairSlots(l).some((p) => p.leader && st.dead.has(p.slot))) return -1;
  return lairRise({ id, next: 0 });
}

// Donde guarda la comida la guarida (G3b2: el cofre del jefe; G4c #109: los capullos de la despensa, `stores`): [{x, y, list}],
// solo los que siguen en pie (vacío si los abrieron o desmontaron).
function lairChests(l) {
  return stores(l, true).filter((ch) => TILES[tileAt(ch.x, ch.y)]?.chest).map((ch) => ({ ...ch, list: chestAt(ch.x, ch.y) }));
}
// Hora de comer (G3b2, evento `lairMeal` de lairSystem): la olla del fogón sale de la despensa, una comida para todos (la que
// antes se pudre). Sin comida, st.fed = false: siguen con hambre y uno sale a cazar (huntStep de ecs/lairs.js).
export function lairMeal(ev) {
  const l = lairOf(ev.id), st = lairState.get(ev.id);
  if (!st) return false;
  st.mealAt = ev.at;
  const lists = lairChests(l).map((ch) => ch.list), byRot = (a, b) => (ITEMS[a.base].rotMin ?? Infinity) - (ITEMS[b.base].rotMin ?? Infinity);
  const food = lists.flat().filter((i) => pantryFood(i.base)).sort(byRot)[0], list = food && lists.find((li) => li.includes(food));
  st.fed = !!food;
  if (!food) return false;
  if (--food.qty > 0) db.setQty(food.id, food.qty);
  else { list.splice(list.indexOf(food), 1); db.deleteItem(food.id); }
  return true;
}
// /despensa (arena): vacía la comida del cofre (o de los capullos de la despensa, #109) de la guarida id y pone n panes en el primero. Devuelve cuánta comida quedó, o null sin cofre.
export function setPantry(id, n) {
  const all = lairChests(lairOf(id)), [ch] = all;
  if (!ch) return null;
  for (const c of all) for (const i of c.list.filter((o) => pantryFood(o.base))) { c.list.splice(c.list.indexOf(i), 1); db.deleteItem(i.id); }
  if (n > 0) ch.list.push({ id: db.createItem(null, 'pan', { x: ch.x, y: ch.y, qty: n }), base: 'pan', qty: n });
  return n;
}

// Un minero terminó un golpe de pico (G2, evento `lairMine` de la regla `guarida`): el mineral cae a sus pies (los acumuladores
// lo llevan al cofre) y, si la veta se agotó, queda suelo de cueva (rebrota con lairVeins). G4a1: también el hachazo de un
// leñador (evento `lairChop`): los troncos a sus pies y el árbol talado queda en su `into` (ev.into; 'suelo' = el del bioma).
export function lairMine(ev) {
  const base = ev.item, n = ev.qty ?? 1, x = ev.fx, y = ev.fy;
  if (ITEMS[base]) {
    const got = ITEMS[base].stack ? [{ id: db.createItem(null, base, { x, y, qty: n }), base, qty: n }]
      : Array.from({ length: n }, () => ({ id: db.createItem(null, base, { x, y }), base, qty: 1 }));
    addToPile(world, x, y, got);
  }
  if (ev.spent) changeTile(ev.x, ev.y, ev.into === 'suelo' ? groundAt(ev.x, ev.y) : ev.into ?? ',');
}

// Rebrote de las vetas de la guarida (G2, evento `lairVeins` de lairSystem, una vez por día de juego; decisión del usuario: solo
// en la guarida): cada veta del plano que esté picada (suelo de cueva o de piedra) vuelve, si no hay nadie ni nada encima.
// G3a (#73): arma los fosos de la guarida que falten o estén abiertos (disparados), en suelo transitable sin nadie ni nada encima
// y sin el foso de otro (uno de un jugador se respeta). Son de nadie (owner 0) y de la guarida (sus habitantes no caen). Devuelve
// cuántos armó (/rearmar).
export function lairTraps(ev) {
  const l = lairOf(ev.id), st = lairState.get(ev.id);
  if (!st) return 0;
  st.trapsAt = ev.next;
  let n = 0;
  for (const p of lairPits(l)) {
    const k = `${p.x},${p.y}`, have = pits.get(k);
    if (have && (!have.open || have.lair !== l.id)) continue;
    if (!have && (!isWalkable(p.x, p.y) || TILES[tileAt(p.x, p.y)].web || world.occupancy.has(k) || world.piles.has(k) || world.traps?.has(k))) continue; // G4c: la telaraña disparada queda a la vista
    setPit(p.x, p.y, p.kind, 0, l.id, PITS[p.kind].spot + (LAIR_PIT_DC[l.tier] ?? 0)); // G4a1: más difícil de ver en las tandas altas
    n++;
  }
  return n;
}

// G4c (#109, evento `lairWeave` de lairSystem: una vez por día de juego, solo mientras viva el ettercap): la madriguera se vuelve
// a tejer. Cada telaraña a la vista del plano (punto `tela`) que cortaron o rompieron (queda el suelo) vuelve, si no hay nadie
// ni nada encima; y las ocultas (las del plano y las de afuera de la entrada) se rearman como los fosos. Devuelve cuántas (/tejer).
export function lairWeave(ev) {
  const l = lairOf(ev.id);
  if (!lairState.get(ev.id)) return 0;
  let n = 0;
  for (const p of lairSpots(l, 'tela')) {
    const k = `${p.x},${p.y}`;
    if (tileAt(p.x, p.y) !== groundAt(p.x, p.y) || world.occupancy.has(k) || world.piles.has(k) || pits.has(k)) continue;
    changeTile(p.x, p.y, '\u00ce');
    n++;
  }
  return n + lairTraps(ev);
}
// /tejer (arena): la madriguera más cercana se vuelve a tejer ya, como cada día: solo si vive su jefe (si cayó, -1).
export function weaveNow(id) {
  const l = lairOf(id), st = lairState.get(id);
  if (!st || !LAIRS[l.kind].weave) return null;
  if (lairSlots(l).some((p) => p.leader && st.dead.has(p.slot))) return -1;
  return lairWeave({ id, next: Date.now() + TRAP_REARM_MS });
}

// G4c (#109, evento `lairHatch` de lairSystem): eclosión de los sacos de huevos. Con `schedule`, solo agenda (st.hatchAt; 0 =
// cancelar: ya no quedan sacos o no falta nadie). Con `at`, nacen: los puestos con `hatch` que estaban muertos se liberan de
// st.dead (como lairRise) y quedan en st.hatched, para que lairSystem los haga aparecer junto al saco (st.hatchFrom). En memoria:
// reiniciar el servidor pierde lo agendado (vuelve a agendarse) y los recién nacidos aparecen en su puesto. Devuelve cuántos.
export function lairHatch(ev) {
  const l = lairOf(ev.id), st = lairState.get(ev.id);
  if (!st) return 0;
  if (ev.schedule !== undefined) { st.hatchAt = ev.schedule; return 0; }
  st.hatchAt = 0;
  st.hatched = new Set(lairSlots(l).filter((p) => p.hatch && st.dead.delete(p.slot)).map((p) => p.slot));
  st.hatchFrom = { x: ev.x, y: ev.y, until: Date.now() + 60_000 }; // solo al nacer: si después se alejan y vuelven, van a su puesto
  if (st.hatched.size) save(l.id);
  world.lairEvery = 0; // nacen en el próximo paso de lairSystem
  return st.hatched.size;
}
// /eclosion (arena): los sacos de la madriguera más cercana eclosionan en un momento (con el ruido). null si no es una guarida
// con huevos; -1 si no queda ningún saco; si no, cuántos caídos hay para nacer (0: nadie que reponer).
export function hatchNow(id) {
  const l = lairOf(id), st = lairState.get(id), slots = l && lairSlots(l);
  if (!st || !slots.some((p) => p.hatch)) return null;
  if (!slots.some((p) => p.role === 'huevos' && !st.dead.has(p.slot))) return -1;
  const n = slots.filter((p) => p.hatch && st.dead.has(p.slot)).length;
  if (n) { st.hatchAt = 1; world.lairEvery = 0; } // lairSystem ve el plazo vencido y emite lairHatch con el ruido
  return n;
}

export function lairVeins(ev) {
  const l = lairOf(ev.id), st = lairState.get(ev.id);
  if (!st) return 0;
  st.veinsAt = ev.next;
  let n = 0;
  for (const v of lairVeinSpots(l)) {
    const t = tileAt(v.x, v.y), k = `${v.x},${v.y}`, into = TILES[v.id].work?.into; // G4a1: un árbol talado vuelve desde su `into`
    const cut = t === ',' || t === 'S' || t === (into === 'suelo' ? groundAt(v.x, v.y) : into);
    if (t === v.id || !cut || world.occupancy.has(k) || world.piles.has(k)) continue;
    changeTile(v.x, v.y, v.id);
    n++;
  }
  return n;
}

// Lámparas de la aldea (G4a1, evento `lairLights` de lairSystem, de noche): en cada punto `luz` cuyo muro sigue en pie, si no
// hay luz o está apagada, la cuelgan encendida (una lámpara de hierro llena, de nadie: quien la descuelga se la lleva). Fija
// st.lampsAt (a lo sumo una vez por LAMP_EVERY). Devuelve cuántas encendió (/lamparas).
export function lairLights(ev) {
  const l = lairOf(ev.id), st = lairState.get(ev.id);
  if (!st) return 0;
  st.lampsAt = ev.next;
  let n = 0;
  for (const p of lairSpots(l, 'luz')) {
    const have = lights.get(`${p.x},${p.y}`);
    if ((have && have.until > Date.now()) || !HANG_WALLS.has(tileAt(p.x, p.y))) continue;
    saveLight(p.x, p.y, { kind: LAIR_LAMP, left: 0, until: Date.now() + ITEMS[LAIR_LAMP].cap * GAME_MIN, owner: null });
    n++;
  }
  return n;
}

// Pasaron los días (lairSystem, evento `lairRepop`): vuelve a estar poblada, quizá por otro tipo de su tanda; el plano se
// repara (empalizada, sacos de dormir, cofre) como la ciudad cada día.
export function lairRepop(ev) {
  const l = lairOf(ev.id), st = lairState.get(ev.id);
  if (!st) return;
  if (LAIRS[ev.kind] && LAIRS[ev.kind].structure === LAIRS[l.kind].structure) [l.kind, l.tier] = [ev.kind, LAIRS[ev.kind].tier]; // G4a1: /guarida puede cambiar de tanda (arena)
  st.dead.clear();
  st.cleared = 0;
  st.stocked = false;
  st.hatchAt = 0; // G4c (#109): sin eclosión pendiente; todos vuelven a su puesto
  st.hatched = null;
  save(l.id);
  const s = structureOf(l);
  repairPlan(l, s.w, s.h, lairTile);
}

// Arena (/guarida, /repoblar): la guarida más cercana a (x, y) y su estado, o null.
export function nearestLair(x, y) {
  let best = null, d = Infinity;
  for (const l of gameMap.lairs) {
    const s = structureOf(l), dd = Math.max(Math.abs(l.x + s.w / 2 - x), Math.abs(l.y + s.h / 2 - y));
    if (dd < d) [best, d] = [l, dd];
  }
  return best && { l: best, st: lairState.get(best.id), d: Math.round(d) };
}
// /fort (arena, G3b3; G4a1: también la aldea y el maderero): la guarida id pasa a la variante n (0–3, world/camps.js y
// world/villages.js) y se reestampa: lo de la variante nueva se
// pone; lo que era del plano viejo y la nueva no tiene vuelve al suelo (el terreno de alrededor no se toca). El cofre que cambia
// de lugar suelta lo que tenía (place); quien llama la repuebla (resetLair: cofre nuevo con su tesoro y su cerradura).
export function setFort(id, n) {
  const l = lairOf(id);
  if (!l || (LAIRS[l.kind].structure !== 'campamento' && !structureOf(l).forts)) return false;
  const old = { ...l }, s = structureOf(l);
  l.fort = n;
  for (let y = l.y; y < l.y + s.h; y++) {
    for (let x = l.x; x < l.x + s.w; x++) {
      const t = tileAt(x, y), was = lairTile(old, x, y), want = lairTile(l, x, y) || (was && t === was ? groundAt(x, y) : null);
      if (!want || t === want) continue;
      if (!TILES[want].walkable && (world.occupancy.has(`${x},${y}`) || world.piles.has(`${x},${y}`))) continue;
      place(x, y, want);
    }
  }
  return true;
}
// /guarida: la vuelve a poblar entera ya (con el tipo `kind` si se da); los que estaban vivos los quita quien llama.
export function resetLair(id, kind) {
  const st = lairState.get(id);
  if (!st) return;
  lairRepop({ id, kind: kind ?? lairOf(id).kind });
  world.lairEvery = 0; // lairSystem los hace aparecer en el próximo tick
}
// /repoblar: la guarida vacía se repuebla en el próximo tick (como si hubieran pasado los días).
export function rushLair(id) {
  const st = lairState.get(id);
  if (!st?.cleared) return false;
  st.cleared = 1;
  world.lairEvery = 0;
  return true;
}

// Acumular (componente Hoarder): un habitante deja su carga en el cofre de la guarida (evento `lairStash` del act `hoardStash`).
// Lo que no entra (filas de chestMax) o, si ya no hay cofre, todo, queda en un montón: junto a quien lo trajo o en el punto.
export function lairStash(ev) {
  const { x, y, items } = ev, tile = TILES[tileAt(x, y)], rest = [];
  if (!items?.length) return;
  if (tile?.chest) {
    const list = chestAt(x, y), max = tile.chestMax ?? CHEST_MAX, kept = [];
    for (const i of items) (list.length < max ? (list.push(i), kept) : rest).push(i);
    if (kept.length) db.groundItems(kept.map((i) => i.id), x, y);
  } else rest.push(...items);
  if (!rest.length) return;
  const [px, py] = tile?.chest ? [ev.fx, ev.fy] : [x, y];
  addToPile(world, px, py, rest);
  db.groundItems(rest.map((i) => i.id), px, py);
}
// G4a2: un ladrón de la guarida (rasgo `ladron`, act `steal`) le quitó `item` al dormido: sale del inventario y pasa a su carga
// (fuera del mundo, como lo que junta un Hoarder: en la DB queda en el suelo donde dormía hasta que lo guarda en el cofre).
export function lairSteal(ev) {
  const { a, b, item } = ev;
  Inventory.items[b] = Inventory.items[b].filter((i) => i !== item);
  world.dirtySelf.add(b);
  const [x, y] = [Position.x[b], Position.y[b]];
  db.groundItems([item.id], x, y);
  if (hasComponent(world, a, Hoarder)) {
    Hoarder.load[a].push(item);
    world.dirty.add(a);
  } else addToPile(world, x, y, [item]);
}
// La carga de un acumulador vuelve al suelo donde está (al morir o desaparecer: despawn de game.js).
export function dropLoad(c) {
  const load = Hoarder.load[c];
  if (!load?.length) return;
  Hoarder.load[c] = [];
  addToPile(world, Position.x[c], Position.y[c], load);
  db.groundItems(load.map((i) => i.id), Position.x[c], Position.y[c]);
}
