// Efectos de la luz y el fuego: fogatas, luces en la mano y colocadas (faroles, lámparas), lluvia que apaga.
// Arquitectura, fase 4 (#39): código movido tal cual desde game.js.
import { hasComponent, query } from 'bitecs';
import * as db from '../db.js';
import { Ghost, Inventory, Net, Player, Position } from '../ecs/components.js';
import { addToPile, fillOf, freeTileNear, guardFire, heldLight, weatherAt } from '../ecs/systems.js';
import { byUser, changeTile, charEid, fires, handleEvents, log, send, sockets, views } from '../game.js';
import { ITEMS } from '../rules/items.js';
import { MAX_LIGHT } from '../rules/light.js';
import { FIRE_MS, REST_R } from '../rules/recipes.js';
import { HOUR_MS } from '../rules/time.js';
import { CHUNK, isWalkable, tileAt } from '../world/map.js';
import { TILES } from '../world/tiles.js';
import { fills, setFill } from './items.js';
import { world } from './state.js';

// Enciende (o aviva) la fogata de (x, y): tile F que arde FIRE_MS.
// `id`: el tile encendido (la fogata `F` o el hogar rústico, inicio rápido #118: cualquiera con `fireOut`); arde FIRE_MS × `burn`.
export function lightFire(x, y, id = 'F') {
  const until = Date.now() + FIRE_MS * (TILES[id].burn ?? 1);
  if (tileAt(x, y) !== id) changeTile(x, y, id);
  fires.set(`${x},${y}`, until);
  db.setFire(x, y, until);
}

// Día y noche, fase 3: la luz que empuña cada jugador gasta combustible (world.fills: minutos de juego) cada LIGHT_MS
// (10 s = 2 minutos de juego), de día también. Agotada: la antorcha se consume y la lámpara queda vacía (se carga: `fuel`).
export const LIGHT_MS = HOUR_MS / 30, LIGHT_MIN = 2;
export const litItems = (world.litItems = new Set()); // ids de las luces encendidas (empuñar no enciende: handler `light`)
export let lightAt = 0;
export function lightTick(now) {
  if (now < lightAt) return;
  lightAt = now + LIGHT_MS;
  const events = [];
  for (const eid of query(world, [Player])) {
    const it = heldLight(world, eid);
    if (!it || !litItems.has(it.id) || fillOf(world, it) <= 0) continue;
    const left = Math.max(0, fillOf(world, it) - LIGHT_MIN);
    world.dirtySelf.add(eid);
    if (left > 0) { setFill(it, left); continue; }
    const torch = !ITEMS[it.base].refuel;
    litItems.delete(it.id);
    if (torch) {
      const inv = Inventory.items[eid];
      inv.splice(inv.indexOf(it), 1);
      db.deleteItem(it.id);
      fills.delete(it.id);
    } else setFill(it, 0);
    world.dirty.add(eid); // deja de alumbrar (entView.light)
    events.push({ type: 'lightOut', a: eid, name: ITEMS[it.base].name, torch, private: true });
  }
  for (const [k, l] of lights) { // fase 4: las colocadas que se quedaron sin combustible (la antorcha se consume)
    if (!l.until || l.until > now) continue;
    const [x, y] = k.split(',').map(Number), torch = !ITEMS[l.kind].refuel, o = charEid(l.owner);
    saveLight(x, y, torch ? null : { ...l, until: null, left: 0 });
    if (o !== undefined) events.push({ type: 'lampOut', a: o, name: ITEMS[l.kind].name, torch, at: [x, y], private: true });
  }
  handleEvents(events);
}

// Día y noche, fase 4: luces colocadas (capa como los barriles: no gasta ids de tile). "x,y" → {kind, left, until, owner}:
// kind = id del objeto (antorcha, lámpara); encendida, until = cuándo se apaga (ms; el combustible se cuenta desde ahí, sin
// escribir en la DB cada tick); apagada, left = minutos de juego que le quedan. owner = personaje que la colocó (avisos).
// world.lights es el mismo Map: litAt (systems.js) la cuenta como fuente de luz. Todo se enciende con pedernal y se apaga.
export const lights = (world.lights = new Map());
export const GAME_MIN = HOUR_MS / 60; // un minuto de juego en ms
export const lampLeft = (l, now = Date.now()) => (l.until ? Math.max(0, Math.ceil((l.until - now) / GAME_MIN)) : l.left);
export const lampView = (x, y, l) => [x, y, l.kind, l.until ? 1 : 0, lampLeft(l)];
export function saveLight(x, y, l) {
  const k = `${x},${y}`;
  if (l) {
    lights.set(k, l);
    db.setLight(x, y, l);
  } else {
    lights.delete(k);
    db.deleteLight(x, y);
  }
  const ck = `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`, v = l ? lampView(x, y, l) : null;
  for (const [eid, vw] of views) if (vw.sent.has(ck)) send(sockets.get(eid), { t: 'lamp', x, y, v });
  for (const e of query(world, [Net, Position])) { // cambió la luz: a quién se ve cerca de ella (syncVisibility)
    if (Math.max(Math.abs(Position.x[e] - x), Math.abs(Position.y[e] - y)) <= MAX_LIGHT * 2) world.dirty.add(e);
  }
}
export function lightsIn(cx, cy) {
  const out = [];
  for (const [k, l] of lights) {
    const [x, y] = k.split(',').map(Number);
    if (Math.floor(x / CHUNK) === cx && Math.floor(y / CHUNK) === cy) out.push(lampView(x, y, l));
  }
  return out;
}
// Se quedó sin muro o sin suelo: cae como objeto, con el combustible que le quedaba (apagada).
export function dropLight(x, y) {
  const l = lights.get(`${x},${y}`), at = isWalkable(x, y) ? { x, y } : freeTileNear(world, x, y, 4) ?? { x, y };
  saveLight(x, y, null);
  const id = db.createItem(null, l.kind, at);
  setFill({ id }, lampLeft(l));
  addToPile(world, at.x, at.y, [{ id, base: l.kind, qty: 1 }]);
}
// La luz colocada en la casilla vecina {dx, dy} (o la propia).
export function lightNear(eid, msg) {
  const x = Position.x[eid] + Math.sign(Number(msg.dx) || 0), y = Position.y[eid] + Math.sign(Number(msg.dy) || 0);
  const l = lights.get(`${x},${y}`);
  return l ? { x, y, l } : (log(eid, 'warn', 'Ahí no hay ninguna luz colocada.'), null);
}

// Clima, fase 4: al empezar a llover donde hay una fogata, se apaga, salvo que el jugador más cercano a REST_R la proteja
// (Supervivencia contra FIRE_DC; entrena). Una vez por clima (`fireWk`).
export const fireWk = new Map();
export function rainOnFires(now, wk, events) {
  for (const [k] of fires) {
    if (fireWk.get(k) === wk) continue;
    fireWk.set(k, wk);
    const [x, y] = k.split(',').map(Number);
    if (weatherAt(world, x, y, now) !== 'lluvia') continue;
    let near = -1, best = Infinity;
    for (const eid of byUser.values()) {
      const d = Math.max(Math.abs(Position.x[eid] - x), Math.abs(Position.y[eid] - y));
      if (d <= REST_R && d < best && !hasComponent(world, eid, Ghost)) [near, best] = [eid, d];
    }
    if (near < 0) {
      fires.set(k, now); // nadie la cuida: burnOut la apaga
      continue;
    }
    const ev = guardFire(world, near, x, y);
    events.push(...ev);
    if (!ev[0].ok) fires.set(k, now);
  }
  for (const k of fireWk.keys()) if (!fires.has(k)) fireWk.delete(k);
}
// Fogatas vencidas → ceniza (quien descansaba deja de hacerlo en regenSystem).
export function burnOut(now) {
  for (const [k, until] of fires) {
    if (now < until) continue;
    const [x, y] = k.split(',').map(Number);
    fires.delete(k);
    db.deleteFire(x, y);
    const out = TILES[tileAt(x, y)]?.fireOut; // la fogata queda en ceniza; el hogar rústico, apagado
    if (out) changeTile(x, y, out);
  }
}
