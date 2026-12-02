// Cliente: red, estado y render del mapa. Las ventanas (inventario, hoja, menús) están en ui/.
// El cliente no decide nada del juego: envía intenciones y dibuja lo que el servidor confirma.
import { computeFov } from './fov.js';
import { dirOf, esc } from './ui/keys.js';
import { addLog } from './ui/log.js';
import { sheetView } from './ui/sheet.js';
import { inventoryMenu, dropMenu, pickupMenu, equipMenu, throwMenu, baitMenu } from './ui/items.js';
import { targetView } from './ui/target.js';
import { menu } from './ui/menu.js';
import { craftMenu } from './ui/craft.js';
import { lookView } from './ui/look.js';
import { chestView } from './ui/chest.js';
import { petsView } from './ui/pets.js';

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
let quitting = false; // salir del juego (Q): el cierre de la conexión no es un error
// Chunks recibidos: "cx,cy" -> string de chunkSize² ids de tile. Se descartan los que quedan
// a más de keepR chunks del jugador (la misma regla que aplica el servidor).
const chunks = new Map();
// Estructuras, fase 2: etapa de daño de lo construido ("x,y" → 1 dañada, 2 muy dañada, 3 crítica; sin entrada = intacto).
// Llega con cada chunk (`dmg`) y con el mensaje `dmg` al cambiar.
const damage = new Map();
const DAMAGE_COLORS = [null, '#cb9', '#d84', '#e43']; // dañada → crítica (la crítica parpadea con el color del tile)
let chunkSize = 64, keepR = 3;
// Entidades que el servidor dice que vemos: id de red -> {id, kind, name, glyph, color, x, y, ghost?, down?, items?}
const ents = new Map();
let self = null;     // {sheet, items, combat, down}: hoja e inventario propios (mensaje `self`)
let online = [];     // nombres de todos los conectados
let overlay = null;  // ventana abierta: {onKey(e) → 'close'?, render() → html, marks?(), hint?()} o null
const missiles = new Set(); // proyectiles en vuelo (animación de `fx`): {x, y, glyph, color}
const lastTarget = { id: null }; // objetivo recordado entre disparos
let windedEnd = 0;   // hasta cuándo estás sin aliento (reloj local)
let work = null;     // trabajo en curso (oficios): {verb, end} (reloj local)
let fedEnd = 0;      // hasta cuándo dura la comida de campamento (reloj local)
let chest = null;    // cofre abierto (industria, fase 2): {dx, dy, items, max} del último `chest`
let chestWin = null; // su ventana
let recipes = [];
let tabs = { craft: [], build: [] }; // pestañas de los menús de fabricar y construir (init)
let near = {};       // lo que hay cerca para fabricar (montones y cofres a la vista): {base: n} (mensaje `near`)
let craftWin = null; // ventana de construir/fabricar abierta (para pedir `near` de nuevo cuando cambia algo)
let lastCraft = null; // última receta fabricada (tecla -) y última construcción {key, dx, dy} (tecla _)
let lastBuild = null;    // recetas de fabricación (init): [{key, name, needs, place}]

// ---------- Animaciones ----------
// Todo se deriva del estado + un reloj (sin animaciones CSS: render() regenera el HTML a menudo y las
// reiniciaría). phase() avanza cada FRAME_MS; render() corre en cada fase (también las cuentas atrás).
// Ver .claude/rules/client.md: toda mecánica nueva con foco o estado se muestra con esto.
const FRAME_MS = 250;
const phase = () => Math.floor(Date.now() / FRAME_MS);
const blink = () => phase() % 2 === 1;
// Destellos en una casilla (golpe, fallo, caída, muerte; mensaje fx.flash): "x,y" -> {cls, until}.
const flashes = new Map();
const FLASH_MS = { hit: 300, miss: 250, down: 700, death: 900, poison: 600, found: 600, splash: 400 };
// Estados que alternan el glifo de una entidad (orden = prioridad; agregar un estado = una fila).
// when(p, mine): p = entidad, mine = es el propio jugador. glyph: el que alterna (null = el mismo); cls: clase CSS.
const STATUS = [
  { when: (p) => p.down, glyph: '↓', cls: 'st-down' },
  // Condiciones (fase 4 de fauna): bajo el agua, agarrado, derribado, nadando, en un árbol, envenenado o enfermo.
  { when: (p) => p.under, glyph: null, cls: 'st-under' },
  { when: (p) => p.grappled, glyph: null, cls: 'st-grappled' },
  { when: (p) => p.net, glyph: '#', cls: 'st-net' }, // enredado en una red (pesca, fase 3)
  { when: (p) => p.lassoed, glyph: '&', cls: 'st-lassoed' }, // enlazado (lazo): alterna con &
  { when: (p) => p.prone, glyph: '_', cls: 'st-prone' },
  // Intención de las criaturas (mood, aiSystem): así se sabe de lejos si un animal es peligroso.
  { when: (p) => p.mood === 'hostil', glyph: null, cls: 'st-hostile' },
  { when: (p) => p.mood === 'alerta', glyph: '!', cls: 'st-alert' },
  { when: (p) => p.mood === 'huye', glyph: null, cls: 'st-flee' },
  // Mascotas: la tuya alterna con ♥; la de otro se tiñe (así se distingue de la fauna salvaje).
  { when: (p) => p.mount, glyph: (p) => p.mount.glyph, cls: 'st-mounted' }, // montado: alterna con el glifo de su montura (fase 4)
  { when: (p) => p.tied, glyph: '=', cls: 'st-tied' }, // atada con una correa (alterna con =)
  { when: (p) => p.carry, glyph: null, cls: 'st-carry' }, // trae algo en la boca (truco traer)
  { when: (p) => p.hungry, glyph: '?', cls: 'st-hungry' }, // mascota con hambre: deja las órdenes y pide comida (alterna con ?)
  { when: (p) => p.owner && p.owner === ents.get(selfId)?.name, glyph: '♥', cls: 'st-pet' },
  { when: (p) => !!p.owner, glyph: null, cls: 'st-pet-other' },
  { when: (p) => p.resting, glyph: 'z', cls: 'st-rest' },
  { when: (p) => p.swim, glyph: '~', cls: 'st-swim' },
  { when: (p) => p.tree, glyph: null, cls: 'st-tree' },
  { when: (p) => p.sick, glyph: null, cls: 'st-sick' },
  { when: (p, mine) => (mine ? self?.sheet?.fatigue?.state : p.tired) === 2, glyph: '~', cls: 'st-exhausted' },
  { when: (p, mine) => mine && self?.sheet && !self.sheet.ghost && self.sheet.hp < self.sheet.hpMax / 3, glyph: null, cls: 'st-hurt' },
  { when: (p, mine) => (mine ? self?.sheet?.fatigue?.state : p.tired) === 1, glyph: null, cls: 'st-fatigued' },
];
setInterval(() => { if (ents.has(selfId)) render(); }, FRAME_MS);

// Campo de visión (mismo algoritmo que el servidor). Claves y*worldW+x.
// visible = lo que se ve ahora; memory = todo lo visto en la sesión (se dibuja en gris).
const MEMORY_COLOR = '#444';
let worldW = 0, worldH = 0, fovR = 20;
let visible = new Set();
const memory = new Set();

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
    recipes = msg.recipes ?? [];
    tabs = msg.tabs ?? tabs;
    selfId = msg.selfId;
    msg.ents.forEach((p) => ents.set(p.id, p));
    measure();
  },
  self(msg) {
    self = msg;
    windedEnd = Date.now() + (msg.winded ?? 0);
    work = msg.work ? { verb: msg.work.verb, end: Date.now() + msg.work.ms } : null;
    fedEnd = Date.now() + (msg.fed ?? 0); // comida de campamento
    if (craftWin && overlay === craftWin) send({ t: 'near' }); // cambió el inventario: lo cercano también pudo cambiar
  },
  online(msg) { online = msg.names; },
  chunks(msg) {
    for (const c of msg.list) {
      chunks.set(`${c.cx},${c.cy}`, c.data);
      for (const k of damage.keys()) { // lo que sabíamos de ese chunk puede estar viejo: manda lo que trae
        const [x, y] = k.split(',').map(Number);
        if (Math.floor(x / chunkSize) === c.cx && Math.floor(y / chunkSize) === c.cy) damage.delete(k);
      }
      for (const [x, y, st] of c.dmg ?? []) if (st) damage.set(`${x},${y}`, st);
    }
  },
  // Cambió el daño de algo construido (demoler, reparar): 0 = intacto.
  dmg(msg) {
    if (msg.stage) damage.set(`${msg.x},${msg.y}`, msg.stage);
    else damage.delete(`${msg.x},${msg.y}`);
  },
  // Un tile cambió (oficios: árbol talado, montaña picada): se reemplaza en el chunk si lo tenemos.
  tile(msg) {
    const k = `${Math.floor(msg.x / chunkSize)},${Math.floor(msg.y / chunkSize)}`, c = chunks.get(k);
    if (!c) return false;
    const i = (msg.y % chunkSize) * chunkSize + (msg.x % chunkSize);
    chunks.set(k, c.slice(0, i) + msg.id + c.slice(i + 1));
  },
  ents(msg) { msg.list.forEach((p) => ents.set(p.id, p)); },
  near(msg) { near = msg.items ?? {}; },
  // Contenido de un cofre vecino (al abrirlo, guardar o sacar): abre su ventana si no estaba abierta.
  chest(msg) {
    chest = msg;
    if (overlay !== chestWin || !chestWin) ui.open(chestWin = chestView(ui));
  },
  gone(msg) { msg.ids.forEach((id) => ents.delete(id)); },
  log(msg) { addLog(msg.kind, msg.text); return false; },
  chat(msg) { addLog(msg.from ? 'chat' : 'sys', msg.text, msg.from); return false; },
  fx(msg) {
    if (msg.flash) {
      const { x, y, kind } = msg.flash;
      flashes.set(`${x},${y}`, { cls: `fx-${kind}`, until: Date.now() + (FLASH_MS[kind] ?? 300) });
    } else {
      animate(msg);
    }
  },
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

// El token lo guarda el lobby (sessionStorage, por pestaña) y el personaje viene en la URL (juego.html?pj=<id>).
// 4001: el token ya no sirve (otro login de la cuenta lo invalidó) → lobby. 4000: otra conexión de la cuenta
// tomó el control; 4003: personaje no disponible → se queda aquí con el motivo y el enlace a personajes.
function connect(token, pj) {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/ws?token=${encodeURIComponent(token)}&pj=${encodeURIComponent(pj)}`);
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (Object.hasOwn(ON, msg.t) && ON[msg.t](msg) !== false) render();
  };
  ws.onclose = (e) => {
    if (quitting) return; // salir del juego (Q): ya se va a personajes
    if (e.code === 4001) {
      sessionStorage.removeItem('token');
      return location.replace('/');
    }
    addLog('sys', `Desconectado${e.reason ? ': ' + e.reason : ''}. Vuelve a personajes para entrar de nuevo.`);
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
const rank = (p) => (p.kind === 'pile' ? 0 : p.ghost ? 1 : p.ridden ? 1.5 : 2); // la montura, debajo de su jinete

function entHtml(p) {
  const mine = p.id === selfId;
  const cls = mine ? 'me' : p.kind === 'player' ? 'other' : '';
  // Estado (STATUS): en las fases impares se ve su glifo y su color en lugar del normal.
  const st = blink() ? STATUS.find((s) => s.when(p, mine)) : null;
  const extra = [cls, p.ghost ? 'ghost' : '', p.down ? 'down' : '', p.hidden ? 'ent-hidden' : '', p.running ? 'running' : '', st?.cls ?? ''].join(' ').trim();
  const style = p.kind === 'player' || st ? '' : ` style="color:${esc(p.color)}"`;
  const glyph = typeof st?.glyph === 'function' ? st.glyph(p) : st?.glyph; // un estado puede alternar con un glifo propio (montura)
  return `<span class="${extra}"${style} title="${esc(p.name)}">${esc(glyph ?? p.glyph)}</span>`;
}

// Color de un tile: los que tienen `anim` (fuego) lo alternan con el reloj; en la memoria, gris.
function tileColor(tile, seen) {
  if (!seen) return MEMORY_COLOR;
  return tile.anim ? tile.anim[phase() % tile.anim.length] : tile.color;
}

function hpColor(hp, max) {
  const r = hp / max;
  return r > 0.66 ? 'hp-ok' : r > 0.33 ? 'hp-mid' : 'hp-low';
}

function render() {
  const me = ents.get(selfId);
  if (!me) return; // todavía sin `init`
  // Columna de menús (estilo DF): una ventana con `col` ocupa el lugar de la barra de acciones (mismo ancho: el mapa no cambia).
  const inCol = !!overlay?.col;
  $('col').hidden = !inCol;
  $('bar').hidden = inCol;
  if (inCol) $('col').innerHTML = overlay.render();
  else $('bar').innerHTML = barHtml();
  evictChunks(me);
  updateFov(me);

  const at = new Map();
  for (const p of ents.values()) {
    if (!visible.has(p.y * worldW + p.x)) continue;
    const k = `${p.x},${p.y}`, cur = at.get(k);
    if (!cur || rank(p) > rank(cur) || p.id === selfId) at.set(k, p);
  }
  const marks = overlay?.marks?.() ?? new Map(); // apuntado: casillas resaltadas
  // Casillas animadas: destellos vigentes y tiles que alguien visible está trabajando (parpadean).
  const now = Date.now(), fxAt = new Map();
  for (const [k, f] of flashes) if (f.until < now) flashes.delete(k); else fxAt.set(k, f.cls);
  if (blink()) for (const p of ents.values()) if (p.work) fxAt.set(`${p.work[0]},${p.work[1]}`, fxAt.get(`${p.work[0]},${p.work[1]}`) ?? 'anim-work');
  // Pesca: el anzuelo de quien pesca parpadea (en las fases pares, para no coincidir con el trabajo).
  if (!blink()) for (const p of ents.values()) if (p.hook) fxAt.set(`${p.hook[0]},${p.hook[1]}`, fxAt.get(`${p.hook[0]},${p.hook[1]}`) ?? 'anim-hook');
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
      const st = seen ? damage.get(key) : 0; // daño de lo construido (estructuras, fase 2): color por etapa; la crítica parpadea
      const c = tile ? (st && !(st === 3 && blink()) ? DAMAGE_COLORS[st] : tileColor(tile, seen)) : null;
      const fx = seen ? fxAt.get(key) : null;
      if (p || m || mark || fx) {
        flush();
        color = null;
        const cell = m ? `<span style="color:${esc(m.color)}">${esc(m.glyph)}</span>`
          : p ? entHtml(p) : `<span style="color:${c ?? 'inherit'}">${tile ? esc(tile.glyph) : ' '}</span>`;
        const cls = [mark, fx].filter(Boolean).join(' ');
        html += cls ? `<span class="${cls}">${cell}</span>` : cell;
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
  const working = work ? `<span class="work-on">[${gerund(work.verb)} ${Math.max(0, Math.ceil((work.end - Date.now()) / 1000))} s]</span> ` : '';
  const fishing = !self?.fishing ? '' : self.fishing.lured ? '<span class="log-warn">[PESCANDO · ¡ALGO SE ACERCA!]</span> '
    : `<span class="work-on">[PESCANDO · ${esc(catalog[self.fishing.bait]?.name ?? '')}]</span> `;
  const fedMin = Math.ceil((fedEnd - Date.now()) / 60_000);
  const resting = !self?.resting ? (fedMin > 0 ? `<span class="rest-on">[COMIDO ${fedMin} min]</span> ` : '')
    : fedMin > 0 ? `<span class="rest-on">[CAMPAMENTO · comida ${fedMin} min]</span> ` : '<span class="log-warn">[DESCANSANDO · SIN COMIDA]</span> ';
  const fat = s?.fatigue, load = s?.load;
  const tired = fat?.state ? `<span class="${fat.state === 2 ? 'log-death' : 'log-warn'}">[${fat.state === 2 ? 'EXHAUSTO' : 'FATIGADO'} ${fat.value}]</span> ` : '';
  const carry = load?.tier ? `<span class="${load.tier >= 2 ? 'log-warn' : 'work-on'}">[CARGA ${load.name.toUpperCase()} ${Math.round(load.lb)}/${load.heavy} lb]</span> ` : '';
  const cond = (self?.air !== null && self?.air !== undefined ? `<span class="log-death">[BAJO EL AGUA aire ${self.air}]</span> ` : self?.swim ? '<span class="sneak-on">[NADANDO]</span> ' : '')
    + (self?.tree ? '<span class="work-on">[EN UN ÁRBOL]</span> ' : '')
    + (self?.prone ? '<span class="log-warn">[DERRIBADO]</span> ' : '') + (self?.grappled ? '<span class="log-death">[AGARRADO]</span> ' : '')
    + (self?.net ? '<span class="log-warn">[ENREDADO · muévete para soltarte]</span> ' : '')
    + (s?.poisoned ? '<span class="st-sick">[ENVENENADO]</span> ' : '') + (s?.sick ? '<span class="st-sick">[ENFERMO]</span> ' : '');
  const herding = (self?.herding ? '<span class="work-on">[ARREANDO]</span> ' : '')
    + (self?.lassoing ? `<span class="work-on">[ENLAZADO · ${esc(self.lassoing)}]</span> ` : '') + (self?.lassoed ? '<span class="log-warn">[TE ENLAZARON]</span> ' : '') + (self?.mounted ? `<span class="run-on">[MONTADO · ${esc(self.mounted)}]</span> ` : '');
  const flags = cond + working + fishing + herding + resting + tired + carry + run + stealth + (self?.combat ? '<span class="combat-on">[COMBATE]</span> ' : '')
    + (s?.ghost ? '<span class="log-death">[FANTASMA]</span> ' : self?.down ? '<span class="log-death">[EN EL SUELO]</span> ' : '');
  $('status').innerHTML = `${esc(me.name)}  ${hp}${flags} (${me.x},${me.y})   `
    + esc(overlay?.hint?.() ?? 'mover: hjkl yubn / flechas / numpad (mantener) · las demás teclas, en la barra de la derecha');
  $('players').innerHTML = online
    .map((name) => `<li class="${name === me.name ? 'me' : ''}">@ ${esc(name)}</li>`).join('');

  // El apuntado no tapa el mapa; mirar (side) muestra su lista a la derecha.
  const panel = overlay && !overlay.col && (!overlay.marks || overlay.side);
  $('overlay').hidden = !panel;
  $('overlay').className = overlay?.side ? 'side' : '';
  if (panel) $('overlay').innerHTML = overlay.render();
}

// ---------- Ventanas ----------
const ui = {
  self: () => self,
  recipes: () => recipes,
  catalog: () => catalog,
  chest: () => chest,
  // Casilla vecina con un cofre ({dx, dy}) o null (guardar desde la ficha de un objeto).
  chestNear: () => {
    const me = ents.get(selfId);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (me && tileset[tileAt(me.x + dx, me.y + dy)]?.chest) return { dx, dy };
    return null;
  },
  send,
  open: (view) => { overlay = view; render(); },
  // Apuntar para disparar (mode 'fire', con el arma empuñada; itemId = la munición elegida desde su ficha, si no la
  // primera) o arrojar (mode 'throw', el objeto itemId).
  aim: (mode, itemId) => {
    const items = self?.items ?? [];
    const it = mode === 'fire' ? items.find((i) => i.equipped && catalog[i.base].cat === 'arma') : items.find((i) => i.id === itemId);
    if (!it) return;
    const c = catalog[it.base];
    if (mode === 'fire' && !c.fireTiles) return addLog('warn', 'No empuñas un arma a distancia (arco, ballesta u honda).');
    const ammo = mode === 'fire' && itemId !== undefined ? items.find((i) => i.id === itemId) : null;
    ui.open(targetView(aimCtx, {
      title: mode === 'fire' ? `Disparar con ${c.name}${ammo ? ` (${catalog[ammo.base].plural ?? catalog[ammo.base].name})` : ''}` : `Arrojar ${c.name}`,
      max: mode === 'fire' ? c.fireTiles : c.throwTiles,
      onFire: (x, y) => send(mode === 'fire' ? { t: 'fire', x, y, ...(ammo ? { ammo: ammo.id } : {}) } : { t: 'throw', id: it.id, x, y }),
    }));
  },
  // Pescar (p): elegir carnada (si llevas más de una) y apuntar el anzuelo al agua.
  // Trabajar (c): pide la dirección (o tu casilla) y manda `work`.
  work: () => ui.open(directionPrompt('¿Trabajar en qué dirección? (hacha: árboles · pico: rocas, montaña y vetas · cuchillo: cadáveres, peces y juncos · martillo: desmontar lo construido)', (dx, dy) => send({ t: 'work', dx, dy }), true)),
  // Fabricar (C): menú de recetas (solo las que cumplen `filter`, p. ej. las que usan un objeto); las que colocan algo
  // (fogata) piden después la dirección.
  near: () => near,
  tabs: () => tabs,
  // Fabricar (C) y construir (B), como CDDA: ventanas con pestañas (ui/craft.js) de las recetas sin `place` / con `place`
  // (solo las que cumplen `filter`, p. ej. las que usan un objeto). Al abrir se pide lo que hay cerca (`near`).
  craft: (filter = () => true) => {
    send({ t: 'near' });
    ui.open(craftWin = craftMenu(ui, 'craft', () => recipes.filter((r) => !r.place && filter(r)), (r) => {
      lastCraft = r.key;
      send({ t: 'craft', key: r.key });
    }));
  },
  build: (filter = () => true) => {
    send({ t: 'near' });
    ui.open(craftWin = craftMenu(ui, 'build', () => recipes.filter((r) => r.place && filter(r)), (r) =>
      directionPrompt(`¿Dónde: ${r.name.toLowerCase()}?`, (dx, dy) => {
        lastBuild = { key: r.key, dx, dy };
        send({ t: 'craft', key: r.key, dx, dy });
      })));
  },
  // Repetir lo último (teclas - y _): la misma receta; construir, en la misma dirección respecto de donde estés ahora.
  recraft: () => (lastCraft ? send({ t: 'craft', key: lastCraft }) : addLog('warn', 'Todavía no fabricaste nada (C).')),
  rebuild: () => (lastBuild ? send({ t: 'craft', key: lastBuild.key, dx: lastBuild.dx, dy: lastBuild.dy }) : addLog('warn', 'Todavía no construiste nada (B).')),
  // Pescar (p): elegir carnada (si llevas más de una) y apuntar el anzuelo; con (x, y) (mirar), lanzarlo ahí.
  fish: (x, y) => {
    const baits = (self?.items ?? []).filter((i) => catalog[i.base].cat === 'carnada');
    if (!baits.length) return addLog('warn', 'No llevas carnada: inspecciona casillas (e) o atrapa bichos chocando contra ellos.');
    const go = (id) => (x === undefined ? ui.cast(id) : (send({ t: 'fish', id, x, y }), 'close'));
    if (baits.length === 1) return go(baits[0].id);
    ui.open(baitMenu(ui, go));
  },
  // Mascotas: alimentar con la comida itemId al animal de una casilla vecina (pide la dirección; ficha de la comida).
  feed: (itemId) => ui.open(directionPrompt('¿Dar de comer a qué animal? (domestica a los salvajes; a tus mascotas les sube la lealtad)',
    (dx, dy) => send({ t: 'feed', id: itemId, dx, dy }))),
  // Alimentar al animal de (dx, dy) (mirar → Enter): elige la comida si llevas varias (el servidor dice si no la come).
  feedAt: (dx, dy) => {
    const foods = (self?.items ?? []).filter((i) => catalog[i.base]?.feeds);
    if (!foods.length) return addLog('warn', 'No llevas comida para animales (carne o pescado para carnívoros; forraje, segando pasto con un cuchillo, para herbívoros).');
    if (foods.length === 1) return send({ t: 'feed', id: foods[0].id, dx, dy });
    const m = menu({
      title: '¿Qué le das de comer?',
      items: () => foods.map((i) => ({ id: i.id, name: catalog[i.base].name, group: 'Comida para animales' })),
      onPick: (it) => (send({ t: 'feed', id: it.id, dx, dy }), 'close'),
      help: 'letra o Enter: dar · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cerrar',
    });
    ui.open(m);
  },
  // Ordenar a la mascota petId (Net.id) que ataque: apuntado sobre lo visible; al elegir, manda la orden con el objetivo.
  attack: (petId) => ui.open(targetView({ ...aimCtx, targets: () => aimCtx.targets().filter((p) => p.id !== petId && p.owner !== ents.get(selfId)?.name), last: { id: null } }, {
    title: 'Ordenar atacar a',
    max: fovR,
    onFire: (x, y) => {
      const t = [...ents.values()].find((p) => p.x === x && p.y === y && p.kind !== 'pile' && p.id !== selfId);
      if (!t) return addLog('warn', 'Ahí no hay nadie.');
      send({ t: 'order', pet: petId, order: 'atacar', target: t.id });
    },
  })),
  // Ordenar a la mascota petId que traiga algo (truco traer): apuntado sobre los montones visibles; manda el Net.id del montón.
  fetch: (petId) => {
    const me = ents.get(selfId), d = (p) => Math.max(Math.abs(p.x - me.x), Math.abs(p.y - me.y));
    const piles = () => [...ents.values()].filter((p) => p.kind === 'pile' && visible.has(p.y * worldW + p.x)).sort((a, b) => d(a) - d(b));
    ui.open(targetView({ ...aimCtx, targets: piles, last: { id: null } }, {
      title: 'Ordenar traer lo de',
      max: fovR,
      onFire: (x, y) => {
        const t = piles().find((p) => p.x === x && p.y === y);
        if (!t) return addLog('warn', 'Ahí no hay nada que traer.');
        send({ t: 'order', pet: petId, order: 'traer', target: t.id });
      },
    }));
  },
  // Entrenar a la mascota p (de self.pets) en un truco que puede aprender y no sabe (menú; el servidor valida y lo hace un trabajo).
  train: (p) => {
    const list = p.tricks.filter((t) => t.can && !t.known);
    if (!list.length) return addLog('info', `${p.name}: ya sabe todo lo que puede aprender.`);
    const m = menu({
      title: `Entrenar a ${p.name} (a su lado)`,
      items: () => list.map((t) => ({ id: t.key, name: `${t.name} — ${t.text} (${t.n}/${t.of} sesiones, CD ${t.dc})`, group: 'Trucos' })),
      onPick: (it) => (send({ t: 'train', pet: p.id, trick: it.id }), 'close'),
      help: 'letra o Enter: entrenar · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cerrar',
      pass: true,
    });
    ui.open(Object.assign(m, { col: true, barKey: 'm' }));
  },
  // Pide la dirección de una mascota tuya de al lado y llama a fn(mascota de self.pets) (fichas de la silla, las alforjas y el odre).
  petAt: (title, fn) => ui.open(directionPrompt(title, (dx, dy) => {
    const me = ents.get(selfId), e = [...ents.values()].find((q) => q.owner === me.name && q.x === me.x + dx && q.y === me.y + dy); // posición al día (ents)
    const p = e && (self?.pets ?? []).find((q) => q.id === e.id);
    if (!p) return addLog('warn', 'Ahí no hay ninguna mascota tuya.');
    fn(p);
  }, true)),
  // Fase 4: todo lo que se puede hacer con la mascota p (de self.pets): la "ficha" de la mascota (Enter en m; mirar → Enter).
  petActions: (p) => {
    const me = ents.get(selfId), at = ents.get(p.id) ?? p, dx = at.x - me.x, dy = at.y - me.y, near = Math.max(Math.abs(dx), Math.abs(dy)) <= 1; // posición al día (ents)
    const order = (o) => () => send({ t: 'order', pet: p.id, order: o });
    const acts = [];
    if (self?.mounted && p.ridden) acts.push({ name: 'bajarte (M)', run: () => send({ t: 'mount' }) });
    else if (p.mountable && !p.young) acts.push({ name: `montar (M)${p.gear.silla ? '' : ' — necesita silla'}`, run: () => send({ t: 'mount', pet: p.id }) });
    if (p.mountable) acts.push({ name: p.gear.silla ? 'quitarle la silla' : 'ponerle la silla de montar', run: () => send({ t: 'petGear', pet: p.id, what: 'silla', on: !p.gear.silla }) });
    if (p.packLb) acts.push({ name: p.gear.alforjas ? 'quitarle las alforjas (vacías)' : 'ponerle las alforjas', run: () => send({ t: 'petGear', pet: p.id, what: 'alforjas', on: !p.gear.alforjas }) });
    if (p.gear.alforjas && near) acts.push({ name: `abrir las alforjas (${p.bag} cosas, ${Math.round(p.bagLb)}/${p.packLb} lb)`, run: () => send({ t: 'chest', dx, dy }) });
    for (const pr of p.products) acts.push({ name: `${pr.verb}${pr.wait ? ` (faltan ${Math.ceil(pr.wait / 60_000)} min)` : ''}`, run: () => send({ t: 'produce', pet: p.id, what: pr.key }) });
    acts.push({ name: 'seguirme (S)', run: order('seguir') }, { name: 'quedarse aquí (Q)', run: order('quedarse') }, { name: 'atarla (T)', run: order('atar') },
      { name: 'atacar (A)', run: () => ui.attack(p.id) }, { name: 'guardar este sitio (G)', run: order('guardar') }, { name: 'rastrear (R)', run: order('rastrear') },
      { name: 'traer (F)', run: () => ui.fetch(p.id) }, { name: 'entrenar un truco (E)', run: () => ui.train(p) }, { name: 'liberar (L en m)', run: order('liberar') });
    const m = menu({
      title: `${p.name}${p.young ? ' (cría)' : ''} ${p.sex === 'h' ? '♀' : '♂'}: qué hacer`,
      items: () => acts.map((a, i) => ({ id: i, name: a.name, group: near ? 'A su lado' : 'Lejos (algunas piden estar a su lado)' })),
      onPick: (it) => { acts[it.id].run(); return overlay === m ? 'close' : undefined; },
      help: 'letra o Enter: hacer · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cerrar',
      pass: true,
    });
    ui.open(Object.assign(m, { col: true, barKey: 'm' }));
  },
  pets: () => {
    send({ t: 'pets' });
    ui.open(Object.assign(petsView(ui), { col: true, barKey: 'm' })); // en la columna de la derecha (estilo DF)
  },
  // Menú de acciones de la casilla (x, y) (tileActions). Si una acción abre otra ventana, esa queda abierta.
  tileMenu: (x, y) => {
    const acts = tileActions(x, y);
    if (!acts.length) return addLog('info', 'Desde aquí no puedes hacer nada ahí (acércate o mira otra casilla).');
    const m = menu({
      title: `Acciones en (${x},${y})`,
      items: () => acts.map((a, i) => ({ id: i, name: a.name, group: 'Qué hacer' })),
      onPick: (it) => {
        acts[it.id].run();
        return overlay === m ? 'close' : undefined;
      },
      help: 'letra o Enter: hacer · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cerrar',
    });
    ui.open(m);
  },
  // Pescar (p) con la carnada baitId: apuntar el anzuelo a una casilla de agua (empieza en la más cercana a la vista).
  cast: (baitId) => {
    const rod = (self?.items ?? []).map((i) => catalog[i.base]).find((c) => c.tool === 'cana');
    if (!rod) return addLog('warn', 'Necesitas una caña de pescar (fabrícala con C: 1 tronco y 2 fibras de juncos).');
    const me = ents.get(selfId), max = rod.cast;
    let water = null;
    for (let r = 1; r <= max && !water; r++) {
      for (let dy = -r; dy <= r && !water; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = me.x + dx, y = me.y + dy;
          if (Math.max(Math.abs(dx), Math.abs(dy)) === r && visible.has(y * worldW + x) && tileset[tileAt(x, y)]?.fish) { water = { id: null, x, y }; break; }
        }
      }
    }
    ui.open(targetView({ ...aimCtx, targets: () => (water ? [water] : []), last: { id: null } }, {
      title: `Lanzar el anzuelo (${catalog[(self.items.find((i) => i.id === baitId) ?? {}).base]?.name ?? 'carnada'})`,
      max,
      onFire: (x, y) => send({ t: 'fish', id: baitId, x, y }),
    }));
  },
};

// Pide una dirección (vi / flechas / numpad) sin tapar el mapa: ventana con marks() y hint().
// self: también se puede elegir la propia casilla (. / 5 / numpad 5).
// Si onDir abre otra ventana (un menú), esa queda abierta.
function directionPrompt(title, onDir, self = false) {
  const view = {
    onKey(e) {
      if (e.key === 'Escape') return 'close';
      const d = self && (e.key === '.' || e.key === '5' || e.code === 'Numpad5') ? [0, 0] : dirOf(e);
      if (!d) return;
      onDir(d[0], d[1]);
      return overlay === view ? 'close' : undefined;
    },
    marks: () => new Map(),
    hint: () => `${title} (hjkl yubn / flechas / numpad${self ? ' · . / 5: aquí' : ''} · Esc: cancelar)`,
    render: () => '',
  };
  return view;
}

// Abrir/cerrar lo de la casilla vecina (dx, dy): un cofre muestra su contenido; una puerta se abre o se cierra.
function openAt(dx, dy) {
  const me = ents.get(selfId), t = tileset[tileAt(me.x + dx, me.y + dy)];
  if (t?.chest) return send({ t: 'chest', dx, dy });
  if ([...ents.values()].some((p) => p.bags && p.owner === me.name && p.x === me.x + dx && p.y === me.y + dy)) return send({ t: 'chest', dx, dy }); // alforjas (fase 4)
  send({ t: 'door', dx, dy });
}

// Verbo → gerundio en mayúsculas: talar → TALANDO, curtir → CURTIENDO, construir → CONSTRUYENDO.
function gerund(verb) {
  const stem = verb.slice(0, -2).toUpperCase();
  return stem + (verb.endsWith('ar') ? 'ANDO' : /[AEIOU]$/.test(stem) ? 'YENDO' : 'IENDO');
}

// Acciones sobre la casilla (x, y): lo que se puede hacer ahí según lo que hay (mirar x → Enter). Misma máxima que la
// ficha de un objeto: lo que ves te ofrece lo que puedes hacer con ello. Una acción nueva sobre casillas = un push aquí.
// Cada una: {name, run}; run manda el mensaje o abre otra ventana. Lo que pide estar al lado exige distancia ≤ 1.
function tileActions(x, y) {
  const me = ents.get(selfId), dx = x - me.x, dy = y - me.y, d = Math.max(Math.abs(dx), Math.abs(dy)), near = d <= 1;
  const id = tileAt(x, y), t = tileset[id], seen = visible.has(y * worldW + x), out = [];
  if (!t || !seen) return out;
  const there = [...ents.values()].filter((p) => p.id !== selfId && p.x === x && p.y === y);
  const pile = there.find((p) => p.kind === 'pile'), who = there.find((p) => p.kind !== 'pile' && !p.ghost);
  const corpse = pile?.items?.some((i) => catalog[i.base]?.cat === 'cadaver');
  if (near && pile) out.push({ name: `recoger (${pile.items.length === 1 ? catalog[pile.items[0].base].name : `${pile.items.length} cosas`})`, run: () => pickupAt(dx, dy) });
  if (near && corpse) out.push({ name: 'despiezar (hace falta un cuchillo)', run: () => send({ t: 'work', dx, dy }) });
  else if (near && t.work) {
    const name = t.work.trap ? `revisar la ${t.name} (recoges lo atrapado y la trampa)`
      : t.work.built ? 'desmontar (martillo; si no es tuyo, demolerlo: hacha, pico, maza o martillo)' : `${t.work.verb}${t.work.tool ? ` (${t.work.tool})` : ''}`;
    out.push({ name, run: () => send({ t: 'work', dx, dy }) });
  }
  // Estructuras, fase 2: lo construido con daño lo repara cualquiera (martillo + su material, repairPlan en el servidor).
  if (near && t.work?.built && damage.has(`${x},${y}`)) {
    out.push({ name: 'reparar (martillo + su material principal; de cero cuesta la mitad de construirlo; sigue solo hasta dejarlo entero)', run: () => send({ t: 'repair', dx, dy }) });
  }
  for (const r of recipes) if (near && d && r.on?.includes(id)) out.push({ name: r.name.toLowerCase(), run: () => send({ t: 'craft', key: r.key, dx, dy }) });
  // Estaciones (industria): mirar una carbonera, una tina… ofrece sus recetas (se fabrican a su lado).
  for (const r of recipes) if (near && r.station?.includes(id)) out.push({ name: `${r.name.toLowerCase()} (${r.skill}${r.rank ? ` ${r.rank}` : ''})`, run: () => send({ t: 'craft', key: r.key }) });
  if (d === 1 && t.chest) out.push({ name: t.feeder ? 'abrir el comedero: pon forraje, semillas o carne para los animales (o)' : 'abrir el cofre (o)', run: () => send({ t: 'chest', dx, dy }) });
  if (d === 1 && t.door) out.push({ name: `${t.walkable ? 'cerrar' : 'abrir'} la puerta (o)`, run: () => send({ t: 'door', dx, dy }) });
  if (near) out.push({ name: 'inspeccionar (busca carnada y lo oculto)', run: () => send({ t: 'search', dx, dy }) });
  if (t.fish && d) out.push({ name: 'pescar aquí', run: () => ui.fish(x, y) });
  if (d === 1 && who?.kind === 'creature') out.push({ name: 'moverte contra él (atrapa un bicho; con modo combate, ataca; a tu mascota, cambias de lugar)', run: () => send({ t: 'move', dx, dy }) });
  // Mascotas: alimentar (domesticar) al animal de al lado; a las tuyas, además, darles órdenes.
  if (d === 1 && who?.kind === 'creature' && (!who.owner || who.owner === me.name)) out.push({ name: 'darle de comer (domesticarlo / subir su lealtad)', run: () => ui.feedAt(dx, dy) });
  // Traer (mascotas, fase 3): mandar a una mascota tuya que sepa traer a buscar lo de este montón.
  for (const p of self?.pets ?? []) {
    if (pile && p.tricks.some((t) => t.key === 'traer' && t.known)) out.push({ name: `mandar a ${p.name} a traerlo`, run: () => send({ t: 'order', pet: p.id, order: 'traer', target: pile.id }) });
  }
  if (who?.kind === 'creature' && who.owner === me.name) {
    out.push({ name: 'ordenar: seguirme', run: () => send({ t: 'order', pet: who.id, order: 'seguir' }) });
    out.push({ name: 'ordenar: quedarse ahí', run: () => send({ t: 'order', pet: who.id, order: 'quedarse' }) });
    if (d <= 1) out.push({ name: 'atarla aquí con una correa (otra orden a su lado la desata)', run: () => send({ t: 'order', pet: who.id, order: 'atar' }) });
    out.push({ name: 'ordenar: atacar (elige el objetivo)', run: () => ui.attack(who.id) });
    const mine = self?.pets?.find((p) => p.id === who.id);
    if (mine) out.push({ name: 'todas sus acciones: montar, silla, alforjas, ordeñar, esquilar… (Enter en m)', run: () => ui.petActions(mine) });
    out.push({ name: 'ver tus mascotas (m)', run: () => ui.pets() });
  }
  if (who?.lassoed && self?.lassoing) out.push({ name: 'soltarlo del lazo', run: () => send({ t: 'unlasso' }) });
  if (d === 1 && who?.kind === 'player') out.push({ name: 'robar', run: () => send({ t: 'steal', dx, dy }) });
  return out;
}

// Lo que necesita mirar (ui/look.js): lo visible y la memoria del mapa.
const lookCtx = {
  me: () => ents.get(selfId),
  things: () => [...ents.values()].filter((p) => p.id !== selfId && visible.has(p.y * worldW + p.x)),
  tile: (x, y) => (x >= 0 && y >= 0 && x < worldW && y < worldH ? tileset[tileAt(x, y)] : undefined),
  seen: (x, y) => visible.has(y * worldW + x),
  known: (x, y) => x >= 0 && y >= 0 && x < worldW && y < worldH && (visible.has(y * worldW + x) || memory.has(y * worldW + x)),
  catalog: () => catalog,
  damage: (x, y) => damage.get(`${x},${y}`) ?? 0,
  act: (x, y) => ui.tileMenu(x, y),
};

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

// Objetos del montón de la casilla (x, y).
function pileAt(x, y) {
  for (const p of ents.values()) if (p.kind === 'pile' && p.x === x && p.y === y) return p.items;
  return [];
}

// Recoger de tu casilla o de una vecina (dx, dy): un objeto directo, varios con menú. Una trampa tendida se levanta
// revisándola (como c).
function pickupAt(dx, dy) {
  const me = ents.get(selfId), x = me.x + dx, y = me.y + dy;
  if (tileset[tileAt(x, y)]?.trap) return send({ t: 'work', dx, dy });
  const items = pileAt(x, y);
  if (!items.length) return addLog('warn', dx || dy ? 'No hay nada ahí.' : 'No hay nada aquí.');
  if (items.length === 1) return send({ t: 'pickup', ids: [items[0].id], dx, dy });
  ui.open(pickupMenu(ui, () => pileAt(x, y), dx, dy));
}

// ---------- Barra de acciones (estilo Dwarf Fortress) ----------
// Las teclas principales del mapa, siempre a la vista a la derecha del chat (también se pueden pulsar con el ratón). La ventana
// abierta marca su tecla (`barKey`). Una acción nueva del mapa con tecla propia = una fila aquí además de en MAP_KEYS.
const BAR = [
  ['Personaje', [['@', 'hoja'], ['i', 'inventario'], ['w', 'empuñar'], ['W', 'ponerse'], ['m', 'mascotas']]],
  ['Mundo', [['x', 'mirar'], ['X', 'leer la zona'], ['e', 'inspeccionar'], ['c', 'trabajar'], ['p', 'pescar'], ['g', 'recoger'], ['d', 'soltar'], ['o', 'abrir / cerrar'], ['z', 'descansar']]],
  ['Hacer', [['C', 'fabricar'], ['B', 'construir'], ['-', 'repetir fabricar'], ['_', 'repetir construir']]],
  ['Combate', [['!', 'modo combate'], ['f', 'disparar'], ['F', 'arrojar'], ['s', 'sigilo'], ['R', 'correr'], ['r', 'robar']]],
  ['Otros', [['t', 'chat'], ['Q', 'salir del juego']]],
];
function barHtml() {
  const on = overlay?.barKey;
  return BAR.map(([group, keys]) => `<h2>${group}</h2>` + keys.map(([k, name]) =>
    `<div data-key="${esc(k)}" class="${k === on ? 'bar-on' : ''}"><span class="bar-key">${esc(k)}</span> ${esc(name)}</div>`).join('')).join('');
}
$('bar').addEventListener('click', (e) => {
  const k = e.target.closest('[data-key]')?.dataset.key;
  if (!k || !Object.hasOwn(MAP_KEYS, k)) return;
  overlay = null;
  MAP_KEYS[k]();
  render();
});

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
  g: () => ui.open(directionPrompt('¿Recoger de dónde? (también levanta una trampa tendida)', pickupAt, true)),
  ',': () => pickupAt(0, 0), // recoger lo que tienes a los pies, sin preguntar
  s: () => send({ t: 'sneak' }),
  R: () => send({ t: 'run' }),
  r: () => ui.open(directionPrompt('¿Robar en qué dirección?', (dx, dy) => send({ t: 'steal', dx, dy }))),
  c: () => ui.work(),
  p: () => ui.fish(), // pesca, fase 2
  C: () => ui.craft(),
  B: () => ui.build(),   // industria, fase 4 (como CDDA)
  '-': () => ui.recraft(),
  _: () => ui.rebuild(),
  z: () => send({ t: 'rest' }),
  o: () => ui.open(directionPrompt('¿Abrir o cerrar qué? (puerta, cofre, comedero o las alforjas de tu mascota; . / 5: la que montas)', openAt, true)), // industria, fase 2
  // Pesca, fase 1: mirar (cursor y lista, solo cliente), leer la zona e inspeccionar una casilla (los critters se
  // atrapan chocando contra ellos sin modo combate).
  x: () => ui.open(lookView(lookCtx)),
  X: () => send({ t: 'survey' }),
  e: () => ui.open(directionPrompt('¿Inspeccionar qué casilla? (busca carnada y lo que esté oculto)', (dx, dy) => send({ t: 'search', dx, dy }), true)),
  f: () => ui.aim('fire'),
  F: () => ui.open(throwMenu(ui)),
  m: () => ui.pets(), // mascotas: lista y órdenes
  Q: () => ui.open(quitPrompt()), // salir del juego (pide confirmar)
};

// Salir del juego (Q): confirma con Q / Enter / s y vuelve a personajes (el servidor guarda al cerrarse la conexión). Como pedir
// dirección: no tapa el mapa, la pregunta va en la barra de estado.
function quitPrompt() {
  return {
    barKey: 'Q',
    onKey(e) {
      if (!['Q', 'Enter', 's', 'S'].includes(e.key)) return 'close';
      quitting = true;
      ws?.close(1000, 'salir');
      location.href = '/personajes.html';
      return 'close';
    },
    marks: () => new Map(),
    hint: () => '¿Salir del juego? Tu personaje se guarda (y tus mascotas que te siguen se van contigo). Q / Enter / s: sí · cualquier otra tecla: no',
    render: () => '',
  };
}

document.addEventListener('keydown', (e) => {
  if ($('game').hidden || document.activeElement === chatInput || e.metaKey) return;

  if (overlay) {
    e.preventDefault();
    const r = overlay.onKey(e);
    if (r === 'close') overlay = null;
    // Un menú de la columna (estilo DF) que no usa esa tecla se cierra y la tecla va al mapa (moverse, otra acción…).
    if (r !== 'pass' || !overlay?.col) return void render();
    overlay = null;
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

// Entrar: sin token o sin personaje elegido, a la página que falta.
const saved = sessionStorage.getItem('token');
const pj = new URLSearchParams(location.search).get('pj');
if (!saved) location.replace('/');
else if (!pj) location.replace('/personajes.html');
else connect(saved, pj);
