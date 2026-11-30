// Cliente: red, estado y render del mapa. Las ventanas (inventario, hoja, menús) están en ui/.
// El cliente no decide nada del juego: envía intenciones y dibuja lo que el servidor confirma.
import { computeFov } from './fov.js';
import { dirOf, esc } from './ui/keys.js';
import { addLog } from './ui/log.js';
import { sheetView } from './ui/sheet.js';
import { inventoryMenu, dropMenu, pickupMenu, equipMenu, throwMenu } from './ui/items.js';
import { targetView } from './ui/target.js';
import { menu } from './ui/menu.js';

const $ = (id) => document.getElementById(id);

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

let ws, tileset = {}, catalog = {}, selfId = null;
// Chunks recibidos: "cx,cy" -> string de chunkSize² ids de tile. Se descartan los que quedan
// a más de keepR chunks del jugador (la misma regla que aplica el servidor).
const chunks = new Map();
let chunkSize = 64, keepR = 3;
// Entidades que el servidor dice que vemos: id de red -> {id, kind, name, glyph, color, x, y, ghost?, down?, items?}
const ents = new Map();
let self = null;     // {sheet, items, combat, down}: hoja e inventario propios (mensaje `self`)
let online = [];     // nombres de todos los conectados
let overlay = null;  // ventana abierta: {onKey(e) → 'close'?, render() → html, marks?(), hint?()} o null
const missiles = new Set(); // proyectiles en vuelo (animación de `fx`): {x, y, glyph, color}
const lastTarget = { id: null }; // objetivo recordado entre disparos
let windedEnd = 0;   // hasta cuándo estás sin aliento (reloj local)
setInterval(() => { if (windedEnd > Date.now() - 1000) render(); }, 1000); // cuenta atrás de "sin aliento"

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
// Un handler por mensaje del servidor (agregar un mensaje = agregar una entrada).
const ON = {
  init(msg) {
    chunks.clear();
    ents.clear();
    memory.clear();
    chunkSize = msg.chunk;
    keepR = msg.keep;
    worldW = msg.width;
    worldH = msg.height;
    fovR = msg.fov;
    tileset = msg.tileset;
    catalog = msg.items;
    selfId = msg.selfId;
    msg.ents.forEach((p) => ents.set(p.id, p));
    $('login').hidden = true;
    $('game').hidden = false;
    measure();
  },
  self(msg) {
    self = msg;
    windedEnd = Date.now() + (msg.winded ?? 0);
  },
  online(msg) { online = msg.names; },
  chunks(msg) { msg.list.forEach((c) => chunks.set(`${c.cx},${c.cy}`, c.data)); },
  ents(msg) { msg.list.forEach((p) => ents.set(p.id, p)); },
  gone(msg) { msg.ids.forEach((id) => ents.delete(id)); },
  // Personaje nuevo (o del formato anterior): elegir arquetipo; el servidor tira los atributos y envía `init`.
  create(msg) {
    $('login').hidden = true;
    $('game').hidden = false;
    const m = menu({
      title: '¿Cómo quieres empezar?',
      items: () => msg.archetypes.map((a) => ({ id: a.key, name: `${a.name}: ${a.text}`, group: 'Punto de partida (no es una clase: luego entrenas lo que quieras)' })),
      onPick: (it) => { send({ t: 'create', archetype: it.id }); return 'close'; },
      help: 'letra o Enter: elegir · al elegir se tiran tus características (4d6, sin el menor)',
    });
    overlay = { ...m, onKey: (e) => (e.key === 'Escape' ? undefined : m.onKey(e)) }; // no se puede saltar
  },
  log(msg) { addLog(msg.kind, msg.text); return false; },
  chat(msg) { addLog(msg.from ? 'chat' : 'sys', msg.text, msg.from); return false; },
  fx(msg) { animate(msg); return false; },
};

// Anima un proyectil por su recorrido (solo visual: el resultado ya llegó en el log).
function animate({ path, glyph, color }) {
  const m = { x: 0, y: 0, glyph, color };
  let i = 0;
  missiles.add(m);
  const timer = setInterval(() => {
    if (i >= path.length) {
      clearInterval(timer);
      missiles.delete(m);
    } else {
      [m.x, m.y] = path[i++];
    }
    render();
  }, 25);
}

function connect(token) {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/ws?token=${encodeURIComponent(token)}`);
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (Object.hasOwn(ON, msg.t) && ON[msg.t](msg) !== false) render();
  };
  ws.onclose = (e) => {
    if (e.code === 4001) sessionStorage.removeItem('token');
    addLog('sys', `Desconectado${e.reason ? ': ' + e.reason : ''}.`);
  };
}

const send = (msg) => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify(msg));

// ---------- Render ----------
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

// Qué se dibuja si varias entidades comparten casilla: vivos > fantasmas > montones.
const rank = (p) => (p.kind === 'pile' ? 0 : p.ghost ? 1 : 2);

function entHtml(p) {
  const cls = p.id === selfId ? 'me' : p.kind === 'player' ? 'other' : '';
  const extra = [cls, p.ghost ? 'ghost' : '', p.down ? 'down' : '', p.hidden ? 'ent-hidden' : '', p.running ? 'running' : ''].join(' ').trim();
  const style = p.kind === 'player' ? '' : ` style="color:${esc(p.color)}"`;
  return `<span class="${extra}"${style} title="${esc(p.name)}">${esc(p.glyph)}</span>`;
}

function hpColor(hp, max) {
  const r = hp / max;
  return r > 0.66 ? 'hp-ok' : r > 0.33 ? 'hp-mid' : 'hp-low';
}

function render() {
  const me = ents.get(selfId);
  if (!me) { // todavía sin entrar al mundo (creación del personaje): solo la ventana
    $('overlay').hidden = !overlay;
    if (overlay) $('overlay').innerHTML = overlay.render();
    return;
  }
  evictChunks(me);
  updateFov(me);

  const at = new Map();
  for (const p of ents.values()) {
    if (!visible.has(p.y * worldW + p.x)) continue;
    const k = `${p.x},${p.y}`, cur = at.get(k);
    if (!cur || rank(p) > rank(cur) || p.id === selfId) at.set(k, p);
  }
  const marks = overlay?.marks?.() ?? new Map(); // apuntado: casillas resaltadas
  const flying = new Map();
  for (const m of missiles) if (visible.has(m.y * worldW + m.x)) flying.set(`${m.x},${m.y}`, m);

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
      const key = `${x},${y}`, p = at.get(key), m = flying.get(key), mark = marks.get(key);
      const k = y * worldW + x;
      const seen = visible.has(k), known = seen || memory.has(k);
      const tile = known && x >= 0 && y >= 0 && x < worldW ? tileset[tileAt(x, y)] : undefined;
      const c = tile ? (seen ? tile.color : MEMORY_COLOR) : null;
      if (p || m || mark) {
        flush();
        color = null;
        const cell = m ? `<span style="color:${esc(m.color)}">${esc(m.glyph)}</span>`
          : p ? entHtml(p) : `<span style="color:${c ?? 'inherit'}">${tile ? esc(tile.glyph) : ' '}</span>`;
        html += mark ? `<span class="${mark}">${cell}</span>` : cell;
        continue;
      }
      if (c !== color) { flush(); color = c; }
      run += tile ? esc(tile.glyph) : ' ';
    }
    flush();
    html += '\n';
  }
  $('map').innerHTML = html;

  const s = self?.sheet;
  const hp = s ? `<span class="${hpColor(s.hp, s.hpMax)}">PG ${s.hp}/${s.hpMax}</span>  Nv ${s.level}  ` : '';
  const stealth = self?.hidden ? (self.seenBy ? `<span class="log-warn">[OCULTO · te ven ${self.seenBy}]</span> ` : '<span class="sneak-on">[OCULTO]</span> ')
    : self?.sneak ? '<span class="sneak-on">[SIGILO]</span> ' : '';
  const left = self ? Math.max(0, self.breath.max - self.breath.used) : 0;
  const winded = Math.ceil((windedEnd - Date.now()) / 1000);
  const run = self?.running ? `<span class="run-on">[CORRIENDO · aliento ${left}/${self.breath.max}${left ? '' : ', tirando Con'}]</span> `
    : winded > 0 ? `<span class="log-warn">[SIN ALIENTO ${winded} s]</span> ` : '';
  const flags = run + stealth + (self?.combat ? '<span class="combat-on">[COMBATE]</span> ' : '')
    + (s?.ghost ? '<span class="log-death">[FANTASMA]</span> ' : self?.down ? '<span class="log-death">[EN EL SUELO]</span> ' : '');
  $('status').innerHTML = `${esc(me.name)}  ${hp}${flags} (${me.x},${me.y})   `
    + esc(overlay?.hint?.() ?? 'mover: hjkl yubn (mantener) · R: correr · !: combate · s: sigilo · r: robar · f/F: disparar/arrojar · g: recoger · d: soltar · w/W: empuñar/ponerse · i: inventario · @: hoja · t: chat');
  $('players').innerHTML = online
    .map((name) => `<li class="${name === me.name ? 'me' : ''}">@ ${esc(name)}</li>`).join('');

  $('overlay').hidden = !overlay || !!overlay.marks; // el apuntado no tapa el mapa
  if (overlay && !overlay.marks) $('overlay').innerHTML = overlay.render();
}

// ---------- Ventanas ----------
const ui = {
  self: () => self,
  catalog: () => catalog,
  send,
  open: (view) => { overlay = view; render(); },
  // Apuntar para disparar (mode 'fire', con el arma empuñada) o arrojar (mode 'throw', el objeto itemId).
  aim: (mode, itemId) => {
    const items = self?.items ?? [];
    const it = mode === 'fire' ? items.find((i) => i.equipped && catalog[i.base].cat === 'arma') : items.find((i) => i.id === itemId);
    if (!it) return;
    const c = catalog[it.base];
    if (mode === 'fire' && !c.fireTiles) return addLog('warn', 'No empuñas un arma a distancia (arco, ballesta u honda).');
    ui.open(targetView(aimCtx, {
      title: mode === 'fire' ? `Disparar con ${c.name}` : `Arrojar ${c.name}`,
      max: mode === 'fire' ? c.fireTiles : c.throwTiles,
      onFire: (x, y) => send(mode === 'fire' ? { t: 'fire', x, y } : { t: 'throw', id: it.id, x, y }),
    }));
  },
};

// Pide una dirección (vi / flechas / numpad) sin tapar el mapa: ventana con marks() y hint().
function directionPrompt(title, onDir) {
  return {
    onKey(e) {
      if (e.key === 'Escape') return 'close';
      const d = dirOf(e);
      if (!d) return;
      onDir(d[0], d[1]);
      return 'close';
    },
    marks: () => new Map(),
    hint: () => `${title} (hjkl yubn / flechas / numpad · Esc: cancelar)`,
    render: () => '',
  };
}

// Lo que necesita el apuntado: dónde estoy, a quién puedo apuntar (vivos visibles, el más cercano primero).
const aimCtx = {
  me: () => ents.get(selfId),
  targets: () => {
    const me = ents.get(selfId);
    const d = (p) => Math.max(Math.abs(p.x - me.x), Math.abs(p.y - me.y));
    return [...ents.values()]
      .filter((p) => p.id !== selfId && p.kind !== 'pile' && !p.ghost && visible.has(p.y * worldW + p.x))
      .sort((a, b) => d(a) - d(b));
  },
  isOpaque,
  last: lastTarget,
};

// Objetos del montón donde está el jugador.
function pileHere() {
  const me = ents.get(selfId);
  for (const p of ents.values()) if (p.kind === 'pile' && p.x === me.x && p.y === me.y) return p.items;
  return [];
}

function pickup() {
  const items = pileHere();
  if (!items.length) return addLog('warn', 'No hay nada aquí.');
  if (items.length === 1) return send({ t: 'pickup', ids: [items[0].id] });
  ui.open(pickupMenu(ui, pileHere));
}

// ---------- Input ----------
const chatInput = $('chat-input');

// Teclas del mapa (sin ventana abierta). Los símbolos (! @ ,) se aceptan con Alt/AltGr porque en
// algunos teclados (p. ej. español) se escriben así.
const MAP_KEYS = {
  t: () => { chatInput.disabled = false; chatInput.focus(); },
  '!': () => send({ t: 'combat' }),
  '@': () => ui.open(sheetView(ui, () => ents.get(selfId)?.name ?? '')),
  i: () => ui.open(inventoryMenu(ui)),
  d: () => ui.open(dropMenu(ui)),
  w: () => ui.open(equipMenu(ui, ['arma'], 'Empuñar (elegir el arma empuñada la guarda)')),
  W: () => ui.open(equipMenu(ui, ['armadura', 'escudo'], 'Ponerse / quitarse')),
  g: pickup,
  ',': pickup,
  s: () => send({ t: 'sneak' }),
  R: () => send({ t: 'run' }),
  r: () => ui.open(directionPrompt('¿Robar en qué dirección?', (dx, dy) => send({ t: 'steal', dx, dy }))),
  f: () => ui.aim('fire'),
  F: () => ui.open(throwMenu(ui)),
};

document.addEventListener('keydown', (e) => {
  if ($('game').hidden || document.activeElement === chatInput || e.metaKey) return;

  if (overlay) {
    e.preventDefault();
    if (overlay.onKey(e) === 'close') overlay = null;
    render();
    return;
  }
  const symbol = !/^[a-zA-Z]$/.test(e.key);
  if ((e.ctrlKey || e.altKey) && !symbol) return; // no robar atajos del navegador

  const action = Object.hasOwn(MAP_KEYS, e.key) ? MAP_KEYS[e.key] : null;
  const dir = action ? null : dirOf(e);
  if (!action && !dir) return;
  e.preventDefault();
  if (action) action();
  else hold(e, dir);
});

// Mantener una dirección: el cliente repite el `move` cada HOLD_MS mientras la tecla siga apretada, sin
// depender del autorepeat del sistema (más lento que una carrera). El servidor limita con su cola y la velocidad.
const HOLD_MS = 50;
let held = null; // {code, timer}
function stopHold() {
  if (held) clearInterval(held.timer);
  held = null;
}
function hold(e, dir) {
  if (e.repeat && held) return;
  stopHold();
  const move = () => send({ t: 'move', dx: dir[0], dy: dir[1] });
  move();
  held = {
    code: e.code,
    timer: setInterval(() => (overlay || document.activeElement === chatInput ? stopHold() : move()), HOLD_MS),
  };
}
document.addEventListener('keyup', (e) => { if (held && e.code === held.code) stopHold(); });
window.addEventListener('blur', stopHold);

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
