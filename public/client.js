import { computeFov } from './fov.js';

const $ = (id) => document.getElementById(id);

// Teclas estilo DCSS (vi-keys) + flechas + numpad.
const KEYS = {
  h: [-1, 0], j: [0, 1], k: [0, -1], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1], ArrowRight: [1, 0],
  Numpad4: [-1, 0], Numpad2: [0, 1], Numpad8: [0, -1], Numpad6: [1, 0],
  Numpad7: [-1, -1], Numpad9: [1, -1], Numpad1: [-1, 1], Numpad3: [1, 1],
};
// Tamaño de la vista en casillas: se calcula según el tamaño de la ventana (ver measure()).
let viewW = 61, viewH = 25;
const probe = document.createElement('span');
probe.id = 'probe';
probe.textContent = 'M'.repeat(100);
document.body.appendChild(probe);

const odd = (n) => Math.max(11, n % 2 ? n : n - 1); // impar, para centrar al jugador
function measure() {
  const r = probe.getBoundingClientRect();
  const box = $('map');
  viewW = odd(Math.floor(box.clientWidth / (r.width / 100)));
  viewH = odd(Math.floor(box.clientHeight / r.height));
}
window.addEventListener('resize', () => { measure(); render(); });

let ws, tileset = {}, selfId = null;
// Chunks recibidos: "cx,cy" -> string de chunkSize² ids de tile. Se descartan los que quedan
// a más de keepR chunks del jugador (la misma regla que aplica el servidor).
const chunks = new Map();
let chunkSize = 64, keepR = 3;
const players = new Map(); // id -> {id, name, x, y}: solo los que el servidor dice que vemos
let online = [];           // nombres de todos los conectados

// Campo de visión (mismo algoritmo que el servidor). Claves y*worldW+x.
// visible = lo que se ve ahora; memory = todo lo visto en la sesión (se dibuja en gris).
const MEMORY_COLOR = '#444';
let worldW = 0, worldH = 0, fovR = 20;
let visible = new Set();
const memory = new Set();

// ---------- Login ----------
$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const action = e.submitter?.dataset.action ?? 'login';
  const res = await fetch(`/api/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: $('username').value, password: $('password').value }),
  });
  const data = await res.json();
  if (data.error) return ($('login-error').textContent = data.error);
  sessionStorage.setItem('token', data.token);
  connect(data.token);
});

// ---------- Red ----------
function connect(token) {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/ws?token=${encodeURIComponent(token)}`);

  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.t === 'init') {
      chunks.clear();
      chunkSize = msg.chunk;
      keepR = msg.keep;
      worldW = msg.width;
      worldH = msg.height;
      fovR = msg.fov;
      memory.clear();
      tileset = msg.tileset;
      selfId = msg.selfId;
      players.clear();
      msg.players.forEach((p) => players.set(p.id, p));
      $('login').hidden = true;
      $('game').hidden = false;
      measure();
    } else if (msg.t === 'online') {
      online = msg.names;
    } else if (msg.t === 'leave') { // salió de la vista o se desconectó
      players.delete(msg.id);
    } else if (msg.t === 'chunks') {
      msg.list.forEach((c) => chunks.set(`${c.cx},${c.cy}`, c.data));
    } else if (msg.t === 'moves') {
      msg.players.forEach((p) => players.set(p.id, p));
    } else if (msg.t === 'chat') {
      addChat(msg.from, msg.text);
      return;
    }
    render();
  };

  ws.onclose = (e) => {
    if (e.code === 4001) sessionStorage.removeItem('token');
    addChat(null, `Desconectado${e.reason ? ': ' + e.reason : ''}.`);
  };
}

const send = (msg) => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify(msg));

// ---------- Render ----------
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function tileAt(x, y) {
  if (x < 0 || y < 0) return undefined;
  const c = chunks.get(`${Math.floor(x / chunkSize)},${Math.floor(y / chunkSize)}`);
  return c?.[(y % chunkSize) * chunkSize + (x % chunkSize)];
}

function evictChunks(me) {
  const cx = Math.floor(me.x / chunkSize), cy = Math.floor(me.y / chunkSize);
  for (const k of chunks.keys()) {
    const [x, y] = k.split(',').map(Number);
    if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) > keepR) chunks.delete(k);
  }
}

// Un chunk que todavía no llegó cuenta como opaco (se recalcula al llegar).
function isOpaque(x, y) {
  if (x < 0 || y < 0 || x >= worldW || y >= worldH) return true;
  const id = tileAt(x, y);
  return id === undefined || !!tileset[id].opaque;
}

function updateFov(me) {
  visible = new Set();
  computeFov(me.x, me.y, fovR, isOpaque, (x, y) => {
    if (x < 0 || y < 0 || x >= worldW || y >= worldH) return;
    const k = y * worldW + x;
    visible.add(k);
    memory.add(k);
  });
}

function render() {
  const me = players.get(selfId);
  if (!me) return;
  evictChunks(me);
  updateFov(me);

  const at = new Map();
  for (const p of players.values()) if (visible.has(p.y * worldW + p.x)) at.set(`${p.x},${p.y}`, p);

  const ox = me.x - Math.floor(viewW / 2);
  const oy = me.y - Math.floor(viewH / 2);
  let html = '';
  for (let y = oy; y < oy + viewH; y++) {
    // Casillas consecutivas del mismo color comparten un <span>.
    let color = null, run = '';
    const flush = () => {
      if (run) html += color ? `<span style="color:${color}">${run}</span>` : run;
      run = '';
    };
    for (let x = ox; x < ox + viewW; x++) {
      const p = at.get(`${x},${y}`);
      if (p) {
        flush();
        color = null;
        html += `<span class="${p.id === selfId ? 'me' : 'other'}" title="${esc(p.name)}">@</span>`;
        continue;
      }
      const k = y * worldW + x;
      const seen = visible.has(k), known = seen || memory.has(k);
      const tile = known && x >= 0 && y >= 0 && x < worldW ? tileset[tileAt(x, y)] : undefined;
      const c = tile ? (seen ? tile.color : MEMORY_COLOR) : null;
      if (c !== color) { flush(); color = c; }
      run += tile ? esc(tile.glyph) : ' ';
    }
    flush();
    html += '\n';
  }
  $('map').innerHTML = html;
  $('status').textContent =
    `${me.name}  (${me.x},${me.y})   hjkl yubn: mover   t: chat`;
  $('players').innerHTML = online
    .map((name) => `<li class="${name === me.name ? 'me' : ''}">@ ${esc(name)}</li>`).join('');
}

function addChat(from, text) {
  const log = $('chat-log');
  const div = document.createElement('div');
  if (from) {
    div.innerHTML = `<span class="from">${esc(from)}:</span> ${esc(text)}`;
  } else {
    div.className = 'sys';
    div.textContent = text;
  }
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

// ---------- Input ----------
const chatInput = $('chat-input');

document.addEventListener('keydown', (e) => {
  if ($('game').hidden || document.activeElement === chatInput) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (e.key === 't') {
    e.preventDefault();
    chatInput.disabled = false;
    chatInput.focus();
    return;
  }
  const dir = KEYS[e.key] ?? KEYS[e.code];
  if (dir) {
    e.preventDefault();
    send({ t: 'move', dx: dir[0], dy: dir[1] });
  }
});

chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const text = chatInput.value.trim();
    if (text) send({ t: 'chat', text });
  } else if (e.key !== 'Escape') {
    return;
  }
  chatInput.value = '';
  chatInput.blur();
  chatInput.disabled = true;
});

// Reconexión automática si ya hay token en la pestaña.
const saved = sessionStorage.getItem('token');
if (saved) connect(saved);
