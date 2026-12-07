// Ciudad de arranque (hoja de ruta de la ciudad, fase 1): plano fijo que se estampa sobre el mundo generado (chunk.js)
// y sobre la arena (arena.js). Función pura: el mismo `town` ({x, y}: esquina noroeste) da siempre los mismos tiles.
// Lo que hay dentro del rectángulo es de la ciudad (inTown en map.js): nadie lo desmonta ni construye encima; se puede
// asediar (crimen, fase 4) y se repara solo cada día de juego (repairTown en game.js).
//
// Plano: un carácter por casilla. LEGEND traduce el carácter a un id de tile (world/tiles.js); MARKS además guardan un
// punto con nombre (SPOTS: aparición, guardias, celdas, garito, puestos de los vendedores de la fase 3).
//   ~ foso   = puente   g hierba   f flores   t roble   { fuente   - banco
//   # muro de piedra   w muro de madera   . empedrado   , suelo de madera   _ suelo de piedra   + puerta   ! reja
//   & hogar   E mesa   h silla   R cama   Y horno   Z fragua   T mesa de carpintero   W banco de sierra
//   Q banco de cantero   U tina de curtido   B carbonera   É altar (templo: los fantasmas vuelven a la vida a su lado)
//   F fogata (la del buhonero)   L muro de piedra con farol   o farol (día y noche, fase 4: el alumbrado; no gastan combustible)
//   ( puerta de hierro (la de cada celda)   j delante de la puerta de una celda (ahí el guardia deja al preso; la puerta
//   de esa celda es la casilla de arriba)   y cofre de depósito (armas y herramientas de los presos, se devuelven al salir)
//   @ aparición   G puesto de un guardia (en la calle del portón)   k celda   x cofre del garito (lo vende el alguacil, 9)   1-5 y 9 puestos de vendedores   6 el bardo (junto al hogar)   7 el sacerdote (junto al altar)   n los barriles del tabernero (cerveza, hidromiel)   a-e el cofre de cada vendedor
//   (vende lo que hay en él: fase 3, rules/shops.js)   m silla y r cama de la taberna (ahí comen y duermen los vendedores)
// De afuera hacia adentro: foso de 2 m (se cruza nadando o por el puente del portón, al sur), un borde de hierba, la
// muralla y una calle de 2 m antes de los edificios (ninguno toca la muralla ni a otro: calles de 2 m o más). Edificios:
// herrería (noroeste), carpintería (norte), cantería y curtiembre (noreste); en el centro la plaza (robles, flores,
// bancos, la fuente y el puesto del buhonero, cruzada por dos caminos) con el templo en su mitad este (muerte y resurrección,
// fase 1: altar y bancos; los mundos ya generados lo reciben con repairTown, sin regenerar); al sur, junto a la calle del portón, la casa de
// la guardia (celdas, garito, camas) y la taberna (hogar, mesas, barra, camas).
const PLAN = [
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
  '~~gggggggggggggggggggggggggggggggggggggggggggggggggggg~~',
  '~~g######L#######L#######L#######L#######L#######L###g~~',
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
  '~~g#..#kkk#kkk#______#............L,mEm,,mEm,,,,,#..#g~~',
  '~~g#..#kkk#kkk#______L............+,,,,,,,,,,,,,,#..#g~~',
  '~~g#..#!(!#!(!#______+............#,mEm,,mEm,,,6&#..#g~~',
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
  '(': '(', '#': 'M', w: 'V', '.': ':', ',': 'P', _: 'S', '+': 'D', '!': '!', '&': '&',
  E: 'E', h: 'h', R: 'R', Y: 'Y', Z: 'Z', T: 'T', W: 'W', Q: 'Q', U: 'U', B: 'B', É: '|',
  F: 'F', // día y noche, fase 4: la fogata del buhonero (arde siempre: no está en `fires`, y repairTown la repone)
  L: '?', o: '/', // día y noche, fase 4: muro de piedra con farol (muralla y junto a las puertas) y farol de la calle
};
// Marca → [tile, nombre del punto].
const MARKS = {
  '@': [':', 'aparicion'], G: [':', 'guardia'], k: ['S', 'celda'], x: ['X', 'cofre_alguacil'], j: ['S', 'entrada_celda'], y: ['X', 'deposito'],
  a: ['X', 'cofre_tabernero'], b: ['X', 'cofre_herrero'], c: ['X', 'cofre_carpintero'], d: ['X', 'cofre_curtidor'], e: ['X', 'cofre_buhonero'],
  m: ['h', 'silla_taberna'], r: ['R', 'cama_taberna'], // vida de los NPC, fase 1: donde comen y duermen los vendedores
  6: ['P', 'bardo'], // vida de los NPC, fase 6: junto al hogar de la taberna
  n: ['}', 'barril_taberna'], // supervivencia, fase 7: los barriles del tabernero (el primero cerveza, el segundo hidromiel)
  7: ['S', 'sacerdote'], // supervivencia, fase 2: junto al altar del templo (solo punto: el tile no cambia, no hace falta regenerar)
  1: ['P', 'tabernero'], 2: ['S', 'herrero'], 3: ['P', 'carpintero'], 4: ['S', 'curtidor'], 5: [':', 'buhonero'], 9: ['S', 'alguacil'],
};

export const TOWN_W = PLAN[0].length, TOWN_H = PLAN.length;
if (PLAN.some((row) => row.length !== TOWN_W)) throw new Error('town.js: las filas del plano deben tener el mismo largo');

// Puntos con nombre en coordenadas del plano: { nombre: [[x, y], …] }.
const SPOTS = {};
PLAN.forEach((row, y) => [...row].forEach((ch, x) => {
  if (MARKS[ch]) (SPOTS[MARKS[ch][1]] ??= []).push([x, y]);
  else if (!LEGEND[ch]) throw new Error(`town.js: carácter sin leyenda en el plano: ${ch}`);
}));

// ¿(x, y) cae dentro de la ciudad `town`? (null = no hay ciudad).
export const inTownRect = (town, x, y) => !!town && x >= town.x && y >= town.y && x < town.x + TOWN_W && y < town.y + TOWN_H;

// Id del tile del plano en (x, y) del mundo, o null fuera de la ciudad.
export function townTile(town, x, y) {
  if (!inTownRect(town, x, y)) return null;
  const ch = PLAN[y - town.y][x - town.x];
  return MARKS[ch]?.[0] ?? LEGEND[ch];
}

// Puntos `name` de la ciudad en coordenadas del mundo: [{x, y}, …] (vacío si no hay ciudad).
export const townSpots = (town, name) => (town ? (SPOTS[name] ?? []).map(([x, y]) => ({ x: town.x + x, y: town.y + y })) : []);
