// Orquestación: conexiones, mensajes del cliente, bucle de tick y envío por FOV.
// La lógica de juego vive en ecs/systems.js; los textos del log en messages.js.
import { createWorld, addComponent, removeComponent, hasComponent, query, entityExists } from 'bitecs';
import {
  Position, Player, MoveIntent, Net, Look, Actor, Inventory, CombatMode, Creature, Dying, Ghost, Pile, Sneaking, Hidden, Running, Working,
  Resting,
} from './ecs/components.js';
import {
  movementSystem, combatSystem, aiSystem, dyingSystem, regenSystem, stealthSystem, runSystem, breathMax, enqueueMove,
  isOccupied, updateVision, raiseAbility, toggleLock,
  perceives, reveal, steal, FOV_RADIUS, spawnPlayer, destroyEntity, addToPile, takeFromPile, pileAt, rangedAttack,
  startWork, workSystem, craft, toggleRest, gear, fatigueSystem,
} from './ecs/systems.js';
import { world as gameMap, isWalkable, inBounds, findSpawn, getChunk, setTile, tileAt, CHUNK, ARENA } from './world/map.js';
import { TILES } from './world/tiles.js';
import { ITEMS, equipped, toggleEquip, itemName, slotOf, weightOf } from './rules/items.js';
import { newCharacter, needsCharacter as needsNew, migrateCharacter, sheet, ROUND_MS, ABILITIES, canRun } from './rules/dnd.js';
import { limits, fatigueState } from './rules/load.js';
import { ARCHETYPES, SKILLS } from './rules/progression.js';
import { RECIPES, FIRE_MS } from './rules/recipes.js';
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
  occupancy: new Map(), vision: new Map(), piles: new Map(), spotted: new Map(), study: new Map(), nextNetId: 1, dirty: new Set(), dirtySelf: new Set(),
});
const sockets = new Map(); // eid -> ws
const byUser = new Map();  // userId -> eid
// eid -> {cx, cy, sent: Set<"cx,cy">, ents: Set<eid>}: chunks y entidades que tiene dibujados ese cliente.
const views = new Map();
const hintAt = new Map();  // eid -> último aviso de modo combate
const fires = new Map();   // "x,y" -> hasta cuándo arde la fogata (copia en memoria de la tabla `fires`)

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
  if (hasComponent(world, eid, Hidden)) v.hidden = true; // solo lo reciben quienes lo perciben
  if (hasComponent(world, eid, Running)) v.running = true;
  if (hasComponent(world, eid, Resting)) v.resting = true;
  if (hasComponent(world, eid, Player) && fatigueState(Actor.stats[eid])) v.tired = fatigueState(Actor.stats[eid]); // 1 fatigado, 2 exhausto
  if (hasComponent(world, eid, Working)) v.work = [Working.x[eid], Working.y[eid]]; // el cliente hace parpadear ese tile
  if (hasComponent(world, eid, Pile)) v.items = Pile.items[eid];
  return v;
}

// Hoja de personaje e inventario: solo al dueño.
function sendSelf(eid) {
  const s = Actor.stats[eid], items = Inventory.items[eid];
  send(sockets.get(eid), {
    t: 'self', sheet: sheet(s, gear(world, eid)), items,
    combat: hasComponent(world, eid, CombatMode), down: hasComponent(world, eid, Dying),
    sneak: hasComponent(world, eid, Sneaking), hidden: hasComponent(world, eid, Hidden),
    seenBy: world.spotted.get(eid)?.size ?? 0, // cuántos lo detectaron estando oculto
    running: hasComponent(world, eid, Running),
    resting: hasComponent(world, eid, Resting),
    breath: { used: Actor.breath[eid], max: breathMax(world, eid) },
    winded: Math.max(0, Actor.windedUntil[eid] - Date.now()), // ms que faltan para poder volver a correr
    work: hasComponent(world, eid, Working) // trabajo en curso (oficios): verbo y ms que faltan
      ? { verb: TILES[tileAt(Working.x[eid], Working.y[eid])]?.work?.verb ?? 'trabajar', ms: Math.max(0, Working.until[eid] - Date.now()) } : null,
  });
}

// Las entidades se envían filtradas por FOV, nunca con broadcast: a cada cliente solo le llegan las que
// percibe (perceives: las ve y no están ocultas para él).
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
      if (perceives(world, r, p)) {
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

// Cambia un tile en caliente: lo guarda, lo manda a quien tiene su chunk y recalcula la visión de los
// jugadores cercanos (pudo dejar de tapar, o de bloquear el paso).
function changeTile(x, y, id) {
  setTile(x, y, id);
  const k = `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`;
  for (const [eid, v] of views) {
    if (v.sent.has(k)) send(sockets.get(eid), { t: 'tile', x, y, id });
    if (Math.max(Math.abs(Position.x[eid] - x), Math.abs(Position.y[eid] - y)) <= FOV_RADIUS) {
      updateVision(world, eid);
      world.dirty.add(eid); // syncVisibility vuelve a mirar qué ve
    }
  }
}

// Un trabajo terminado (workSystem): el tile cambia y lo obtenido cae a los pies del jugador.
function harvest(ev) {
  if (ev.into) changeTile(ev.x, ev.y, ev.into);
  const { px: x, py: y, item: base, qty } = ev;
  addToPile(world, x, y, [{ id: db.createItem(null, base, { x, y, qty }), base, qty }]);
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
    if ([ev.a, ev.b].some((e) => live(e) && e !== r && perceives(world, r, e))) out.add(r);
  }
  return out;
}

// Destello en la casilla de `b` (animación del cliente: golpe, fallo, caída, muerte). null = sin destello.
const FLASH = {
  attack: (ev) => (ev.hit ? 'hit' : 'miss'),
  bleed: () => 'hit',
  down: () => 'down',
  death: () => 'death',
};

function handleEvents(events) {
  const now = Date.now();
  for (const ev of events) {
    if (ev.type === 'peaceful') {
      if (now - (hintAt.get(ev.a) ?? 0) < HINT_MS) continue;
      hintAt.set(ev.a, now);
    }
    const b = ev.b ?? -1, kind = FLASH[ev.type]?.(ev);
    const flash = kind && b >= 0 && entityExists(world, b) ? { x: Position.x[b], y: Position.y[b], kind } : null;
    for (const r of witnesses(ev)) {
      const m = describe(ev, r);
      if (m) log(r, m.kind, m.text);
      if (ev.path?.length) send(sockets.get(r), { t: 'fx', path: ev.path, glyph: ev.glyph, color: ev.color });
      if (flash) send(sockets.get(r), { t: 'fx', flash });
    }
    if (ev.type === 'death' && ev.creature) despawn(ev.b);
    else if (ev.type === 'death') db.groundItems(ev.dropped, ev.x, ev.y);
    else if (ev.type === 'harvest') harvest(ev);
    if (['death', 'level', 'skill', 'skillDown', 'competence', 'feat', 'steal', 'raise', 'harvest', 'craft', 'craftFail', 'fatigue'].includes(ev.type)) {
      for (const e of [ev.a, ev.b]) {
        if (e >= 0 && entityExists(world, e) && hasComponent(world, e, Player)) db.saveStats(Player.userId[e], Actor.stats[e]);
      }
    }
  }
}

// ---------- Conexión ----------
// Creación del personaje (index.js la pide antes de joinPlayer): sin personaje o con el formato anterior.
export const needsCharacter = (user) => needsNew(user.stats);
export const archetypeList = () => Object.entries(ARCHETYPES).map(([key, a]) => ({ key, name: a.name, text: a.text }));

// Mensaje {t:'create', archetype} del cliente: tira los atributos, reemplaza el inventario por el kit del
// arquetipo (armas, armaduras y escudos equipados) y guarda. Devuelve false si el mensaje no sirve.
export function createCharacter(user, raw) {
  let msg;
  try { msg = JSON.parse(raw); } catch { return false; }
  if (msg?.t !== 'create' || typeof msg.archetype !== 'string' || !Object.hasOwn(ARCHETYPES, msg.archetype)) return false;
  const { s, rolls } = newCharacter(msg.archetype);
  db.deleteInventory(user.id);
  const slots = new Set(); // se equipa el primero de cada ranura (el arquero empuña el arco, no la daga)
  for (const base of ARCHETYPES[msg.archetype].kit) {
    const slot = slotOf(base), equip = !!slot && !slots.has(slot);
    if (equip) slots.add(slot);
    db.createItem(user.id, base, { equipped: equip, qty: ITEMS[base].stack ?? 1 });
  }
  db.saveStats(user.id, s);
  user.stats = JSON.stringify(s);
  user.newChar = { archetype: msg.archetype, rolls }; // joinPlayer lo cuenta en el log
  return true;
}

export function joinPlayer(ws, user) {
  // Un usuario = una sesión activa: expulsa la conexión anterior.
  const prev = byUser.get(user.id);
  if (prev !== undefined) {
    const oldWs = sockets.get(prev);
    leavePlayer(prev, oldWs, true);
    oldWs.close(4000, 'Sesión iniciada en otro lugar');
  }

  const stats = migrateCharacter(JSON.parse(user.stats)); // createCharacter ya pasó si hacía falta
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
    recipes: Object.entries(RECIPES).map(([key, r]) => ({ key, name: r.name, needs: r.needs, place: !!r.place })),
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
  if (user.newChar) {
    const { archetype, rolls } = user.newChar;
    log(eid, 'level', `Empiezas como ${ARCHETYPES[archetype].name.toLowerCase()}. Tirada (4d6, sin el menor): ${rolls.join(', ')} → `
      + ABILITIES.map((a) => `${a.toUpperCase()} ${stats.ab[a]}`).join(' ') + '.');
    log(eid, 'sys', 'Mejoras lo que practicas: tus habilidades suben con el uso y te dan el nivel. Pulsa @ para ver tu hoja.');
    delete user.newChar;
  }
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
const names = (items) => items.map((i) => itemName(i.base, i.qty)).join(', ');
// ¿Puede cargar `extra` lb más sin pasar de su carga pesada máxima (D&D 3.5, por Fuerza)?
const fits = (eid, extra) => weightOf(Inventory.items[eid]) + extra <= limits(Actor.stats[eid].ab.fue).heavy;

// Suma objetos al inventario: los apilables (munición) se juntan con la pila del mismo tipo que ya tenga
// (la fila recogida se borra); el resto se agrega tal cual. items = [{id, base, qty}] que ya son suyos o del suelo.
function addToInventory(eid, items) {
  const inv = Inventory.items[eid], fresh = [];
  for (const it of items) {
    const same = ITEMS[it.base].stack && inv.find((i) => i.base === it.base);
    if (same) {
      same.qty += it.qty;
      db.setQty(same.id, same.qty);
      db.deleteItem(it.id);
    } else {
      inv.push({ id: it.id, base: it.base, equipped: false, qty: it.qty });
      fresh.push(it.id);
    }
  }
  db.giveItems(fresh, Player.userId[eid]);
  world.dirtySelf.add(eid);
}

// Saca 1 unidad de un objeto del inventario (disparar/arrojar) y la deja en (x, y), o la destruye si broke.
// Una pila conserva el resto; el objeto suelto sale del inventario (y se desequipa).
function launchOne(eid, it, { x, y }, broke) {
  const inv = Inventory.items[eid];
  if (it.qty > 1) {
    it.qty--;
    db.setQty(it.id, it.qty);
    if (!broke) addToPile(world, x, y, [{ id: db.createItem(null, it.base, { x, y }), base: it.base, qty: 1 }]);
  } else {
    inv.splice(inv.indexOf(it), 1);
    if (broke) db.deleteItem(it.id);
    else {
      db.groundItems([it.id], x, y);
      addToPile(world, x, y, [{ id: it.id, base: it.base, qty: 1 }]);
    }
  }
  world.dirtySelf.add(eid);
}

// Gasta materiales del inventario: needs = {objeto: cantidad} (ya se comprobó que alcanzan). Baja la cantidad
// de las pilas o borra la fila cuando se acaba.
function consume(eid, needs) {
  const inv = Inventory.items[eid];
  for (const [base, n] of Object.entries(needs)) {
    let left = n;
    for (const it of inv.filter((i) => i.base === base)) {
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

// Enciende (o aviva) la fogata de (x, y): tile F que arde FIRE_MS.
function lightFire(x, y) {
  const until = Date.now() + FIRE_MS;
  if (tileAt(x, y) !== 'F') changeTile(x, y, 'F');
  fires.set(`${x},${y}`, until);
  db.setFire(x, y, until);
}

// Fogatas vencidas → ceniza (quien descansaba deja de hacerlo en regenSystem).
function burnOut(now) {
  for (const [k, until] of fires) {
    if (now < until) continue;
    const [x, y] = k.split(',').map(Number);
    fires.delete(k);
    db.deleteFire(x, y);
    if (tileAt(x, y) === 'F') changeTile(x, y, 'e');
  }
}

// Disparo o lanzamiento hacia (msg.x, msg.y): valida casilla visible, alcance y asalto; resuelve con
// rangedAttack y mueve el objeto que vuela (it: entrada del inventario; weapon: catálogo del arma usada).
function launch(eid, msg, mode, weapon, it) {
  const { x, y } = msg, now = Date.now();
  if (!Number.isInteger(x) || !Number.isInteger(y) || !inBounds(x, y)) return;
  const tiles = Math.max(Math.abs(x - Position.x[eid]), Math.abs(y - Position.y[eid]));
  if (!tiles) return;
  if (!world.vision.get(eid)?.has(y * gameMap.width + x)) return log(eid, 'warn', 'No ves ese lugar.');
  const max = mode === 'fire' ? weapon.fireTiles : ITEMS[it.base].throwTiles;
  if (tiles > max) return log(eid, 'warn', `Está fuera de alcance (máximo ${max} casillas).`);
  if (now < Actor.nextAttack[eid]) return log(eid, 'warn', 'Todavía te estás recuperando del último ataque.');
  const r = rangedAttack(world, eid, x, y, { mode, weapon, base: it.base }, now);
  launchOne(eid, it, r.land, r.broke);
  handleEvents(r.events);
}

// Puede manipular objetos (ni fantasma ni moribundo).
function canHandle(eid) {
  if (hasComponent(world, eid, Ghost)) return log(eid, 'warn', 'Eres un fantasma: no puedes tocar nada.'), false;
  if (hasComponent(world, eid, Dying)) return log(eid, 'warn', 'Estás en el suelo: no puedes hacer eso.'), false;
  return true;
}

// Corriendo no se ataca, ni se dispara, ni se roba.
function notRunning(eid) {
  if (!hasComponent(world, eid, Running)) return true;
  log(eid, 'warn', 'Estás corriendo: pulsa R para parar.');
  return false;
}

// Un handler por tipo de mensaje. Cada uno valida lo suyo (el servidor es autoritativo).
const HANDLERS = {
  move(eid, msg) {
    const dx = Math.sign(Number(msg.dx) || 0);
    const dy = Math.sign(Number(msg.dy) || 0);
    if (dx || dy) enqueueMove(world, eid, dx, dy); // cola corta; la velocidad la aplica movementSystem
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
        const stacks = ITEMS[base].stack && Inventory.items[eid].some((i) => i.base === base);
        if (!stacks && Inventory.items[eid].length >= INVENTORY_MAX) return false;
        const qty = ITEMS[base].stack ?? 1;
        addToInventory(eid, [{ id: db.createItem(Player.userId[eid], base, { qty }), base, qty }]);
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
    // Por peso: solo lo que quepa (en orden), sin pasar de la carga pesada.
    let lb = weightOf(Inventory.items[eid]);
    const max = limits(Actor.stats[eid].ab.fue).heavy, want = [], heavy = [];
    for (const id of itemIds(msg.ids).slice(0, free)) {
      const it = Pile.items[pile].find((i) => i.id === id);
      if (!it) continue;
      const w = ITEMS[it.base].lb * it.qty;
      if (lb + w <= max) {
        lb += w;
        want.push(id);
      } else {
        heavy.push(it);
      }
    }
    if (heavy.length) log(eid, 'warn', `Demasiado peso: no puedes cargar ${names(heavy)} (máximo ${max} lb; suelta algo con d).`);
    const taken = takeFromPile(world, pile, want);
    if (!taken.length) return;
    if (!Pile.items[pile].length) despawn(pile);
    addToInventory(eid, taken);
    log(eid, 'info', `Recoges: ${names(taken)}.`);
  },

  drop(eid, msg) {
    if (!canHandle(eid)) return;
    const want = new Set(itemIds(msg.ids));
    const dropped = Inventory.items[eid].filter((i) => want.has(i.id));
    if (!dropped.length) return;
    Inventory.items[eid] = Inventory.items[eid].filter((i) => !want.has(i.id));
    const [x, y] = here(eid);
    db.groundItems(dropped.map((i) => i.id), x, y);
    addToPile(world, x, y, dropped.map(({ id, base, qty }) => ({ id, base, qty })));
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

  // Modo sigilo (tecla s): media velocidad; al asalto siguiente intenta ocultarse.
  sneak(eid) {
    if (!canHandle(eid)) return;
    const on = !hasComponent(world, eid, Sneaking);
    if (on) {
      if (hasComponent(world, eid, Running)) removeComponent(world, eid, Running); // sigilo y correr se excluyen
      world.dirty.add(eid);
      addComponent(world, eid, Sneaking);
      Sneaking.nextCheck[eid] = 0;
    } else {
      removeComponent(world, eid, Sneaking);
      reveal(world, eid);
    }
    log(eid, 'combat', on
      ? 'SIGILO ACTIVADO: vas a media velocidad e intentas ocultarte (quien ya te mira te sigue viendo).'
      : 'Sigilo desactivado.');
    world.dirtySelf.add(eid);
  },

  // Correr (tecla R): ×4 velocidad, sin atacar y desprevenido; gasta aliento (runSystem).
  run(eid) {
    if (!canHandle(eid)) return;
    const on = !hasComponent(world, eid, Running);
    const winded = Math.ceil((Actor.windedUntil[eid] - Date.now()) / 1000);
    if (on && winded > 0) return log(eid, 'warn', `Estás sin aliento: no puedes correr todavía (${winded} s).`);
    if (on && !canRun(Actor.stats[eid])) return log(eid, 'warn', 'Estás demasiado cansado para correr. Descansa junto a una fogata (z).');
    if (on) {
      addComponent(world, eid, Running);
      removeComponent(world, eid, Sneaking); // correr y sigilo se excluyen
      reveal(world, eid);
    } else {
      removeComponent(world, eid, Running);
    }
    log(eid, 'combat', on
      ? '» CORRIENDO: vas mucho más rápido, pero no puedes atacar y te pillan desprevenido. R para parar.'
      : 'Dejas de correr.');
    world.dirty.add(eid);
    world.dirtySelf.add(eid);
  },

  // Gastar un punto de característica (+1 a msg.ab).
  raise(eid, msg) {
    if (!ABILITIES.includes(msg.ab)) return;
    const events = [];
    const value = raiseAbility(world, eid, msg.ab, events);
    if (value === null) return log(eid, 'warn', 'No tienes puntos de característica para gastar.');
    handleEvents([{ type: 'raise', a: eid, ab: msg.ab, value, private: true }, ...events]);
  },

  // Bloquear/desbloquear una habilidad (una bloqueada no pierde rangos por el tope total).
  lock(eid, msg) {
    if (typeof msg.skill !== 'string' || !Object.hasOwn(SKILLS, msg.skill)) return;
    const locked = toggleLock(world, eid, msg.skill);
    log(eid, 'info', `${SKILLS[msg.skill].name}: ${locked ? 'bloqueada (no perderá rangos)' : 'desbloqueada'}.`);
    db.saveStats(Player.userId[eid], Actor.stats[eid]);
  },

  // Robar a un jugador adyacente en la dirección {dx, dy}.
  steal(eid, msg) {
    if (!canHandle(eid) || !notRunning(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    const b = world.occupancy.get(`${Position.x[eid] + dx},${Position.y[eid] + dy}`);
    if ((!dx && !dy) || b === undefined || !hasComponent(world, b, Player)) return log(eid, 'warn', 'Solo puedes robar a otro jugador que tengas al lado.');
    if (Inventory.items[eid].length >= INVENTORY_MAX) return log(eid, 'warn', 'Llevas demasiadas cosas.');
    const now = Date.now();
    if (now < Actor.nextAttack[eid]) return log(eid, 'warn', 'Todavía te estás recuperando de tu última acción.');
    const r = steal(world, eid, b, now);
    if (r.item) {
      Inventory.items[b] = Inventory.items[b].filter((i) => i !== r.item);
      world.dirtySelf.add(b);
      if (fits(eid, ITEMS[r.item.base].lb * r.item.qty)) addToInventory(eid, [r.item]);
      else { // demasiado peso: cae a los pies del ladrón
        const [x, y] = here(eid);
        db.groundItems([r.item.id], x, y);
        addToPile(world, x, y, [{ id: r.item.id, base: r.item.base, qty: r.item.qty }]);
        log(eid, 'warn', 'Demasiado peso: lo robado cae a tus pies.');
      }
    }
    handleEvents(r.events);
  },

  // Trabajar el tile adyacente en la dirección {dx, dy} (talar, picar…): oficios, ver `work` en tiles.js.
  work(eid, msg) {
    if (!canHandle(eid)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    if (!dx && !dy) return;
    const r = startWork(world, eid, Position.x[eid] + dx, Position.y[eid] + dy, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents([r]);
  },

  // Fabricar la receta msg.key (RECIPES); las que colocan algo usan la casilla vecina {dx, dy}.
  craft(eid, msg) {
    if (!canHandle(eid) || typeof msg.key !== 'string' || !Object.hasOwn(RECIPES, msg.key)) return;
    const dx = Math.sign(Number(msg.dx) || 0), dy = Math.sign(Number(msg.dy) || 0);
    if (RECIPES[msg.key].place && !dx && !dy) return;
    const x = Position.x[eid] + dx, y = Position.y[eid] + dy;
    if (RECIPES[msg.key].place && !inBounds(x, y)) return;
    const r = craft(world, eid, msg.key, x, y, Date.now());
    if (typeof r === 'string') return log(eid, 'warn', r);
    consume(eid, r.spend);
    if (r.item) {
      const qty = ITEMS[r.item].stack ?? 1, mine = ITEMS[r.item].stack && Inventory.items[eid].some((i) => i.base === r.item);
      if ((mine || Inventory.items[eid].length < INVENTORY_MAX) && fits(eid, ITEMS[r.item].lb * qty)) {
        addToInventory(eid, [{ id: db.createItem(Player.userId[eid], r.item, { qty }), base: r.item, qty }]);
      } else {
        const [px, py] = here(eid);
        addToPile(world, px, py, [{ id: db.createItem(null, r.item, { x: px, y: py, qty }), base: r.item, qty }]);
      }
    }
    if (r.place) lightFire(r.place.x, r.place.y);
    handleEvents(r.events);
  },

  // Descansar junto a una fogata (tecla z): activa/desactiva.
  rest(eid) {
    if (!canHandle(eid)) return;
    const r = toggleRest(world, eid);
    if (typeof r === 'string') return log(eid, 'warn', r);
    handleEvents([r]);
  },

  // Disparar el arma a distancia empuñada con la primera pila de su munición.
  fire(eid, msg) {
    if (!canHandle(eid) || !notRunning(eid)) return;
    const items = Inventory.items[eid], w = equipped(items).weapon;
    if (!w?.ammo) return log(eid, 'warn', 'No empuñas un arma a distancia (arco, ballesta u honda).');
    const ammo = items.find((i) => ITEMS[i.base].cat === 'municion' && ITEMS[i.base].ammo === w.ammo);
    if (!ammo) return log(eid, 'warn', `No tienes munición para ${w.name}.`);
    launch(eid, msg, 'fire', w, ammo);
  },

  // Arrojar cualquier objeto del inventario (si estaba equipado, se lo quita).
  throw(eid, msg) {
    if (!canHandle(eid) || !notRunning(eid)) return;
    const it = Inventory.items[eid].find((i) => i.id === msg.id);
    if (it) launch(eid, msg, 'throw', ITEMS[it.base], it);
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
  events.push(...combatSystem(world, now), ...dyingSystem(world, now), ...stealthSystem(world, now), ...runSystem(world, now),
    ...workSystem(world, now));
  events.push(...regenSystem(world, now), ...fatigueSystem(world, now));
  burnOut(now);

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
  for (const r of db.loadGroundItems()) if (ITEMS[r.base]) addToPile(world, r.x, r.y, [{ id: r.id, base: r.base, qty: r.qty }]);
  for (const f of db.loadFires()) fires.set(`${f.x},${f.y}`, f.until); // las vencidas se apagan en el primer tick
  world.dirty.clear();
  setInterval(tick, TICK_MS);
}

export function saveAll() {
  for (const eid of sockets.keys()) {
    db.savePosition(Player.userId[eid], Position.x[eid], Position.y[eid]);
    db.saveStats(Player.userId[eid], Actor.stats[eid]);
  }
}
