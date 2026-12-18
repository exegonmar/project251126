// Catálogo de tiles. La clave es el id de 1 carácter ASCII: su código es el byte que se guarda en cada chunk.
// Se envía tal cual al cliente para renderizar. 1 tile = 1 m². opaque = bloquea la visión (FOV).
//
// work: el tile se puede trabajar con la tecla c (oficios). skill = habilidad que entrena, tool = herramienta
// que hay que llevar (`tool` en rules/items.js), dc = CD de la tirada (d20 + habilidad), ms = duración con
// rango 0 (dnd.workMs), item/qty = lo que cae a los pies del jugador, into = tile en que se convierte,
// left = si existe, cada extracción buena agota el tile con probabilidad 1/left (si no, se convierte siempre).
// regrow = ms tras los que el tile agotado vuelve a ser el que era (rebrote, genérico: Map `regrow` + tabla `regrow` en
// game.js/db.js). Vuelve solo si la casilla sigue siendo `into` (si se construyó encima, se olvida) y, si el tile original
// no se pisa, si no hay nadie ni nada encima. En días de juego (DAY_MS de rules/time.js: 1 día = 2 h).
// item puede ser una lista [[objeto, peso]]: se sortea uno por extracción (gemas).
// Los tiles trabajados se guardan en el chunk (setTile en world/map.js): `npm run generate` los borra.
//
// anim: colores que el cliente alterna con el reloj de animación (fuego, agua viva…); color = el de la memoria.
// fish: agua donde se pesca (pesca, fase 2) y donde viven los peces (`waters` de cada especie en rules/creatures.js).
// tall: alto aunque no tape la vista (día y noche, fase 1): proyecta sombra de día como lo opaco (solo visual, en el cliente).
// light: radio de luz en casillas (día y noche): el cliente la dibuja de noche y el servidor (fase 2) la usa para ver.
// drink: agua dulce (supervivencia, fase 1): se bebe y se llenan odres (handlers drink/fill de game.js). El mar y el charco turbio no.
// Madera por especie (industria, fase 1): la conífera da pino (blanda, fácil), el árbol roble y la acacia madera dura (más CD).
import { DAY_MS } from '../rules/time.js';
// Grados, fase 4.1 (#52): la CD de cada recurso es la de su grado (GRADE_DC de rules/dnd.js: novato 10, aprendiz 17, experto 22,
// maestro 27): pino, acacia, piedra, carbón y cobre novato; roble, hierro y la cumbre aprendiz; plata y oro experto; gemas maestro.
const TREE = { skill: 'lenador', tool: 'hacha', verb: 'talar', dc: 10, ms: 12000, item: 'tronco', qty: 3 };
// Inicio rápido (#118): la roca de la montaña sale en una pieza (`roca` = 3 piedras, se rompe a mano: receta romper_roca).
const ROCK = { skill: 'minero', tool: 'pico', verb: 'picar', dc: 10, ms: 15000, item: 'roca', qty: 1, into: 'S' };
// Vetas (industria, fase 1): manchas dentro de las montañas (world/chunk.js, VEINS). Dan varias extracciones (left) y al
// agotarse quedan como suelo de piedra. Se ven al abrir túnel picando la montaña.
const VEIN = (dc, item, left, qty = 1) => ({ ...ROCK, dc, ms: 18000, item, qty, left, vein: true }); // vein: el autoexplorar se detiene al verla
// Juncos: se cortan con cuchillo para sacar fibra (cañas de pescar, pesca fase 2).
const REEDS = { skill: 'supervivencia', tool: 'cuchillo', verb: 'cortar', dc: 8, ms: 4000, item: 'fibra', qty: 2, into: 'b' };
// Pasto (mascotas, fase 1): se siega con cuchillo para sacar forraje (domesticar y alimentar herbívoros). Queda pasto seco y
// vuelve a crecer en 2 días de juego (`regrow`).
const MOW = { skill: 'supervivencia', tool: 'cuchillo', verb: 'segar', dc: 5, ms: 4000, item: 'forraje', qty: 2, into: 'y', regrow: 2 * DAY_MS };
// Objetos sueltos a la vista (armas a distancia): ramas, piedras y plumas tiradas en el suelo (world/chunk.js, LOOSE). Se
// recogen con c sobre la casilla (o la vecina), sin herramienta ni tirada (CD 0: no da XP; van a la mochila, workSystem →
// harvest con `free`), y queda el suelo de debajo.
// Rebrotan (`regrow`): ramas a los 2 días de juego, plumas a los 3, piedras a los 4.
const LOOSE = (item, into, days) => ({ skill: 'supervivencia', verb: 'recoger', dc: 0, ms: 1500, item, qty: 1, into, regrow: days * DAY_MS });
// Recursos por bioma (fibra, piedra y madera en cualquier bioma; world/chunk.js, LOOSE y la deriva de las orillas): un id por
// recurso, no uno por suelo. `into: 'suelo'` = el suelo base del bioma de esa casilla (groundAt de world/map.js, lo resuelve
// workSystem). Ids ≥ 128 con el código CP437 del Dwarf Fortress clásico (DF2014) y su carácter de glifo: la clave se escribe
// con escape (\u00XX = byte del chunk, que viaja en latin1) y las tablas por código de tile miden 256.
// El arbusto se corta con cuchillo (todos llevan daga): da fibra o ramas, dos veces antes de agotarse.
const BUSH = { skill: 'supervivencia', tool: 'cuchillo', verb: 'cortar', dc: 6, ms: 4000, item: [['fibra', 3], ['tronco', 1]], qty: 2, left: 2, into: 'suelo', regrow: 3 * DAY_MS };
// Granja silvestre, fase 2: plantas silvestres de cada cultivo, en su bioma natural (world/chunk.js, LOOSE): se cortan con
// cuchillo (Supervivencia) y dan sobre todo sus semillas (a veces el grano), dos veces antes de agotarse; rebrotan en 3 días.
// Las flores dan hierbas medicinales (una vez; rebrotan en 3 días).
const WILD = (seed, grain, dc) => ({ skill: 'supervivencia', tool: 'cuchillo', verb: 'cortar', dc, ms: 4000, item: [[seed, 3], [grain, 1]], qty: 2, left: 2, into: 'suelo', regrow: 3 * DAY_MS });
const FLOWERS = { skill: 'supervivencia', tool: 'cuchillo', verb: 'cortar', dc: 10, ms: 4000, item: 'hierbas', qty: 1, into: 'suelo', regrow: 3 * DAY_MS };
// Trampas tendidas (pesca, fase 3): se revisan con c (sin herramienta); lo atrapado y la trampa vuelven al jugador y el
// agua de debajo (tabla `traps`) reaparece. trap: es una trampa de TRAPS (rules/fishing.js).
const CHECK = { skill: 'supervivencia', verb: 'revisar', dc: 8, ms: 3000, trap: true };
// Lo construido (industria, fase 2) lo desmonta su dueño con martillo (c): devuelve `item` × `qty` y queda `into` (tierra `x`
// salvo la piedra, que deja suelo de piedra). Un cofre desmontado vuelca su contenido a los pies (game.js). `built` = material.
const BUILT = (skill, item, qty, built, into = built === 'piedra' ? 'S' : 'x') =>
  ({ skill, tool: 'martillo', verb: 'desmontar', dc: 8, ms: 6000, item, qty, into, built });
// Lo construido por otro no se desmonta: se demuele por ciclos (Demolición; rules/structures.js, workOf en systems.js).
// `hp` en un tile construido pisa la integridad de su material (STRUCT). Lo de piedra demolido deja escombros (`%`), que
// se recogen con c y dan piedras.
// door: tile en que se convierte al abrir/cerrar (chocar abre; la tecla o, cierra). rest: puntos de comodidad estando encima
// (descanso: comfort en systems.js; con `lie`, solo acostado con z); el fuego (`fire` + `light`) y los muros suman aparte. chest: guarda objetos (Map `chests` de game.js). art: artículo indefinido en el log (por defecto "una").
// fire: fuego encendido para cocinar (nearFire en systems.js): la fogata y el hogar de la ciudad.
// lock: lleva cerradura (cerrajería: world.locks en game.js; cerrada, solo la abre su llave). Las dos caras de una puerta lo llevan.
// feeder: comedero (mascotas, fase 2): un cofre del que los animales comen lo de su dieta (regla `comer` en systems.js).

export const TILES = {
  w: { name: 'océano',         glyph: '~', color: '#36f', walkable: false, fish: true },
  l: { name: 'lago',           glyph: '~', color: '#4af', walkable: false, fish: true, drink: true },
  r: { name: 'río',            glyph: '~', color: '#5dd', walkable: false, fish: true, drink: true },
  a: { name: 'arroyo',         glyph: '~', color: '#9ee', walkable: true, fish: true, drink: true },
  v: { name: 'vado',           glyph: ':', color: '#9df', walkable: true, fish: true, drink: true },
  x: { name: 'paso',           glyph: '.', color: '#a74', walkable: true },
  m: { name: 'montaña',        glyph: '^', color: '#888', walkable: false, opaque: true, work: ROCK },
  K: { name: 'cumbre nevada',  glyph: '^', color: '#fff', walkable: false, opaque: true, work: { ...ROCK, dc: 17 } },
  L: { name: 'lava',           glyph: '~', color: '#f40', walkable: false },
  s: { name: 'arena',          glyph: '.', color: '#cb4', walkable: true },
  // Recursos por bioma: el cactus se corta con cuchillo (fibra del desierto) y vuelve a crecer.
  c: { name: 'cactus',         glyph: 'Y', color: '#3a3', walkable: false, opaque: true,
       work: { skill: 'supervivencia', tool: 'cuchillo', verb: 'cortar', dc: 10, ms: 5000, item: 'fibra', qty: 2, into: 's', regrow: 3 * DAY_MS } },
  n: { name: 'nieve',          glyph: '.', color: '#eee', walkable: true },
  o: { name: 'roca',           glyph: 'O', color: '#aaa', walkable: false, opaque: true,
       work: { ...ROCK, ms: 8000, qty: 1, into: 'n', left: 3 } },
  i: { name: 'hielo',          glyph: '_', color: '#aef', walkable: true },
  j: { name: 'musgo',          glyph: '.', color: '#596', walkable: true },
  A: { name: 'conífera',       glyph: 'A', color: '#2a6', walkable: false, opaque: true, work: { ...TREE, into: 'j' } },
  g: { name: 'hierba',         glyph: '"', color: '#2a2', walkable: true, work: MOW },
  t: { name: 'roble',          glyph: 'T', color: '#161', walkable: false, opaque: true, work: { ...TREE, dc: 17, ms: 15000, item: 'tronco_roble', into: 'g' } },
  p: { name: 'pasto',          glyph: ',', color: '#7d4', walkable: true, work: MOW },
  f: { name: 'flores',         glyph: '*', color: '#d4d', walkable: true, work: FLOWERS },
  y: { name: 'pasto seco',     glyph: ',', color: '#cc6', walkable: true },
  // Grados, fase 4.3 (#54): maderas de experto (tejo en la taiga, fresno en el bosque) y de maestro (madera oscura, la
  // darkwood de D&D: rara, en los bosques viejos). Ids CP437 241/242/243 (chunk.js las reparte entre las coníferas y los robles).
  '\u00f1': { name: 'tejo',          glyph: '♠', color: '#3a5', walkable: false, opaque: true, work: { ...TREE, dc: 22, ms: 15000, item: 'tronco_tejo', qty: 2, into: 'j' } }, // 241
  '\u00f2': { name: 'fresno',        glyph: 'T', color: '#8b6', walkable: false, opaque: true, work: { ...TREE, dc: 22, ms: 15000, item: 'tronco_fresno', into: 'g' } }, // 242
  '\u00f3': { name: 'madera oscura', glyph: '♣', color: '#646', walkable: false, opaque: true, work: { ...TREE, dc: 27, ms: 18000, item: 'tronco_oscuro', qty: 2, into: 'g' } }, // 243
  q: { name: 'acacia',         glyph: 'T', color: '#9a3', walkable: false, tall: true, work: { ...TREE, item: 'tronco_acacia', qty: 2, into: 'y' } },
  b: { name: 'barro',          glyph: '.', color: '#864', walkable: true },
  // Supervivencia y agricultura, fases 5 y 7: el barril (`}`, se coloca y desmonta como un mueble) guarda hasta BARREL_CAP tragos
  // de un líquido (Map `barrels` de game.js, tabla `barrels`): se le echa lo de los odres y baldes y se llenan de él (mirar →
  // Enter). Cualquiera prepara cerveza o hidromiel con el agua que tiene (handler brew): fermenta BREW_MS como `<` y vuelve a `}`
  // con la bebida. Sin cerradura: como los cofres, cualquiera echa y saca. `field`: sigue siendo de su dueño mientras fermenta.
  // Desmontarlo derrama lo que tenía.
  '}': { name: 'barril',               glyph: '0', color: '#a73', walkable: false, art: 'un', work: BUILT('carpintero', 'barril', 1, 'madera') },
  '<': { name: 'barril fermentando',   glyph: '0', color: '#c95', walkable: false, art: 'un', field: true, anim: ['#c95', '#a73'] },
  // Fase 7: el molino de piedra (Mampostero; dos piedras y una palanca): estación de moler (receta `moler`).
  '>': { name: 'molino de piedra',     glyph: 'ø', color: '#bbb', walkable: false, tall: true, art: 'un', drag: true, work: BUILT('mampostero', 'bloque_piedra', 2, 'piedra', 'x') },
  // Fase 7: panal silvestre (world/chunk.js, LOOSE: muy pocos en el bosque y la pradera; abejas alrededor, critters). Se
  // recolecta con c (Supervivencia, sin herramienta): da miel y queda vacío (`+`) hasta que las abejas la reponen (`regrow`).
  '*': { name: 'panal',                glyph: '¤', color: '#fc4', walkable: false, work: { skill: 'supervivencia', verb: 'recolectar', dc: 12, ms: 6000, item: 'miel', qty: 2, into: '+', regrow: 2 * DAY_MS } },
  '+': { name: 'panal vacío',          glyph: '¤', color: '#a85', walkable: false },
  // Supervivencia y agricultura, fase 3: surco arado (receta `arar`); `field` = tiene dueño (builds) aunque no sea `built`
  // (place se lo pone; harvest no se lo quita).
  // Lo sembrado se guarda aparte (Map `crops` de game.js) y se dibuja encima.
  ';': { name: 'surco', glyph: '=', color: '#a64', walkable: true, field: true, art: 'un' },
  u: { name: 'juncos',         glyph: '|', color: '#7a5', walkable: true, opaque: true, work: REEDS },
  // Sueltos (uno por suelo de debajo: el id de tile no guarda qué había). Ids 1–8.
  1: { name: 'ramas caídas',    glyph: '/', color: '#a73', walkable: true, work: LOOSE('tronco', 'g', 2) },
  2: { name: 'ramas caídas',    glyph: '/', color: '#a73', walkable: true, work: LOOSE('tronco', 'j', 2) },
  3: { name: 'ramas caídas',    glyph: '/', color: '#a73', walkable: true, work: LOOSE('tronco', 'y', 2) },
  4: { name: 'piedras sueltas', glyph: 'o', color: '#aaa', walkable: true, work: LOOSE('piedra', 'x', 4) },
  5: { name: 'piedras sueltas', glyph: 'o', color: '#aaa', walkable: true, work: LOOSE('piedra', 's', 4) },
  6: { name: 'piedras sueltas', glyph: 'o', color: '#aaa', walkable: true, work: LOOSE('piedra', 'n', 4) },
  7: { name: 'plumas',          glyph: "'", color: '#eee', walkable: true, work: LOOSE('pluma', 'g', 3) },
  8: { name: 'plumas',          glyph: "'", color: '#eee', walkable: true, work: LOOSE('pluma', 'p', 3) },
  // Recursos por bioma (ids CP437 de DF: byte = código, glifo = su carácter). Las piedras y ramas sirven en cualquier suelo.
  '\u00e7': { name: 'arbusto',            glyph: 'τ', color: '#4a3', walkable: true, art: 'un', work: BUSH },         // 231
  '\u00f9': { name: 'piedras sueltas',    glyph: '∙', color: '#aaa', walkable: true, work: LOOSE('piedra', 'suelo', 4) }, // 249
  '\u00f4': { name: 'ramas caídas',       glyph: '⌠', color: '#a73', walkable: true, work: LOOSE('tronco', 'suelo', 2) }, // 244
  '\u00f0': { name: 'madera a la deriva', glyph: '≡', color: '#b96', walkable: true, work: { ...LOOSE('tronco', 'suelo', 3), ms: 3000, qty: 2 } }, // 240
  '\u00c5': { name: 'huesos',             glyph: '┼', color: '#eed', walkable: true, art: 'unos', work: LOOSE('hueso', 'suelo', 4) }, // 197
  // Granja silvestre, fase 3 (issue #27): el espantapájaros (Ω, la estatua de DF) asusta a los animales que vienen a comer
  // (`scare`, rules/farming.js). Se construye con Agricultura y se desmonta con martillo (devuelve un tronco).
  '\u00ea': { name: 'espantapájaros',     glyph: 'Ω', color: '#cb7', walkable: false, art: 'un', scare: 5, work: BUILT('agricultura', 'tronco', 1, 'madera') }, // 234
  // Cerrajería, fase 1: el torno de cerrajero (estación de las cerraduras y de duplicar llaves) y la puerta de reja (barrotes: deja
  // ver cerrada y abierta; la de las celdas de la ciudad, fase 3). Ninguno va en `LOOK`.
  '\u00e9': { name: 'torno de cerrajero', glyph: 'Θ', color: '#bcd', walkable: false, art: 'un', drag: true, work: BUILT('cerrajeria', 'barra_hierro', 1, 'metal', 'x') }, // 233
  '\u00ec': { name: 'puerta de reja',     glyph: '#', color: '#9ab', walkable: false, hp: 140, door: '\u00ed', lock: true, work: BUILT('mampostero', 'puerta_reja', 1, 'metal') }, // 236
  '\u00ed': { name: 'puerta de reja abierta', glyph: "'", color: '#9ab', walkable: true, hp: 140, door: '\u00ec', lock: true, work: BUILT('mampostero', 'puerta_reja', 1, 'metal') }, // 237
  // Cerrajería, fase 3: la bolsa de cuero del buhonero, apoyada en su puesto (un contenedor como el cofre, sin cerradura; solo la
  // pone el plano de la ciudad: no se construye ni se desmonta). CP437 235 `δ` (la bolsa de DF). No va en `LOOK`.
  '\u00eb': { name: 'bolsa de cuero',     glyph: 'δ', color: '#c96', walkable: false, chest: true, art: 'una' }, // 235
  // Granja silvestre, fase 2: cultivos silvestres (DF no tiene glifo de cultivo silvestre: los más parecidos de CP437 a espiga, tallo y raíz).
  '\u00e8': { name: 'trigo silvestre',    glyph: 'Φ', color: '#ec5', walkable: true, art: 'un', work: WILD('semillas_de_trigo', 'trigo', 10) },     // 232
  '\u00e3': { name: 'cebada silvestre',   glyph: 'π', color: '#cb7', walkable: true, work: WILD('semillas_de_cebada', 'cebada', 10) },             // 227
  '\u00f5': { name: 'arroz silvestre',    glyph: '⌡', color: '#efe', walkable: true, art: 'un', work: WILD('semillas_de_arroz', 'arroz', 12) },     // 245
  '\u00fb': { name: 'alfalfa silvestre',  glyph: '√', color: '#8c5', walkable: true, work: WILD('semillas_de_alfalfa', 'alfalfa', 8) },            // 251
  '\u00e5': { name: 'nabo silvestre',     glyph: 'σ', color: '#dbd', walkable: true, art: 'un', work: WILD('semillas_de_nabo', 'nabo', 8) },        // 229
  z: { name: 'charco turbio',  glyph: '~', color: '#574', walkable: false, fish: true },
  // Construidos (la arena, server/world/arena.js) o excavados (S: montaña picada)
  S: { name: 'suelo de piedra', glyph: '.', color: '#999', walkable: true },
  // Grados, fase 4.4 (#55): piedras de experto y de maestro. Las rocas salen en manchas grandes dentro de la montaña y la
  // cumbre (VEINS de chunk.js, después de los minerales); sus muros aguantan más (STRUCT de rules/structures.js). Ids 246–250.
  '\u00f6': { name: 'granito',           glyph: '^', color: '#b98', walkable: false, opaque: true, work: { ...ROCK, dc: 22, ms: 18000, item: 'granito' } }, // 246
  '\u00f7': { name: 'mármol',            glyph: '^', color: '#edc', walkable: false, opaque: true, work: { ...ROCK, dc: 27, ms: 20000, item: 'marmol' } }, // 247
  '\u00f8': { name: 'muro de granito',   glyph: '#', color: '#b98', walkable: false, opaque: true, art: 'un', work: BUILT('mampostero', 'bloque_granito', 2, 'granito', 'S') }, // 248
  '\u00fa': { name: 'muro de mármol',    glyph: '#', color: '#edc', walkable: false, opaque: true, art: 'un', work: BUILT('mampostero', 'bloque_marmol', 2, 'marmol', 'S') }, // 250
  M: { name: 'muro de piedra',  glyph: '#', color: '#ccc', walkable: false, opaque: true, art: 'un', work: BUILT('mampostero', 'bloque_piedra', 2, 'piedra') },
  // Día y noche, fase 4: alumbrado de la ciudad (solo en su plano, town.js): no gastan combustible y arden toda la noche.
  '?': { name: 'muro de piedra con farol', glyph: '¤', color: '#fd6', walkable: false, opaque: true, art: 'un', light: 5, anim: ['#fd6', '#fb4'], work: BUILT('mampostero', 'bloque_piedra', 2, 'piedra') },
  '/': { name: 'farol',           glyph: '†', color: '#fd6', walkable: false, tall: true, art: 'un', light: 6, anim: ['#fd6', '#fb4'] },
  C: { name: 'columna',         glyph: '#', color: '#fd8', walkable: false, opaque: true, hp: 200, work: BUILT('mampostero', 'bloque_piedra', 2, 'piedra') },
  // Supervivencia (rules/recipes.js): la fogata encendida se apaga a ceniza (tabla `fires` de la DB). fireOut: el tile en que
  // queda al apagarse (lo que se enciende y se apaga solo: lightFire/burnOut de game/lights.js); burn: × FIRE_MS que arde.
  F: { name: 'fogata',          glyph: '&', color: '#f80', walkable: false, light: 5, fire: true, scare: 8, fireOut: 'e', anim: ['#f40', '#f80', '#fc0', '#f80'] },
  e: { name: 'ceniza',          glyph: ',', color: '#666', walkable: true },
  // Pesca, fase 3: trampas tendidas en el agua (tabla `traps`); solo con setTrap/takeTrap de game.js.
  N: { name: 'nasa',            glyph: '0', color: '#c96', walkable: false, trap: true, work: CHECK },
  H: { name: 'red tendida',     glyph: '#', color: '#9bd', walkable: false, trap: true, work: CHECK },
  // Grados, fase 5.2b: trampa de lazo tendida en tierra (CP437 252; tabla `traps` como la nasa; no va en `LOOK`). Se pisa: el
  // lazo es para bichos pequeños (una persona pasa por encima).
  '\u00fc': { name: 'trampa de lazo', glyph: '^', color: '#a86', walkable: true, trap: true, work: CHECK },
  // Industria, fase 1: vetas (chunk.js) y estaciones de trabajo (se colocan fabricando: `station` de rules/recipes.js).
  k: { name: 'veta de carbón',  glyph: '%', color: '#777', walkable: false, opaque: true, work: VEIN(10, 'carbon', 6, 2) },
  d: { name: 'veta de cobre',   glyph: '%', color: '#4b9', walkable: false, opaque: true, work: VEIN(10, 'mineral_cobre', 5) },
  I: { name: 'veta de hierro',  glyph: '%', color: '#c64', walkable: false, opaque: true, work: VEIN(17, 'mineral_hierro', 5) },
  '^': { name: 'veta de plata',  glyph: '%', color: '#ccd', walkable: false, opaque: true, work: VEIN(22, 'mineral_plata', 4) }, // ciudad, fase 2
  // Grados, fase 4.2 (#53): los metales del maestro, solo en las cumbres y muy raros (VEINS de chunk.js). Ids CP437 238/239.
  '\u00ee': { name: 'veta de mithral',    glyph: '%', color: '#9cf', walkable: false, opaque: true, work: VEIN(27, 'mineral_mithral', 3) }, // 238
  '\u00ef': { name: 'veta de adamantina', glyph: '%', color: '#3c9', walkable: false, opaque: true, work: VEIN(27, 'mineral_adamantina', 2) }, // 239
  G: { name: 'veta de oro',     glyph: '$', color: '#fd0', walkable: false, opaque: true, work: VEIN(22, 'mineral_oro', 3) },
  J: { name: 'vena de gemas',   glyph: '*', color: '#f6f', walkable: false, opaque: true,
       work: VEIN(27, [['granate', 6], ['esmeralda', 3], ['diamante', 1]], 2) },
  B: { name: 'carbonera',       glyph: 'O', color: '#a52', walkable: false, light: 2, tall: true, anim: ['#a52', '#c63', '#e84', '#c63'], work: BUILT('lenador', 'piedra', 3, 'piedra', 'x') },
  U: { name: 'tina de curtido', glyph: 'u', color: '#a86', walkable: false, drag: true, work: BUILT('curtidor', 'tronco', 2, 'madera') },
  // Industria, fase 2: estaciones, muebles y construcción (carpintería y mampostería). Todo se desmonta con martillo.
  // `drag` (vehículos, fase 4): mueble o estación que se arrastra con G (se levanta como entidad y vuelve a ser tile al soltarla).
  W: { name: 'banco de sierra',   glyph: '\\', color: '#da6', walkable: false, art: 'un', drag: true, work: BUILT('carpintero', 'tronco', 2, 'madera') },
  T: { name: 'mesa de carpintero', glyph: 'n', color: '#da6', walkable: false, drag: true, work: BUILT('carpintero', 'tabla', 2, 'madera') },
  Q: { name: 'banco de cantero',  glyph: 'n', color: '#bbb', walkable: false, art: 'un', drag: true, work: BUILT('mampostero', 'piedra', 2, 'piedra', 'x') },
  h: { name: 'silla',             glyph: 'h', color: '#a73', walkable: true, rest: 1, drag: true, work: BUILT('carpintero', 'silla', 1, 'madera') },
  E: { name: 'mesa',              glyph: 'n', color: '#a73', walkable: false, drag: true, work: BUILT('carpintero', 'mesa', 1, 'madera') },
  R: { name: 'cama',              glyph: '8', color: '#c66', walkable: true, rest: 3, lie: true, drag: true, work: BUILT('carpintero', 'cama', 1, 'madera') },
  // Kit común: el saco de dormir tendido. Acostado encima (z) da comodidad, menos que la cama; no es construido (sin `built`): cualquiera
  // lo levanta sin herramienta (dc 0: no falla ni da XP) y el saco cae a sus pies.
  _: { name: 'saco de dormir',    glyph: '=', color: '#a75', walkable: true, rest: 2, lie: true, art: 'un', work: { skill: 'supervivencia', verb: 'levantar', dc: 0, ms: 2000, item: 'saco_de_dormir', qty: 1, into: 'x' } },
  X: { name: 'cofre',             glyph: '=', color: '#b85', walkable: false, chest: true, lock: true, art: 'un', drag: true, work: BUILT('carpintero', 'cofre', 1, 'madera') },
  // Grados, fase 5.3a (CP437 161–173): muebles de roble (aprendiz) y fresno (experto), estante y armario (aprendiz) y cofre de
  // madera oscura (maestro); `chestMax`: filas que caben (por defecto CHEST_MAX de town.js). Pozo, suelos y columnas de granito y mármol.
  '\u00a1': { name: 'silla de roble',    glyph: 'h', color: '#a74', walkable: true, rest: 2, drag: true, work: BUILT('carpintero', 'silla_roble', 1, 'madera') },
  '\u00a2': { name: 'mesa de roble',     glyph: 'n', color: '#a74', walkable: false, drag: true, work: BUILT('carpintero', 'mesa_roble', 1, 'madera') },
  '\u00a3': { name: 'cama de roble',     glyph: '8', color: '#c75', walkable: true, rest: 4, lie: true, drag: true, work: BUILT('carpintero', 'cama_roble', 1, 'madera') },
  '\u00a4': { name: 'cama de fresno',    glyph: '8', color: '#dc8', walkable: true, rest: 5, lie: true, drag: true, work: BUILT('carpintero', 'cama_fresno', 1, 'madera') },
  '\u00a5': { name: 'sillón de fresno',  glyph: 'h', color: '#dc8', walkable: true, rest: 3, art: 'un', drag: true, work: BUILT('carpintero', 'sillon_fresno', 1, 'madera') },
  '\u00a6': { name: 'estante',           glyph: '=', color: '#da6', walkable: false, chest: true, art: 'un', drag: true, work: BUILT('carpintero', 'estante', 1, 'madera') },
  '\u00a7': { name: 'armario',           glyph: '=', color: '#a74', walkable: false, chest: true, chestMax: 60, lock: true, art: 'un', drag: true, work: BUILT('carpintero', 'armario', 1, 'madera') },
  '\u00a8': { name: 'cofre de madera oscura', glyph: '=', color: '#757', walkable: false, chest: true, lock: true, hp: 100, art: 'un', drag: true, work: BUILT('carpintero', 'cofre_oscuro', 1, 'madera') },
  '\u00a9': { name: 'pozo',              glyph: 'o', color: '#5af', walkable: false, tall: true, drink: true, art: 'un', work: BUILT('mampostero', 'bloque_piedra', 3, 'piedra', 'x') },
  '\u00aa': { name: 'suelo de granito',  glyph: '.', color: '#b98', walkable: true, art: 'un' },
  '\u00ab': { name: 'suelo de mármol',   glyph: '.', color: '#edc', walkable: true, art: 'un' },
  '\u00ac': { name: 'columna de granito', glyph: '#', color: '#b98', walkable: false, opaque: true, hp: 350, work: BUILT('mampostero', 'bloque_granito', 2, 'granito', '\u00aa') },
  '\u00ad': { name: 'columna de mármol', glyph: '#', color: '#edc', walkable: false, opaque: true, hp: 450, work: BUILT('mampostero', 'bloque_marmol', 2, 'marmol', '\u00ab') },
  V: { name: 'muro de madera',    glyph: '#', color: '#a73', walkable: false, opaque: true, art: 'un', work: BUILT('carpintero', 'tabla', 2, 'madera') },
  P: { name: 'suelo de madera',   glyph: '.', color: '#a73', walkable: true, art: 'un', work: BUILT('carpintero', 'tabla', 1, 'madera') },
  D: { name: 'puerta',            glyph: '+', color: '#a73', walkable: false, opaque: true, door: 'O', lock: true, work: BUILT('mampostero', 'puerta', 1, 'puerta') },
  // Industria, fase 3: herrería (titilan como brasas).
  Y: { name: 'horno de fundición', glyph: '0', color: '#c42', walkable: false, light: 2, tall: true, art: 'un', anim: ['#c42', '#e63', '#f94', '#e63'], drag: true, work: BUILT('herrero', 'bloque_piedra', 3, 'piedra', 'x') },
  Z: { name: 'fragua',            glyph: '&', color: '#e43', walkable: false, light: 3, tall: true, anim: ['#e43', '#f73', '#fb5', '#f73'], drag: true, work: BUILT('herrero', 'bloque_piedra', 2, 'piedra', 'x') },
  O: { name: 'puerta abierta',    glyph: "'", color: '#a73', walkable: true, door: 'D', lock: true, work: BUILT('mampostero', 'puerta', 1, 'puerta') },
  // Mascotas, fase 2: corrales. Las letras ya están todas ocupadas: ids con signos y dígitos libres. La cerca no se pisa pero
  // deja ver; la tranquera es una puerta (solo la abren las personas: encierra a los animales); el comedero es un cofre.
  // Estructuras: lo que queda al demoler algo de piedra. Se camina y se recoge (c) para sacar piedras.
  '%': { name: 'escombros',          glyph: ';', color: '#998', walkable: true, work: { skill: 'supervivencia', verb: 'recoger', dc: 0, ms: 3000, item: 'piedra', qty: 2, into: 'x' } },
  // Estructuras, fase 3: defensas de metal (Herrero). La reja deja ver pero no pasar; las puertas de hierro y reforzada
  // son puertas (`door`) como la de madera, más duras de demoler (material `metal` y `reforzada` en rules/structures.js).
  '!': { name: 'reja de hierro',            glyph: '#', color: '#9ab', walkable: false, hp: 100, work: BUILT('herrero', 'barra_hierro', 2, 'metal') },
  '(': { name: 'puerta de hierro',          glyph: '+', color: '#9ab', walkable: false, opaque: true, hp: 180, door: ')', lock: true, work: BUILT('mampostero', 'puerta_hierro', 1, 'metal') },
  ')': { name: 'puerta de hierro abierta',  glyph: "'", color: '#9ab', walkable: true, hp: 180, door: '(', lock: true, work: BUILT('mampostero', 'puerta_hierro', 1, 'metal') },
  '[': { name: 'puerta reforzada',          glyph: '+', color: '#b86', walkable: false, opaque: true, door: ']', lock: true, work: BUILT('mampostero', 'puerta_reforzada', 1, 'reforzada') },
  ']': { name: 'puerta reforzada abierta',  glyph: "'", color: '#b86', walkable: true, door: '[', lock: true, work: BUILT('mampostero', 'puerta_reforzada', 1, 'reforzada') },
  '#': { name: 'cerca',              glyph: '#', color: '#c95', walkable: false, work: BUILT('carpintero', 'tabla', 1, 'madera') },
  9: { name: 'tranquera',           glyph: '-', color: '#c95', walkable: false, door: '0', work: BUILT('carpintero', 'tabla', 2, 'madera') },
  0: { name: 'tranquera abierta',   glyph: "'", color: '#c95', walkable: true, door: '9', work: BUILT('carpintero', 'tabla', 2, 'madera') },
  // Ciudad (hoja de ruta de la ciudad, world/town.js): solo los pone el plano y ninguno tiene `work` (no se desmontan ni
  // se demuelen). El hogar de la taberna es una fogata que no se apaga (no va en la tabla `fires`). El foso se nada
  // (WATER de rules/traits.js) y no tiene peces; el puente lo cruza en el portón. En la ciudad tampoco se tala ni se siega
  // (workOf en systems.js): los robles, la hierba y las flores de la plaza son de adorno.
  // Guaridas de monstruos (épica #70, G1; world/lairs.js): solo los pone el plano de una guarida. No son zona protegida: se
  // desmontan como lo construido de nadie. El fogón es una fogata que no se apaga (como el hogar). Para dormir, el campamento
  // usa sacos de dormir tendidos (`_`, decisión del usuario: nada de tiendas sin receta); levantarlos da el saco.
  // G2: suelo de cueva (galerías de las cuevas, world/lairs.js). `dark`: adentro es noche cerrada a toda hora (darknessAt de
  // systems.js y el render del cliente): solo se ve lo iluminado o con visión en la oscuridad.
  ',': { name: 'suelo de cueva',     glyph: '.', color: '#665', walkable: true, dark: true },
  '\u00af': { name: 'fogón',              glyph: '&', color: '#f80', walkable: false, art: 'un', light: 4, fire: true, scare: 8, anim: ['#f40', '#f80', '#fc0', '#f80'], work: BUILT('mampostero', 'piedra', 2, 'piedra', 'suelo') }, // 175
  '&': { name: 'hogar',              glyph: '&', color: '#f80', walkable: false, light: 5, fire: true, scare: 8, art: 'un', anim: ['#f40', '#f80', '#fc0', '#f80'] },
  ':': { name: 'empedrado',          glyph: '.', color: '#bba', walkable: true, art: 'un' },
  '~': { name: 'foso',               glyph: '~', color: '#358', walkable: false, art: 'un', drink: true },
  '=': { name: 'puente',             glyph: '=', color: '#a73', walkable: true, art: 'un' },
  '{': { name: 'fuente',             glyph: '{', color: '#5af', walkable: false, tall: true, drink: true, anim: ['#5af', '#7cf', '#5af', '#39e'] },
  '-': { name: 'banco',              glyph: '-', color: '#a73', walkable: true, art: 'un' },
  // Muerte y resurrección, fase 1: el altar del templo (y de las ermitas, fase 2). Un fantasma a su lado vuelve a la vida
  // (handler `pray` de game.js). No se desmonta ni se demuele.
  '|': { name: 'altar',              glyph: 'É', color: '#fd6', walkable: false, tall: true, altar: true, art: 'un' },
  // Inicio rápido (#118, épica #125): construcción rústica, 1 a 1 con troncos o rocas, sin tablas ni bloques (decisión del
  // usuario: para instalarse en los páramos). Menos integridad (`hp`) que lo trabajado; se desmontan a `x`. El hogar rústico
  // es una fogata de piedra: arde el doble (`burn`) y al apagarse queda el hogar (no ceniza), que se aviva con un tronco.
  '\u00b0': { name: 'muro de troncos',  glyph: '#', color: '#863', walkable: false, opaque: true, art: 'un', hp: 25, work: BUILT('carpintero', 'tronco', 1, 'madera', 'x') }, // 176
  '\u00b1': { name: 'suelo de troncos', glyph: '.', color: '#863', walkable: true, art: 'un', hp: 25, work: BUILT('carpintero', 'tronco', 1, 'madera', 'x') }, // 177
  '\u00b2': { name: 'puerta improvisada', glyph: '+', color: '#863', walkable: false, opaque: true, door: '\u00b3', lock: true, hp: 15, work: BUILT('carpintero', 'tronco', 1, 'puerta', 'x') }, // 178
  '\u00b3': { name: 'puerta improvisada abierta', glyph: "'", color: '#863', walkable: true, door: '\u00b2', lock: true, hp: 15, work: BUILT('carpintero', 'tronco', 1, 'puerta', 'x') }, // 179
  '\u00b4': { name: 'muro de roca',     glyph: '#', color: '#998', walkable: false, opaque: true, art: 'un', hp: 75, work: BUILT('mampostero', 'roca', 1, 'piedra', 'x') }, // 180
  '\u00b5': { name: 'suelo de roca',    glyph: '.', color: '#998', walkable: true, art: 'un', hp: 75, work: BUILT('mampostero', 'roca', 1, 'piedra', 'x') }, // 181
  '\u00b6': { name: 'hogar rústico',    glyph: '&', color: '#f80', walkable: false, art: 'un', light: 5, fire: true, scare: 8, fireOut: '\u00b7', burn: 2, anim: ['#f40', '#f80', '#fc0', '#f80'], hp: 75, work: BUILT('supervivencia', 'roca', 3, 'piedra', 'x') }, // 182
  '\u00b7': { name: 'hogar rústico apagado', glyph: '&', color: '#887', walkable: false, art: 'un', hp: 75, work: BUILT('supervivencia', 'roca', 3, 'piedra', 'x') }, // 183
  // G4b1 (#87): la cripta de no muertos. La tumba (lápida sobre la fosa) se construye con mampostería (receta `tumba`; los
  // zombis y esqueletos de la cripta salen a su lado). El altar profanado es solo decoración (sin `altar`: no resucita; qué hacer
  // con él, issue #100): está solo en los planos de cripta (world/crypts.js), no se fabrica ni se desmonta.
  '\u00c1': { name: 'tumba',              glyph: '∩', color: '#aaa', walkable: false, art: 'una', work: BUILT('mampostero', 'bloque_piedra', 1, 'piedra', 'suelo') }, // 193
  '\u00dc': { name: 'altar profanado',    glyph: 'É', color: '#867', walkable: false, tall: true, art: 'un' }, // 220
  // G4d2 (#102): pasarela de madera sobre pilotes (aldea de los hombres lagarto; también la construye el jugador, receta
  // `pasarela`, solo sobre charco turbio). Se camina, no se nada; desmontarla devuelve el agua (`into: 'z'`).
  // G4c (#108): telaraña a la vista (la oculta es la capa de fosos). Se pisa, pero entrar pide Reflejos (tryStep); cortarla con
  // cuidado da seda (1 + 1 por cada 5 de margen, hasta 3) y fallar la rompe sin seda (`web` en workSystem).
  '\u00ce': { name: 'telaraña',           glyph: '╬', color: '#dde', walkable: true, web: true, art: 'una', work: { skill: 'supervivencia', tool: 'cuchillo', verb: 'cortar', dc: 17, ms: 4000, item: 'seda_de_arana', qty: 1, into: 'suelo', web: true } }, // 206
  // G4c (#109): capullo de seda de la madriguera del ettercap (lo tejen las criaturas, como la telaraña: no se fabrica). Guarda
  // objetos (`chest`) pero está `sealed`: no se abre como un cofre (chestDir); se abre cortándolo (c, mirar → Enter) con un
  // cuchillo o un arma cortante (`tool: 'filo'`, blade de systems.js), sin tirada, y vuelca lo que tenía (harvest → spillChest).
  // Con e se adivina lo que hay adentro (search). En los planos de la madriguera (world/webs.js); no va en LOOK.
  '\u00e6': { name: 'capullo de seda',    glyph: '0', color: '#ddd', walkable: false, chest: true, sealed: true, art: 'un',
    work: { skill: 'supervivencia', tool: 'filo', toolName: 'cuchillo o un arma cortante', verb: 'abrir', dc: 0, ms: 3000, item: 'seda_de_arana', qty: 1, into: 'suelo' } }, // 230
  '\u00cd': { name: 'pasarela de madera', glyph: '=', color: '#a73', walkable: true, art: 'una', work: BUILT('carpintero', 'tabla', 1, 'madera', 'z') }, // 205
  $: { name: 'comedero',            glyph: 'u', color: '#9c4', walkable: false, chest: true, feeder: true, art: 'un', drag: true, work: BUILT('carpintero', 'tabla', 2, 'madera') },
};
