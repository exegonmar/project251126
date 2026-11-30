import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { register, login } from './auth.js';
import { getUserByToken } from './db.js';
import { ensureWorld } from './world/map.js';
import {
  joinPlayer, leavePlayer, handleMessage, startLoop, saveAll, needsCharacter, archetypeList, createCharacter,
} from './game.js';

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript' };

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 10_000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(data)); } catch { resolve({}); } });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');

  if (req.method === 'POST' && (url.pathname === '/api/login' || url.pathname === '/api/register')) {
    const { username, password } = await readBody(req);
    const result = url.pathname === '/api/login' ? login(username, password) : register(username, password);
    return json(res, result.error ? 400 : 200, result);
  }

  if (req.method !== 'GET') return json(res, 405, { error: 'Método no permitido' });

  const file = normalize(join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname));
  if (!file.startsWith(PUBLIC)) return json(res, 403, { error: 'Prohibido' });
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('Not found');
  }
});

const wss = new WebSocketServer({ server, path: '/ws', perMessageDeflate: true }); // comprime los chunks

wss.on('connection', (ws, req) => {
  const token = new URL(req.url, 'http://x').searchParams.get('token');
  const user = token && getUserByToken(token);
  if (!user) return ws.close(4001, 'No autenticado');
  if (!needsCharacter(user)) return enter(ws, user);

  // Sin personaje (o del formato anterior): el cliente elige arquetipo y recién entonces entra al mundo.
  ws.send(JSON.stringify({ t: 'create', archetypes: archetypeList() }));
  const onCreate = (data) => {
    if (!createCharacter(user, data.toString())) return;
    ws.off('message', onCreate);
    enter(ws, user);
  };
  ws.on('message', onCreate);
});

function enter(ws, user) {
  if (ws.readyState !== ws.OPEN) return;
  const eid = joinPlayer(ws, user);
  ws.on('message', (data) => handleMessage(eid, ws, data.toString()));
  ws.on('close', () => leavePlayer(eid, ws));
}

ensureWorld();
startLoop();
server.listen(PORT, () => console.log(`Servidor en http://localhost:${PORT}`));

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { saveAll(); process.exit(0); });
}
