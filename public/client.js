// Cliente: red, estado y render del mapa. Las ventanas (inventario, hoja, menús) están en ui/.
// El cliente no decide nada del juego: envía intenciones y dibuja lo que el servidor confirma.
import { computeFov } from './fov.js';
import { hourOf, phaseOf, ambient, clockText } from './clock.js';
import { shade, quant, lightMap, sunShadow, MAX_LIGHT, ghostly, GHOST_AMB, ALTAR_GLOW } from './light.js';
import { dirOf, esc } from './ui/keys.js';
import { addLog } from './ui/log.js';
import { sheetView } from './ui/sheet.js';
import { inventoryMenu, dropMenu, pickupMenu, equipMenu, throwMenu, baitMenu, hours, quiverMenu, quiverable, movesMenu, stealMenu } from './ui/items.js';
import { targetView } from './ui/target.js';
import { menu, letterFor } from './ui/menu.js';
import { craftMenu } from './ui/craft.js';
import { lookView } from './ui/look.js';
import { chestView } from './ui/chest.js';
import { shopView } from './ui/shop.js';
import { barterView } from './ui/barter.js';
import { helpView } from './ui/help.js';
import { petsView } from './ui/pets.js';
import { tileRows, petRows, runAction, areaRows, TILE_KEYS } from './ui/actions.js';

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
const CAVE_AMB = ambient(0); // G2: la luz de adentro de una cueva (`dark`), la de medianoche a toda hora
let quitting = false; // salir del juego (S): el cierre de la conexión no es un error
// Chunks recibidos: "cx,cy" -> string de chunkSize² ids de tile. Se descartan los que quedan
// a más de keepR chunks del jugador (la misma regla que aplica el servidor).
const chunks = new Map();
// Estructuras, fase 2: etapa de daño de lo construido ("x,y" → 1 dañada, 2 muy dañada, 3 crítica; sin entrada = intacto).
// Llega con cada chunk (`dmg`) y con el mensaje `dmg` al cambiar.
const damage = new Map();
// Cerrajería: la cerradura de cada casilla ("x,y" → {lvl, code}); llega con cada chunk (`locks`) y con el mensaje `lockAt`.
const locks = new Map();
// Guaridas, G3a: los fosos que conoces ("x,y" → {kind, open, mine}): los tuyos, los que descubriste y los ya disparados. El
// servidor no manda los que no conoces. Llegan con cada chunk (`pits`) y con el mensaje `pit`. Armado: ^ rojo; abierto: ^ ocre.
const pits = new Map();
const PIT_LOOK = { armed: { glyph: '^', color: '#e33', name: 'foso' }, open: { glyph: '^', color: '#b84', name: 'foso abierto' },
  web: { glyph: '╬', color: '#e33', name: 'telaraña oculta' }, // G4c (#108): una telaraña oculta que conoces
  net: { glyph: '#', color: '#e33', name: 'trampa de red' } }; // G4c (#111): una trampa de red que conoces
const PIT_NAMES = { foso: 'foso', foso_estacas: 'foso con estacas', telarana: 'telaraña', trampa_red: 'trampa de red' };
const PIT_FEM = new Set(['telarana', 'trampa_red']);
const LOCK_NAMES = ['', 'simple', 'media', 'buena', 'excelente'];
// ¿Llevas la llave de la cerradura `l`? (el código de cada llave viene en su `fill`)
const hasKey = (l) => (self?.items ?? []).some((i) => catalog[i.base]?.key && i.fill === l.code);
// Agricultura (supervivencia y agricultura, fase 3): lo sembrado, "x,y" → {g, c, text, ripe, dry} (cropView del servidor).
// Se dibuja encima del surco; con sed parpadea en ocre (estado visible, estilo DF).
const crops = new Map();
const CROP_DRY = '#b83';
// Barriles (supervivencia y agricultura, fase 7): "x,y" → {liquid, n, brew, look} (barrelView del servidor). El barril con
// líquido se dibuja del color del líquido; mirar dice cuánto tiene.
const barrels = new Map();
const BARREL_CAP = 160;
function setBarrel([x, y, liquid, n, brew, tav]) { // tav: es un barril de la taberna (del tabernero: sacar es robo)
  const look = brew ? null : { ...tileset['}'], color: catalog[`odre_de_${liquid}`]?.color ?? tileset['}'].color };
  barrels.set(`${x},${y}`, { liquid, n, brew, look, tav: !!tav, text: `${brew ? `fermentando: ${n} tragos de agua que serán ${brew}` : `${n}/${BARREL_CAP} tragos de ${liquid}`}${tav ? ' (del tabernero)' : ''}` });
}
// Luces colocadas (día y noche, fase 4): "x,y" → {kind, on, left, look, text} (lampView del servidor). Se dibujan encima
// del muro o del suelo (encendida, del color de la llama y titila; apagada, gris) y de noche alumbran.
const lamps = new Map();
const LAMP_OFF = '#777';
function setLamp([x, y, kind, on, left]) {
  const c = catalog[kind], t = tileset[tileAt(x, y)] ?? {};
  const time = left >= 60 ? `${Math.floor(left / 60)} h` : `${left} min`;
  lamps.set(`${x},${y}`, { kind, on: !!on, left, look: { ...t, glyph: c.glyph, color: on ? c.color : LAMP_OFF, anim: on ? [c.color, '#fb4'] : null },
    text: `${c.name} ${on ? 'encendida' : left > 0 ? 'apagada' : 'sin combustible'}${left > 0 ? ` (le quedan ~${time})` : ''}` });
}
const DAMAGE_COLORS = [null, '#cb9', '#d84', '#e43']; // dañada → crítica (la crítica parpadea con el color del tile)
let chunkSize = 64, keepR = 3;
// Entidades que el servidor dice que vemos: id de red -> {id, kind, name, glyph, color, x, y, ghost?, down?, items?}
const ents = new Map();
let self = null;     // {sheet, items, combat, down}: hoja e inventario propios (mensaje `self`)
let online = [];     // nombres de todos los conectados
let overlay = null;  // ventana abierta: {onKey(e) → 'close'?, render() → html, marks?(), hint?()} o null
const missiles = new Set(); // proyectiles en vuelo (animación de `fx`): {x, y, glyph, color}
const lastTarget = { id: null }; // objetivo recordado (Net.id): disparar, atacar, mirar + Tab; lo usa el ataque automático (issue #8)
let windedEnd = 0;   // hasta cuándo estás sin aliento (reloj local)
let work = null;     // trabajo en curso (oficios): {verb, end} (reloj local)
let chest = null;    // cofre abierto (industria, fase 2): {dx, dy, items, max} del último `chest`
let chestWin = null; // su ventana
let shop = null;     // tienda abierta (ciudad, fase 3): {dx, dy, name, items} del último `shop`
let shopWin = null;  // su ventana
let barter = null;   // trueque en curso con otro jugador (ciudad, fase 6): el último `barter`
let barterWin = null; // su ventana
let recipes = [];
let brews = {};       // lo que se prepara en el barril (init; grados, fase 5.1)
let texts = { skills: {}, feats: {} }; // qué hace cada habilidad y dote (init; dotes, D1): la hoja @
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
// Clima (supervivencia y agricultura, fase 4): lluvia y nieve animadas sobre las casillas vistas (self.weather, la región
// donde estás). Cada fase cae en otras casillas (hash de x, y y la fase): se ve como gotas o copos que se mueven.
const SKY = { lluvia: { glyph: "'", color: '#7af', pct: 5 }, nieve: { glyph: '*', color: '#fff', pct: 4 } };
const skyAt = (x, y, sky, ph) => (((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(ph, 83492791)) >>> 0) % 100) < sky.pct;
const blink = () => phase() % 2 === 1;
// Destellos en una casilla (golpe, fallo, caída, muerte; mensaje fx.flash): "x,y" -> {cls, until}.
const flashes = new Map();
// Huellas leídas con E (grados, fase 5.2c): "x,y" → {glyph, name, dx, dy, age (ms al leerlas), at}. Color: amarillo que se apaga
// con la edad de la pisada (TRAIL_AGE) y con el tiempo desde que se leyó (PRINT_MS).
const prints = new Map(), PRINT_MS = 120_000, TRAIL_AGE = 30 * 60_000;
function printColor(pr, now) {
  const shown = 1 - (now - pr.at) / PRINT_MS;
  if (shown <= 0) return null;
  const k = Math.max(0.3, 1 - (pr.age + now - pr.at) / TRAIL_AGE) * Math.min(1, shown * 2); // 1 = fresca y recién leída
  const mix = (a, b) => Math.round(a + (b - a) * k).toString(16).padStart(2, '0');
  return `#${mix(0x44, 0xff)}${mix(0x38, 0xdd)}${mix(0x10, 0x33)}`;
}
// Vida de los NPC, fase 5: globos de lo que dice alguien (mensaje `say`): Net.id → {text, until}. Se dibujan en render() en la
// fila de arriba de quien habla (abajo si no entra), cortados a SAY_LEN; la frase entera está en el log.
const says = new Map();
const SAY_MS = 4000, SAY_LEN = 32;
const FLASH_MS = { hit: 300, miss: 250, down: 700, death: 900, poison: 600, found: 600, splash: 400, sense: 900 };
// Estados que alternan el glifo de una entidad (orden = prioridad; agregar un estado = una fila).
// when(p, mine): p = entidad, mine = es el propio jugador. glyph: el que alterna (null = el mismo); cls: clase CSS.
const STATUS = [
  { when: (p) => p.down, glyph: '↓', cls: 'st-down' },
  // Condiciones (fase 4 de fauna): bajo el agua, agarrado, derribado, nadando, en un árbol, envenenado o enfermo.
  { when: (p) => p.under, glyph: null, cls: 'st-under' },
  { when: (p) => p.grappled, glyph: null, cls: 'st-grappled' },
  { when: (p) => p.cocoon, glyph: '0', cls: 'st-cocoon' }, // G4c (#110): envuelto en un capullo de seda (alterna con 0)
  { when: (p) => p.net, glyph: '#', cls: 'st-net' }, // enredado en una red (pesca, fase 3)
  { when: (p) => p.paralyzed, glyph: '=', cls: 'st-grappled' }, // G4b2: paralizado por el necrófago (alterna con =, rígido)
  { when: (p) => p.pit, glyph: 'v', cls: 'st-net' }, // guaridas, G3a: dentro de un foso (alterna con v)
  { when: (p) => p.lassoed, glyph: '&', cls: 'st-lassoed' }, // enlazado (lazo): alterna con &
  { when: (p) => p.prone, glyph: '_', cls: 'st-prone' },
  { when: (p) => p.sprint, glyph: '»', cls: 'st-sprint' }, // dotes, D3: en sprint (×10), alterna con »
  // Ciudad, fase 4: preso (alterna con #, como tras la reja) y buscado por la guardia (alterna con !, rojo si es pena de muerte).
  { when: (p) => p.jailed, glyph: '#', cls: 'st-jailed' },
  { when: (p) => p.wanted, glyph: '!', cls: (p) => (p.wanted === 'muerte' ? 'st-hostile' : 'st-wanted') },
  // Intención de las criaturas (mood, aiSystem): así se sabe de lejos si un animal es peligroso.
  { when: (p) => p.rage, glyph: '!', cls: 'st-hostile' }, // G4a2: en furia (alterna con un ! rojo)
  { when: (p) => p.pulse, glyph: 'O', cls: 'st-hostile' }, // G4c (#109): el saco de huevos late como un corazón (o → O rojo)
  { when: (p) => p.mood === 'hostil', glyph: null, cls: 'st-hostile' },
  { when: (p) => p.mood === 'alerta', glyph: '!', cls: 'st-alert' },
  { when: (p) => p.mood === 'huye', glyph: null, cls: 'st-flee' },
  // Vida de los NPC (regla `taberna`): durmiendo (z), comiendo (%) o esperando comida o un sitio libre (?).
  { when: (p) => p.mood === 'durmiendo', glyph: 'z', cls: 'st-rest' },
  { when: (p) => p.mood === 'comiendo', glyph: '%', cls: 'st-eat' },
  { when: (p) => p.mood === 'envolviendo', glyph: '§', cls: 'st-hostile' }, // G4c (#110): la araña envuelve a su presa en seda
  { when: (p) => p.mood === 'relevo', glyph: '…', cls: 'st-rest' }, // guaridas (épica #70): el centinela deja la entrada por el relevo
  { when: (p) => p.mood === 'picando', glyph: '%', cls: 'st-eat' }, // guaridas, G2: el minero pica una veta (alterna con %, el glifo de las vetas)
  { when: (p) => p.mood === 'talando', glyph: '/', cls: 'st-eat' }, // G4a1: el leñador tala un árbol (alterna con /, el hacha)
  { when: (p) => p.mood?.startsWith('esperando'), glyph: '?', cls: 'st-hungry' },
  { when: (p) => p.mood === 'cantando', glyph: '♪', cls: 'st-sing' }, // vida de los NPC, fase 6: el bardo canta
  // Mascotas: la tuya alterna con ♥; la de otro se tiñe (así se distingue de la fauna salvaje).
  { when: (p) => p.pushed || p.dragged, glyph: null, cls: 'st-pushed' }, // vehículos: alguien lo empuja o lo arrastra (G)
  { when: (p) => p.mount, glyph: (p) => p.mount.glyph, cls: 'st-mounted' }, // montado: alterna con el glifo de su montura (fase 4)
  { when: (p) => p.aboard, glyph: '=', cls: 'st-mounted' }, // embarcaciones: a bordo, alterna con la embarcación (como el jinete)
  { when: (p) => p.tied, glyph: '=', cls: 'st-tied' }, // atada con una correa (alterna con =)
  { when: (p) => p.carry, glyph: null, cls: 'st-carry' }, // trae algo en la boca (truco traer)
  { when: (p) => p.hungry, glyph: '?', cls: 'st-hungry' }, // mascota con hambre: deja las órdenes y pide comida (alterna con ?)
  { when: (p) => p.owner && p.owner === ents.get(selfId)?.name, glyph: '♥', cls: 'st-pet' },
  { when: (p) => !!p.owner, glyph: null, cls: 'st-pet-other' },
  { when: (p) => p.resting, glyph: 'z', cls: 'st-rest' },
  { when: (p) => p.swim, glyph: '~', cls: 'st-swim' },
  { when: (p) => p.tree, glyph: null, cls: 'st-tree' },
  { when: (p) => p.sick, glyph: null, cls: 'st-sick' },
  // Supervivencia, fase 1: famélico o deshidratado (hambre o sed ≥ 80): alterna con % en naranja oscuro.
  { when: (p, mine) => (mine ? self?.sheet && !self.sheet.ghost && (self.sheet.needs?.hunger >= 80 || self.sheet.needs?.thirst >= 80) : p.starving), glyph: '%', cls: 'st-starving' },
  { when: (p, mine) => (mine ? self?.sheet?.drunk : p.drunk), glyph: '¿', cls: 'st-drunk' }, // cerveza (fase 5): ebrio o mareado
  { when: (p, mine) => (mine ? self?.sheet?.fatigue?.state : p.tired) === 2, glyph: '~', cls: 'st-exhausted' },
  { when: (p, mine) => mine && self?.sheet && !self.sheet.ghost && self.sheet.hp < self.sheet.hpMax / 3, glyph: null, cls: 'st-hurt' },
  { when: (p, mine) => (mine ? self?.sheet?.fatigue?.state : p.tired) === 1, glyph: null, cls: 'st-fatigued' },
];
setInterval(() => { if (ents.has(selfId)) render(); }, FRAME_MS);

// Campo de visión (mismo algoritmo que el servidor). Claves y*worldW+x.
// visible = lo que se ve ahora; memory = todo lo visto en la sesión (se dibuja en gris).
const MEMORY_COLOR = '#444';
let worldW = 0, worldH = 0, fovR = 20;
// Día y noche, fase 1: la hora sale del reloj del servidor (init.clock y el mensaje clock de /hora) con public/clock.js.
let clockOffset = 0, clockShift = 0;
const hourNow = () => hourOf(Date.now() + clockOffset, clockShift);
const PHASE_NAMES = { dia: 'día', amanecer: 'amanecer', atardecer: 'atardecer', noche: 'noche' };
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
    brews = msg.brews ?? {};
    tabs = msg.tabs ?? tabs;
    texts = msg.texts ?? texts;
    selfId = msg.selfId;
    if (msg.clock) ON.clock(msg.clock);
    msg.ents.forEach((p) => ents.set(p.id, p));
    measure();
  },
  self(msg) {
    self = msg;
    windedEnd = Date.now() + (msg.winded ?? 0);
    work = msg.work ? { verb: msg.work.verb, end: Date.now() + msg.work.ms } : null;
    if (craftWin && overlay === craftWin) send({ t: 'near' }); // cambió el inventario: lo cercano también pudo cambiar
  },
  online(msg) { online = msg.names; },
  pong(msg) { rtt = Math.max(0, Math.round(performance.now() - msg.ts)); },
  clock(msg) { // día y noche: diferencia con el reloj del servidor y el desplazamiento de la arena (/hora)
    clockOffset = msg.now - Date.now();
    clockShift = msg.shift ?? 0;
  },
  chunks(msg) {
    for (const c of msg.list) {
      chunks.set(`${c.cx},${c.cy}`, c.data);
      for (const k of damage.keys()) { // lo que sabíamos de ese chunk puede estar viejo: manda lo que trae
        const [x, y] = k.split(',').map(Number);
        if (Math.floor(x / chunkSize) === c.cx && Math.floor(y / chunkSize) === c.cy) damage.delete(k);
      }
      for (const [x, y, st] of c.dmg ?? []) if (st) damage.set(`${x},${y}`, st);
      for (const k of locks.keys()) { // cerrajería: igual con las cerraduras
        const [x, y] = k.split(',').map(Number);
        if (Math.floor(x / chunkSize) === c.cx && Math.floor(y / chunkSize) === c.cy) locks.delete(k);
      }
      for (const [x, y, lvl, code, loose] of c.locks ?? []) locks.set(`${x},${y}`, { lvl, code, loose: !!loose });
      for (const k of pits.keys()) { // guaridas, G3a: igual con los fosos
        const [x, y] = k.split(',').map(Number);
        if (Math.floor(x / chunkSize) === c.cx && Math.floor(y / chunkSize) === c.cy) pits.delete(k);
      }
      for (const [x, y, kind, open, mine] of c.pits ?? []) pits.set(`${x},${y}`, { kind, open: !!open, mine: !!mine });
      for (const k of crops.keys()) { // agricultura: igual con los cultivos
        const [x, y] = k.split(',').map(Number);
        if (Math.floor(x / chunkSize) === c.cx && Math.floor(y / chunkSize) === c.cy) crops.delete(k);
      }
      for (const v of c.crops ?? []) setCrop(v);
      for (const k of barrels.keys()) { // fase 7: igual con los barriles
        const [x, y] = k.split(',').map(Number);
        if (Math.floor(x / chunkSize) === c.cx && Math.floor(y / chunkSize) === c.cy) barrels.delete(k);
      }
      for (const v of c.barrels ?? []) setBarrel(v);
      for (const k of lamps.keys()) { // día y noche, fase 4: igual con las luces colocadas
        const [x, y] = k.split(',').map(Number);
        if (Math.floor(x / chunkSize) === c.cx && Math.floor(y / chunkSize) === c.cy) lamps.delete(k);
      }
      for (const v of c.lights ?? []) setLamp(v);
    }
  },
  // Día y noche, fase 4: cambió una luz colocada (v null = ya no está).
  lamp(msg) {
    if (msg.v) setLamp(msg.v);
    else lamps.delete(`${msg.x},${msg.y}`);
  },
  // Agricultura: cambió un cultivo (creció, tiene sed, se regó, se cosechó o se secó: v null = ya no hay).
  crop(msg) {
    if (msg.v) setCrop(msg.v);
    else crops.delete(`${msg.x},${msg.y}`);
  },
  // Fase 7: cambió lo que tiene un barril (v null = vacío).
  barrel(msg) {
    if (msg.v) setBarrel(msg.v);
    else barrels.delete(`${msg.x},${msg.y}`);
  },
  // Guaridas, G3a: un foso que conoces apareció, se abrió o ya no está (v null).
  pit(msg) {
    if (msg.v) pits.set(`${msg.x},${msg.y}`, msg.v);
    else pits.delete(`${msg.x},${msg.y}`);
  },
  // Cerrajería: cambió la cerradura de una casilla (v null = ya no tiene).
  lockAt(msg) {
    if (msg.v) locks.set(`${msg.x},${msg.y}`, msg.v);
    else locks.delete(`${msg.x},${msg.y}`);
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
  // Grados, fase 5.2c: huellas al leer la zona (E), como el rastreo del modo aventura de DF: cada pisada se dibuja en el suelo
  // (comilla simple los bichos pequeños, doble los demás) en amarillo que se apaga con su edad; mirarla dice de quién es,
  // hacia dónde iba y si es fresca. Se borran solas a los PRINT_MS.
  tracks(msg) {
    const now = Date.now();
    for (const t of msg.list) {
      const glyph = t.size === 'diminuto' || t.size === 'pequeño' ? "'" : '"';
      t.trail.forEach(([x, y, age], i) => {
        const n = t.trail[i + 1] ?? null, p = t.trail[i - 1] ?? null;
        const dx = n ? n[0] - x : p ? x - p[0] : 0, dy = n ? n[1] - y : p ? y - p[1] : 0; // hacia la siguiente pisada
        prints.set(`${x},${y}`, { glyph, name: t.name, dx, dy, age, at: now });
      });
    }
  },
  // Elegir qué robar (dotes, D3): el servidor manda lo que se le puede robar; elegir vuelve a mandar `steal` con el id.
  stealList(msg) { ui.open(stealMenu(ui, msg)); },
  // Lo que vende un vendedor de la ciudad (al comerciar o tras comprar): abre su ventana si no estaba abierta.
  shop(msg) {
    shop = msg;
    if (overlay !== shopWin || !shopWin) ui.open(shopWin = shopView(ui));
  },
  // Trueque (fase 6): abre o actualiza la ventana; `closed` la cierra (cerrado, cancelado o hecho).
  barter(msg) {
    if (msg.closed) {
      barter = null;
      if (overlay === barterWin && barterWin) ui.open(null);
      barterWin = null;
      return;
    }
    barter = msg;
    if (overlay !== barterWin || !barterWin) ui.open(barterWin = barterView(ui));
  },
  gone(msg) { msg.ids.forEach((id) => ents.delete(id)); },
  log(msg) { addLog(msg.kind, msg.text); return false; },
  chat(msg) { addLog(msg.from ? 'chat' : 'sys', msg.text, msg.from); return false; },
  say(msg) {
    says.set(msg.id, { text: String(msg.text ?? ''), until: Date.now() + SAY_MS });
  },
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
    if (quitting) return; // salir del juego (S): ya se va a personajes
    if (e.code === 4001) {
      sessionStorage.removeItem('token');
      return location.replace('/');
    }
    addLog('sys', `Desconectado${e.reason ? ': ' + e.reason : ''}. Vuelve a personajes para entrar de nuevo.`);
  };
}

const send = (msg) => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify(msg));

// Rendimiento (issue #19): ping cada PING_MS; el servidor contesta `pong` con el mismo `ts` (ida y vuelta, panel #me) y
// guarda el último `rtt` para /perf. No cuenta como actividad.
const PING_MS = 5000;
let rtt = null;
setInterval(() => send({ t: 'ping', ts: performance.now(), rtt }), PING_MS);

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
const rank = (p) => (p.kind === 'pile' ? 0 : p.kind === 'vehicle' ? 0.5 : p.ghost ? 1 : p.ridden ? 1.5 : 2); // la montura, debajo de su jinete; un fantasma, encima de un vehículo

function entHtml(p, tint = (c) => c) { // tint: la gama fría del fantasma (render)
  const mine = p.id === selfId;
  const cls = mine ? 'me' : p.kind === 'player' ? 'other' : '';
  // Estado (STATUS): en las fases impares se ve su glifo y su color en lugar del normal.
  const st = blink() ? STATUS.find((s) => s.when(p, mine)) : null;
  const extra = [cls, p.ghost ? 'ghost' : '', p.down ? 'down' : '', p.hidden ? 'ent-hidden' : '', p.running ? 'running' : '', (typeof st?.cls === 'function' ? st.cls(p) : st?.cls) ?? ''].join(' ').trim(); // cls también puede depender de p
  const style = p.kind === 'player' || st ? '' : ` style="color:${esc(tint(p.color))}"`;
  const glyph = typeof st?.glyph === 'function' ? st.glyph(p) : st?.glyph; // un estado puede alternar con un glifo propio (montura)
  return `<span class="${extra}"${style} title="${esc(p.name)}">${esc(glyph ?? p.glyph)}</span>`;
}

// Color de un tile: los que tienen `anim` (fuego) lo alternan con el reloj; en la memoria, gris.
function setCrop([x, y, g, c, text, ripe, dry, irrigated]) {
  crops.set(`${x},${y}`, { glyph: g, color: c, text, ripe, dry, irrigated, anim: dry ? [c, CROP_DRY] : null });
}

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
  if (inCol) {
    $('col').innerHTML = overlay.render();
    showCursor($('col'));
  }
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
  // Ir y hacer: el destino (o a quien sigues) parpadea mientras vas, aunque solo lo recuerdes.
  const goalKey = self?.goal ? `${self.goal[0]},${self.goal[1]}` : null;
  if (goalKey && blink()) fxAt.set(goalKey, fxAt.get(goalKey) ?? 'anim-goal');
  // Tarea en un área: las casillas que faltan, tenues en las fases impares (la de ahora ya parpadea como destino).
  if (self?.area && !blink()) for (const [x, y] of self.area.tiles) fxAt.set(`${x},${y}`, fxAt.get(`${x},${y}`) ?? 'anim-area');
  // Issue #8: el objetivo recordado parpadea (en las fases pares: alterna con el de ir y hacer cuando lo persigues).
  const tgt = validTarget();
  if (tgt && !blink()) fxAt.set(`${tgt.x},${tgt.y}`, fxAt.get(`${tgt.x},${tgt.y}`) ?? 'anim-target');
  const flying = new Map();
  for (const m of missiles) if (visible.has(m.y * worldW + m.x)) flying.set(`${m.x},${m.y}`, m);

  const cam = overlay?.center?.() ?? me; // mirar con X: la cámara sigue al cursor
  const ox = cam.x - Math.floor(viewW / 2);
  const oy = cam.y - Math.floor(viewH / 2);
  // Globos (fase 5 de la vida de los NPC): casilla → letra, sobre lo que haya debajo.
  const bubbleAt = new Map();
  for (const [id, b] of says) {
    const p = ents.get(id);
    if (b.until < now || !p) { says.delete(id); continue; }
    if (!visible.has(p.y * worldW + p.x)) continue;
    const text = b.text.length > SAY_LEN ? `${b.text.slice(0, SAY_LEN - 1)}…` : b.text;
    const row = p.y - 1 >= oy ? p.y - 1 : p.y + 1;
    const x0 = Math.max(ox, Math.min(ox + viewW - text.length, p.x - Math.floor(text.length / 2)));
    [...text].forEach((ch, i) => bubbleAt.set(`${x0 + i},${row}`, ch));
  }
  // Día y noche (fase 1, public/light.js): luz ambiente por la hora, fuentes de luz de noche y sombras de día.
  // Fantasmas: el plano etéreo es penumbroso a toda hora, los altares alumbran (sin fuego) y nada da luz cálida.
  const ghost = !!self?.sheet?.ghost, tint = ghost ? ghostly : (c) => c;
  const hour = hourNow(), amb = ghost ? Math.min(ambient(hour), GHOST_AMB) : ambient(hour), ph = phase();
  let lit = null, shadow = null, anyDark = false;
  // G2: el suelo de cueva (`dark`) es noche cerrada a toda hora: si hay alguno a la vista, se calculan las luces también de día.
  for (let y = oy; y < oy + viewH && !anyDark; y++) for (let x = ox; x < ox + viewW; x++) if (tileset[tileAt(x, y)]?.dark) { anyDark = true; break; }
  if (amb < 1 || anyDark) { // fuentes: tiles con `light` (también las de fuera de la vista que alumbran dentro) y entidades que llevan luz
    const sources = [];
    for (let y = oy - MAX_LIGHT; y < oy + viewH + MAX_LIGHT; y++) {
      for (let x = ox - MAX_LIGHT; x < ox + viewW + MAX_LIGHT; x++) {
        const t = tileset[tileAt(x, y)];
        if (ghost && t?.altar) sources.push({ x, y, r: ALTAR_GLOW, fire: false }); // como un farol: los muros cortan su luz
        else if (t?.light) sources.push({ x, y, r: t.light, fire: !!t.anim });
      }
    }
    for (const p of ents.values()) if (p.light) sources.push({ x: p.x, y: p.y, r: p.light, fire: true });
    for (const [k, l] of lamps) if (l.on) { const [x, y] = k.split(',').map(Number); sources.push({ x, y, r: catalog[l.kind].light, fire: true }); } // fase 4
    lit = lightMap(sources, isOpaque, worldW, ph);
  }
  if (amb >= 1) {
    const [sdx, len] = sunShadow(hour);
    if (len) { // cada tile alto (opaco o `tall`) tapa el sol a `len` casillas del lado contrario
      shadow = new Set();
      for (let y = oy; y < oy + viewH; y++) {
        for (let x = ox - len; x < ox + viewW + len; x++) {
          const t = tileset[tileAt(x, y)];
          if (!t || !(t.opaque || t.tall)) continue;
          for (let i = 1; i <= len; i++) {
            const nt = tileset[tileAt(x + sdx * i, y)];
            if (nt && !(nt.opaque || nt.tall)) shadow.add(y * worldW + x + sdx * i);
          }
        }
      }
    }
  }
  // Luz de una casilla vista (0–1 cuantizada) y si la alumbra el fuego.
  const lightOf = (k) => {
    const cave = anyDark && tileset[tileAt(k % worldW, Math.floor(k / worldW))]?.dark, a = cave ? Math.min(amb, CAVE_AMB) : amb;
    if (shadow && !cave) return shadow.has(k) ? [0.75, false] : [1, false];
    const l = lit?.get(k);
    return l && l.f > a ? [quant(l.f), l.warm && !ghost] : [quant(a), false];
  };
  let html = '';
  const sky = SKY[self?.weather];
  for (let y = oy; y < oy + viewH; y++) {
    // Casillas consecutivas del mismo color comparten un <span>.
    let color = null, run = '';
    const flush = () => {
      if (run) html += color ? `<span style="color:${color}">${run}</span>` : run;
      run = '';
    };
    for (let x = ox; x < ox + viewW; x++) {
      const key = `${x},${y}`, p = at.get(key), m = flying.get(key), mark = marks.get(key), bub = bubbleAt.get(key);
      if (bub !== undefined) {
        flush();
        color = null;
        html += `<span class="bubble">${esc(bub)}</span>`;
        continue;
      }
      const k = y * worldW + x;
      const seen = visible.has(k), known = seen || memory.has(k);
      const pitAt = known ? pits.get(key) : null; // guaridas, G3a: un foso que conoces tapa el suelo
      const tile = known && x >= 0 && y >= 0 && x < worldW ? (pitAt && PIT_LOOK[pitAt.kind === 'telarana' ? 'web' : pitAt.kind === 'trampa_red' ? 'net' : pitAt.open ? 'open' : 'armed']) ?? lamps.get(key)?.look ?? crops.get(key) ?? (tileAt(x, y) === '}' ? barrels.get(key)?.look : null) ?? tileset[tileAt(x, y)] : undefined; // lo sembrado tapa el surco; la luz colocada, el muro o el suelo
      const st = seen ? damage.get(key) : 0; // daño de lo construido (estructuras, fase 2): color por etapa; la crítica parpadea
      const c0 = tile ? (st && !(st === 3 && blink()) ? DAMAGE_COLORS[st] : tileColor(tile, seen)) : null;
      const [lf, warm] = seen ? lightOf(k) : [1, false];
      const c = tint(seen ? shade(c0, lf, warm) : c0);
      const fx = seen || key === goalKey ? fxAt.get(key) : null;
      if (p || m || mark || fx) {
        flush();
        color = null;
        const cell = m ? `<span style="color:${esc(tint(m.color))}">${esc(m.glyph)}</span>`
          : p ? entHtml(p, tint) : `<span style="color:${c ?? 'inherit'}">${tile ? esc(tile.glyph) : ' '}</span>`;
        const cls = [mark, fx].filter(Boolean).join(' ');
        html += cls ? `<span class="${cls}">${cell}</span>` : cell;
        continue;
      }
      const pr = known ? prints.get(key) : null; // grados, fase 5.2c: una pisada leída con E
      if (pr) {
        const pc = printColor(pr, now);
        if (!pc) prints.delete(key);
        else {
          if (pc !== color) { flush(); color = pc; }
          run += esc(pr.glyph);
          continue;
        }
      }
      if (sky && seen && skyAt(x, y, sky, ph)) { // clima: una gota o un copo encima del suelo
        const sc = tint(shade(sky.color, lf, warm));
        if (sc !== color) { flush(); color = sc; }
        run += esc(sky.glyph);
        continue;
      }
      if (c !== color) { flush(); color = c; }
      run += tile ? esc(tile.glyph) : ' ';
    }
    flush();
    html += '\n';
  }
  $('map').innerHTML = html;

  // Panel del personaje (#me, arriba de la columna derecha): nombre y título, vida, zona y dos filas de estados:
  // «Haciendo» (lo que haces o el modo en que estás: sigilo, combate, correr, trabajar, ir, montar, la tecla que espera
  // dirección como robar…) y «Estado» (cuerpo, ánimo y ambiente: hambre, fatiga, enfermo, ebrio, clima, carga…).
  const s = self?.sheet;
  const tag = (cls, text) => `<span class="${cls}">[${text}]</span>`; // un estado del panel
  const acts = [], conds = [];
  // Haciendo
  if (overlay?.ask) acts.push(tag('log-warn', esc(overlay.ask))); // una tecla que espera dirección o confirmación (robar, trabajar, salir…)
  if (self?.hidden) acts.push(self.seenBy ? tag('log-warn', `OCULTO · te ven ${self.seenBy}`) : tag('sneak-on', 'OCULTO'));
  else if (self?.sneak) acts.push(tag('sneak-on', 'SIGILO'));
  if (self?.combat) acts.push(tag('combat-on', 'COMBATE'));
  if (self?.moves?.swim) acts.push(tag('log-sys', 'NADAR')); // tecla ": nadar y trepar árboles activados
  if (self?.moves?.climb) acts.push(tag('log-sys', 'TREPAR'));
  const left = self ? Math.max(0, self.breath.max - self.breath.used) : 0;
  if (self?.sprint) acts.push(tag('run-on', 'SPRINT ×10'));
  if (self?.running) acts.push(tag('run-on', `CORRIENDO · aliento ${left}/${self.breath.max}${left ? '' : ', tirando Con'}`));
  if (self?.chase) acts.push(tag('combat-on', `PERSIGUIENDO · ${esc(self.chase)}`));
  else if (self?.exploring) acts.push(tag('work-on', 'EXPLORANDO'));
  else if (self?.goal) acts.push(tag('work-on', `YENDO · ${Math.max(Math.abs(self.goal[0] - me.x), Math.abs(self.goal[1] - me.y))} m`));
  if (self?.area) acts.push(tag('work-on', `ÁREA · ${esc(self.area.name)} · ${self.area.tiles.length} casillas`)); // tarea en un área
  if (work) acts.push(tag('work-on', `${gerund(work.verb)} ${Math.max(0, Math.ceil((work.end - Date.now()) / 1000))} s`));
  if (self?.fishing) acts.push(self.fishing.lured ? tag('log-warn', 'PESCANDO · ¡ALGO SE ACERCA!') : tag('work-on', `PESCANDO · ${esc(catalog[self.fishing.bait]?.name ?? '')}`));
  if (self?.herding) acts.push(tag('work-on', 'ARREANDO'));
  if (self?.lassoing) acts.push(tag('work-on', `ENLAZADO · ${esc(self.lassoing)}`));
  if (self?.mounted) acts.push(tag('run-on', `MONTADO · ${esc(self.mounted)}`));
  if (self?.grabbing) acts.push(tag('work-on', `${self.grabbing.led ? 'LLEVANDO' : self.grabbing.wheels ? 'EMPUJANDO' : 'ARRASTRANDO'} · ${esc(self.grabbing.name)}${self.grabbing.led ? '' : ` ${self.grabbing.lb} lb`}`)); // vehículos (fase 4: arrastrar)
  const held = (self?.items ?? []).find((i) => i.equipped && catalog[i.base]?.cat === 'luz'); // día y noche, fase 3: la luz empuñada
  if (held) acts.push((held.fill ?? catalog[held.base].cap) <= 0 ? tag('log-warn', `${catalog[held.base].name.toUpperCase()} VACÍA`)
    : held.lit ? tag('work-on', `${catalog[held.base].name.toUpperCase()} · ${hours(held.fill ?? catalog[held.base].cap)}`) : tag('log-sys', `${catalog[held.base].name.toUpperCase()} APAGADA`));
  if (self?.driving) acts.push(tag('work-on', `CONDUCIENDO · ${esc(self.driving.name)}`)); // fase 3: en el pescante
  if (self?.aboard) acts.push(tag('work-on', `${self.aboard.rower ? 'REMANDO' : self.aboard.oar ? 'AYUDANDO A REMAR' : 'A BORDO'} · ${esc(self.aboard.name)}`)); // embarcaciones
  const qv = quiverItem(); // issue #8: lo que dispara o arroja el autodisparo (p)
  if (qv) acts.push(tag('log-sys', `CARCAJ · ${qv.qty} ${esc(qv.qty > 1 ? catalog[qv.base].plural ?? catalog[qv.base].name : catalog[qv.base].name)}`));
  // Supervivencia, fase 1: hambre y sed (sheet.needs, 0–100): 50 con hambre/sed, 80 famélico/deshidratado.
  const nd = s && !s.ghost ? s.needs : null;
  // Descanso: comodidad de donde está (fuego, silla, saco, cama, refugio); acelera recuperarse y curarse, más con z.
  const cf = self?.comfort?.n ? ` · COMODIDAD ${self.comfort.n} (${esc(self.comfort.why.join(', '))})` : '';
  if (self?.resting) acts.push(nd && (nd.hunger >= 50 || nd.thirst >= 50)
    ? tag('log-warn', `DESCANSANDO · ${nd.hunger >= 50 ? 'CON HAMBRE' : 'CON SED'}: NO CURAS`) : tag('rest-on', `DESCANSANDO${cf}`));
  else if (cf) acts.push(tag('log-sys', cf.slice(3)));
  // Estado
  if (s?.ghost) conds.push(tag('log-death', 'FANTASMA'));
  else if (self?.down) conds.push(tag('log-death', 'EN EL SUELO'));
  if (self?.air !== null && self?.air !== undefined) conds.push(tag('log-death', `BAJO EL AGUA aire ${self.air}`));
  else if (self?.swim) conds.push(tag('sneak-on', 'NADANDO'));
  if (self?.tree) conds.push(tag('work-on', 'TREPADO'));
  if (self?.jailed) conds.push(tag('log-death', `PRESO ${Math.ceil(self.jailed / 1000)} s`));
  if (self?.wanted) conds.push(tag('log-death', `BUSCADO · ${esc(self.wanted.crime === 'agresion' ? 'agresión' : self.wanted.crime)}${self.wanted.death ? ' · PENA DE MUERTE' : ''}`));
  if (self?.prone) conds.push(tag('log-warn', 'DERRIBADO'));
  if (self?.grappled) conds.push(tag('log-death', 'AGARRADO'));
  if (self?.net) conds.push(tag('log-warn', 'ENREDADO · muévete para soltarte'));
  if (self?.cocoon) conds.push(tag('log-death', 'ENVUELTO · muévete para intentar salir')); // G4c (#110)
  if (self?.paralyzed) conds.push(tag('log-warn', 'PARALIZADO · no puedes moverte ni actuar')); // G4b2
  if (self?.pit) conds.push(tag('log-warn', 'EN UN FOSO · muévete para trepar')); // guaridas, G3a
  if (self?.lassoed) conds.push(tag('log-warn', 'TE ENLAZARON'));
  if (s?.poisoned) conds.push(tag('st-sick', 'ENVENENADO'));
  if (s?.antidote) conds.push(tag('work-on', 'ANTÍDOTO')); // G4d1: +5 a la Fortaleza contra venenos
  if (s?.sick) conds.push(tag('st-sick', 'ENFERMO'));
  const need = (v, a, b) => (v >= 80 ? conds.push(tag('log-death', `${b} ${v}`)) : v >= 50 && conds.push(tag('log-warn', `${a} ${v}`)));
  if (nd) { need(nd.hunger, 'HAMBRE', 'FAMÉLICO'); need(nd.thirst, 'SED', 'DESHIDRATADO'); }
  const fat = s?.fatigue, load = s?.load;
  if (fat?.state) conds.push(tag(fat.state === 2 ? 'log-death' : 'log-warn', `${fat.state === 2 ? 'EXHAUSTO' : 'FATIGADO'} ${fat.value}`));
  const winded = Math.ceil((windedEnd - Date.now()) / 1000);
  if (!self?.running && winded > 0) conds.push(tag('log-warn', `SIN ALIENTO ${winded} s`));
  if (load?.tier) conds.push(tag(load.tier >= 2 ? 'log-warn' : 'work-on', `CARGA ${load.name.toUpperCase()} ${Math.round(load.lb)}/${load.heavy} lb`));
  if (s?.drunk) conds.push(tag('st-drunk', s.drunk >= 2 ? 'MAREADO' : 'EBRIO')); // cerveza (fase 5)
  // Día y noche, fase 2: tu casilla sin luz (de noche o al atardecer): te ven solo de cerca y es más fácil esconderse y robar.
  if (amb < 1 && !s?.ghost && !((lit?.get(me.y * worldW + me.x)?.f ?? 0) > amb)) conds.push(tag('sneak-on', 'A OSCURAS'));
  if (self?.weather === 'lluvia') conds.push(tag('sky-rain', 'LLUEVE')); // clima, fase 4
  else if (self?.weather === 'nieve') conds.push(tag('sky-snow', 'NIEVA'));
  // Cada fila se parte entre estados si no entra; sin nada, no se dibuja.
  const row = (label, list) => (list.length ? `<div class="me-flags"><span class="me-label">${label}</span> ${list.join(' ')}</div>` : '');
  const pct = s ? Math.max(0, Math.min(100, Math.round((100 * s.hp) / s.hpMax))) : 0;
  const place = self?.place ? self.place[0].toUpperCase() + self.place.slice(1) : '—';
  $('me').innerHTML = `<div class="me-name">${esc(me.name)}${s?.title ? `, ${esc(s.title)}` : ''}${s ? ` · Nv ${s.level}` : ''}</div>`
    + (s ? `<div>PG <span class="hpbar ${hpColor(s.hp, s.hpMax)}"><i style="width:${pct}%"></i></span> <span class="${hpColor(s.hp, s.hpMax)}">${s.hp}/${s.hpMax}</span></div>` : '')
    + `<div class="me-place">${esc(place)} (${me.x},${me.y}) · ${clockText(hour)} ${PHASE_NAMES[phaseOf(hour)]}${rtt === null ? '' : ` · <span class="${rtt > 200 ? 'log-warn' : ''}">ping ${rtt} ms</span>`}</div>`
    + row('Haciendo', acts) + row('Estado', conds);
  $('players').innerHTML = online
    .map((name) => `<li class="${name === me.name ? 'me' : ''}">@ ${esc(name)}</li>`).join('');

  // El apuntado no tapa el mapa; mirar (side) muestra su lista a la derecha.
  const panel = overlay && !overlay.col && (!overlay.marks || overlay.side);
  $('overlay').hidden = !panel;
  $('overlay').className = overlay?.side ? 'side' : '';
  if (panel) {
    $('overlay').innerHTML = overlay.render();
    showCursor($('overlay'));
  }
}
// Toda ventana con lista: si el cursor (.cur, o .look-sel al mirar) cambió de fila, la desplaza hasta verla. Solo al cambiar,
// para no pelear con la rueda del mouse en cada render.
let lastCursor = null;
function showCursor(box) {
  const el = box.querySelector('.cur, .look-sel');
  if (!el) return;
  const key = `${[...el.parentNode.children].indexOf(el)}|${el.textContent}`;
  if (lastCursor?.win === overlay && lastCursor.key === key) return;
  lastCursor = { win: overlay, key };
  el.scrollIntoView({ block: 'nearest' });
}

// ---------- Ventanas ----------
const ui = {
  self: () => self,
  recipes: () => recipes,
  texts: () => texts,
  // Alcance al arrojar `c` (catálogo), en casillas: Brazo fuerte (dotes, D2) suma `throwReach` incrementos (no a la red ni al lazo).
  // Copia de throwMax (rules/dnd.js): throwTiles son 5 incrementos.
  throwTiles: (c) => (c.throwTiles ?? 1) + (c.entangle || c.lasso ? 0 : (self?.sheet.throwReach ?? 0) * (c.throwTiles ?? 0) / 5),
  catalog: () => catalog,
  chest: () => chest,
  setTarget: (id) => { lastTarget.id = id; }, // issue #8: el objetivo recordado (atacar desde mirar)
  shop: () => shop,
  barter: () => barter,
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
      max: mode === 'fire' ? c.fireTiles : ui.throwTiles(c),
      onFire: (x, y) => send(mode === 'fire' ? { t: 'fire', x, y, ...(ammo ? { ammo: ammo.id } : {}) } : { t: 'throw', id: it.id, x, y }),
    }));
  },
  // Pescar (p): elegir carnada (si llevas más de una) y apuntar el anzuelo al agua.
  // Trabajar (c): pide la dirección (o tu casilla) y manda `work`.
  work: () => ui.open(directionPrompt('¿Trabajar en qué dirección? (hacha: árboles · pico: rocas, montaña y vetas · cuchillo: cadáveres, peces y juncos · martillo: desmontar lo construido)', (dx, dy) => send({ t: 'work', dx, dy }), true)),
  // Supervivencia, fase 2: aplicar el remedio `itemId` a ti (. / 5) o a otro jugador de al lado.
  treat: (itemId) => ui.open(directionPrompt('¿A quién aplicas el remedio? (. / 5: a ti)', (dx, dy) => send({ t: 'treat', id: itemId, dx, dy }), true)),
  // Supervivencia, fase 1: llenar los odres vacíos en el agua dulce vecina o la tuya (ficha del odre).
  // Agricultura (fase 3): sembrar las semillas `itemId` en un surco (. / 5: el que pisas) y regar con un odre de agua.
  // Día y noche, fase 4: colocar la luz `itemId` en un muro o en el suelo de al lado (. / 5: donde pisas).
  hang: (itemId) => ui.open(directionPrompt('¿Dónde la colocas? (un muro de al lado o el suelo; . / 5: donde pisas)', (dx, dy) => send({ t: 'hang', id: itemId, dx, dy }), true)),
  sow: (itemId) => ui.open(directionPrompt('¿En qué surco siembras? (. / 5: el que pisas)', (dx, dy) => send({ t: 'sow', id: itemId, dx, dy }), true)),
  water: () => ui.open(directionPrompt('¿Qué riegas? (riega esa casilla y sus vecinas; . / 5: la que pisas)', (dx, dy) => send({ t: 'water', dx, dy }), true)),
  // Elegir semillas (si llevas varias) antes de ir a sembrar.
  chooseSeed: (fn) => {
    const seeds = (self?.items ?? []).filter((i) => catalog[i.base]?.seed || i.base === 'hierbas');
    if (!seeds.length) return addLog('warn', 'No llevas semillas (las vende el buhonero; también se encuentran inspeccionando el campo).');
    if (seeds.length === 1) return fn(seeds[0].id);
    ui.open(menu({
      title: '¿Qué siembras?',
      items: () => seeds.map((i) => ({ id: i.id, name: `${catalog[i.base].name} (${i.qty ?? 1})`, group: 'Semillas' })),
      onPick: (it) => (fn(it.id), 'close'),
      help: 'letra o Enter: sembrar · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cerrar',
    }));
  },
  // Grados, fase 5.3a: colocar este cofre, armario o estante (con lo que lleva dentro; el servidor usa ese objeto, `id`).
  placeBox: (it) => ui.open(directionPrompt(`¿Dónde colocas el ${catalog[it.base].name}?`, (dx, dy) => send({ t: 'craft', key: `colocar_${it.base}`, dx, dy, id: it.id }))),
  pick: () => ui.open(directionPrompt('¿Qué cerradura fuerzas? (una puerta o un cofre cerrado con llave de al lado)', (dx, dy) => send({ t: 'pick', dx, dy }))), // cerrajería, fase 2
  fill: () => ui.open(directionPrompt('¿Llenar los odres en qué agua? (río, lago, arroyo, vado, foso o fuente; . / 5: la que pisas)', (dx, dy) => send({ t: 'fill', dx, dy }), true)),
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
  // pick(receta): qué hacer al elegir (por defecto pedir la dirección; mirar → construir aquí la manda a esa casilla).
  build: (filter = () => true, pick = (r) => directionPrompt(`¿Dónde: ${r.name.toLowerCase()}?`, (dx, dy) => {
    lastBuild = { key: r.key, dx, dy };
    send({ t: 'craft', key: r.key, dx, dy });
  })) => {
    send({ t: 'near' });
    ui.open(craftWin = craftMenu(ui, 'build', () => recipes.filter((r) => r.place && filter(r)), pick));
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
  // Elegir la comida para un animal (mirar → darle de comer) y llamar a fn(id); sin preguntar si llevas una sola (el
  // servidor dice si no la come).
  chooseFood: (fn) => {
    const foods = (self?.items ?? []).filter((i) => catalog[i.base]?.feeds);
    if (!foods.length) return addLog('warn', 'No llevas comida para animales (carne o pescado para carnívoros; forraje, segando pasto con un cuchillo, para herbívoros).');
    if (foods.length === 1) return fn(foods[0].id);
    const m = menu({
      title: '¿Qué le das de comer?',
      items: () => foods.map((i) => ({ id: i.id, name: catalog[i.base].name, group: 'Comida para animales' })),
      onPick: (it) => (fn(it.id), 'close'),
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
  // go(msg): cómo mandarlo (PET_ACTIONS: va hasta ella si está lejos).
  train: (p, go = send) => {
    const list = p.tricks.filter((t) => t.can && !t.known);
    if (!list.length) return addLog('info', `${p.name}: ya sabe todo lo que puede aprender.`);
    const m = menu({
      title: `Entrenar a ${p.name} (a su lado)`,
      items: () => list.map((t) => ({ id: t.key, name: `${t.name} — ${t.text} (${t.n}/${t.of} sesiones, CD ${t.dc})`, group: 'Trucos' })),
      onPick: (it) => (go({ t: 'train', pet: p.id, trick: it.id }), 'close'),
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
  // Todo lo que se puede hacer con la mascota p (de self.pets): la "ficha" de la mascota (Enter en m; mirar → Enter). Filas de
  // PET_ACTIONS (ui/actions.js): lo que pide estar a su lado va hasta ella.
  petActions: (p) => {
    const acts = lettered(petRows(petCtx(p), send, () => ents.get(selfId)));
    const m = menu({
      title: `${p.name}${p.young ? ' (cría)' : ''} ${p.sex === 'h' ? '♀' : '♂'}: qué hacer`,
      items: () => acts.map((a, i) => ({ id: i, name: a.name, group: a.group, letter: a.letter })),
      onPick: (it) => { acts[it.id].run(); return overlay === m ? 'close' : undefined; },
      help: 'letra o Enter: hacer · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cerrar',
      pass: true,
    });
    ui.open(Object.assign(m, { col: true, barKey: 'm' }));
  },
  // La mayúscula `key` del menú m (S Q T A G R F E M L) sobre la mascota p: la fila de PET_ACTIONS con esa tecla. Devuelve
  // 'close' si no abrió otra ventana (para el onKey de ui/pets.js).
  // Ponerle nombre a una mascota (N): se escribe en el campo del chat; vacío se lo quita.
  ask: (hint, value, fn) => askText(hint, value, fn), // texto corto en el campo del chat (propina al bardo)
  namePet: (p) => askText(`Nombre para ${p.name} · Enter guardar (vacío: sin nombre) · Esc cancelar`, p.nick ?? '', (name) => send({ t: 'petName', pet: p.id, name })),
  petKey: (p, key) => {
    const before = overlay, a = petRows(petCtx(p), send, () => ents.get(selfId)).find((r) => r.key === key);
    if (!a) return;
    a.run();
    return overlay === before ? 'close' : undefined;
  },
  pets: () => {
    send({ t: 'pets' });
    ui.open(Object.assign(petsView(ui), { col: true, barKey: 'm' })); // en la columna de la derecha (estilo DF)
  },
  // Menú de acciones de la casilla (x, y) a cualquier distancia (TILE_ACTIONS de ui/actions.js): lo lejano, el servidor
  // va y lo hace (goto). Si una acción abre otra ventana, esa queda abierta.
  tileMenu: (x, y) => {
    const c = tileCtx(x, y), acts = lettered(c ? tileRows(c, send, () => ents.get(selfId)) : []);
    if (!acts.length) return addLog('info', 'No conoces ese lugar: no hay nada que hacer ahí.');
    const m = menu({
      title: `Acciones en (${x},${y})`,
      items: () => acts.map((a, i) => ({ id: i, name: a.name, group: a.group, letter: a.letter })),
      onPick: (it) => {
        acts[it.id].run();
        return overlay === m ? 'close' : undefined;
      },
      help: 'letra o Enter: hacer · ↑↓ / numpad / Ctrl+j/k: mover · Esc: cerrar · en mirar, Shift + dirección elige un área',
    });
    ui.open(m);
  },
  // Lo que se puede encadenar en el área (x0, y0)–(x1, y1) (mirar + Shift + dirección → Enter): filas con `area` de
  // TILE_ACTIONS agrupadas por nombre. Elegir manda `area` con las casillas de ese grupo: el servidor va y la hace en cada una,
  // la más cercana primero, hasta terminar o hasta que algo la corte (lo mismo que corta ir y hacer, o cualquier aviso).
  areaMenu: (x0, y0, x1, y1) => {
    const groups = new Map(); // nombre → {run de la primera casilla, tiles}
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const c = tileCtx(x, y);
      if (!c) continue;
      for (const r of areaRows(c)) {
        if (!groups.has(r.name)) groups.set(r.name, { run: r.run, tiles: [] });
        groups.get(r.name).tiles.push([x, y]);
      }
    }
    if (!groups.size) return addLog('info', 'En esa área no hay nada que se pueda hacer casilla por casilla.');
    const list = [...groups].map(([name, g]) => ({ name, ...g }));
    const m = menu({
      title: `Hacer en el área (${x1 - x0 + 1}×${y1 - y0 + 1})`,
      items: () => list.map((g, i) => ({ id: i, name: `${g.name} — ${g.tiles.length} ${g.tiles.length === 1 ? 'casilla' : 'casillas'}` })),
      onPick: (it) => {
        const g = list[it.id];
        g.run((msg, reach) => send({ t: 'area', tiles: g.tiles, reach, then: msg, name: g.name.split(' (')[0] }));
        return overlay === m ? 'close' : undefined;
      },
      help: 'letra o Enter: hacerlo en cada casilla (se corta si te mueves, te atacan, te agotas o algo falla) · Esc: cerrar',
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
    ask: title, // el panel del personaje lo muestra en «Haciendo» mientras espera (p. ej. robar)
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
  if ([...ents.values()].some((p) => p.kind === 'vehicle' && p.x === me.x + dx && p.y === me.y + dy)) return send({ t: 'chest', dx, dy }); // carga de un vehículo
  send({ t: 'door', dx, dy });
}

// Verbo → gerundio en mayúsculas: talar → TALANDO, curtir → CURTIENDO, construir → CONSTRUYENDO.
function gerund(verb) {
  const stem = verb.slice(0, -2).toUpperCase();
  return stem + (verb.endsWith('ar') ? 'ANDO' : /[AEIOU]$/.test(stem) ? 'YENDO' : 'IENDO');
}

// Lo que hay en la casilla (x, y) para las acciones de mirar → Enter (TILE_ACTIONS de ui/actions.js), o null si no la
// conoces. Un dato nuevo que necesite una acción se agrega aquí.
function tileCtx(x, y) {
  const me = ents.get(selfId), dx = x - me.x, dy = y - me.y, id = tileAt(x, y), t = tileset[id];
  const seen = visible.has(y * worldW + x);
  if (!t || !(seen || memory.has(y * worldW + x))) return null;
  const there = seen ? [...ents.values()].filter((p) => p.id !== selfId && p.x === x && p.y === y) : [];
  const pile = there.find((p) => p.kind === 'pile'), who = there.find((p) => p.kind !== 'pile' && !p.ghost);
  return {
    x, y, dx, dy, d: Math.max(Math.abs(dx), Math.abs(dy)), id, t, seen, pile, who,
    corpse: pile?.items?.some((i) => catalog[i.base]?.cat === 'cadaver'), damaged: damage.has(`${x},${y}`), crop: crops.get(`${x},${y}`), barrel: barrels.get(`${x},${y}`), lamp: lamps.get(`${x},${y}`),
    lock: locks.get(`${x},${y}`), key: locks.has(`${x},${y}`) && hasKey(locks.get(`${x},${y}`)), // cerrajería
    pit: pits.get(`${x},${y}`), // guaridas, G3a: un foso que conoces
    mine: who?.kind === 'creature' && who.owner === me.name, myName: me.name, self, recipes, catalog, brews, ui,
    pet: who && (self?.pets ?? []).find((p) => p.id === who.id),
  };
}

// Contexto de las acciones de tu mascota p (de self.pets) dondequiera que esté (posición al día de `ents` si la ves).
function petCtx(p) {
  const me = ents.get(selfId), e = ents.get(p.id) ?? p, dx = e.x - me.x, dy = e.y - me.y;
  return { x: e.x, y: e.y, dx, dy, d: Math.max(Math.abs(dx), Math.abs(dy)), seen: true, who: e, pet: p, mine: true, myName: me.name, self, ui };
}

// Letras de un menú de acciones: cada fila con `key` usa la tecla del mapa para esa acción (o abrir, G agarrar, c trabajar…;
// si dos filas la comparten, la primera); las demás, las letras libres en orden.
function lettered(acts) {
  const used = new Set();
  for (const a of acts) if (a.key && !used.has(a.key)) used.add(a.letter = a.key);
  let i = 0;
  for (const a of acts) {
    if (a.letter) continue;
    while (used.has(letterFor(i))) i++;
    used.add(a.letter = letterFor(i));
  }
  return acts;
}

// Lo que necesita mirar (ui/look.js): lo visible y la memoria del mapa.
const RESOURCES_MAX = 30;
const lookCtx = {
  me: () => ents.get(selfId),
  things: () => [...ents.values()].filter((p) => p.id !== selfId && visible.has(p.y * worldW + p.x)),
  tile: (x, y) => (x >= 0 && y >= 0 && x < worldW && y < worldH ? tileset[tileAt(x, y)] : undefined),
  seen: (x, y) => visible.has(y * worldW + x),
  known: (x, y) => x >= 0 && y >= 0 && x < worldW && y < worldH && (visible.has(y * worldW + x) || memory.has(y * worldW + x)),
  catalog: () => catalog,
  read: () => self?.read ?? 10, // grados, fase 5.2c: Supervivencia tomando 10 (leer animales)
  print: (x, y) => { const pr = prints.get(`${x},${y}`); return pr && printColor(pr, Date.now()) ? pr : null; }, // y las huellas
  damage: (x, y) => damage.get(`${x},${y}`) ?? 0,
  pit: (x, y) => { const p = pits.get(`${x},${y}`), o = PIT_FEM.has(p?.kind) ? 'a' : 'o'; return p && `${PIT_NAMES[p.kind] ?? 'foso'}${p.open ? ` abiert${o} (ya disparad${o})` : ` ocult${o}`}${p.mine ? ` (tuy${o})` : ''}`; }, // guaridas, G3a
  lock: (x, y) => { const l = locks.get(`${x},${y}`); return l && `cerradura ${LOCK_NAMES[l.lvl]}${l.loose ? ' destrancada (forzada)' : ''}${hasKey(l) ? ' (tienes su llave)' : ''}`; }, // cerrajería
  crop: (x, y) => crops.get(`${x},${y}`)?.text ?? barrels.get(`${x},${y}`)?.text ?? lamps.get(`${x},${y}`)?.text, // agricultura; fase 7: lo que tiene el barril; día y noche: la luz colocada
  act: (x, y) => ui.tileMenu(x, y),
  // Una tecla de acción en mirar (o, G, c, g, e, T…): hace ya la fila de TILE_ACTIONS con esa `key` en el cursor, sin pasar por el
  // menú. true = mirar se cierra (no abrió otra ventana); false si no hay esa acción ahí (avisa si la tecla es de una acción).
  hot: (key, x, y) => {
    const c = tileCtx(x, y), r = c && tileRows(c, send, () => ents.get(selfId)).find((a) => a.key === key);
    if (!r) return TILE_KEYS.has(key) && addLog('warn', `Ahí no hay nada que hacer con ${key}.`), false;
    const before = overlay;
    r.run();
    return overlay === before;
  },
  // Vista «recursos» de mirar (tecla /): las casillas visibles donde se trabaja (salvo desmontar: lo construido no es un
  // recurso); las RESOURCES_MAX más cercanas. El agua no: junto a un lago o el mar taparía todo lo demás.
  resources: () => {
    const me = ents.get(selfId), out = [];
    for (const k of visible) {
      const x = k % worldW, y = Math.floor(k / worldW), t = tileset[tileAt(x, y)];
      if (t?.work && t.work.verb !== 'desmontar') out.push({ id: `t:${x},${y}`, x, y, glyph: t.glyph, color: t.color, tile: t });
    }
    const d = (p) => Math.max(Math.abs(p.x - me.x), Math.abs(p.y - me.y));
    return out.sort((a, b) => d(a) - d(b)).slice(0, RESOURCES_MAX);
  },
  // x + x (o X + X): ir hasta el cursor con la fila «ir hasta…» de TILE_ACTIONS (el servidor camina, como desde Enter).
  go: (x, y) => {
    const c = tileCtx(x, y), r = c && tileRows(c, send, () => ents.get(selfId)).find((a) => a.group === 'Moverte');
    if (r) r.run();
    else addLog('info', 'No puedes ir hasta ahí.');
  },
  areaAct: (x0, y0, x1, y1) => ui.areaMenu(x0, y0, x1, y1),
  pick: (id) => { const p = ents.get(id); if (p && isFoe(p, ents.get(selfId))) lastTarget.id = id; }, // issue #8: Tab elige el objetivo
  // Issue #8: a / p en mirar atacan o autodisparan a quien está bajo el cursor (sin Tab ni Enter). false si ahí no hay a quién.
  strike: (key, x, y) => {
    const me = ents.get(selfId), p = [...ents.values()].find((q) => q.x === x && q.y === y && q.id !== selfId && isFoe(q, me) && visible.has(y * worldW + x));
    if (!p) return addLog('warn', 'Ahí no hay a quién atacar.'), false;
    lastTarget.id = p.id;
    (key === 'p' ? autoFire : autoAttack)();
    return true;
  },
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

// ---------- Ataque automático (issue #8, como DCSS) ----------
// A quién se puede atacar: otro jugador o una criatura que no es tu mascota.
const isFoe = (p, me) => !p.ghost && (p.kind === 'player' || (p.kind === 'creature' && p.owner !== me?.name));
// El objetivo recordado si sigue a la vista; si murió o no se ve, se olvida.
function validTarget() {
  const p = lastTarget.id === null ? null : ents.get(lastTarget.id);
  if (p && p.id !== selfId && isFoe(p, ents.get(selfId)) && visible.has(p.y * worldW + p.x)) return p;
  lastTarget.id = null;
  return null;
}
// El objetivo recordado o, si no hay, la criatura hostil más cercana a la vista (no tu mascota); null si no hay ninguno.
function autoTarget() {
  const me = ents.get(selfId);
  return validTarget() ?? aimCtx.targets().find((p) => p.kind === 'creature' && p.mood === 'hostil' && isFoe(p, me)) ?? null;
}
// Hace la fila `id` de TILE_ACTIONS sobre el objetivo automático (extra: datos de más para la fila, como el carcaj).
function strike(id, extra = {}) {
  const t = autoTarget();
  if (!t) return addLog('warn', 'No hay ningún enemigo a la vista.');
  lastTarget.id = t.id;
  const c = tileCtx(t.x, t.y);
  if (!c || !runAction(id, { ...c, who: t, ...extra }, send, () => ents.get(selfId))) addLog('warn', 'No puedes atacar a eso.');
}
// a: ataca con la fila «atacar» de mirar (dispara si empuñas un arma a distancia con munición, si no cuerpo a cuerpo; lo
// persigue hasta que cae).
const autoAttack = () => strike('attack');
// Lo del carcaj que llevas: lo elegido (`self.quiver`, una clave) o, si ya no lo llevas, la munición del arma empuñada o lo
// primero que va en el carcaj. Un objeto del inventario o null.
function quiverItem() {
  const items = self?.items ?? [], ok = items.filter((i) => quiverable(catalog[i.base]));
  const w = catalog[items.find((i) => i.equipped && catalog[i.base]?.fireTiles)?.base];
  return ok.find((i) => i.base === self?.quiver) ?? ok.find((i) => w && catalog[i.base].ammo === w.ammo) ?? ok[0] ?? null;
}
// p: autodisparo (como DCSS) con lo del carcaj: munición (hace falta empuñar su arma), jabalinas o piedras; persigue a tiro hasta que cae.
function autoFire() {
  const q = quiverItem(), c = q && catalog[q.base];
  if (!q) return addLog('warn', 'El carcaj está vacío: lleva munición, jabalinas o piedras (Q para elegir).');
  const w = catalog[(self?.items ?? []).find((i) => i.equipped && catalog[i.base]?.fireTiles)?.base];
  if (c.cat === 'municion' && w?.ammo !== c.ammo) {
    const arm = Object.values(catalog).filter((x) => x.cat === 'arma' && x.ammo === c.ammo).map((x) => x.name);
    return addLog('warn', `Para disparar ${c.plural ?? c.name} empuña ${[...new Set(arm)].slice(0, 2).join(' o ') || 'su arma'} (w).`);
  }
  strike('autofire', { quiver: q });
}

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
  ['Personaje', [['@', 'hoja'], ['i', 'inventario'], ['w', 'empuñar'], ['W', 'ponerse'], ['m', 'mascotas'], ['"', 'nadar / trepar']]],
  ['Mundo', [['x', 'mirar'], ['X', 'mirar lejos'], ['E', 'leer la zona'], ['e', 'inspeccionar'], ['c', 'trabajar'], ['p', 'pescar'], ['g', 'recoger'], ['d', 'soltar'], ['o', 'abrir / cerrar'], ['O', 'autoexplorar'], ['G', 'agarrar / soltar'], ['D', 'soltar el lazo'], ['z', 'descansar'], ['T', 'hablar']]],
  ['Hacer', [['C', 'fabricar'], ['B', 'construir'], ['-', 'repetir fabricar'], ['_', 'repetir construir']]],
  ['Combate', [['!', 'modo combate'], ['a', 'auto-atacar'], ['f', 'disparar'], ['F', 'arrojar'], ['s', 'sigilo'], ['R', 'correr'], ['V', 'sprint'], ['p', 'autodisparo'], ['Q', 'carcaj'], ['r', 'robar'], ['A', 'pedir auxilio']]],
  ['Otros', [['?', 'ayuda'], ['t', 'chat'], ['S', 'salir del juego']]],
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
const CHAT_HINT = chatInput.placeholder;
// Vida de los NPC, fase 2: el campo del chat también pide un texto (el nombre de una mascota): `asking` recibe lo escrito.
let asking = null;
function askText(hint, value, fn) {
  overlay = null; // cierra el menú que lo pidió (m, mirar)
  asking = fn;
  chatInput.disabled = false;
  chatInput.placeholder = hint;
  chatInput.value = value;
  chatInput.focus();
}

// Teclas del mapa (sin ventana abierta). Los símbolos (! @ ,) se aceptan con Alt/AltGr porque en
// algunos teclados (p. ej. español) se escriben así.
const MAP_KEYS = {
  t: () => { chatInput.disabled = false; chatInput.focus(); },
  '!': () => send({ t: 'combat' }),
  a: () => autoAttack(), // issue #8: ataque automático (como el Tab de DCSS)
  A: () => send({ t: 'auxilio' }), // ciudad, fase 4: pedir auxilio a la guardia
  '@': () => ui.open(sheetView(ui, () => ents.get(selfId)?.name ?? '')),
  i: () => ui.open(inventoryMenu(ui)),
  d: () => ui.open(dropMenu(ui)),
  w: () => ui.open(equipMenu(ui, ['arma'], 'Empuñar (elegir el arma empuñada la guarda)')),
  W: () => ui.open(equipMenu(ui, ['armadura', 'ropa', 'escudo', 'luz'], 'Ponerse / quitarse')), // día y noche, fase 3: también la antorcha o lámpara
  g: () => ui.open(directionPrompt('¿Recoger de dónde? (también levanta una trampa tendida)', pickupAt, true)),
  ',': () => pickupAt(0, 0), // recoger lo que tienes a los pies, sin preguntar
  s: () => send({ t: 'sneak' }),
  R: () => send({ t: 'run' }),
  V: () => send({ t: 'sprint' }), // dotes, D3: Sprint (Correr 15), una vez por día de juego
  r: () => ui.open(directionPrompt('¿Robar en qué dirección?', (dx, dy) => send({ t: 'steal', dx, dy }))),
  c: () => ui.work(),
  p: () => autoFire(), // issue #8: autodisparo con lo del carcaj (como DCSS)
  C: () => ui.craft(),
  B: () => ui.build(),   // industria, fase 4 (como CDDA)
  D: () => send({ t: 'unlasso' }), // soltar al enlazado (el lazo queda en la mano)
  '-': () => ui.recraft(),
  _: () => ui.rebuild(),
  z: () => send({ t: 'rest' }),
  o: () => ui.open(directionPrompt('¿Abrir o cerrar qué? (puerta, cofre, comedero, la carga de un vehículo o las alforjas de tu mascota; . / 5: la que montas)', openAt, true)), // industria, fase 2
  G: () => (self?.grabbing ? send({ t: 'grab' }) : self?.driving ? send({ t: 'drive' }) : self?.aboard ? send({ t: 'board' }) // vehículos: soltar, bajar del pescante o de la embarcación
    : ui.open(directionPrompt('¿Agarrar qué? (un vehículo, un mueble, un montón, tu mascota o alguien indefenso)', (dx, dy) => send({ t: 'grab', dx, dy })))), // agarrar (como CDDA)
  // Pesca, fase 1: mirar (cursor y lista, solo cliente), leer la zona e inspeccionar una casilla (los critters se
  // atrapan chocando contra ellos sin modo combate).
  x: () => ui.open(lookView(lookCtx)),
  X: () => ui.open(lookView(lookCtx, { camera: true })), // mirar lejos: la cámara sigue al cursor
  E: () => send({ t: 'survey' }), // leer la zona (antes X): fauna, lo que ves, lo oculto y lo que oyes
  O: () => send({ t: 'explore' }), // autoexplorar (como DCSS): de nuevo, se detiene
  e: () => ui.open(directionPrompt('¿Inspeccionar qué casilla? (busca carnada y lo que esté oculto ahí y alrededor)', (dx, dy) => send({ t: 'search', dx, dy }), true)),
  f: () => ((self?.items ?? []).some((i) => i.equipped && catalog[i.base]?.tool === 'cana') ? ui.fish() // issue #8: con la caña empuñada, pesca
    : quiverItem() && catalog[quiverItem().base]?.cat !== 'municion' ? ui.aim('throw', quiverItem().id) // issue #8: f dispara o arroja lo del carcaj (como DCSS)
  : ui.aim('fire', catalog[quiverItem()?.base]?.cat === 'municion' ? quiverItem().id : undefined)),
  F: () => ui.open(throwMenu(ui)),
  m: () => ui.pets(), // mascotas: lista y órdenes
  T: () => ui.open(directionPrompt('¿Hablar con quién? (la gente de la ciudad te da consejos de su oficio)', (dx, dy) => send({ t: 'talk', dx, dy }))), // vida de los NPC, fase 5
  Q: () => ui.open(quiverMenu(ui)), // issue #8: elegir lo del carcaj
  '"': () => ui.open(Object.assign(movesMenu(ui), { col: true, barKey: '"' })), // activar o desactivar nadar y trepar árboles
  S: () => ui.open(quitPrompt()), // salir del juego (pide confirmar; antes Q)
  '?': () => ui.open(helpView(BAR)), // ayuda rápida (como la de DCSS: ?? = teclas)
};

// Salir del juego (S): confirma con S / Enter / s y vuelve a personajes (el servidor guarda al cerrarse la conexión). Como pedir
// dirección: no tapa el mapa.
function quitPrompt() {
  return {
    barKey: 'S',
    onKey(e) {
      if (!['S', 'Enter', 's'].includes(e.key)) return 'close';
      quitting = true;
      ws?.close(1000, 'salir');
      location.href = '/personajes.html';
      return 'close';
    },
    ask: '¿Salir del juego? S / Enter / s: sí',
    marks: () => new Map(),
    hint: () => '¿Salir del juego? Tu personaje se guarda (y tus mascotas que te siguen se van contigo). S / Enter / s: sí · cualquier otra tecla: no',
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
  // Issue #8: chocar contra alguien en modo combate es atacarlo: queda como objetivo recordado.
  const me = ents.get(selfId);
  const foe = self?.combat && me && [...ents.values()].find((p) => p.x === me.x + dir[0] && p.y === me.y + dir[1] && p.id !== selfId && isFoe(p, me));
  if (foe) lastTarget.id = foe.id;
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
    if (asking) asking(text);
    else if (text) send({ t: 'chat', text });
  } else if (e.key !== 'Escape') {
    return;
  }
  asking = null;
  chatInput.placeholder = CHAT_HINT;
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
