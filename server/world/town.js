// Ciudad de arranque (hoja de ruta de la ciudad, fase 1): plano fijo que se estampa sobre el mundo generado (chunk.js)
// y sobre la arena (arena.js). Función pura: el mismo `town` da siempre los mismos tiles.
// Ciudad costera: dos entradas, el portón principal (sur del plano, a tierra) y la puerta del mar (norte del plano). `town` =
// {x, y, rot, road} (esquina noroeste del rectángulo; rot = vueltas de 90° a la derecha: el mar queda al 0 norte, 1 este,
// 2 sur, 3 oeste; road = filas de camino de la puerta del mar al puerto). Si `road` está definido, arriba del plano va el
// puerto (HARBOR): el malecón y el embarcadero. Un mundo viejo ({x, y}) es rot 0 sin puerto.
// La ciudad rota: su geometría solo por townSize/townSpots/marcas, nunca TOWN_W/TOWN_H ni "la casilla de arriba".
// Lo que hay dentro del rectángulo es de la ciudad (inTown en map.js): nadie lo desmonta ni construye encima; se puede
// asediar (crimen, fase 4) y se repara solo cada día de juego (repairTown en game.js).
//
// Plano: un carácter por casilla. LEGEND traduce el carácter a un id de tile (world/tiles.js); MARKS además guardan un
// punto con nombre (townSpots: aparición, guardias, celdas, garito, puestos de los vendedores de la fase 3).
//   ~ foso   = puente   g hierba   f flores   t roble   { fuente   - banco
//   # muro de piedra   w muro de madera   . empedrado   , suelo de madera   _ suelo de piedra   + puerta   ! reja
//   & hogar   E mesa   h silla   R cama   Y horno   Z fragua   T mesa de carpintero   W banco de sierra
//   Q banco de cantero   U tina de curtido   B carbonera   É altar (templo: los fantasmas vuelven a la vida a su lado)
//   ^ roca (la escollera del puerto)   | cerca (barandas del embarcadero)   p barquero (punta del embarcadero, sin NPC por
//   ahora)   l llegada (donde aparecen los personajes nuevos: bajan del barco)
//   F fogata (la del buhonero)   L muro de piedra con farol   o farol (día y noche, fase 4: el alumbrado; no gastan combustible)
//   ( puerta de reja (cerrajería, fase 3: la de cada celda, punto puerta_celda; cerradura excelente, la llave la lleva el alguacil)   j delante de la puerta de una celda (ahí el guardia deja
//   al preso; su puerta es la puerta_celda más cercana)   y cofre de depósito (armas y herramientas de los presos, se devuelven al salir)
//   @ aparición   G puesto de un guardia (en la calle del portón)   k celda   x cofre del garito (lo vende el alguacil, 9)   1-5 y 9 puestos de vendedores   6 el bardo (junto al hogar)   7 el sacerdote (junto al altar)   n los barriles del tabernero (cerveza, hidromiel)   a-d el cofre de cada vendedor (cerradura buena; su llave la lleva él) y e la bolsa de cuero del buhonero (sin cerradura)
//   (vende lo que hay en él: fase 3, rules/shops.js)   m silla y r cama de la taberna (ahí comen y duermen los vendedores)
// Sin rotar, de afuera hacia adentro: foso de 2 m (se cruza nadando o por los puentes del portón, al sur, y de la puerta del
// mar, al norte), un borde de hierba, la
// muralla y una calle de 2 m antes de los edificios (ninguno toca la muralla ni a otro: calles de 2 m o más). Edificios:
// herrería (noroeste), carpintería (norte), cantería y curtiembre (noreste); en el centro la plaza (robles, flores,
// bancos, la fuente y el puesto del buhonero, cruzada por dos caminos) con el templo en su mitad este (muerte y resurrección,
// fase 1: altar y bancos; los mundos ya generados lo reciben con repairTown, sin regenerar); al sur, junto a la calle del portón, la casa de
// la guardia (celdas, garito, camas) y la taberna (hogar en el centro del salón con las sillas a su luz —descanso con
// comodidad—, mesas, barra, camas).
const PLAN = [
  '~~~~~~~~~~~~~~~~~~~~~~~~~~====~~~~~~~~~~~~~~~~~~~~~~~~~~',
  '~~~~~~~~~~~~~~~~~~~~~~~~~~====~~~~~~~~~~~~~~~~~~~~~~~~~~',
  '~~gggggggggggggggggggggggg....gggggggggggggggggggggggg~~',
  '~~g######L#######L#######L....L##L#######L#######L###g~~',
  '~~g#................................................#g~~',
  '~~g#................................................#g~~',
  '~~g#..############...wwwwwwwwwwwww...#############..#g~~',
  '~~g#..#Y__Y__Z__Z#...wT,,T,,W,,W,w...#Q__Q___U__U#..#g~~',
  '~~g#..#__________#...w,,,,,,,,,,,w...#___________#..#g~~',
  '~~g#..#__________#...w,,,,,,,,,,,w...#___________#..#g~~',
  '~~gL..#Z________Z#...wT,,,,,,,,,Tw...#B_________B#..Lg~~',
  '~~g#..#__________#...w,,,,,,,,,,,w...#___________#..#g~~',
  '~~g#..#____b2____#...w,,,,c3,,,,,w...#____d4_____#..#g~~',
  '~~g#..#__________#...w,,,,,,,,,,,w...#___________#..#g~~',
  '~~g#..####L+######...wwwwww+wwwwww...#####L+######..#g~~',
  '~~g#................................................#g~~',
  '~~g#................................................#g~~',
  '~~g#..tggfffgggtgggfffggg......gggfffgggtgggfffggt..#g~~',
  '~~g#..ggggggggggggggF5gggo....ogg#############gggg..#g~~',
  '~~g#..gggggggggggggggeggg......gg#____7É_____#gggg..#g~~',
  '~~g#..ggg-ggggg-ggggg-ggg......gg#__hh___hh__#-ggg..#g~~',
  '~~g#......................{{{{...#__hh___hh__#......#g~~',
  '~~gL......................{{{{...#__hh___hh__#......Lg~~',
  '~~g#......................{{{{...#___________#......#g~~',
  '~~g#..ggg-ggggg-ggggg-ggg......gg#####L+######-ggg..#g~~',
  '~~g#..ggggggggggggggggggg......ggggggggggggggggggg..#g~~',
  '~~g#..ggggggggggggggggggg......ggggggggggggggggggg..#g~~',
  '~~g#..tggfffgggtgggfffgggo....ogggfffgggtgggfffggt..#g~~',
  '~~g#................................................#g~~',
  '~~g#................................................#g~~',
  '~~g#..################............######L+########..#g~~',
  '~~g#..#kkk#kkk#______#.o........o.#,,,,,,,,,,,,,,#..#g~~',
  '~~g#..#kkk#kkk#______#............L,,mEm,m,mEm,,,#..#g~~',
  '~~g#..#kkk#kkk#______L............+,,,,,m&6,,,,,,#..#g~~',
  '~~g#..#!(!#!(!#______+............#,,mEm,m,mEm,,,#..#g~~',
  '~~gL..#_j___j________#..G..@....G.#,,,,,,,,,,,,,,#..Lg~~',
  '~~g#..#_________E9E__#............#EEE1a,nn,,,,,,#..#g~~',
  '~~g#..#__________x___#............#wwwww+wwwwwwww#..#g~~',
  '~~g#..#R_R_R________y#............#r,r,r,r,r,r,r,#..#g~~',
  '~~g#..#______________#............#,,,,,,,,,,,,,,#..#g~~',
  '~~g#..################.o........o.################..#g~~',
  '~~g#................................................#g~~',
  '~~g#................................................#g~~',
  '~~g######L#######L#######L....L#######L#######L######g~~',
  '~~gggggggggggggggggggggggg....gggggggggggggggggggggggg~~',
  '~~~~~~~~~~~~~~~~~~~~~~~~~~====~~~~~~~~~~~~~~~~~~~~~~~~~~',
  '~~~~~~~~~~~~~~~~~~~~~~~~~~====~~~~~~~~~~~~~~~~~~~~~~~~~~',
];
const LEGEND = {
  '~': '~', '=': '=', g: 'g', f: 'f', t: 't', '{': '{', '-': '-',
  '#': 'M', w: 'V', '.': ':', ',': 'P', _: 'S', '+': 'D', '!': '!', '&': '&',
  E: 'E', h: 'h', R: 'R', Y: 'Y', Z: 'Z', T: 'T', W: 'W', Q: 'Q', U: 'U', B: 'B', É: '|',
  F: 'F', // día y noche, fase 4: la fogata del buhonero (arde siempre: no está en `fires`, y repairTown la repone)
  L: '?', o: '/', // día y noche, fase 4: muro de piedra con farol (muralla y junto a las puertas) y farol de la calle
  '^': 'o', '|': '#', // ciudad costera: la escollera (rocas) y las barandas del embarcadero (cerca)
};
// Marca → [tile, nombre del punto].
const MARKS = {
  '@': [':', 'aparicion'], G: [':', 'guardia'], k: ['S', 'celda'], x: ['X', 'cofre_alguacil'], j: ['S', 'entrada_celda'], y: ['X', 'deposito'],
  a: ['X', 'cofre_tabernero'], b: ['X', 'cofre_herrero'], c: ['X', 'cofre_carpintero'], d: ['X', 'cofre_curtidor'], e: ['\u00eb', 'cofre_buhonero'], // cerrajería, fase 3: la bolsa del buhonero (el punto conserva su nombre: es su stock)
  '(': ['\u00ec', 'puerta_celda'], // cerrajería, fase 3: puerta de reja // ciudad costera: la puerta de cada celda (la ciudad rota: no es "la casilla de arriba")
  p: ['P', 'barquero'], l: ['P', 'llegada'], // ciudad costera: punta del embarcadero (sin NPC por ahora) y donde se aparece
  m: ['h', 'silla_taberna'], r: ['R', 'cama_taberna'], // vida de los NPC, fase 1: donde comen y duermen los vendedores
  6: ['P', 'bardo'], // vida de los NPC, fase 6: junto al hogar de la taberna
  n: ['}', 'barril_taberna'], // supervivencia, fase 7: los barriles del tabernero (el primero cerveza, el segundo hidromiel)
  7: ['S', 'sacerdote'], // supervivencia, fase 2: junto al altar del templo (solo punto: el tile no cambia, no hace falta regenerar)
  1: ['P', 'tabernero'], 2: ['S', 'herrero'], 3: ['P', 'carpintero'], 4: ['S', 'curtidor'], 5: [':', 'buhonero'], 9: ['S', 'alguacil'],
};

// Medidas del cuerpo de la ciudad sin rotar (sin el puerto).
export const TOWN_W = PLAN[0].length, TOWN_H = PLAN.length;
if (PLAN.some((row) => row.length !== TOWN_W)) throw new Error('town.js: las filas del plano deben tener el mismo largo');

// Puerto (ciudad costera), sin rotar el mar queda arriba. De arriba hacia abajo: el embarcadero de madera con barandas y una
// plataforma en la punta (faroles, `barquero` y `llegada`) entre las dos escolleras de roca que cierran la dársena; el
// malecón de piedra (QUAY filas: faroles en el borde, bancos, la casa del puerto con mesa, sillas y cama, los puestos de
// pescado y el guardia del puerto, G) y `road` filas de camino hasta el puente de la puerta del mar (columnas 26–29).
// ' ' = transparente: queda el terreno generado y no es ciudad.
const HARBOR = [
  '                      o,,,,,,,,,,o                      ',
  '                      ,,,,,pl,,,,,                      ',
  '                      ,,,,,,,,,,,,                      ',
  '                         |,,,,|                         ',
  '         ^^^^^           |,,,,|           ^^^^^         ',
  '         ^               |,,,,|               ^         ',
  '         ^               |,,,,|               ^         ',
  '         ^               |,,,,|               ^         ',
  '         ^               |,,,,|               ^         ',
  '         ^               |,,,,|               ^         ',
  '        ____o________o____________o________o____        ',
  '        ______--__________....__________--______        ',
  '        __wwwwwwwwww______...._G________________        ',
  '        __w,E,h,,,,+______...._______EE__EE_____        ',
  '        __w,h,,,,R,w______....__________________        ',
  '        __wwwwwwwwww______....______-__-__-_____        ',
];
export const QUAY = 6, PIER = HARBOR.length - QUAY; // filas del malecón (sobre la orilla) y del embarcadero (sobre el mar)
const ROAD = `${' '.repeat(26)}....${' '.repeat(26)}`;

// (x, y) del plano sin rotar (w×h) tras `rot` vueltas de 90° a la derecha.
function rotPoint(x, y, w, h, rot) {
  for (let i = 0; i < rot; i++) [x, y, w, h] = [h - 1 - y, x, h, w];
  return [x, y];
}
const rotRows = (rows) => [...rows[0]].map((_, y) => rows.map((_, x) => rows[rows.length - 1 - x][y]).join(''));

// Plano de una ciudad (con su puerto y rotado) y sus puntos con nombre ({ nombre: [[x, y], …] }), en caché por rot y road.
const plans = new Map(), byTown = new WeakMap(); // byTown: atajo por objeto (inTown se llama mucho)
function planOf(town) {
  let p = byTown.get(town);
  if (p) return p;
  const rot = town.rot ?? 0, key = `${rot},${town.road ?? ''}`;
  p = plans.get(key);
  if (p) { byTown.set(town, p); return p; }
  let rows = town.road == null ? PLAN : [...HARBOR, ...Array(town.road).fill(ROAD), ...PLAN];
  for (let i = 0; i < rot; i++) rows = rotRows(rows);
  const spots = {};
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (MARKS[ch]) (spots[MARKS[ch][1]] ??= []).push([x, y]);
    else if (!LEGEND[ch] && ch !== ' ') throw new Error(`town.js: carácter sin leyenda en el plano: ${ch}`);
  }));
  p = { rows, w: rows[0].length, h: rows.length, spots };
  plans.set(key, p);
  byTown.set(town, p);
  return p;
}
planOf({}); planOf({ road: 1 }); // valida el plano y el puerto al cargar

// Medidas del rectángulo de la ciudad (con el puerto y rotada): {w, h}.
export const townSize = (town) => { const { w, h } = planOf(town); return { w, h }; };

// Ciudad con el cuerpo (sin rotar: TOWN_W×TOWN_H; rotado 1 o 3 vueltas: TOWN_H×TOWN_W) con esquina en (bx, by): con rot 0
// o 3 el puerto queda arriba o a la izquierda, así que la esquina del rectángulo se corre.
export function townAt(bx, by, rot, road) {
  const port = road == null ? 0 : road + HARBOR.length;
  return { x: bx - (rot === 3 ? port : 0), y: by - (rot === 0 ? port : 0), rot, road };
}

// Salida de la puerta del mar de un cuerpo con esquina en (bx, by) y `rot`: la primera casilla del camino (carril de la
// columna 26), la dirección hacia afuera (dx, dy) y la del ancho del camino (px, py; 4 carriles).
export function gateOf(bx, by, rot) {
  const at = (x, y) => { const [rx, ry] = rotPoint(x, y, TOWN_W, TOWN_H, rot); return [bx + rx, by + ry]; };
  const [x, y] = at(26, -1), [ox, oy] = at(26, -2), [lx, ly] = at(27, -1);
  return { x, y, dx: ox - x, dy: oy - y, px: lx - x, py: ly - y };
}

// Carácter del plano en (x, y) del mundo, o null fuera del rectángulo.
function charAt(town, x, y) {
  if (!town) return null;
  const p = planOf(town);
  return x >= town.x && y >= town.y && x < town.x + p.w && y < town.y + p.h ? p.rows[y - town.y][x - town.x] : null;
}

// ¿(x, y) es de la ciudad `town`? (null = no hay ciudad). Lo transparente del puerto no lo es.
export const inTownRect = (town, x, y) => { const ch = charAt(town, x, y); return ch !== null && ch !== ' '; };

// Id del tile del plano en (x, y) del mundo, o null fuera de la ciudad (o en lo transparente del puerto).
export function townTile(town, x, y) {
  const ch = charAt(town, x, y);
  if (ch === null || ch === ' ') return null;
  return MARKS[ch]?.[0] ?? LEGEND[ch];
}

// Puntos `name` de la ciudad en coordenadas del mundo: [{x, y}, …] (vacío si no hay ciudad).
export const townSpots = (town, name) => (town ? (planOf(town).spots[name] ?? []).map(([x, y]) => ({ x: town.x + x, y: town.y + y })) : []);
