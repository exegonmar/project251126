// Catálogo de tiles. La clave es el id de 1 carácter ASCII: su código es el byte que se guarda en cada chunk.
// Se envía tal cual al cliente para renderizar. 1 tile = 1 m². opaque = bloquea la visión (FOV).
//
// work: el tile se puede trabajar con la tecla c (oficios). skill = habilidad que entrena, tool = herramienta
// que hay que llevar (`tool` en rules/items.js), dc = CD de la tirada (d20 + habilidad), ms = duración con
// rango 0 (dnd.workMs), item/qty = lo que cae a los pies del jugador, into = tile en que se convierte,
// left = si existe, cada extracción buena agota el tile con probabilidad 1/left (si no, se convierte siempre).
// Los tiles trabajados se guardan en el chunk (setTile en world/map.js): `npm run generate` los borra.
//
// anim: colores que el cliente alterna con el reloj de animación (fuego, agua viva…); color = el de la memoria.
// fish: agua donde se pesca (pesca, fase 2) y donde viven los peces (`waters` de cada especie en rules/creatures.js).
const TREE = { skill: 'lenador', tool: 'hacha', verb: 'talar', dc: 10, ms: 12000, item: 'tronco', qty: 3 };
const ROCK = { skill: 'minero', tool: 'pico', verb: 'picar', dc: 15, ms: 15000, item: 'piedra', qty: 2, into: 'S' };
// Juncos: se cortan con cuchillo para sacar fibra (cañas de pescar, pesca fase 2).
const REEDS = { skill: 'supervivencia', tool: 'cuchillo', verb: 'cortar', dc: 8, ms: 4000, item: 'fibra', qty: 2, into: 'b' };
// Trampas tendidas (pesca, fase 3): se revisan con c (sin herramienta); lo atrapado y la trampa vuelven al jugador y el
// agua de debajo (tabla `traps`) reaparece. trap: es una trampa de TRAPS (rules/fishing.js).
const CHECK = { skill: 'pescador', verb: 'revisar', dc: 8, ms: 3000, trap: true };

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
  t: { name: 'árbol',          glyph: 'T', color: '#161', walkable: false, opaque: true, work: { ...TREE, into: 'g' } },
  p: { name: 'pasto',          glyph: ',', color: '#7d4', walkable: true },
  f: { name: 'flores',         glyph: '*', color: '#d4d', walkable: true },
  y: { name: 'pasto seco',     glyph: ',', color: '#cc6', walkable: true },
  q: { name: 'acacia',         glyph: 'T', color: '#9a3', walkable: false, work: { ...TREE, qty: 2, into: 'y' } },
  b: { name: 'barro',          glyph: '.', color: '#864', walkable: true },
  u: { name: 'juncos',         glyph: '|', color: '#7a5', walkable: true, opaque: true, work: REEDS },
  z: { name: 'charco turbio',  glyph: '~', color: '#574', walkable: false, fish: true },
  // Construidos (la arena, server/world/arena.js) o excavados (S: montaña picada)
  S: { name: 'suelo de piedra', glyph: '.', color: '#999', walkable: true },
  M: { name: 'muro de piedra',  glyph: '#', color: '#ccc', walkable: false, opaque: true },
  C: { name: 'columna',         glyph: '#', color: '#fd8', walkable: false, opaque: true },
  // Supervivencia (rules/recipes.js): la fogata encendida se apaga a ceniza (tabla `fires` de la DB).
  F: { name: 'fogata',          glyph: '&', color: '#f80', walkable: false, anim: ['#f40', '#f80', '#fc0', '#f80'] },
  e: { name: 'ceniza',          glyph: ',', color: '#666', walkable: true },
  // Pesca, fase 3: trampas tendidas en el agua (tabla `traps`); solo con setTrap/takeTrap de game.js.
  N: { name: 'nasa',            glyph: '0', color: '#c96', walkable: false, trap: true, work: CHECK },
  H: { name: 'red tendida',     glyph: '#', color: '#9bd', walkable: false, trap: true, work: CHECK },
};
