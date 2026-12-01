import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { register, login } from './auth.js';
import { getUserByToken, deleteSession } from './db.js';
import { ensureWorld } from './world/map.js';
import {
  joinPlayer, leavePlayer, handleMessage, startLoop, saveAll, archetypeList, createCharacter, deleteCharacter,
  listCharacters, playable, kickUser, lobbyInfo, CHAR_MAX,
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

// Token de la página (lobby, personajes): cabecera Authorization: Bearer <token>.
const bearer = (req) => /^Bearer (\S{1,64})$/.exec(req.headers.authorization ?? '')?.[1];

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');

  if (req.method === 'POST' && (url.pathname === '/api/login' || url.pathname === '/api/register')) {
    const { username, password } = await readBody(req);
    const result = url.pathname === '/api/login' ? login(username, password) : register(username, password);
    if (result.error) return json(res, 400, result);
    kickUser(result.id); // una sesión por cuenta: gana el último login (auth.js ya borró los tokens viejos)
    return json(res, 200, { token: result.token, username: result.username });
  }
  if (req.method === 'GET' && url.pathname === '/api/lobby') return json(res, 200, lobbyInfo());

  if (url.pathname === '/api/logout' || url.pathname.startsWith('/api/characters')) {
    const token = bearer(req);
    const user = token && getUserByToken(token);
    if (!user) return json(res, 401, { error: 'No autenticado' });
    if (req.method === 'POST' && url.pathname === '/api/logout') {
      deleteSession(token);
      return json(res, 200, { ok: true });
    }
    if (req.method === 'GET' && url.pathname === '/api/characters') {
      return json(res, 200, { username: user.username, max: CHAR_MAX, characters: listCharacters(user), archetypes: archetypeList() });
    }
    if (req.method === 'POST' && url.pathname === '/api/characters') {
      const result = createCharacter(user, await readBody(req));
      return json(res, result.error ? 400 : 200, result);
    }
    const del = /^\/api\/characters\/(\d{1,9})$/.exec(url.pathname);
    if (req.method === 'DELETE' && del) {
      const result = deleteCharacter(user, Number(del[1]));
      return json(res, result.error ? 400 : 200, result);
    }
    return json(res, 404, { error: 'No existe' });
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

// /ws?token=…&pj=<id de personaje>. 4001 = token inválido (vuelve al lobby), 4003 = personaje que no es suyo o
// que hay que recrear (vuelve a personajes), 4000 = expulsado por otra conexión de la cuenta.
wss.on('connection', (ws, req) => {
  const params = new URL(req.url, 'http://x').searchParams;
  const token = params.get('token');
  const user = token && getUserByToken(token);
  if (!user) return ws.close(4001, 'No autenticado');
  const char = playable(user, Number(params.get('pj')));
  if (!char) return ws.close(4003, 'Personaje no disponible');
  const eid = joinPlayer(ws, user, char);
  ws.on('message', (data) => handleMessage(eid, ws, data.toString()));
  ws.on('close', () => leavePlayer(eid, ws));
});

ensureWorld();
startLoop();
server.listen(PORT, () => console.log(`Servidor en http://localhost:${PORT}`));

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { saveAll(); process.exit(0); });
}
