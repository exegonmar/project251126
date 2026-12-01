// Catálogo de tiles. La clave es el id de 1 carácter ASCII: su código es el byte que se guarda en cada chunk.
// Se envía tal cual al cliente para renderizar. 1 tile = 1 m². opaque = bloquea la visión (FOV).
//
// work: el tile se puede trabajar con la tecla c (oficios). skill = habilidad que entrena, tool = herramienta
// que hay que llevar (`tool` en rules/items.js), dc = CD de la tirada (d20 + habilidad), ms = duración con
// rango 0 (dnd.workMs), item/qty = lo que cae a los pies del jugador, into = tile en que se convierte,
// left = si existe, cada extracción buena agota el tile con probabilidad 1/left (si no, se convierte siempre).
// item puede ser una lista [[objeto, peso]]: se sortea uno por extracción (gemas).
// Los tiles trabajados se guardan en el chunk (setTile en world/map.js): `npm run generate` los borra.
//
// anim: colores que el cliente alterna con el reloj de animación (fuego, agua viva…); color = el de la memoria.
// fish: agua donde se pesca (pesca, fase 2) y donde viven los peces (`waters` de cada especie en rules/creatures.js).
// Madera por especie (industria, fase 1): la conífera da pino (blanda, fácil), el árbol roble y la acacia madera dura (más CD).
const TREE = { skill: 'lenador', tool: 'hacha', verb: 'talar', dc: 10, ms: 12000, item: 'tronco', qty: 3 };
const ROCK = { skill: 'minero', tool: 'pico', verb: 'picar', dc: 15, ms: 15000, item: 'piedra', qty: 2, into: 'S' };
// Vetas (industria, fase 1): manchas dentro de las montañas (world/chunk.js, VEINS). Dan varias extracciones (left) y al
// agotarse quedan como suelo de piedra. Se ven al abrir túnel picando la montaña.
const VEIN = (dc, item, left, qty = 1) => ({ ...ROCK, dc, ms: 18000, item, qty, left });
// Juncos: se cortan con cuchillo para sacar fibra (cañas de pescar, pesca fase 2).
const REEDS = { skill: 'supervivencia', tool: 'cuchillo', verb: 'cortar', dc: 8, ms: 4000, item: 'fibra', qty: 2, into: 'b' };
// Trampas tendidas (pesca, fase 3): se revisan con c (sin herramienta); lo atrapado y la trampa vuelven al jugador y el
// agua de debajo (tabla `traps`) reaparece. trap: es una trampa de TRAPS (rules/fishing.js).
const CHECK = { skill: 'pescador', verb: 'revisar', dc: 8, ms: 3000, trap: true };
// Lo construido (industria, fase 2) lo desmonta su dueño con martillo (c): devuelve `item` × `qty` y queda `into` (tierra `x`
// salvo la piedra, que deja suelo de piedra). Un cofre desmontado vuelca su contenido a los pies (game.js). `built` = material.
const BUILT = (skill, item, qty, built, into = built === 'piedra' ? 'S' : 'x') =>
  ({ skill, tool: 'martillo', verb: 'desmontar', dc: 8, ms: 6000, item, qty, into, built });
// Derribar lo que es de otro (workOf en systems.js): por material, con hacha o pico, CD alta, mucho tiempo (lo acorta el rango
// y cansa por la duración), hace ruido (testigos y destello) y no devuelve nada. Lo construido sin dueño (arena, /colocar) se
// desmonta sin más.
export const SIEGE = {
  madera: { skill: 'lenador', tool: 'hacha', dc: 18, ms: 60_000 },
  puerta: { skill: 'lenador', tool: 'hacha', dc: 20, ms: 120_000 },
  piedra: { skill: 'minero', tool: 'pico', dc: 22, ms: 180_000 },
};
// door: tile en que se convierte al abrir/cerrar (chocar abre; la tecla o, cierra). rest: se descansa a su lado (z), como
// junto a la fogata. chest: guarda objetos (Map `chests` de game.js). art: artículo indefinido en el log (por defecto "una").

export const TILES = {
  w: { name: 'océano',         glyph: '~', color: '#36f', walkable: false, fish: true },
  l: { name: 'lago',           glyph: '~', color: '#4af', walkable: false, fish: true },
  r: { name: 'río',            glyph: '~', color: '#5dd', walkable: false, fish: true },
  a: { name: 'arroyo',         glyph: '~', color: '#9ee', walkable: true, fish: true },
  v: { name: 'vado',           glyph: ':', color: '#9df', walkable: true, fish: true },
  x: { name: 'paso',           glyph: '.', color: '#a74', walkable: true },
  m: { name: 'montaña',        glyph: '^', color: '#888', walkable: false, opaque: true, work: ROCK },
  K: { name: 'cumbre nevada',  glyph: '^', color: '#fff', walkable: false, opaque: true, work: { ...ROCK, dc: 18 } },
  L: { name: 'lava',           glyph: '~', color: '#f40', walkable: false },
  s: { name: 'arena',          glyph: '.', color: '#cb4', walkable: true },
  c: { name: 'cactus',         glyph: 'Y', color: '#3a3', walkable: false, opaque: true },
  n: { name: 'nieve',          glyph: '.', color: '#eee', walkable: true },
  o: { name: 'roca',           glyph: 'O', color: '#aaa', walkable: false, opaque: true,
       work: { ...ROCK, dc: 12, ms: 8000, qty: 1, into: 'n', left: 3 } },
  i: { name: 'hielo',          glyph: '_', color: '#aef', walkable: true },
  j: { name: 'musgo',          glyph: '.', color: '#596', walkable: true },
  A: { name: 'conífera',       glyph: 'A', color: '#2a6', walkable: false, opaque: true, work: { ...TREE, into: 'j' } },
  g: { name: 'hierba',         glyph: '"', color: '#2a2', walkable: true },
  t: { name: 'roble',          glyph: 'T', color: '#161', walkable: false, opaque: true, work: { ...TREE, dc: 14, ms: 15000, item: 'tronco_roble', into: 'g' } },
  p: { name: 'pasto',          glyph: ',', color: '#7d4', walkable: true },
  f: { name: 'flores',         glyph: '*', color: '#d4d', walkable: true },
  y: { name: 'pasto seco',     glyph: ',', color: '#cc6', walkable: true },
  q: { name: 'acacia',         glyph: 'T', color: '#9a3', walkable: false, work: { ...TREE, dc: 13, item: 'tronco_acacia', qty: 2, into: 'y' } },
  b: { name: 'barro',          glyph: '.', color: '#864', walkable: true },
  u: { name: 'juncos',         glyph: '|', color: '#7a5', walkable: true, opaque: true, work: REEDS },
  z: { name: 'charco turbio',  glyph: '~', color: '#574', walkable: false, fish: true },
  // Construidos (la arena, server/world/arena.js) o excavados (S: montaña picada)
  S: { name: 'suelo de piedra', glyph: '.', color: '#999', walkable: true },
  M: { name: 'muro de piedra',  glyph: '#', color: '#ccc', walkable: false, opaque: true, art: 'un', work: BUILT('mampostero', 'bloque_piedra', 2, 'piedra') },
  C: { name: 'columna',         glyph: '#', color: '#fd8', walkable: false, opaque: true, work: BUILT('mampostero', 'bloque_piedra', 2, 'piedra') },
  // Supervivencia (rules/recipes.js): la fogata encendida se apaga a ceniza (tabla `fires` de la DB).
  F: { name: 'fogata',          glyph: '&', color: '#f80', walkable: false, rest: true, anim: ['#f40', '#f80', '#fc0', '#f80'] },
  e: { name: 'ceniza',          glyph: ',', color: '#666', walkable: true },
  // Pesca, fase 3: trampas tendidas en el agua (tabla `traps`); solo con setTrap/takeTrap de game.js.
  N: { name: 'nasa',            glyph: '0', color: '#c96', walkable: false, trap: true, work: CHECK },
  H: { name: 'red tendida',     glyph: '#', color: '#9bd', walkable: false, trap: true, work: CHECK },
  // Industria, fase 1: vetas (chunk.js) y estaciones de trabajo (se colocan fabricando: `station` de rules/recipes.js).
  k: { name: 'veta de carbón',  glyph: '%', color: '#777', walkable: false, opaque: true, work: VEIN(14, 'carbon', 6, 2) },
  d: { name: 'veta de cobre',   glyph: '%', color: '#4b9', walkable: false, opaque: true, work: VEIN(15, 'mineral_cobre', 5) },
  I: { name: 'veta de hierro',  glyph: '%', color: '#c64', walkable: false, opaque: true, work: VEIN(17, 'mineral_hierro', 5) },
  G: { name: 'veta de oro',     glyph: '$', color: '#fd0', walkable: false, opaque: true, work: VEIN(20, 'mineral_oro', 3) },
  J: { name: 'vena de gemas',   glyph: '*', color: '#f6f', walkable: false, opaque: true,
       work: VEIN(22, [['granate', 6], ['esmeralda', 3], ['diamante', 1]], 2) },
  B: { name: 'carbonera',       glyph: 'O', color: '#a52', walkable: false, anim: ['#a52', '#c63', '#e84', '#c63'], work: BUILT('lenador', 'piedra', 3, 'piedra', 'x') },
  U: { name: 'tina de curtido', glyph: 'u', color: '#a86', walkable: false, work: BUILT('curtidor', 'tronco', 2, 'madera') },
  // Industria, fase 2: estaciones, muebles y construcción (carpintería y mampostería). Todo se desmonta con martillo.
  W: { name: 'banco de sierra',   glyph: '\\', color: '#da6', walkable: false, art: 'un', work: BUILT('carpintero', 'tronco', 2, 'madera') },
  T: { name: 'mesa de carpintero', glyph: 'n', color: '#da6', walkable: false, work: BUILT('carpintero', 'tabla', 2, 'madera') },
  Q: { name: 'banco de cantero',  glyph: 'n', color: '#bbb', walkable: false, art: 'un', work: BUILT('mampostero', 'piedra', 2, 'piedra', 'x') },
  h: { name: 'silla',             glyph: 'h', color: '#a73', walkable: true, work: BUILT('carpintero', 'silla', 1, 'madera') },
  E: { name: 'mesa',              glyph: 'n', color: '#a73', walkable: false, work: BUILT('carpintero', 'mesa', 1, 'madera') },
  R: { name: 'cama',              glyph: '8', color: '#c66', walkable: true, rest: true, work: BUILT('carpintero', 'cama', 1, 'madera') },
  X: { name: 'cofre',             glyph: '=', color: '#b85', walkable: false, chest: true, art: 'un', work: BUILT('carpintero', 'cofre', 1, 'madera') },
  V: { name: 'muro de madera',    glyph: '#', color: '#a73', walkable: false, opaque: true, art: 'un', work: BUILT('carpintero', 'tabla', 2, 'madera') },
  P: { name: 'suelo de madera',   glyph: '.', color: '#a73', walkable: true, art: 'un', work: BUILT('carpintero', 'tabla', 1, 'madera') },
  D: { name: 'puerta',            glyph: '+', color: '#a73', walkable: false, opaque: true, door: 'O', work: BUILT('mampostero', 'puerta', 1, 'puerta') },
  // Industria, fase 3: herrería (titilan como brasas).
  Y: { name: 'horno de fundición', glyph: '0', color: '#c42', walkable: false, art: 'un', anim: ['#c42', '#e63', '#f94', '#e63'], work: BUILT('herrero', 'bloque_piedra', 3, 'piedra', 'x') },
  Z: { name: 'fragua',            glyph: '&', color: '#e43', walkable: false, anim: ['#e43', '#f73', '#fb5', '#f73'], work: BUILT('herrero', 'bloque_piedra', 2, 'piedra', 'x') },
  O: { name: 'puerta abierta',    glyph: "'", color: '#a73', walkable: true, door: 'D', work: BUILT('mampostero', 'puerta', 1, 'puerta') },
};
