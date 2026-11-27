// Orquestación: conexiones, mensajes del cliente, bucle de tick y envío por FOV.
// La lógica de juego vive en ecs/systems.js; los textos del log en messages.js.
import { createWorld, addComponent, removeComponent, hasComponent, query, entityExists } from 'bitecs';
import {
  Position, Player, MoveIntent, Net, Look, Actor, Inventory, CombatMode, Creature, Dying, Ghost, Pile,
} from './ecs/components.js';
import {
  movementSystem, combatSystem, aiSystem, dyingSystem, regenSystem, isOccupied, updateVision, sees, FOV_RADIUS,
  spawnPlayer, destroyEntity, addToPile, takeFromPile, pileAt,
} from './ecs/systems.js';
import { world as gameMap, isWalkable, findSpawn, getChunk, CHUNK, ARENA } from './world/map.js';
import { TILES } from './world/tiles.js';
import { ITEMS, STARTING_KIT, equipped, toggleEquip } from './rules/items.js';
import { newCharacter, migrateCharacter, sheet, ROUND_MS } from './rules/dnd.js';
import * as db from './db.js';
import { describe } from './messages.js';
import { runCommand } from './arena.js';

const TICK_MS = 100;
const CHAT_MAX = 200;
const VIEW_R = 2;          // chunks enviados alrededor del jugador (radio Chebyshev: 5×5)
const KEEP_R = 3;          // más lejos que esto, el cliente los descarta (misma regla en ambos lados)
const INVENTORY_MAX = 52;  // letras a–z y A–Z
const HINT_MS = 2000;      // el aviso "modo combate desactivado" se repite como mucho cada HINT_MS

const world = createWorld({
  occupancy: new Map(), vision: new Map(), piles: new Map(), nextNetId: 1, dirty: new Set(), dirtySelf: new Set(),
});
const sockets = new Map(); // eid -> ws
const byUser = new Map();  // userId -> eid
// eid -> {cx, cy, sent: Set<"cx,cy">, ents: Set<eid>}: chunks y entidades que tiene dibujados ese cliente.
const views = new Map();
const hintAt = new Map();  // eid -> último aviso de modo combate

function send(ws, msg) {
  if (ws?.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}
function broadcast(msg) {
  const data = JSON.stringify(msg);
  for (const ws of sockets.values()) if (ws.readyState === ws.OPEN) ws.send(data);
}
const log = (eid, kind, text) => send(sockets.get(eid), { t: 'log', kind, text });
const here = (eid) => [Position.x[eid], Position.y[eid]];

// Lo que el cliente sabe de una entidad visible.
function entView(eid) {
  const v = {
    id: Net.id[eid], name: Look.name[eid], glyph: Look.glyph[eid], color: Look.color[eid],
    x: Position.x[eid], y: Position.y[eid],
    kind: hasComponent(world, eid, Player) ? 'player' : hasComponent(world, eid, Creature) ? 'creature' : 'pile',
  };
  if (hasComponent(world, eid, Ghost)) v.ghost = true;
  if (hasComponent(world, eid, Dying)) v.down = true;
  if (hasComponent(world, eid, Pile)) v.items = Pile.items[eid];
  return v;
}

// Hoja de personaje e inventario: solo al dueño.
function sendSelf(eid) {
  const s = Actor.stats[eid], items = Inventory.items[eid];
  send(sockets.get(eid), {
    t: 'self', sheet: sheet(s, equipped(items)), items,
    combat: hasComponent(world, eid, CombatMode), down: hasComponent(world, eid, Dying),
  });
}

// Las entidades se envían filtradas por FOV, nunca con broadcast: a cada cliente solo le llegan las que ve.
// changed: Set de eids que se movieron, entraron o cambiaron. Envía `ents` (nuevas en la vista o cambiadas)
// y `gone` (ya no se ven).
function syncVisibility(changed) {
  const all = query(world, [Net, Position]);
  for (const r of query(world, [Player])) {
    const v = views.get(r);
    if (!v) continue;
    const show = changed.has(r) ? [r] : [], hide = [];
    for (const p of all) {
      if (p === r) continue;
      if (sees(world, r, p)) {
        if (!v.ents.has(p) || changed.has(p)) show.push(p);
        v.ents.add(p);
      } else if (v.ents.delete(p)) {
        hide.push(Net.id[p]);
      }
    }
    const ws = sockets.get(r);
    if (show.length) send(ws, { t: 'ents', list: show.map(entView) });
    if (hide.length) send(ws, { t: 'gone', ids: hide });
  }
}

// Borra una entidad avisando a quienes la tenían dibujada.
function despawn(eid) {
  for (const [r, v] of views) if (v.ents.delete(eid)) send(sockets.get(r), { t: 'gone', ids: [Net.id[eid]] });
  destroyEntity(world, eid);
}

// Lista de conectados (para el panel lateral; no depende del FOV).
function broadcastOnline() {
  broadcast({ t: 'online', names: query(world, [Player]).map((eid) => Player.name[eid]) });
}
// Envía los chunks que faltan alrededor del jugador cuando cambia de chunk (o si force).
function syncChunks(eid, force = false) {
  const v = views.get(eid);
  const cx = Math.floor(Position.x[eid] / CHUNK), cy = Math.floor(Position.y[eid] / CHUNK);
  if (!force && cx === v.cx && cy === v.cy) return;
  v.cx = cx;
  v.cy = cy;
  for (const k of v.sent) {
    const [kx, ky] = k.split(',').map(Number);
    if (Math.max(Math.abs(kx - cx), Math.abs(ky - cy)) > KEEP_R) v.sent.delete(k);
  }
  const list = [];
  const maxX = gameMap.width / CHUNK, maxY = gameMap.height / CHUNK;
  for (let y = Math.max(0, cy - VIEW_R); y <= Math.min(maxY - 1, cy + VIEW_R); y++) {
    for (let x = Math.max(0, cx - VIEW_R); x <= Math.min(maxX - 1, cx + VIEW_R); x++) {
      const k = `${x},${y}`;
      if (v.sent.has(k)) continue;
      v.sent.add(k);
      list.push({ cx: x, cy: y, data: Buffer.from(getChunk(x, y)).toString('latin1') });
    }
  }
  if (list.length) send(sockets.get(eid), { t: 'chunks', list });
}

function systemChat(text) {
  broadcast({ t: 'chat', from: null, text, ts: Date.now() });
}

// ---------- Eventos de los sistemas ----------
// Quién recibe el mensaje de un evento: los implicados y, si no es privado, quien ve a alguno.
function witnesses(ev) {
  const out = new Set();
  const live = (e) => e >= 0 && entityExists(world, e);
  for (const e of [ev.a, ev.b]) if (live(e) && sockets.has(e)) out.add(e);
  if (ev.private) return out;
  for (const r of query(world, [Player])) {
    if ([ev.a, ev.b].some((e) => live(e) && e !== r && sees(world, r, e))) out.add(r);
  }
  return out;
}

function handleEvents(events) {
  const now = Date.now();
  for (const ev of events) {
    if (ev.type === 'peaceful') {
      if (now - (hintAt.get(ev.a) ?? 0) < HINT_MS) continue;
      hintAt.set(ev.a, now);
    }
    for (const r of witnesses(ev)) {
      const m = describe(ev, r);
      if (m) log(r, m.kind, m.text);
    }
    if (ev.type === 'death' && ev.creature) despawn(ev.b);
    else if (ev.type === 'death') db.groundItems(ev.dropped, ev.x, ev.y);
    if (['death', 'level', 'practice'].includes(ev.type)) {
      for (const e of [ev.a, ev.b]) {
        if (e >= 0 && entityExists(world, e) && hasComponent(world, e, Player)) db.saveStats(Player.userId[e], Actor.stats[e]);
      }
    }
  }
}

// ---------- Conexión ----------
export function joinPlayer(ws, user) {
  // Un usuario = una sesión activa: expulsa la conexión anterior.
  const prev = byUser.get(user.id);
  if (prev !== undefined) {
    const oldWs = sockets.get(prev);
    leavePlayer(prev, oldWs, true);
    oldWs.close(4000, 'Sesión iniciada en otro lugar');
  }

  // Personaje nuevo (o cuenta anterior al combate): tirada de atributos y kit inicial equipado.
  let stats = user.stats ? migrateCharacter(JSON.parse(user.stats)) : null;
  if (!stats) {
    stats = newCharacter();
    db.saveStats(user.id, stats);
    for (const base of STARTING_KIT) db.createItem(user.id, base, { equipped: true });
  }
  const items = db.loadInventory(user.id).filter((i) => ITEMS[i.base]);

  let pos = { x: user.x, y: user.y };
  if (pos.x == null || !isWalkable(pos.x, pos.y) || (!stats.ghost && isOccupied(world, pos.x, pos.y))) {
    pos = findSpawn((x, y) => isOccupied(world, x, y));
  }

  const eid = spawnPlayer(world, user, pos.x, pos.y, stats, items);
  sockets.set(eid, ws);
  byUser.set(user.id, eid);
  views.set(eid, { cx: 0, cy: 0, sent: new Set(), ents: new Set() });

  send(ws, {
    t: 'init', selfId: Net.id[eid], width: gameMap.width, height: gameMap.height,
    chunk: CHUNK, keep: KEEP_R, fov: FOV_RADIUS, tileset: TILES, items: ITEMS, arena: ARENA,
    ents: [entView(eid)],
  });
  sendSelf(eid);
  syncChunks(eid, true);
  updateVision(world, eid);
  syncVisibility(new Set([eid])); // el nuevo recibe lo que ve y quienes lo ven, a él
  broadcastOnline();
  systemChat(`${user.username} ha entrado al mundo.`);
  if (ARENA) log(eid, 'sys', 'Arena de pruebas: escribe /ayuda en el chat para ver los comandos.');
  if (stats.ghost) log(eid, 'death', 'Eres un fantasma.');
  return eid;
}

// Se compara el ws para ignorar conexiones ya expulsadas (los eid se reciclan).
export function leavePlayer(eid, ws, silent = false) {
  if (sockets.get(eid) !== ws) return;
  const userId = Player.userId[eid];
  const name = Player.name[eid];
  db.savePosition(userId, Position.x[eid], Position.y[eid]);
  db.saveStats(userId, Actor.stats[eid]);
  despawn(eid);
  sockets.delete(eid);
  views.delete(eid);
  byUser.delete(userId);
  hintAt.delete(eid);
  broadcastOnline();
  if (!silent) systemChat(`${name} ha salido del mundo.`);
}

// ---------- Mensajes del cliente ----------
// Ids de objetos pedidos: enteros, sin repetir, como mucho INVENTORY_MAX.
const itemIds = (v) => (Array.isArray(v) ? [...new Set(v.filter(Number.isInteger))].slice(0, INVENTORY_MAX) : []);
const names = (items) => items.map((i) => ITEMS[i.base].name).join(', ');

// Puede manipular objetos (ni fantasma ni moribundo).
function canHandle(eid) {
  if (hasComponent(world, eid, Ghost)) return log(eid, 'warn', 'Eres un fantasma: no puedes tocar nada.'), false;
  if (hasComponent(world, eid, Dying)) return log(eid, 'warn', 'Estás en el suelo: no puedes hacer eso.'), false;
  return true;
}

// Un handler por tipo de mensaje. Cada uno valida lo suyo (el servidor es autoritativo).
const HANDLERS = {
  move(eid, msg) {
    const dx = Math.sign(Number(msg.dx) || 0);
    const dy = Math.sign(Number(msg.dy) || 0);
    if ((dx || dy) && !hasComponent(world, eid, MoveIntent)) {
      addComponent(world, eid, MoveIntent); // 1 movimiento en cola; la velocidad la aplica movementSystem
      MoveIntent.dx[eid] = dx;
      MoveIntent.dy[eid] = dy;
    }
  },

  chat(eid, msg) {
    const text = String(msg.text ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, CHAT_MAX);
    if (!text) return;
    if (!text.startsWith('/')) return broadcast({ t: 'chat', from: Player.name[eid], text, ts: Date.now() });
    if (!ARENA) return log(eid, 'warn', 'Los comandos solo existen en la arena (npm run arena).');
    runCommand({
      world, eid,
      reply: (kind, t) => log(eid, kind, t),
      emit: handleEvents,
      despawn,
      giveItem: (base) => {
        if (Inventory.items[eid].length >= INVENTORY_MAX) return false;
        Inventory.items[eid].push({ id: db.createItem(Player.userId[eid], base), base, equipped: false });
        world.dirtySelf.add(eid);
        return true;
      },
    }, text);
  },

  combat(eid) {
    if (hasComponent(world, eid, Ghost)) return log(eid, 'warn', 'Eres un fantasma: no puedes combatir.');
    const on = !hasComponent(world, eid, CombatMode);
    (on ? addComponent : removeComponent)(world, eid, CombatMode);
    log(eid, 'combat', on ? '⚔ MODO COMBATE ACTIVADO: chocar contra alguien lo ataca.' : 'Modo combate desactivado.');
    world.dirtySelf.add(eid);
  },

  pickup(eid, msg) {
    if (!canHandle(eid)) return;
    const pile = pileAt(world, ...here(eid));
    if (pile === undefined) return log(eid, 'warn', 'No hay nada aquí.');
    const free = INVENTORY_MAX - Inventory.items[eid].length;
    if (free <= 0) return log(eid, 'warn', 'Llevas demasiadas cosas.');
    const taken = takeFromPile(world, pile, itemIds(msg.ids).slice(0, free));
    if (!taken.length) return;
    if (!Pile.items[pile].length) despawn(pile);
    db.giveItems(taken.map((i) => i.id), Player.userId[eid]);
    Inventory.items[eid].push(...taken.map(({ id, base }) => ({ id, base, equipped: false })));
    log(eid, 'info', `Recoges: ${names(taken)}.`);
    world.dirtySelf.add(eid);
  },

  drop(eid, msg) {
    if (!canHandle(eid)) return;
    const want = new Set(itemIds(msg.ids));
    const dropped = Inventory.items[eid].filter((i) => want.has(i.id));
    if (!dropped.length) return;
    Inventory.items[eid] = Inventory.items[eid].filter((i) => !want.has(i.id));
    const [x, y] = here(eid);
    db.groundItems(dropped.map((i) => i.id), x, y);
    addToPile(world, x, y, dropped.map(({ id, base }) => ({ id, base })));
    log(eid, 'info', `Sueltas: ${names(dropped)}.`);
    world.dirtySelf.add(eid);
  },

  equip(eid, msg) {
    if (!canHandle(eid) || !Number.isInteger(msg.id)) return;
    const items = Inventory.items[eid];
    if (!toggleEquip(items, msg.id)) return;
    db.saveEquipped(items);
    const it = items.find((i) => i.id === msg.id);
    log(eid, 'info', `${it.equipped ? 'Te equipas' : 'Te quitas'}: ${ITEMS[it.base].name}.`);
    Actor.nextAttack[eid] = Math.max(Actor.nextAttack[eid], Date.now() + ROUND_MS); // cambiar equipo gasta el asalto
    world.dirtySelf.add(eid);
  },
};

export function handleMessage(eid, ws, raw) {
  if (sockets.get(eid) !== ws) return;
  let msg;
  try { msg = JSON.parse(raw); } catch { return; }
  if (!msg || typeof msg !== 'object' || !Object.hasOwn(HANDLERS, msg.t)) return;
  HANDLERS[msg.t](eid, msg);
}

// ---------- Bucle ----------
// Al pisar un montón, dice qué hay.
function notePile(eid) {
  const pile = pileAt(world, ...here(eid));
  if (pile !== undefined) log(eid, 'info', `Ves aquí: ${names(Pile.items[pile])}.`);
}

function tick() {
  const now = Date.now();
  aiSystem(world, now);
  const { moved, events } = movementSystem(world, now);
  events.push(...combatSystem(world, now), ...dyingSystem(world, now));
  regenSystem(world, now);

  const movedPlayers = moved.filter((e) => hasComponent(world, e, Player));
  for (const eid of movedPlayers) updateVision(world, eid);
  handleEvents(events);

  const changed = new Set([...moved, ...world.dirty]);
  world.dirty.clear();
  if (changed.size) syncVisibility(changed);
  for (const eid of movedPlayers) {
    syncChunks(eid);
    notePile(eid);
  }
  for (const eid of world.dirtySelf) if (sockets.has(eid)) sendSelf(eid);
  world.dirtySelf.clear();
}

export function startLoop() {
  // Objetos del suelo guardados → montones.
  for (const r of db.loadGroundItems()) if (ITEMS[r.base]) addToPile(world, r.x, r.y, [{ id: r.id, base: r.base }]);
  world.dirty.clear();
  setInterval(tick, TICK_MS);
}

export function saveAll() {
  for (const eid of sockets.keys()) {
    db.savePosition(Player.userId[eid], Position.x[eid], Position.y[eid]);
    db.saveStats(Player.userId[eid], Actor.stats[eid]);
  }
}
