import { createWorld, addEntity, removeEntity, addComponent, hasComponent, query } from 'bitecs';
import { Position, Player, MoveIntent, Collider } from './ecs/components.js';
import { movementSystem, occupy, vacate, isOccupied } from './ecs/systems.js';
import { world as gameMap, isWalkable, findSpawn } from './world/map.js';
import { TILES } from './world/tiles.js';
import { savePosition } from './db.js';

const TICK_MS = 100;
const CHAT_MAX = 200;

const world = createWorld({ occupancy: new Map() });
const sockets = new Map(); // eid -> ws
const byUser = new Map();  // userId -> eid

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}
function broadcast(msg) {
  const data = JSON.stringify(msg);
  for (const ws of sockets.values()) if (ws.readyState === ws.OPEN) ws.send(data);
}

function playerView(eid) {
  return { id: Player.userId[eid], name: Player.name[eid], x: Position.x[eid], y: Position.y[eid] };
}
function allPlayers() {
  return query(world, [Player, Position]).map(playerView);
}
function systemChat(text) {
  broadcast({ t: 'chat', from: null, text, ts: Date.now() });
}

export function joinPlayer(ws, user) {
  // Un usuario = una sesión activa: expulsa la conexión anterior.
  const prev = byUser.get(user.id);
  if (prev !== undefined) {
    const oldWs = sockets.get(prev);
    leavePlayer(prev, oldWs, true);
    oldWs.close(4000, 'Sesión iniciada en otro lugar');
  }

  let pos = { x: user.x, y: user.y };
  if (pos.x == null || !isWalkable(pos.x, pos.y) || isOccupied(world, pos.x, pos.y)) {
    pos = findSpawn((x, y) => isOccupied(world, x, y));
  }

  const eid = addEntity(world);
  addComponent(world, eid, Position);
  addComponent(world, eid, Player);
  addComponent(world, eid, Collider);
  Position.x[eid] = pos.x;
  Position.y[eid] = pos.y;
  Player.userId[eid] = user.id;
  Player.name[eid] = user.username;
  occupy(world, eid);

  sockets.set(eid, ws);
  byUser.set(user.id, eid);

  send(ws, { t: 'init', selfId: user.id, map: gameMap.rows, tileset: TILES, players: allPlayers() });
  broadcast({ t: 'join', player: playerView(eid) });
  systemChat(`${user.username} ha entrado al mundo.`);
  return eid;
}

// Se compara el ws para ignorar conexiones ya expulsadas (los eid se reciclan).
export function leavePlayer(eid, ws, silent = false) {
  if (sockets.get(eid) !== ws) return;
  const userId = Player.userId[eid];
  const name = Player.name[eid];
  savePosition(userId, Position.x[eid], Position.y[eid]);
  vacate(world, eid);
  removeEntity(world, eid);
  sockets.delete(eid);
  byUser.delete(userId);
  broadcast({ t: 'leave', id: userId });
  if (!silent) systemChat(`${name} ha salido del mundo.`);
}

export function handleMessage(eid, ws, raw) {
  if (sockets.get(eid) !== ws) return;
  let msg;
  try { msg = JSON.parse(raw); } catch { return; }
  if (!msg || typeof msg !== 'object') return;

  if (msg.t === 'move') {
    const dx = Math.sign(Number(msg.dx) || 0);
    const dy = Math.sign(Number(msg.dy) || 0);
    if ((dx || dy) && !hasComponent(world, eid, MoveIntent)) {
      addComponent(world, eid, MoveIntent); // 1 movimiento por tick
      MoveIntent.dx[eid] = dx;
      MoveIntent.dy[eid] = dy;
    }
  } else if (msg.t === 'chat') {
    const text = String(msg.text ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, CHAT_MAX);
    if (text) broadcast({ t: 'chat', from: Player.name[eid], text, ts: Date.now() });
  }
}

export function startLoop() {
  setInterval(() => {
    const moved = movementSystem(world);
    if (moved.length) broadcast({ t: 'moves', players: moved.map(playerView) });
  }, TICK_MS);
}

export function saveAll() {
  for (const eid of sockets.keys()) savePosition(Player.userId[eid], Position.x[eid], Position.y[eid]);
}
