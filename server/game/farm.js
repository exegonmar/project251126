// Efectos de la granja: rebrote, cultivos y riego, barriles (cerveza y los de la taberna).
// Arquitectura, fase 4 (#39): código movido tal cual desde game.js.
import * as db from '../db.js';
import { Inventory, Position } from '../ecs/components.js';
import { fillOf, label, tire, weatherAt, weatherKey } from '../ecs/systems.js';
import { chestPurse } from '../ecs/town.js';
import { byUser, changeTile, handleEvents, log, send, sockets, views } from '../game.js';
import { CROPS, CROP_TICK, IRRIGATE_R, WET_MS, advance, cropView, stageOf, withered } from '../rules/farming.js';
import { BARREL_CAP, ITEMS, coinsFor, money } from '../rules/items.js';
import { FATIGUE } from '../rules/load.js';
import { buyPrice, tragoBuy } from '../rules/shops.js';
import { FREEZE_CHANCE } from '../rules/weather.js';
import { CHUNK, inBounds, tileAt, world as gameMap } from '../world/map.js';
import { TILES } from '../world/tiles.js';
import { townSpots } from '../world/town.js';
import { putIn, room, sendShop, takeCoins } from './city.js';
import { fills, giveOrDrop } from './items.js';
import { rainOnFires } from './lights.js';
import { world } from './state.js';

// Rebrote (genérico, campo `regrow` del `work` de un tile): "x,y" → {tile, into, at}, en la tabla `regrow`. Cada 10 s
// vuelve lo vencido si la casilla sigue siendo `into` (si no, se olvida: se construyó o cambió encima); si el tile que
// vuelve no se pisa (un árbol), espera a que no haya nadie ni montón encima.
export const regrow = new Map();
export let regrowAt = 0;
export function regrowth(now) {
  if (now < regrowAt) return;
  regrowAt = now + 10_000;
  for (const [k, r] of regrow) {
    if (now < r.at) continue;
    const [x, y] = k.split(',').map(Number);
    if (tileAt(x, y) === r.into) {
      if (!TILES[r.tile].walkable && (world.occupancy.has(k) || world.piles.has(k))) continue; // ocupada: más tarde
      changeTile(x, y, r.tile);
    }
    regrow.delete(k);
    db.deleteRegrow(x, y);
  }
}

// Cultivos (supervivencia y agricultura, fase 3; rules/farming.js): "x,y" → {kind, grown, t, wet, irrigated, view} sobre un
// surco (tile FIELD), en la tabla `crops`. Crecen solo regados (`advance`); `cropTick` revisa cada CROP_TICK etapas (manda
// `crop` a quien tiene el chunk si cambió lo que se ve) y los que se secaron (sin agua DRY_MS: mueren). Cambiar el tile de
// debajo (changeTile) los borra. Lo que se ve: `cropView` → `chunks.crops` y el mensaje `crop`.
export const crops = (world.crops = new Map()); // también lo lee la IA (animales que comen lo sembrado, fase 6)
export let cropAt = 0;
// ¿Hay agua dulce (tile con `drink`) a ≤ IRRIGATE_R? Riego natural: el cultivo nunca pasa sed.
export function irrigated(x, y) {
  for (let dy = -IRRIGATE_R; dy <= IRRIGATE_R; dy++) {
    for (let dx = -IRRIGATE_R; dx <= IRRIGATE_R; dx++) if (inBounds(x + dx, y + dy) && TILES[tileAt(x + dx, y + dy)]?.drink) return true;
  }
  return false;
}
// Manda lo que se ve del cultivo de (x, y) (null = ya no hay) a quien tiene su chunk, si cambió.
export function sendCrop(x, y, now) {
  const k = `${x},${y}`, c = crops.get(k), v = c ? cropView(x, y, c, now) : null, j = JSON.stringify(v);
  if (c) {
    if (c.view === j) return;
    c.view = j;
  }
  const ck = `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`;
  for (const [eid, vw] of views) if (vw.sent.has(ck)) send(sockets.get(eid), { t: 'crop', x, y, v });
}
export function saveCrop(x, y, c, now) {
  if (c) {
    crops.set(`${x},${y}`, c);
    db.setCrop(x, y, c);
  } else if (crops.delete(`${x},${y}`)) db.deleteCrop(x, y);
  sendCrop(x, y, now);
}
// Cultivos del chunk (cx, cy) para `chunks`.
export function cropsIn(cx, cy, now) {
  const out = [];
  for (const [k, c] of crops) {
    const [x, y] = k.split(',').map(Number);
    if (Math.floor(x / CHUNK) === cx && Math.floor(y / CHUNK) === cy) {
      advance(c, now);
      out.push(cropView(x, y, c, now));
    }
  }
  return out;
}
export function cropTick(now) {
  if (now < cropAt) return;
  cropAt = now + CROP_TICK;
  const wk = weatherKey(world, now), events = [];
  for (const [k, c] of crops) {
    const [x, y] = k.split(',').map(Number);
    advance(c, now);
    if (c.wk !== wk) { // clima, fase 4: una vez por clima, la lluvia riega y la nieve puede helar lo que no la aguanta
      c.wk = wk;
      const w = weatherAt(world, x, y, now);
      if (w === 'lluvia' && !c.irrigated) c.wet = Math.max(c.wet, now + WET_MS);
      if (w === 'nieve' && !CROPS[c.kind].hardy && stageOf(c) < 2 && Math.random() < FREEZE_CHANCE) {
        const owner = byUser.get(world.builds.get(k));
        if (owner !== undefined) events.push({ type: 'frost', a: owner, name: CROPS[c.kind].name, x, y, private: true });
        saveCrop(x, y, null, now);
        continue;
      }
      if (w === 'lluvia') db.setCrop(x, y, c);
    }
    if (withered(c, now)) saveCrop(x, y, null, now); // se secó: el surco queda vacío
    else sendCrop(x, y, now);
  }
  rainOnFires(now, wk, events);
  if (events.length) handleEvents(events);
}
// Barriles (supervivencia y agricultura, fase 7): "x,y" → {liquid, n, brew, until} sobre un barril (tile BARREL, o BREWING
// mientras fermenta), en la tabla `barrels`. Lleva un solo líquido, hasta BARREL_CAP tragos: se le echa lo de los odres y
// baldes (pour) y se llenan de él (draw); su dueño hace fermentar el agua en cerveza o hidromiel (brew, BREWS). barrelTick
// termina lo fermentado; cambiar el tile (desmontarlo) lo derrama (changeTile). Lo que se ve: chunks.barrels y `barrel`.
export const barrels = new Map();
export const BARREL = '}', BREWING = '<';
export const barrelView = (x, y, b) => [x, y, b.liquid, b.n, b.brew ?? null, tavernLiquid(x, y) ? 1 : 0];
// Los barriles de la taberna (punto `barril_taberna` del plano): son del tabernero (sacar de ellos es robo) y cada uno lleva
// siempre su líquido (TAVERN_LIQUIDS, en el orden del plano). Los llena con los odres que le venden (sell) y vende de ellos
// por trago (handler tavern). tavernLiquid: el líquido del barril de la taberna en (x, y) o null; tavernBarrel: {x, y, b} del de `l`.
export const TAVERN_LIQUIDS = ['cerveza', 'hidromiel'];
export const tavernLiquid = (x, y) => TAVERN_LIQUIDS[townSpots(gameMap.town, 'barril_taberna').findIndex((p) => p.x === x && p.y === y)] ?? null;
export function tavernBarrel(l) {
  const at = townSpots(gameMap.town, 'barril_taberna')[TAVERN_LIQUIDS.indexOf(l)];
  return at && tileAt(at.x, at.y) === BARREL ? { x: at.x, y: at.y, b: barrels.get(`${at.x},${at.y}`) ?? null } : null;
}
// Le vendes al tabernero (s: vendorAt) el odre o balde `it` de cerveza o hidromiel: si cabe en su barril, lo vacía ahí, se
// queda el recipiente vacío (a su cofre) y te paga el recipiente más tragoBuy por trago. false = no va al barril (no es de
// esas bebidas, el barril no está o no le cabe): se vende entero, como cualquier objeto (al cofre).
export function sellToBarrel(eid, s, it) {
  const l = ITEMS[it.base].holds, at = TAVERN_LIQUIDS.includes(l) && tavernBarrel(l), n = at && fillOf(world, it);
  if (!at || (at.b?.n ?? 0) + n > BARREL_CAP) return false;
  const vessel = ITEMS[it.base].empty, total = (buyPrice(vessel) ?? 0) + tragoBuy(l) * n;
  if (chestPurse(s.list) < total) return log(eid, 'warn', `Al tabernero no le alcanza: tiene ${money(chestPurse(s.list))} y eso vale ${money(total)}.`), true;
  if (!room(s, vessel)) return log(eid, 'warn', 'El tabernero no tiene dónde guardar el recipiente: su cofre está lleno.'), true;
  Inventory.items[eid] = Inventory.items[eid].filter((i) => i !== it);
  db.deleteItem(it.id);
  fills.delete(it.id);
  putIn(s, vessel, 1);
  saveBarrel(at.x, at.y, { liquid: l, n: (at.b?.n ?? 0) + n });
  takeCoins(s.list, s.x, s.y, total);
  for (const [base, k] of coinsFor(total)) giveOrDrop(eid, base, k);
  world.dirtySelf.add(eid);
  const events = [{ type: 'sell', a: eid, b: s.v, bName: label(world, s.v), item: it.base, qty: 1, price: total, private: true }];
  tire(world, eid, FATIGUE.trade, events);
  handleEvents(events);
  sendShop(eid, s);
  return true;
}
export function saveBarrel(x, y, b) {
  const k = `${x},${y}`;
  if (b?.n > 0) {
    barrels.set(k, b);
    db.setBarrel(x, y, b);
  } else {
    barrels.delete(k);
    db.deleteBarrel(x, y);
  }
  const ck = `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`, v = barrels.has(k) ? barrelView(x, y, b) : null;
  for (const [eid, vw] of views) if (vw.sent.has(ck)) send(sockets.get(eid), { t: 'barrel', x, y, v });
}
export function barrelsIn(cx, cy) {
  const out = [];
  for (const [k, b] of barrels) {
    const [x, y] = k.split(',').map(Number);
    if (Math.floor(x / CHUNK) === cx && Math.floor(y / CHUNK) === cy) out.push(barrelView(x, y, b));
  }
  return out;
}
export let barrelAt = 0;
export const rushBarrels = () => { barrelAt = 0; }; // /fermentar: el próximo tick los revisa (los imports no se reasignan)
export function barrelTick(now) {
  if (now < barrelAt) return;
  barrelAt = now + CROP_TICK;
  for (const [k, b] of barrels) {
    if (!b.brew || now < b.until) continue;
    const [x, y] = k.split(',').map(Number);
    saveBarrel(x, y, { liquid: b.brew, n: b.n });
    changeTile(x, y, BARREL);
  }
}
// El barril de la casilla {dx, dy} de eid (vecina), o null (avisa). fermenting: también uno que fermenta.
export function barrelNear(eid, msg, fermenting = false) {
  const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0), x = Position.x[eid] + dx, y = Position.y[eid] + dy, t = tileAt(x, y);
  if (t === BREWING && !fermenting) return log(eid, 'warn', 'Ese barril está fermentando: espera a que termine.'), null;
  if (t !== BARREL && t !== BREWING) return log(eid, 'warn', 'Ahí no hay un barril.'), null;
  return { x, y, b: barrels.get(`${x},${y}`) ?? null };
}
// Riega (x, y) hasta now + WET_MS si hay un cultivo (lo usan el odre y, en la fase 4, la lluvia). Devuelve si regó algo.
export function waterCrop(x, y, now) {
  const c = crops.get(`${x},${y}`);
  if (!c || c.irrigated) return false;
  advance(c, now);
  c.wet = now + WET_MS;
  saveCrop(x, y, c, now);
  return true;
}
